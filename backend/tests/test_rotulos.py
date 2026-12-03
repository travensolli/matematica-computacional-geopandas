"""Ponto do rótulo: o polo de inacessibilidade da parte visível de cada área."""

import json
import math
from pathlib import Path

import geopandas as gpd
import pytest
from pyproj import Geod
from shapely.geometry import Point, box, shape
from shapely.ops import polylabel

from zoneamento.geo.crs import CRS_GEOGRAFICO
from zoneamento.geo.rotulos import TOLERANCIA_GRAUS, pontos_de_rotulo

SEMENTE = Path(__file__).resolve().parents[1] / "dados" / "semente"
ANINHADAS = ["Raio de 1 km da Fatec", "Entorno da Fatec Jacareí", "Parque da Cidade"]
ELIPSOIDE = Geod(ellps="WGS84")


def _distancia_m(p, q) -> float:
    return ELIPSOIDE.inv(p[0], p[1], q[0], q[1])[2]


@pytest.fixture(scope="module")
def areas_semente() -> gpd.GeoDataFrame:
    areas = gpd.read_file(SEMENTE / "areas.geojson")
    areas["ponto"] = pontos_de_rotulo(areas)
    return areas


def _quadrado(lng: float, lat: float, lado_graus: float = 0.01) -> tuple[float, ...]:
    """Caixa quadrada em metros, centrada em (lng, lat): a longitude se alarga por 1/cos φ."""
    meia_lng = lado_graus / 2 / math.cos(math.radians(lat))
    meia_lat = lado_graus / 2
    return (lng - meia_lng, lat - meia_lat, lng + meia_lng, lat + meia_lat)


def _quadrados(*caixas) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame(
        {"id": list(range(1, len(caixas) + 1))},
        geometry=[box(*c) for c in caixas],
        crs=CRS_GEOGRAFICO,
    )


def test_areas_aninhadas_da_semente_tem_rotulos_afastados(areas_semente):
    por_nome = dict(zip(areas_semente["nome"], areas_semente["ponto"], strict=True))
    raio, entorno, parque = (por_nome[nome] for nome in ANINHADAS)
    assert _distancia_m(raio, entorno) > 500
    assert _distancia_m(raio, parque) > 500
    assert _distancia_m(entorno, parque) > 500


def test_ponto_cai_na_parte_visivel(areas_semente):
    geometrias = dict(zip(areas_semente["nome"], areas_semente.geometry, strict=True))
    pontos = dict(zip(areas_semente["nome"], areas_semente["ponto"], strict=True))
    raio, entorno, parque = ANINHADAS
    # O rótulo do Raio fica fora do Entorno, e o do Entorno fica fora do Parque.
    assert geometrias[raio].contains(Point(pontos[raio]))
    assert not geometrias[entorno].contains(Point(pontos[raio]))
    assert geometrias[entorno].contains(Point(pontos[entorno]))
    assert not geometrias[parque].contains(Point(pontos[entorno]))
    for nome, ponto in pontos.items():
        assert geometrias[nome].contains(Point(ponto))


def test_sem_areas_menores_e_o_polylabel_da_area():
    # Quadrados disjuntos: cada rótulo é o centro do próprio quadrado.
    areas = _quadrados(_quadrado(-45.995, -23.295), _quadrado(-45.975, -23.295))
    pontos = pontos_de_rotulo(areas)
    assert pontos.iloc[0] == pytest.approx([-45.995, -23.295], abs=2 * TOLERANCIA_GRAUS)
    assert pontos.iloc[1] == pytest.approx([-45.975, -23.295], abs=2 * TOLERANCIA_GRAUS)


def test_area_sem_vizinhas_na_semente_e_o_polylabel(areas_semente):
    parque = areas_semente[areas_semente["nome"] == "Parque da Cidade"].iloc[0]
    esperado = polylabel(parque.geometry, tolerance=TOLERANCIA_GRAUS)
    # O polylabel em graus e o em graus escalados por cos φ diferem em poucos metros.
    assert _distancia_m(parque["ponto"], (esperado.x, esperado.y)) < 40


