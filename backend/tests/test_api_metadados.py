"""GET /api/metadados: fonte, data, escala e licença das camadas, lidas da semente."""

import json
import shutil
from pathlib import Path

import geopandas as gpd
import pydantic
import pytest

from zoneamento import create_app
from zoneamento.api.metadados import ARQUIVO, Metadados, ler_metadados
from zoneamento.config import Config
from zoneamento.geo.medidas import area_m2

SEMENTE = Path(__file__).resolve().parents[1] / "dados" / "semente"


def test_sem_arquivo_responde_vazio(cliente):
    # A semente sintética dos testes não tem metadados.json.
    r = cliente.get("/api/metadados")
    assert r.status_code == 200
    assert r.get_json() == {"semente": None, "referencial": None, "camadas": []}


def test_sem_semente_responde_vazio(tmp_path):
    cliente = create_app(Config(tmp_path / "dados", None)).test_client()
    assert cliente.get("/api/metadados").get_json()["camadas"] == []


def test_le_da_semente_uma_vez_e_nunca_dos_dados(tmp_path, semente):
    shutil.copyfile(SEMENTE / ARQUIVO, semente / ARQUIVO)
    dados = tmp_path / "dados"
    dados.mkdir()
    (dados / ARQUIVO).write_text('{"camadas": "do cadastro em uso"}', encoding="utf-8")
    cliente = create_app(Config(dados, semente)).test_client()
    (semente / ARQUIVO).write_text("{}", encoding="utf-8")

    r = cliente.get("/api/metadados").get_json()
    assert r["semente"]["montada_em"] == "2026-11-24"
    assert [c["camada"] for c in r["camadas"]] == ["municipio", "estabelecimentos", "areas"]
    municipio = r["camadas"][0]
    assert municipio["origens"][0]["escala"] == "1:250.000"
    assert "aproximado" in municipio["aviso"]


def test_arquivo_invalido_falha_ao_criar_a_aplicacao(tmp_path, semente):
    (semente / ARQUIVO).write_text('{"camadas": [], "versao": 2}', encoding="utf-8")
    with pytest.raises(pydantic.ValidationError):
        create_app(Config(tmp_path / "dados", semente))


def test_metadados_da_semente_conferem_com_as_camadas():
    metadados = ler_metadados(SEMENTE)
    assert metadados.semente is not None
    assert metadados.referencial is not None
    assert "elipsoide" in metadados.referencial.medidas
    # Sem a data da extração do OpenStreetMap, a semente diz isso.
    assert "não foi registrada" in (metadados.semente.observacao or "")

    camadas = {c.camada: c for c in metadados.camadas}
    estabelecimentos = gpd.read_file(SEMENTE / "estabelecimentos.geojson")
    declarados = {o.fonte: o.quantidade for o in camadas["estabelecimentos"].origens}
    assert declarados == estabelecimentos["fonte"].value_counts().to_dict()
    areas = gpd.read_file(SEMENTE / "areas.geojson")
    assert sum(o.quantidade or 0 for o in camadas["areas"].origens) == len(areas)

    ibge = camadas["municipio"].origens[0]
    municipio = gpd.read_file(SEMENTE / "municipio.geojson")
    assert ibge.area_oficial_km2 is not None
    assert area_m2(municipio).iloc[0] / 1e6 == pytest.approx(ibge.area_oficial_km2, rel=1e-4)


def test_esquema_recusa_campos_desconhecidos():
    texto = (SEMENTE / ARQUIVO).read_text(encoding="utf-8")
    dados = json.loads(texto)
    dados["camadas"][0]["origens"][0]["cor"] = "azul"
    with pytest.raises(pydantic.ValidationError):
        Metadados.model_validate(dados)
