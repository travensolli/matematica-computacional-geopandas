"""Leis da teoria dos conjuntos conferidas com polígonos aleatórios (Hypothesis).

`test_conjuntos.py` confere as mesmas leis com dois quadrados fixos. Aqui, o Hypothesis sorteia
polígonos convexos e não convexos, que se cruzam, se contêm ou nem se tocam, e procura um caso
em que a lei falhe; se achar, reduz o caso ao menor exemplo que ainda falha.

A área faz o papel da cardinalidade. As medidas são em metros, num sistema métrico (UTM), e
comparadas com uma tolerância de 1e-6 m² por m² de área: o GEOS calcula em ponto flutuante.
"""

import math

import geopandas as gpd
import pytest
from hypothesis import assume, given, settings
from hypothesis import strategies as st
from shapely.geometry import MultiPoint, Point, Polygon
from shapely.geometry.base import BaseGeometry

from zoneamento.geo import conjuntos
from zoneamento.geo.crs import CRS_METRICO

X0, Y0 = 400_000.0, 7_420_000.0
#: Lado do quadrado em que os vértices são sorteados, em metros.
LADO = 100

LEIS = settings(max_examples=60, deadline=None)


def _ponto():
    return st.tuples(st.integers(0, LADO), st.integers(0, LADO))


@st.composite
def poligonos(draw) -> Polygon:
    """Um polígono simples com área: o fecho convexo de 3 a 8 vértices, ou um anel em estrela."""
    vertices = draw(st.lists(_ponto(), min_size=3, max_size=8, unique=True))
    pontos = [(X0 + x, Y0 + y) for x, y in vertices]
    if draw(st.booleans()):
        poligono = MultiPoint(pontos).convex_hull
    else:
        # Em volta do centro, na ordem do ângulo: dá polígonos côncavos sem arestas cruzadas.
        cx = sum(x for x, _ in pontos) / len(pontos)
        cy = sum(y for _, y in pontos) / len(pontos)
        pontos.sort(key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
        poligono = Polygon(pontos)
    assume(isinstance(poligono, Polygon) and poligono.is_valid and poligono.area >= 1)
    return poligono


def _camada(poligono: BaseGeometry, nome: str) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame({"nome": [nome]}, geometry=[poligono], crs=CRS_METRICO)


def _geometria(camada: gpd.GeoDataFrame) -> BaseGeometry:
    return camada.geometry.union_all() if len(camada) else Polygon()


def _area(camada: gpd.GeoDataFrame) -> float:
    return float(_geometria(camada).area)


def _iguais(a: BaseGeometry, b: BaseGeometry, escala: float) -> bool:
    """A = B a menos do erro de ponto flutuante: a diferença simétrica não tem área."""
    return a.symmetric_difference(b).area <= 1e-6 * max(escala, 1.0)


def _quase(x: float, y: float, escala: float) -> bool:
    return x == pytest.approx(y, abs=1e-6 * max(escala, 1.0))


@LEIS
@given(poligonos(), poligonos())
def test_uniao_e_interseccao_comutam(a, b):
    """A ∪ B = B ∪ A e A ∩ B = B ∩ A."""
    escala = a.area + b.area
    ca, cb = _camada(a, "A"), _camada(b, "B")
    assert _iguais(_geometria(conjuntos.uniao(ca, cb)), _geometria(conjuntos.uniao(cb, ca)), escala)
    assert _iguais(
        _geometria(conjuntos.interseccao(ca, cb)), _geometria(conjuntos.interseccao(cb, ca)), escala
    )


@LEIS
@given(poligonos())
def test_idempotencia(a):
    """A ∪ A = A e A ∩ A = A."""
    ca = _camada(a, "A")
    assert _iguais(_geometria(conjuntos.uniao(ca, ca)), a, a.area)
    assert _iguais(_geometria(conjuntos.interseccao(ca, ca)), a, a.area)
    assert _area(conjuntos.diferenca(ca, ca)) == pytest.approx(0, abs=1e-6 * a.area)


@LEIS
@given(poligonos(), poligonos())
def test_inclusao_exclusao(a, b):
    """|A ∪ B| = |A| + |B| − |A ∩ B|."""
    ca, cb = _camada(a, "A"), _camada(b, "B")
    uniao = _area(conjuntos.uniao(ca, cb))
    inter = _area(conjuntos.interseccao(ca, cb))
    assert _quase(uniao, a.area + b.area - inter, a.area + b.area)


@LEIS
@given(poligonos(), poligonos())
def test_diferencas_particionam(a, b):
    """|A − B| + |A ∩ B| = |A| e |A Δ B| = |A ∪ B| − |A ∩ B|."""
    escala = a.area + b.area
    ca, cb = _camada(a, "A"), _camada(b, "B")
    inter = _area(conjuntos.interseccao(ca, cb))
    assert _quase(_area(conjuntos.diferenca(ca, cb)) + inter, a.area, escala)
    simetrica = _area(conjuntos.diferenca_simetrica(ca, cb))
    assert _quase(simetrica, _area(conjuntos.uniao(ca, cb)) - inter, escala)


@LEIS
@given(poligonos(), poligonos())
def test_interseccao_contida_em_cada_uma(a, b):
    """A ∩ B ⊆ A e A ∩ B ⊆ B: o que sobra fora delas não tem área."""
    inter = _geometria(conjuntos.interseccao(_camada(a, "A"), _camada(b, "B")))
    assert inter.difference(a).area <= 1e-6 * max(a.area, 1.0)
    assert inter.difference(b).area <= 1e-6 * max(b.area, 1.0)


@LEIS
@given(st.lists(poligonos(), min_size=1, max_size=3), st.lists(_ponto(), min_size=1, max_size=12))
def test_juncao_espacial_e_selecao_sobre_o_produto(areas, pontos):
    """O sjoin de `pertence` dá os mesmos pares que {(e, a) ∈ E × A | e ∈ a}."""
    a = gpd.GeoDataFrame(
        {"id": range(1, len(areas) + 1), "nome": "a"}, geometry=areas, crs=CRS_METRICO
    )
    e = gpd.GeoDataFrame(
        {"id": range(1, len(pontos) + 1), "nome": "e"},
        geometry=[Point(X0 + x, Y0 + y) for x, y in pontos],
        crs=CRS_METRICO,
    )
    pelo_indice = conjuntos.pertence(e, a)
    pares_indice = set(zip(pelo_indice["id_left"], pelo_indice["id_right"], strict=True))
    pelo_produto = conjuntos.juncao_pelo_produto(e, a)
    pares_produto = set(zip(pelo_produto["id_e"], pelo_produto["id_a"], strict=True))
    assert pares_indice == pares_produto