def test_maior_parte_quando_a_menor_corta_a_area_em_duas():
    # Uma faixa estreita corta o quadrado grande em duas partes, a da esquerda maior.
    grande = (-46.0, -23.30, -45.99, -23.29)
    faixa = (-45.993, -23.31, -45.992, -23.28)
    pontos = pontos_de_rotulo(_quadrados(grande, faixa))
    lng, _ = pontos.iloc[0]
    assert lng < -45.993


def test_area_toda_coberta_usa_a_area_inteira():
    # Duas áreas iguais: a de id maior é desenhada por cima e cobre a outra inteira.
    caixa = _quadrado(-45.995, -23.295)
    pontos = pontos_de_rotulo(_quadrados(caixa, caixa))
    assert pontos.iloc[0] == pytest.approx([-45.995, -23.295], abs=2 * TOLERANCIA_GRAUS)
    assert pontos.iloc[1] == pontos.iloc[0]


def test_camada_vazia():
    vazia = gpd.GeoDataFrame({"id": []}, geometry=[], crs=CRS_GEOGRAFICO)
    assert pontos_de_rotulo(vazia).empty


def test_api_entrega_o_ponto_e_nao_o_grava(cliente, app):
    areas = cliente.get("/api/areas").get_json()["features"]
    for area in areas:
        lng, lat = area["properties"]["ponto_do_rotulo"]
        assert isinstance(lng, float)
        assert isinstance(lat, float)
    nova = {
        "type": "Polygon",
        "coordinates": [
            [
                [-45.99, -23.34],
                [-45.98, -23.34],
                [-45.98, -23.33],
                [-45.99, -23.33],
                [-45.99, -23.34],
            ]
        ],
    }
    criada = cliente.post("/api/areas", json={"nome": "Nova", "geometry": nova}).get_json()
    assert shape(nova).contains(Point(criada["properties"]["ponto_do_rotulo"]))
    editada = cliente.patch("/api/areas/1", json={"nome": "Centro"}).get_json()
    assert len(editada["properties"]["ponto_do_rotulo"]) == 2

    gravado = json.loads(
        (app.extensions["repositorio"].diretorio / "areas.geojson").read_text("utf-8")
    )
    for feature in gravado["features"]:
        assert "ponto_do_rotulo" not in feature["properties"]
        assert "area_m2" not in feature["properties"]


def test_area_medida_uma_vez_por_geometria(monkeypatch):
    # Área e perímetro saem da mesma chamada ao elipsoide, e o rótulo usa a área já medida.
    from zoneamento.geo import medidas
    from zoneamento.geo.zoneamento import classificar_areas

    chamadas = []
    original = medidas.area_e_perimetro

    def contar(geometria):
        chamadas.append(geometria)
        return original(geometria)

    monkeypatch.setattr(medidas, "area_e_perimetro", contar)
    areas = gpd.read_file(SEMENTE / "areas.geojson")
    estabelecimentos = gpd.read_file(SEMENTE / "estabelecimentos.geojson")
    classificadas = classificar_areas(areas, estabelecimentos)
    pontos = pontos_de_rotulo(classificadas)
    assert len(chamadas) == len(areas)
    assert pontos.tolist() == pontos_de_rotulo(areas).tolist()


def test_consulta_de_ponto_nao_calcula_rotulos(cliente, monkeypatch):
    def falhar(*_, **__):
        raise AssertionError("a consulta de ponto não usa o rótulo")

    monkeypatch.setattr("zoneamento.geo.rotulos.polylabel", falhar)
    r = cliente.get("/api/consulta", query_string={"lat": -23.3, "lng": -45.97})
    assert r.status_code == 200
    assert cliente.get("/api/areas").status_code == 500
