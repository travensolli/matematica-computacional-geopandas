"""metadados.json da semente: o que o montar_semente.py grava e o que o arquivo diz."""

import importlib.util
import json
from pathlib import Path

import geopandas as gpd
import pytest

RAIZ = Path(__file__).resolve().parents[1]
SEMENTE = RAIZ / "dados" / "semente"
SCRIPT = RAIZ / "scripts" / "montar_semente.py"


@pytest.fixture
def script(tmp_path, monkeypatch):
    """O módulo do script, com os dados brutos numa pasta vazia, como nesta máquina."""
    spec = importlib.util.spec_from_file_location("montar_semente", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    monkeypatch.setattr(modulo, "BRUTOS", tmp_path)
    return modulo


@pytest.fixture(scope="module")
def camadas() -> tuple[gpd.GeoDataFrame, gpd.GeoDataFrame]:
    areas = gpd.read_file(SEMENTE / "areas.geojson")
    estabelecimentos = gpd.read_file(SEMENTE / "estabelecimentos.geojson")
    return areas, estabelecimentos


@pytest.fixture(scope="module")
def gravado() -> dict:
    return json.loads((SEMENTE / "metadados.json").read_text(encoding="utf-8"))


def test_arquivo_gravado_e_o_que_o_script_monta(script, camadas, gravado):
    assert script.metadados(*camadas) == gravado


def test_observacao_diz_onde_a_data_se_perdeu(gravado):
    # O baixar_fontes.py sempre gravou a resposta inteira da Overpass, com o osm3s: quem
    # descartava a data era o montar_semente.py, e os brutos não entram no repositório.
    observacao = gravado["semente"]["observacao"]
    assert "não foi registrada" in observacao
    assert "não são versionados" in observacao
    assert "brutos não guardaram" not in observacao


def test_grafia_da_interface(gravado):
    # A interface escreve "Intersecção: A ∩ B"; o quadro "Sobre o mapa" mostra este texto.
    assert "interseção" not in json.dumps(gravado, ensure_ascii=False)
    assert "intersecção" in gravado["referencial"]["conjuntos"]


def test_malha_do_ibge_com_a_data_dos_limites(gravado):
    ibge = gravado["camadas"][0]["origens"][0]
    assert ibge["periodo"] == "2022"
    assert "31/07/2022" in ibge["descricao"]
