"""Fixtures compartilhadas pelos testes do backend."""

import math
import shutil
from pathlib import Path

import geopandas as gpd
import pytest
from shapely.geometry import Point, box

from zoneamento.geo.crs import CRS_METRICO

# Quadrados 2 m × 2 m num sistema métrico, perto das coordenadas UTM de Jacareí. Como A e B se
# sobrepõem numa faixa de 1 m × 2 m, as áreas esperadas são exatas: |A| = |B| = 4, |A ∩ B| = 2,
# |A ∪ B| = 6, |A − B| = 2 e |A Δ B| = 4.
X0, Y0 = 400_000.0, 7_420_000.0


@pytest.fixture
def quadrado_a() -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame(
        {"id": [1], "nome": ["A"]}, geometry=[box(X0, Y0, X0 + 2, Y0 + 2)], crs=CRS_METRICO
    )


@pytest.fixture
def quadrado_b() -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame(
        {"id": [2], "nome": ["B"]}, geometry=[box(X0 + 1, Y0, X0 + 3, Y0 + 2)], crs=CRS_METRICO
    )


@pytest.fixture
def areas_ab(quadrado_a, quadrado_b) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame(
        {"id": [1, 2], "nome": ["A", "B"]},
        geometry=[quadrado_a.geometry.iloc[0], quadrado_b.geometry.iloc[0]],
        crs=CRS_METRICO,
    )


@pytest.fixture
def pontos() -> gpd.GeoDataFrame:
    """p1 só em A, p2 em A ∩ B, p3 só em B, p4 fora de tudo e p5 sobre a borda de A."""
    return gpd.GeoDataFrame(
        {"id": [1, 2, 3, 4, 5], "nome": ["p1", "p2", "p3", "p4", "p5"]},
        geometry=[
            Point(X0 + 0.5, Y0 + 1),
            Point(X0 + 1.5, Y0 + 1),
            Point(X0 + 2.5, Y0 + 1),
            Point(X0 + 9, Y0 + 9),
            Point(X0, Y0 + 1),
        ],
        crs=CRS_METRICO,
    )


@pytest.fixture
def poligono_regular():
    """Fábrica de polígonos GeoJSON regulares em Jacareí, com as coordenadas em precisão dupla."""

    def fazer(vertices: int, centro=(-45.97, -23.30), raio=0.01) -> dict:
        x0, y0 = centro
        angulos = (2 * math.pi * k / vertices for k in range(vertices))
        anel = [[x0 + raio * math.cos(a), y0 + raio * math.sin(a)] for a in angulos]
        return {"type": "Polygon", "coordinates": [[*anel, anel[0]]]}

    return fazer


FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def areas_sinteticas() -> gpd.GeoDataFrame:
    """A (núcleo central), B (faixa industrial), C (bairro residencial) e D (corredor misto)."""
    areas = gpd.read_file(FIXTURES / "areas_sinteticas.geojson")
    areas.insert(0, "id", range(1, len(areas) + 1))
    return areas


@pytest.fixture
def estabelecimentos_sinteticos() -> gpd.GeoDataFrame:
    estabelecimentos = gpd.read_file(FIXTURES / "estabelecimentos_sinteticos.geojson")
    estabelecimentos.insert(0, "id", range(1, len(estabelecimentos) + 1))
    return estabelecimentos


@pytest.fixture
def semente(tmp_path) -> Path:
    """Diretório de semente com o exemplo sintético, sem ids, e um município que o envolve."""
    pasta = tmp_path / "semente"
    pasta.mkdir()
    shutil.copyfile(FIXTURES / "areas_sinteticas.geojson", pasta / "areas.geojson")
    shutil.copyfile(
        FIXTURES / "estabelecimentos_sinteticos.geojson", pasta / "estabelecimentos.geojson"
    )
    municipio = gpd.GeoDataFrame(
        {"codarea": ["3524402"]}, geometry=[box(-46.0, -23.35, -45.9, -23.28)], crs="EPSG:4326"
    )
    municipio.to_file(pasta / "municipio.geojson", driver="GeoJSON")
    return pasta


@pytest.fixture
def app(tmp_path, semente):
    """Aplicação Flask com o cadastro num diretório temporário, iniciado pela semente."""
    from zoneamento import create_app
    from zoneamento.config import Config

    return create_app(Config(tmp_path / "dados", semente))


@pytest.fixture
def cliente(app):
    return app.test_client()
