"""O "banco de dados" do sistema: camadas GeoPandas em memória, persistidas em GeoJSON.

Por orientação do professor, o PRJ.15 não usa banco de dados. Cada camada é um GeoDataFrame
lido com `geopandas.read_file` e gravado de novo com `GeoDataFrame.to_file` a cada alteração.

- **Um processo de cada vez.** O cadastro é aberto no primeiro uso, sob uma trava de arquivo no
  diretório de dados (`trava.py`); outro processo que tente abri-lo recebe
  `RepositorioIndisponivel`. Abrir só no primeiro uso deixa sem a trava o processo vigia do
  recarregamento do Flask (`--debug`), que cria a aplicação mas não atende requisições.
- **Gravação durável.** Temporário com nome único, `fsync`, cópia `.bak` da versão anterior e
  `os.replace` (`arquivos.py`). Um arquivo corrompido na abertura cai para o `.bak`, com log;
  um arquivo ausente é camada vazia. Sem `.bak` legível, só o `semear --reset` reabre.
- **Ids que não se repetem.** O último id de cada camada e a versão do cadastro ficam em
  `meta.json`. Num diretório sem ele (o volume de antes desta versão), o contador parte do
  maior id existente.
- **Uma trava de thread** serializa as escritas, porque o servidor atende requisições em várias
  threads. Quem precisa conferir e gravar sem outra thread no meio usa `transacao()`.
- **Lixeira em memória.** Cada exclusão guarda o registro inteiro, para `restaurar` o devolver
  com o mesmo id. A lixeira some quando o processo termina.
"""

import json
import logging
import threading
import weakref
from collections import OrderedDict
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Self

import geopandas as gpd
import pandas as pd
from shapely.geometry.base import BaseGeometry

from zoneamento.dominio.erros import Conflito, NaoEncontrado
from zoneamento.geo.camada import camada_vazia
from zoneamento.geo.crs import CRS_GEOGRAFICO
from zoneamento.repositorio import arquivos
from zoneamento.repositorio.trava import TravaDeArquivo
from zoneamento.servicos.porta import (
    CASAS_DECIMAIS,
    Camada,
    Instantaneo,
    Registro,
    RepositorioIndisponivel,
    Resumo,
)

log = logging.getLogger(__name__)

#: Camadas editáveis e as colunas que toda linha tem.
COLUNAS: dict[Camada, list[str]] = {
    "areas": ["id", "nome", "fonte", "criado_em"],
    "estabelecimentos": ["id", "nome", "tipo", "fonte", "osm_id", "criado_em"],
}
#: A mensagem de registro inexistente de cada camada, com o nome que a interface usa: a camada
#: `estabelecimentos` guarda os locais.
NAO_ENCONTRADO: dict[Camada, str] = {
    "areas": "Área {id} não encontrada.",
    "estabelecimentos": "Local {id} não encontrado.",
}
#: A mensagem de quem pede para restaurar um registro que não está na lixeira.
FORA_DA_LIXEIRA: dict[Camada, str] = {
    "areas": "Área {id} não está na lixeira.",
    "estabelecimentos": "Local {id} não está na lixeira.",
}
#: A mensagem de quem pede para restaurar um registro cujo id voltou a existir.
JA_EXISTE: dict[Camada, str] = {
    "areas": "A área {id} já existe no cadastro.",
    "estabelecimentos": "O local {id} já existe no cadastro.",
}
#: Limite do município: o conjunto universo U, só leitura.
MUNICIPIO = "municipio"
#: Datas em UTC. O leitor GeoJSON reconhece esse formato e o converte em data.
FORMATO_DATA = "%Y-%m-%dT%H:%M:%S"
#: Contador de ids e versão do cadastro.
ARQUIVO_META = "meta.json"
#: Versão do formato de `meta.json`. Um arquivo de versão maior vem de um código mais novo.
ESQUEMA_META = 1
#: Quantos registros excluídos cada camada guarda na lixeira; os mais antigos saem primeiro.
TAMANHO_LIXEIRA = 100
#: Quanto o servidor espera pela trava do diretório, em segundos. Cobre a troca de processo
#: num reinício, em que o antigo ainda termina as últimas requisições.
ESPERA_TRAVA = 5.0
#: O que fazer quando o cadastro não se lê: só a semente o devolve.
DICA_RESET = (
    "Para descartar o cadastro e voltar à semente, pare o servidor e rode "
    "`flask --app zoneamento semear --reset`."
)

