"""Onde pôr o nome de cada área no mapa.

O cálculo supõe que o mapa desenhe as áreas da maior para a menor (empate pelo id), cada uma
cobrindo as que vieram antes; o mapa precisa seguir essa ordem. O rótulo de uma área vai para a
parte dela que fica à vista,

    visível(a) = a − ⋃ {b ∈ A | b é desenhada depois de a e b ∩ a ≠ ∅},

no ponto mais afastado das bordas dessa parte (o polo de inacessibilidade, `polylabel`). Sem a
diferença, áreas aninhadas como o Raio de 1 km, o Entorno da Fatec e o Parque da Cidade teriam o
rótulo quase no mesmo lugar.

O ponto é derivado, como a classe: é recalculado a cada leitura e nunca gravado.
"""

import math

import geopandas as gpd
import pandas as pd
from shapely import affinity
from shapely.geometry import Polygon
from shapely.geometry.base import BaseGeometry
from shapely.ops import polylabel, unary_union

from zoneamento.geo.crs import CRS_GEOGRAFICO
from zoneamento.geo.medidas import area_m2

#: Precisão da busca do polylabel, em graus de latitude: cerca de 1 m.
TOLERANCIA_GRAUS = 1e-5

#: Casas decimais do ponto devolvido, as mesmas das coordenadas gravadas (cerca de 1 cm).
CASAS = 7

#: Abaixo disso, em m², a parte visível é só uma lasca: o rótulo vai para a área inteira.
AREA_MINIMA_VISIVEL_M2 = 1.0

#: Metros por grau de latitude, aproximado; serve só para comparar com a área mínima.
METROS_POR_GRAU = 111_320.0


def _maior_parte(geometria: BaseGeometry) -> Polygon | None:
    """O maior polígono de uma geometria, ou None se ela não tiver área."""
    if isinstance(geometria, Polygon):
        partes = [geometria]
    else:
        partes = [g for g in getattr(geometria, "geoms", []) if isinstance(g, Polygon)]
    partes = [p for p in partes if not p.is_empty]
    return max(partes, key=lambda p: p.area) if partes else None


def ponto_do_rotulo(visivel: BaseGeometry, area: BaseGeometry) -> list[float]:
    """[lng, lat] do ponto mais afastado das bordas da parte visível de uma área.

    Grau de longitude é mais curto que grau de latitude (fator cos φ). Para o "mais afastado"
    valer em metros, a longitude é escalada por cos φ, na latitude da própria área, antes do
    polylabel, e desfeita depois: dispensa uma projeção de zona fixa.
    """
    fator = math.cos(math.radians(area.centroid.y))
    alvo = _maior_parte(visivel)
    if alvo is None or alvo.area * fator * METROS_POR_GRAU**2 < AREA_MINIMA_VISIVEL_M2:
        alvo = _maior_parte(area)
    if alvo is None:
        return [round(area.centroid.x, CASAS), round(area.centroid.y, CASAS)]
    escalado = affinity.scale(alvo, xfact=fator, yfact=1.0, origin=(0, 0))
    ponto = polylabel(escalado, tolerance=TOLERANCIA_GRAUS)
    return [round(ponto.x / fator, CASAS), round(ponto.y, CASAS)]


def pontos_de_rotulo(areas: gpd.GeoDataFrame) -> pd.Series:
    """O ponto do rótulo, [lng, lat], de cada área, considerando as desenhadas por cima dela.

    A ordem de desenho é a da área em m² com uma casa, a mesma que a API entrega, decrescente,
    e o id crescente no empate: b fica por cima de a se for menor, ou igual e de id maior. Se
    as áreas já vierem classificadas, a coluna `area_m2` é usada e nada é medido de novo.
    """
    if len(areas) == 0:
        return pd.Series(dtype="object", index=areas.index)
    geograficas = areas if areas.crs is None else areas.to_crs(CRS_GEOGRAFICO)
    geometrias = list(geograficas.geometry)
    tamanho = areas["area_m2"] if "area_m2" in areas else area_m2(geograficas)
    ordem = list(zip((-tamanho.round(1)).tolist(), areas["id"].tolist(), strict=True))
    vizinhas = geograficas.sindex.query(geograficas.geometry, predicate="intersects")

    por_cima: dict[int, list[int]] = {i: [] for i in range(len(geometrias))}
    for i, j in zip(*vizinhas, strict=True):
        if ordem[j] > ordem[i]:
            por_cima[int(i)].append(int(j))

    pontos = []
    for i, area in enumerate(geometrias):
        visivel = area
        if por_cima[i]:
            visivel = area.difference(unary_union([geometrias[j] for j in por_cima[i]]))
        pontos.append(ponto_do_rotulo(visivel, area))
    return pd.Series(pontos, index=areas.index, dtype="object")
