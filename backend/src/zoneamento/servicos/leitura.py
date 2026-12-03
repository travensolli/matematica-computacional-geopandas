"""Casos de uso de leitura, com o que se deriva do cadastro calculado uma vez por versão.

A classificação das áreas, o teste A ⊆ U, o ponto do rótulo, as sobreposições e o resumo do
produto E × A só mudam quando o cadastro muda. `Leitura.atual()` devolve os `Derivados` da
versão em uso, e cada um deles é calculado na primeira vez que alguém o pede, para aquela
versão; a gravação seguinte troca a versão, e o cálculo é refeito no próximo pedido.

Os resultados guardados são compartilhados entre as requisições: quem os recebe não deve
alterá-los (a serialização só lê).
"""

import threading
from functools import cached_property
from typing import Any

import geopandas as gpd
from shapely.geometry.base import BaseGeometry

from zoneamento.geo import conjuntos
from zoneamento.geo.medidas import METROS_QUADRADOS_POR_KM2, area_m2
from zoneamento.geo.operacoes import operar, relacoes, resumo_produto
from zoneamento.geo.rotulos import pontos_de_rotulo
from zoneamento.geo.zoneamento import classificar_areas, consultar_ponto, sobreposicoes
from zoneamento.servicos.porta import Instantaneo, Repositorio


class Derivados:
    """O que se calcula a partir de uma versão do cadastro, cada coisa uma vez só."""

    def __init__(self, instantaneo: Instantaneo) -> None:
        self.instantaneo = instantaneo

    @property
    def versao(self) -> int:
        return self.instantaneo.versao

    @cached_property
    def universo(self) -> BaseGeometry | None:
        """U, o limite do município unido numa geometria só, ou None sem o limite."""
        municipio = self.instantaneo.municipio
        if municipio is None or municipio.empty:
            return None
        uniao: BaseGeometry = municipio.geometry.union_all()
        return uniao

    @cached_property
    def areas_classificadas(self) -> gpd.GeoDataFrame:
        """Áreas com a classificação, as medidas e o teste A ⊆ U, tudo derivado."""
        instantaneo = self.instantaneo
        classificadas = classificar_areas(instantaneo.areas, instantaneo.estabelecimentos)
        universo = self.universo
        classificadas["dentro_do_municipio"] = (
            None
            if universo is None
            else [conjuntos.subconjunto(area, universo) for area in classificadas.geometry]
        )
        return classificadas

    @cached_property
    def areas_do_mapa(self) -> gpd.GeoDataFrame:
        """As áreas classificadas e o ponto do rótulo de cada uma, o que o mapa desenha.

        O rótulo só serve a quem desenha as áreas: a consulta de ponto não o usa.
        """
        areas = self.areas_classificadas.copy()
        areas["ponto_do_rotulo"] = pontos_de_rotulo(areas)
        return areas

    @cached_property
    def sobreposicoes(self) -> gpd.GeoDataFrame:
        """A ∩ B de cada par de áreas que se sobrepõem."""
        return sobreposicoes(self.instantaneo.areas)

    @cached_property
    def produto(self) -> dict[str, Any]:
        """|E × A|, os pares com e ∈ a e uma amostra."""
        return resumo_produto(self.instantaneo.estabelecimentos, self.instantaneo.areas)

    @cached_property
    def municipio(self) -> gpd.GeoDataFrame | None:
        """O limite do município com a área medida no elipsoide, ou None sem o limite."""
        camada = self.instantaneo.municipio
        if camada is None or camada.empty:
            return None
        medido = camada.copy()
        area = area_m2(medido)
        medido["area_m2"] = area.round(1)
        medido["area_km2"] = (area / METROS_QUADRADOS_POR_KM2).round(1)
        return medido


class Leitura:
    """Os casos de uso de leitura sobre um repositório, com os derivados da versão em uso."""

    def __init__(self, repo: Repositorio) -> None:
        self._repo = repo
        self._trava = threading.Lock()
        self._derivados: Derivados | None = None

    def versao(self) -> int:
        """A versão do cadastro em uso, sem copiar as camadas."""
        return self._repo.versao()

    def atual(self) -> Derivados:
        """Os derivados da versão em uso; o instantâneo só é copiado quando a versão muda."""
        versao = self._repo.versao()
        with self._trava:
            if self._derivados is None or self._derivados.versao != versao:
                self._derivados = Derivados(self._repo.instantaneo())
            return self._derivados

    def consultar(self, lat: float, lng: float) -> dict[str, Any]:
        """Classes do ponto e as áreas que o contêm."""
        return consultar_ponto(self.atual().areas_classificadas, lat, lng)

    def operar(self, id_a: int, id_b: int, operacao: str) -> dict[str, Any]:
        """A operação de conjuntos entre as áreas A e B, medida."""
        instantaneo = self.atual().instantaneo
        return operar(instantaneo.areas, instantaneo.estabelecimentos, id_a, id_b, operacao)

    def relacoes(self, id_a: int, id_b: int) -> dict[str, Any]:
        """Igualdade, inclusão e disjunção entre as áreas A e B."""
        return relacoes(self.atual().instantaneo.areas, id_a, id_b)