__all__ = ["CASAS_DECIMAIS", "COLUNAS", "NAO_ENCONTRADO", "RepositorioGeo"]


def _arquivo(diretorio: Path, camada: str) -> Path:
    return diretorio / f"{camada}.geojson"


def _agora() -> str:
    """Instante atual em UTC, no formato ISO sem fuso, igual ao que a leitura do GeoJSON devolve."""
    return datetime.now(UTC).strftime(FORMATO_DATA)


def _normalizar(gdf: gpd.GeoDataFrame, colunas: list[str]) -> gpd.GeoDataFrame:
    """Recompõe as colunas que a leitura de um arquivo vazio perde e fixa os tipos."""
    for coluna in colunas:
        if coluna not in gdf.columns:
            gdf[coluna] = pd.Series([None] * len(gdf), index=gdf.index, dtype="object")
    if gdf["id"].isna().any():
        # Semente escrita à mão, sem ids: numera na ordem do arquivo.
        gdf["id"] = range(1, len(gdf) + 1)
    gdf["id"] = gdf["id"].astype("int64")
    if pd.api.types.is_datetime64_any_dtype(gdf["criado_em"]):
        gdf["criado_em"] = gdf["criado_em"].dt.strftime(FORMATO_DATA)
    extras = [c for c in gdf.columns if c not in colunas and c != gdf.geometry.name]
    resultado: gpd.GeoDataFrame = gdf[[*colunas, *extras, gdf.geometry.name]]
    return resultado.reset_index(drop=True)


def _maior_id(gdf: gpd.GeoDataFrame) -> int:
    return int(gdf["id"].max()) if len(gdf) else 0


def _ler_arquivo(caminho: Path) -> gpd.GeoDataFrame:
    gdf: gpd.GeoDataFrame = gpd.read_file(caminho)
    if gdf.crs is None:
        gdf = gdf.set_crs(CRS_GEOGRAFICO)
    return gdf.to_crs(CRS_GEOGRAFICO)


@dataclass(frozen=True)
class Meta:
    """Conteúdo de `meta.json`: a versão do cadastro e o último id dado em cada camada."""

    versao: int = 0
    ultimo_id: dict[str, int] = field(default_factory=dict)

    def como_json(self) -> str:
        dados = {"esquema": ESQUEMA_META, "versao": self.versao, "ultimo_id": self.ultimo_id}
        return json.dumps(dados, ensure_ascii=False, indent=2) + "\n"


def _ler_meta(caminho: Path) -> Meta | None:
    """O `meta.json` do diretório, ou None se ele faltar ou não se ler: ele é derivável."""
    if not caminho.exists():
        log.info("Sem %s em %s: o contador de ids parte do maior id.", caminho.name, caminho.parent)
        return None
    try:
        dados = json.loads(caminho.read_text(encoding="utf-8"))
        esquema = int(dados["esquema"])
        versao = int(dados["versao"])
        ultimo = {str(c): int(v) for c, v in dados["ultimo_id"].items()}
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as erro:
        log.warning("%s ilegível (%s): refeito a partir das camadas.", caminho, erro)
        return None
    if esquema > ESQUEMA_META:
        raise RepositorioIndisponivel(
            f"{caminho} tem o esquema {esquema}, de uma versão mais nova do sistema; esta "
            f"conhece até o {ESQUEMA_META}."
        )
    return Meta(versao, ultimo)


