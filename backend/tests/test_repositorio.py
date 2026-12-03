"""O repositório GeoPandas: persistência, ids, semente, trava, gravação durável e lixeira."""

import json
import logging
import os
import subprocess
import sys
import textwrap
import threading
from pathlib import Path

import geopandas as gpd
import pytest
from shapely.geometry import Point, box

from zoneamento.dominio.erros import Conflito, NaoEncontrado
from zoneamento.repositorio import arquivos, camadas
from zoneamento.repositorio.camadas import RepositorioGeo
from zoneamento.servicos.porta import RepositorioIndisponivel

QUADRADO = box(-45.97, -23.31, -45.96, -23.30)
PONTO = Point(-45.9, -23.3)


def _local(repo: RepositorioGeo, nome: str) -> dict:
    return repo.inserir("estabelecimentos", {"nome": nome, "tipo": "escola"}, PONTO)


def _meta(diretorio: Path) -> dict:
    return json.loads((diretorio / "meta.json").read_text(encoding="utf-8"))


# ---- leitura e gravação --------------------------------------------------------------------------


def test_comeca_vazio_sem_semente(tmp_path):
    repo = RepositorioGeo(tmp_path / "dados")
    assert repo.areas().empty
    assert list(repo.areas().columns) == ["id", "nome", "fonte", "criado_em", "geometry"]
    assert repo.estabelecimentos().empty
    assert repo.municipio() is None


def test_copia_a_semente_e_numera_os_registros(tmp_path, semente):
    repo = RepositorioGeo(tmp_path / "dados", semente)
    assert repo.areas()["id"].tolist() == [1, 2, 3, 4]
    assert repo.estabelecimentos()["id"].tolist() == list(range(1, 10))
    assert repo.municipio()["codarea"].tolist() == ["3524402"]
    assert (tmp_path / "dados" / "areas.geojson").exists()


def test_insercao_persiste_e_volta_igual(tmp_path):
    with RepositorioGeo(tmp_path) as repo:
        registro = repo.inserir("areas", {"nome": "Jardim Santa Maria"}, QUADRADO)
    assert registro["id"] == 1

    with RepositorioGeo(tmp_path) as relido:
        areas = relido.areas()
    assert areas["nome"].tolist() == ["Jardim Santa Maria"]
    assert areas.geometry.iloc[0].equals(QUADRADO)
    assert areas["criado_em"].iloc[0] == registro["criado_em"]


def test_atualizar_e_remover(tmp_path):
    with RepositorioGeo(tmp_path) as repo:
        repo.inserir("areas", {"nome": "antiga"}, QUADRADO)
        maior = box(-45.98, -23.32, -45.95, -23.29)
        atualizado = repo.atualizar("areas", 1, {"nome": "nova"}, maior)
        assert atualizado["nome"] == "nova"
    with RepositorioGeo(tmp_path) as repo:
        assert repo.areas().geometry.iloc[0].equals(maior)
        repo.remover("areas", 1)
    with RepositorioGeo(tmp_path) as repo:
        assert repo.areas().empty


@pytest.mark.parametrize("acao", ["obter", "atualizar", "remover"])
def test_registro_inexistente(tmp_path, acao):
    repo = RepositorioGeo(tmp_path)
    chamadas = {
        "obter": lambda: repo.obter("areas", 7),
        "atualizar": lambda: repo.atualizar("areas", 7, {"nome": "x"}),
        "remover": lambda: repo.remover("areas", 7),
    }
    with pytest.raises(NaoEncontrado):
        chamadas[acao]()


@pytest.mark.parametrize(
    ("camada", "mensagem"),
    [("areas", "Área 7 não encontrada."), ("estabelecimentos", "Local 7 não encontrado.")],
)
def test_registro_inexistente_com_o_nome_da_interface(tmp_path, camada, mensagem):
    # A mensagem chega ao diálogo de exclusão: diz "local", não o nome da camada.
    with pytest.raises(NaoEncontrado) as erro:
        RepositorioGeo(tmp_path).remover(camada, 7)
    assert str(erro.value) == mensagem


def test_gravacao_atomica_e_com_sete_casas(tmp_path):
    repo = RepositorioGeo(tmp_path)
    repo.inserir("estabelecimentos", {"nome": "x", "tipo": "escola"}, Point(-45.96692111, -23.2952))
    # Nenhum temporário fica para trás; ainda não há versão anterior para o .bak.
    assert sorted(p.name for p in tmp_path.iterdir()) == [
        ".trava",
        "estabelecimentos.geojson",
        "meta.json",
    ]
    conteudo = json.loads((tmp_path / "estabelecimentos.geojson").read_text(encoding="utf-8"))
    assert conteudo["features"][0]["geometry"]["coordinates"] == [-45.9669211, -23.2952]


def test_leituras_devolvem_copias(tmp_path):
    repo = RepositorioGeo(tmp_path)
    repo.inserir("areas", {"nome": "a"}, QUADRADO)
    copia = repo.areas()
    copia.loc[0, "nome"] = "alterado por fora"
    assert repo.areas()["nome"].iloc[0] == "a"


def test_insercoes_concorrentes_tem_ids_unicos(tmp_path):
    repo = RepositorioGeo(tmp_path)

    def inserir(i):
        repo.inserir(
            "estabelecimentos", {"nome": f"e{i}", "tipo": "residencia"}, Point(-45.9, -23.3)
        )

    threads = [threading.Thread(target=inserir, args=(i,)) for i in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    repo.fechar()
    with RepositorioGeo(tmp_path) as relido:
        ids = relido.estabelecimentos()["id"].tolist()
    assert sorted(ids) == list(range(1, 21))


def test_voltar_a_semente(tmp_path, semente):
    repo = RepositorioGeo(tmp_path / "dados", semente)
    repo.remover("areas", 1)
    assert repo.inserir("areas", {"nome": "extra"}, QUADRADO)["id"] == 5
    repo.voltar_a_semente()
    assert repo.areas()["id"].tolist() == [1, 2, 3, 4]
    # O contador não volta com a semente: o 5 já foi dado.
    assert repo.inserir("areas", {"nome": "outra"}, QUADRADO)["id"] == 6
    with pytest.raises(RuntimeError):
        RepositorioGeo(tmp_path / "sem-semente").voltar_a_semente()


def test_nao_sobrescreve_dados_existentes_com_a_semente(tmp_path, semente):
    with RepositorioGeo(tmp_path / "dados", semente) as repo:
        repo.remover("areas", 1)
    with RepositorioGeo(tmp_path / "dados", semente) as repo:
        assert repo.areas()["id"].tolist() == [2, 3, 4]


# ---- 6.1.2: instantâneo e versão -----------------------------------------------------------------


def test_versao_cresce_a_cada_gravacao_e_sobrevive_ao_reinicio(tmp_path):
    with RepositorioGeo(tmp_path) as repo:
        inicial = repo.versao()
        _local(repo, "a")
        assert repo.versao() == inicial + 1
        repo.remover("estabelecimentos", 1)
        assert repo.versao() == inicial + 2
        assert repo.resumo().versao == repo.instantaneo().versao == inicial + 2
    with RepositorioGeo(tmp_path) as repo:
        assert repo.versao() > inicial + 2


def test_instantaneo_le_camadas_e_versao_juntas(tmp_path):
    """Com uma thread gravando, cada instantâneo tem as linhas que a sua versão diz ter."""
    repo = RepositorioGeo(tmp_path)
    base = repo.versao()
    parar = threading.Event()

    def gravar():
        i = 0
        while not parar.is_set() and i < 25:
            _local(repo, f"e{i}")
            i += 1

    escritor = threading.Thread(target=gravar)
    escritor.start()
    try:
        vistos = []
        while escritor.is_alive():
            instantaneo = repo.instantaneo()
            vistos.append((instantaneo.versao - base, len(instantaneo.estabelecimentos)))
    finally:
        parar.set()
        escritor.join()
    assert vistos
    assert all(versoes == linhas for versoes, linhas in vistos)


def test_resumo_nao_copia_as_camadas(tmp_path, semente, monkeypatch):
    repo = RepositorioGeo(tmp_path / "dados", semente).abrir()

    def copiar(*_):
        raise AssertionError("o resumo copiou uma camada")

    monkeypatch.setattr(gpd.GeoDataFrame, "copy", copiar)
    resumo = repo.resumo()
    assert (resumo.areas, resumo.estabelecimentos, resumo.municipio) == (4, 9, True)


# ---- 6.1.3: gravação durável e .bak --------------------------------------------------------------


def test_gravacao_interrompida_deixa_o_arquivo_e_a_memoria_como_estavam(tmp_path, monkeypatch):
    repo = RepositorioGeo(tmp_path)
    _local(repo, "a")
    antes = (tmp_path / "estabelecimentos.geojson").read_bytes()
    substituir_de_verdade = os.replace

    def falhar_na_camada(origem, destino):
        if Path(destino).name == "estabelecimentos.geojson":
            raise OSError("disco cheio")
        substituir_de_verdade(origem, destino)

    monkeypatch.setattr(arquivos.os, "replace", falhar_na_camada)
    with pytest.raises(OSError, match="disco cheio"):
        _local(repo, "b")
    monkeypatch.undo()

    assert (tmp_path / "estabelecimentos.geojson").read_bytes() == antes
    assert repo.estabelecimentos()["nome"].tolist() == ["a"]
    assert not list(tmp_path.glob("*.tmp"))
    # O id reservado antes da falha não volta: o próximo é o 3.
    assert _local(repo, "c")["id"] == 3


def test_cada_gravacao_guarda_a_versao_anterior_no_bak(tmp_path):
    repo = RepositorioGeo(tmp_path)
    _local(repo, "a")
    _local(repo, "b")
    copia = gpd.read_file(tmp_path / "estabelecimentos.geojson.bak")
    assert copia["nome"].tolist() == ["a"]


def test_arquivo_corrompido_na_abertura_cai_para_o_bak(tmp_path, caplog):
    with RepositorioGeo(tmp_path) as repo:
        _local(repo, "a")
        _local(repo, "b")
    arquivo = tmp_path / "estabelecimentos.geojson"
    arquivo.write_text('{"type": "FeatureCollection", "features": [', encoding="utf-8")

    with caplog.at_level(logging.ERROR), RepositorioGeo(tmp_path) as repo:
        assert repo.estabelecimentos()["nome"].tolist() == ["a"]
        # O contador continua de onde estava: o id 2, perdido com o arquivo, não volta.
        assert _local(repo, "c")["id"] == 3
    assert "cópia estabelecimentos.geojson.bak" in caplog.text
    assert len(list(tmp_path.glob("estabelecimentos.geojson.corrompido-*"))) == 1
    assert gpd.read_file(arquivo)["nome"].tolist() == ["a", "c"]


def test_arquivo_corrompido_sem_bak_falha_com_mensagem(tmp_path):
    (tmp_path / "areas.geojson").write_text("não é JSON", encoding="utf-8")
    with pytest.raises(RepositorioIndisponivel, match=r"não há a cópia areas\.geojson\.bak"):
        RepositorioGeo(tmp_path).abrir()
    # A mensagem diz como sair: voltar à semente, com o servidor parado.
    with pytest.raises(RepositorioIndisponivel, match=r"pare o servidor e rode .*semear --reset"):
        RepositorioGeo(tmp_path).abrir()


@pytest.mark.parametrize("com_bak_ilegivel", [False, True])
def test_voltar_a_semente_recupera_um_cadastro_ilegivel(tmp_path, semente, com_bak_ilegivel):
    dados = tmp_path / "dados"
    with RepositorioGeo(dados, semente) as repo:
        repo.remover("areas", 1)
    # O volume de antes desta versão não tem .bak; ou o arquivo e a cópia se perderam juntos.
    for copia in dados.glob("*.bak"):
        copia.unlink()
    (dados / "areas.geojson").write_text("{", encoding="utf-8")
    if com_bak_ilegivel:
        (dados / "areas.geojson.bak").write_text("{", encoding="utf-8")
    with pytest.raises(RepositorioIndisponivel):
        RepositorioGeo(dados, semente).abrir()

    repo = RepositorioGeo(dados, semente)
    repo.voltar_a_semente()
    assert repo.areas()["id"].tolist() == [1, 2, 3, 4]
    # O contador vem do meta.json, que sobreviveu: o id 5 é o primeiro nunca dado.
    assert repo.inserir("areas", {"nome": "nova"}, QUADRADO)["id"] == 5
    repo.fechar()
    with RepositorioGeo(dados, semente) as relido:
        assert len(relido.areas()) == 5


def test_voltar_a_semente_que_falha_solta_a_trava(tmp_path, semente):
    dados = tmp_path / "dados"
    with RepositorioGeo(dados, semente):
        pass
    municipio = semente / "municipio.geojson"
    original = municipio.read_bytes()
    municipio.write_text("{", encoding="utf-8")
    with pytest.raises(RepositorioIndisponivel, match=r"municipio\.geojson"):
        RepositorioGeo(dados, semente).voltar_a_semente()
    # Consertada a semente, outro repositório consegue a trava na hora e termina o reset.
    municipio.write_bytes(original)
    outro = RepositorioGeo(dados, semente, espera_trava=0)
    outro.voltar_a_semente()
    assert outro.municipio() is not None
    outro.fechar()


def test_camada_que_a_semente_nao_tem_fica_vazia_depois_do_reset(tmp_path, semente):
    so_areas = tmp_path / "so-areas"
    so_areas.mkdir()
    (so_areas / "areas.geojson").write_bytes((semente / "areas.geojson").read_bytes())
    repo = RepositorioGeo(tmp_path / "dados", so_areas)
    _local(repo, "a")
    _local(repo, "b")
    repo.voltar_a_semente()
    assert repo.estabelecimentos().empty
    assert not (tmp_path / "dados" / "estabelecimentos.geojson.bak").exists()
    repo.fechar()
    with RepositorioGeo(tmp_path / "dados", so_areas) as relido:
        assert relido.estabelecimentos().empty


def test_arquivo_apagado_a_mao_e_camada_vazia_mesmo_com_o_bak(tmp_path):
    with RepositorioGeo(tmp_path) as repo:
        _local(repo, "a")
        _local(repo, "b")
    (tmp_path / "estabelecimentos.geojson").unlink()
    assert (tmp_path / "estabelecimentos.geojson.bak").exists()
    with RepositorioGeo(tmp_path) as repo:
        assert repo.estabelecimentos().empty
        # Zerar a camada não devolve ids: o contador continua no meta.json.
        assert _local(repo, "c")["id"] == 3


# ---- 6.1.4: um processo de cada vez --------------------------------------------------------------


def test_segundo_repositorio_no_mesmo_diretorio_e_recusado(tmp_path):
    primeiro = RepositorioGeo(tmp_path).abrir()
    with pytest.raises(RepositorioIndisponivel, match="Pare o servidor"):
        RepositorioGeo(tmp_path, espera_trava=0).abrir()
    primeiro.fechar()
    with RepositorioGeo(tmp_path, espera_trava=0) as segundo:
        assert segundo.areas().empty


def test_criar_o_repositorio_nao_trava(tmp_path):
    # O vigia do recarregamento do Flask cria a aplicação e nunca a usa.
    RepositorioGeo(tmp_path)
    with RepositorioGeo(tmp_path, espera_trava=0) as repo:
        assert repo.areas().empty


SEGURAR = textwrap.dedent(
    """
    import sys
    from zoneamento.repositorio.camadas import RepositorioGeo
    repo = RepositorioGeo(sys.argv[1]).abrir()
    print("aberto", flush=True)
    sys.stdin.read()
    """
)


def test_trava_entre_processos_e_solta_quando_o_processo_morre(tmp_path):
    with subprocess.Popen(
        [sys.executable, "-c", SEGURAR, str(tmp_path)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    ) as outro:
        try:
            assert outro.stdout is not None
            assert outro.stdout.readline().strip() == "aberto"
            with pytest.raises(RepositorioIndisponivel, match="outro processo"):
                RepositorioGeo(tmp_path, espera_trava=0).abrir()
        finally:
            outro.kill()
    # Morto à força, o processo não deixa trava velha.
    with RepositorioGeo(tmp_path, espera_trava=2) as repo:
        assert repo.areas().empty


# ---- 6.1.5: ids que não se repetem ---------------------------------------------------------------


def test_excluir_o_maior_id_nao_o_libera(tmp_path):
    with RepositorioGeo(tmp_path) as repo:
        for nome in ["a", "b", "c"]:
            _local(repo, nome)
        repo.remover("estabelecimentos", 3)
        assert _local(repo, "d")["id"] == 4
        repo.remover("estabelecimentos", 4)
    with RepositorioGeo(tmp_path) as repo:
        assert _local(repo, "e")["id"] == 5
        assert repo.estabelecimentos()["id"].tolist() == [1, 2, 5]
    assert _meta(tmp_path)["ultimo_id"] == {"areas": 0, "estabelecimentos": 5}


def test_diretorio_de_antes_do_meta_json(tmp_path, semente):
    """O volume do Docker de antes desta versão: camadas com ids e nenhum meta.json."""
    for arquivo in semente.iterdir():
        (tmp_path / arquivo.name).write_bytes(arquivo.read_bytes())
    areas = gpd.read_file(tmp_path / "areas.geojson")
    areas.insert(0, "id", [2, 5, 7, 11])
    areas.to_file(tmp_path / "areas.geojson", driver="GeoJSON")

    with RepositorioGeo(tmp_path, semente) as repo:
        assert repo.areas()["id"].tolist() == [2, 5, 7, 11]
        assert _meta(tmp_path)["ultimo_id"] == {"areas": 11, "estabelecimentos": 9}
        assert repo.inserir("areas", {"nome": "nova"}, QUADRADO)["id"] == 12
    assert _meta(tmp_path)["esquema"] == camadas.ESQUEMA_META


def test_meta_json_ilegivel_e_refeito_pelas_camadas(tmp_path, caplog):
    with RepositorioGeo(tmp_path) as repo:
        _local(repo, "a")
    (tmp_path / "meta.json").write_text("{", encoding="utf-8")
    with caplog.at_level(logging.WARNING), RepositorioGeo(tmp_path) as repo:
        assert _local(repo, "b")["id"] == 2
    assert "meta.json ilegível" in caplog.text


def test_meta_json_de_versao_mais_nova_recusa_abrir(tmp_path):
    (tmp_path / "meta.json").write_text(
        json.dumps({"esquema": 99, "versao": 1, "ultimo_id": {}}), encoding="utf-8"
    )
    with pytest.raises(RepositorioIndisponivel, match="esquema 99"):
        RepositorioGeo(tmp_path).abrir()


# ---- 4.2.4: lixeira ------------------------------------------------------------------------------


def test_restaurar_devolve_o_registro_com_o_mesmo_id(tmp_path, semente):
    repo = RepositorioGeo(tmp_path / "dados", semente)
    original = repo.obter("areas", 2)
    repo.remover("areas", 2)
    assert repo.na_lixeira("areas", 2)["nome"] == original["nome"]

    restaurado = repo.restaurar("areas", 2)
    assert restaurado["id"] == 2
    assert restaurado["criado_em"] == original["criado_em"]
    assert restaurado["geometry"].equals(original["geometry"])
    # Volta ao seu lugar na ordem dos ids, e também no disco.
    assert repo.areas()["id"].tolist() == [1, 2, 3, 4]
    assert gpd.read_file(tmp_path / "dados" / "areas.geojson")["id"].tolist() == [1, 2, 3, 4]
    with pytest.raises(NaoEncontrado, match=r"Área 2 não está na lixeira."):
        repo.restaurar("areas", 2)


@pytest.mark.parametrize(
    ("camada", "mensagem"),
    [
        ("areas", "Área 3 não está na lixeira."),
        ("estabelecimentos", "Local 3 não está na lixeira."),
    ],
)
def test_restaurar_o_que_nao_foi_excluido(tmp_path, camada, mensagem):
    with pytest.raises(NaoEncontrado) as erro:
        RepositorioGeo(tmp_path).restaurar(camada, 3)
    assert str(erro.value) == mensagem


def test_restaurar_um_id_que_voltou_a_existir_e_conflito(tmp_path, semente):
    repo = RepositorioGeo(tmp_path / "dados", semente)
    registro = repo.obter("areas", 1)
    repo.remover("areas", 1)
    # Só um caminho devolve um id ao cadastro: a lixeira guardada de outro jeito.
    repo.restaurar("areas", 1)
    repo._lixeira["areas"][1] = registro
    with pytest.raises(Conflito, match="já existe"):
        repo.restaurar("areas", 1)


def test_a_lixeira_some_ao_voltar_a_semente_e_ao_fechar(tmp_path, semente):
    repo = RepositorioGeo(tmp_path / "dados", semente)
    repo.remover("areas", 1)
    repo.voltar_a_semente()
    with pytest.raises(NaoEncontrado):
        repo.na_lixeira("areas", 1)
    repo.remover("estabelecimentos", 1)
    repo.fechar()
    with pytest.raises(NaoEncontrado):
        repo.na_lixeira("estabelecimentos", 1)


def test_a_lixeira_guarda_so_os_mais_recentes(tmp_path, monkeypatch):
    monkeypatch.setattr(camadas, "TAMANHO_LIXEIRA", 2)
    repo = RepositorioGeo(tmp_path)
    for nome in ["a", "b", "c"]:
        _local(repo, nome)
    for registro_id in (1, 2, 3):
        repo.remover("estabelecimentos", registro_id)
    with pytest.raises(NaoEncontrado):
        repo.na_lixeira("estabelecimentos", 1)
    assert repo.na_lixeira("estabelecimentos", 3)["nome"] == "c"