class RepositorioGeo:
    """Guarda as camadas de áreas e de estabelecimentos e o limite do município."""

    def __init__(
        self,
        diretorio: Path | str,
        semente: Path | str | None = None,
        *,
        espera_trava: float | None = None,
    ) -> None:
        self.diretorio = Path(diretorio)
        self.semente = Path(semente) if semente else None
        self._espera_trava = espera_trava
        self._trava = threading.RLock()
        self._trava_arquivo = TravaDeArquivo(self.diretorio)
        self._aberto = False
        self._camadas: dict[Camada, gpd.GeoDataFrame] = {}
        self._municipio: gpd.GeoDataFrame | None = None
        self._meta = Meta()
        self._lixeira: dict[Camada, OrderedDict[int, Registro]] = {
            camada: OrderedDict() for camada in COLUNAS
        }
        # Um repositório esquecido aberto solta a trava quando é coletado.
        weakref.finalize(self, self._trava_arquivo.liberar)

    # ---- abertura -----------------------------------------------------------------------------

    def abrir(self) -> Self:
        """Trava o diretório e carrega as camadas. As outras operações abrem sozinhas."""
        with self._trava:
            if not self._aberto:
                semear = self.semente is not None and not any(
                    _arquivo(self.diretorio, c).exists() for c in (*COLUNAS, MUNICIPIO)
                )
                self._abrir(semear=semear)
            return self

    def _abrir(self, *, semear: bool) -> None:
        """Trava o diretório, copia a semente se `semear` e só então lê as camadas.

        Ler depois de copiar deixa o `voltar_a_semente` recuperar um cadastro ilegível.
        """
        self.diretorio.mkdir(parents=True, exist_ok=True)
        espera = ESPERA_TRAVA if self._espera_trava is None else self._espera_trava
        self._trava_arquivo.adquirir(espera)
        try:
            if semear:
                self._copiar_semente()
            self._carregar()
        except BaseException:
            self._trava_arquivo.liberar()
            raise
        self._aberto = True

    def fechar(self) -> None:
        """Solta a trava e esquece as camadas e a lixeira. Pode ser aberto de novo."""
        with self._trava:
            self._aberto = False
            self._camadas = {}
            self._municipio = None
            for lixeira in self._lixeira.values():
                lixeira.clear()
            self._trava_arquivo.liberar()

    def __enter__(self) -> Self:
        return self.abrir()

    def __exit__(self, *_: object) -> None:
        self.fechar()

    @contextmanager
    def _em_uso(self) -> Iterator[None]:
        with self._trava:
            self.abrir()
            yield

    # ---- leitura ------------------------------------------------------------------------------

    def instantaneo(self) -> Instantaneo:
        """Cópias das camadas e a versão, numa única aquisição da trava."""
        with self._em_uso():
            return Instantaneo(
                areas=self._camadas["areas"].copy(),
                estabelecimentos=self._camadas["estabelecimentos"].copy(),
                municipio=None if self._municipio is None else self._municipio.copy(),
                versao=self._meta.versao,
            )

    def resumo(self) -> Resumo:
        """Os tamanhos das camadas e a versão, sem copiar as camadas."""
        with self._em_uso():
            return Resumo(
                areas=len(self._camadas["areas"]),
                estabelecimentos=len(self._camadas["estabelecimentos"]),
                municipio=self._municipio is not None,
                versao=self._meta.versao,
            )

    def versao(self) -> int:
        """Cresce a cada gravação e a cada abertura; fica em `meta.json` entre reinícios."""
        with self._em_uso():
            return self._meta.versao

    def areas(self) -> gpd.GeoDataFrame:
        """Cópia da camada de áreas."""
        return self.instantaneo().areas

    def estabelecimentos(self) -> gpd.GeoDataFrame:
        """Cópia da camada de estabelecimentos."""
        return self.instantaneo().estabelecimentos

    def municipio(self) -> gpd.GeoDataFrame | None:
        """Cópia do limite do município, ou None se ele não foi carregado."""
        return self.instantaneo().municipio

    def obter(self, camada: Camada, registro_id: int) -> Registro:
        """Um registro pelo id; levanta NaoEncontrado se ele não existir."""
        with self._em_uso():
            return self._registro(camada, registro_id)

    # ---- transação ----------------------------------------------------------------------------

    @contextmanager
    def transacao(self) -> Iterator[None]:
        """Junta leituras e escritas numa operação só: nenhuma outra thread grava no meio delas.

        É a mesma trava das leituras e escritas. Como ela é reentrante, os métodos do
        repositório continuam funcionando dentro do bloco.
        """
        with self._em_uso():
            yield

    # ---- escrita ------------------------------------------------------------------------------

    def inserir(
        self, camada: Camada, atributos: dict[str, Any], geometria: BaseGeometry
    ) -> Registro:
        """Acrescenta uma linha com id novo, nunca dado antes, e devolve o registro gravado."""
        with self._em_uso():
            atual = self._camadas[camada]
            novo_id = self._meta.ultimo_id.get(camada, 0) + 1
            linha: dict[str, Any] = {c: None for c in atual.columns if c != atual.geometry.name}
            linha.update(atributos, id=novo_id, criado_em=_agora())
            self._gravar(camada, _com_linha(atual, linha, geometria), ultimo_id=novo_id)
            return self._registro(camada, novo_id)

    def atualizar(
        self,
        camada: Camada,
        registro_id: int,
        atributos: dict[str, Any],
        geometria: BaseGeometry | None = None,
    ) -> Registro:
        """Altera atributos e, se vier, a geometria de uma linha existente."""
        with self._em_uso():
            atual = self._camadas[camada].copy()
            posicao = self._posicao(camada, registro_id)
            for coluna, valor in atributos.items():
                atual.loc[posicao, coluna] = valor
            if geometria is not None:
                atual.loc[posicao, atual.geometry.name] = geometria
            self._gravar(camada, atual)
            return self._registro(camada, registro_id)

    def remover(self, camada: Camada, registro_id: int) -> None:
        """Exclui a linha de id `registro_id` e a guarda na lixeira.

        Levanta NaoEncontrado se ela não existir.
        """
        with self._em_uso():
            atual = self._camadas[camada]
            posicao = self._posicao(camada, registro_id)
            registro = self._registro(camada, registro_id)
            self._gravar(camada, atual.drop(index=posicao).reset_index(drop=True))
            lixeira = self._lixeira[camada]
            lixeira[registro_id] = registro
            while len(lixeira) > TAMANHO_LIXEIRA:
                lixeira.popitem(last=False)

    def na_lixeira(self, camada: Camada, registro_id: int) -> Registro:
        """O registro excluído, sem tirá-lo da lixeira; NaoEncontrado se ele não estiver lá."""
        with self._em_uso():
            registro = self._lixeira[camada].get(registro_id)
            if registro is None:
                raise NaoEncontrado(FORA_DA_LIXEIRA[camada].format(id=registro_id))
            return dict(registro)

    def restaurar(self, camada: Camada, registro_id: int) -> Registro:
        """Devolve à camada o registro da lixeira, com o mesmo id e a mesma data de criação."""
        with self._em_uso():
            registro = self.na_lixeira(camada, registro_id)
            atual = self._camadas[camada]
            if (atual["id"] == registro_id).any():
                raise Conflito(JA_EXISTE[camada].format(id=registro_id))
            geometria = registro.pop(atual.geometry.name)
            juntas = _com_linha(atual, registro, geometria).sort_values("id")
            self._gravar(camada, juntas.reset_index(drop=True))
            del self._lixeira[camada][registro_id]
            return self._registro(camada, registro_id)

    def voltar_a_semente(self) -> None:
        """Volta as camadas ao estado da semente.

        A versão cresce e o contador de ids não volta: um id já dado não é dado de novo. A
        lixeira se esvazia, porque os ids dela podem estar de volta na semente.

        Fechado, o repositório não lê as camadas atuais antes de copiar a semente: é assim que
        um cadastro ilegível, sem cópia `.bak` que o salve, volta a abrir.
        """
        if self.semente is None:
            raise RuntimeError("Este repositório não tem semente para restaurar.")
        with self._trava:
            if self._aberto:
                self._copiar_semente()
                self._carregar()
            else:
                self._abrir(semear=True)
            for lixeira in self._lixeira.values():
                lixeira.clear()

    # ---- internos -----------------------------------------------------------------------------

    def _copiar_semente(self) -> None:
        if self.semente is None:
            raise RuntimeError("Este repositório não tem semente para restaurar.")
        for camada in (*COLUNAS, MUNICIPIO):
            origem = _arquivo(self.semente, camada)
            destino = _arquivo(self.diretorio, camada)
            if origem.exists():
                arquivos.copiar(origem, destino, com_copia=True)
            else:
                # A camada que a semente não tem fica vazia: sai também a cópia da versão
                # anterior, que não descreve mais o cadastro.
                destino.unlink(missing_ok=True)
                arquivos.copia_de(destino).unlink(missing_ok=True)

    def _carregar(self) -> None:
        self._camadas = {camada: self._ler(camada, colunas) for camada, colunas in COLUNAS.items()}
        caminho = _arquivo(self.diretorio, MUNICIPIO)
        try:
            self._municipio = _ler_arquivo(caminho) if caminho.exists() else None
        except Exception as erro:
            raise RepositorioIndisponivel(
                f"{caminho} não pôde ser lido ({erro}). {DICA_RESET}"
            ) from erro
        meta = _ler_meta(self.diretorio / ARQUIVO_META) or Meta()
        # O maior id gravado vale mais que o contador: cobre o diretório sem meta.json.
        ultimo: dict[str, int] = {
            camada: max(meta.ultimo_id.get(camada, 0), _maior_id(gdf))
            for camada, gdf in self._camadas.items()
        }
        self._gravar_meta(Meta(meta.versao + 1, ultimo))

    def _ler(self, camada: Camada, colunas: list[str]) -> gpd.GeoDataFrame:
        """Lê a camada; se o arquivo não se ler, cai para a cópia `.bak` e repara o arquivo.

        Arquivo ausente é camada vazia, mesmo com a cópia ao lado: a gravação nunca deixa o
        arquivo faltando, então a falta é de propósito (apagado à mão para zerar a camada).
        """
        caminho = _arquivo(self.diretorio, camada)
        copia = arquivos.copia_de(caminho)
        if not caminho.exists():
            return camada_vazia(colunas)
        try:
            return _normalizar(_ler_arquivo(caminho), colunas)
        except Exception as erro:
            if not copia.exists():
                raise RepositorioIndisponivel(
                    f"{caminho} não pôde ser lido ({erro}) e não há a cópia {copia.name}. "
                    f"{DICA_RESET}"
                ) from erro
            motivo = erro
        try:
            gdf = _normalizar(_ler_arquivo(copia), colunas)
        except Exception as erro:
            raise RepositorioIndisponivel(
                f"{caminho} não pôde ser lido ({motivo}), nem a cópia {copia.name} ({erro}). "
                f"{DICA_RESET}"
            ) from erro
        log.error(
            "%s não pôde ser lido (%s); o cadastro foi aberto pela cópia %s, com %d registros.",
            caminho,
            motivo,
            copia.name,
            len(gdf),
        )
        guardado = caminho.with_name(f"{caminho.name}.corrompido-{_agora().replace(':', '')}")
        caminho.replace(guardado)
        log.error("O arquivo ilegível foi guardado como %s.", guardado.name)
        arquivos.copiar(copia, caminho, com_copia=False)
        return gdf

    def _posicao(self, camada: Camada, registro_id: int) -> int:
        atual = self._camadas[camada]
        achados = atual.index[atual["id"] == registro_id]
        if len(achados) == 0:
            raise NaoEncontrado(NAO_ENCONTRADO[camada].format(id=registro_id))
        return int(achados[0])

    def _registro(self, camada: Camada, registro_id: int) -> Registro:
        atual = self._camadas[camada]
        linha = atual.loc[self._posicao(camada, registro_id)]
        return {c: linha[c] for c in atual.columns}

    def _gravar_meta(self, meta: Meta) -> None:
        arquivos.substituir_texto(self.diretorio / ARQUIVO_META, meta.como_json())
        self._meta = meta

    def _gravar(self, camada: Camada, gdf: gpd.GeoDataFrame, ultimo_id: int | None = None) -> None:
        """Grava uma camada nova no disco e, só depois, a troca na memória.

        O `meta.json` vai antes, com a versão seguinte e o id reservado: se a camada falhar
        depois, sobra um id sem uso e uma versão sem mudança, nunca um id repetido.
        """
        ultimo = dict(self._meta.ultimo_id)
        if ultimo_id is not None:
            ultimo[camada] = max(ultimo.get(camada, 0), ultimo_id)
        self._gravar_meta(Meta(self._meta.versao + 1, ultimo))
        arquivos.substituir(
            _arquivo(self.diretorio, camada),
            lambda caminho: gdf.to_file(
                caminho,
                driver="GeoJSON",
                engine="pyogrio",
                layer=camada,
                COORDINATE_PRECISION=CASAS_DECIMAIS,
                RFC7946="YES",
            ),
            com_copia=True,
        )
        self._camadas[camada] = _normalizar(gdf.copy(), COLUNAS[camada])


def _com_linha(
    atual: gpd.GeoDataFrame, linha: dict[str, Any], geometria: BaseGeometry
) -> gpd.GeoDataFrame:
    nova = gpd.GeoDataFrame([linha], geometry=[geometria], crs=CRS_GEOGRAFICO)
    juntas = pd.concat([atual, nova], ignore_index=True)
    return gpd.GeoDataFrame(juntas, crs=CRS_GEOGRAFICO)
