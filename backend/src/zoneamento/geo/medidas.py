"""Medidas das geometrias no elipsoide WGS 84, em metros.

Grau não é unidade de comprimento. Em vez de projetar para uma zona UTM fixa, que só vale perto
de Jacareí, a área e o perímetro são calculados sobre o elipsoide (`pyproj.Geod`), como o
PostGIS faz com `geography`: o resultado vale em qualquer região.
"""

import geopandas as gpd
import pandas as pd
from pyproj import Geod
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.base import BaseGeometry
from shapely.geometry.polygon import orient

from zoneamento.geo.crs import CRS_GEOGRAFICO

METROS_QUADRADOS_POR_KM2 = 1_000_000

ELIPSOIDE = Geod(ellps="WGS84")


def _poligonos(geometria: BaseGeometry | None) -> list[Polygon]:
    """As partes poligonais de uma geometria; pontos e linhas não têm área."""
    if geometria is None or geometria.is_empty:
        return []
    if isinstance(geometria, Polygon):
        return [geometria]
    if hasattr(geometria, "geoms"):
        return [p for parte in geometria.geoms for p in _poligonos(parte)]
    return []


def area_e_perimetro(geometria: BaseGeometry | None) -> tuple[float, float]:
    """Área (m²) e perímetro (m) de uma geometria em longitude e latitude, no elipsoide.

    O `Geod` dá área positiva ao anel anti-horário e negativa ao horário, e o anel pode vir em
    qualquer sentido (o `set_precision` do cadastro, por exemplo, o deixa horário). Por isso cada
    parte é orientada antes: anel externo anti-horário e buracos horários, que o `Geod` desconta.
    O perímetro é o do contorno externo de cada parte.
    """
    partes = [orient(p, sign=1.0) for p in _poligonos(geometria)]
    if not partes:
        return 0.0, 0.0
    area, perimetro = ELIPSOIDE.geometry_area_perimeter(MultiPolygon(partes))
    return float(area), float(perimetro)


def medidas(gdf: gpd.GeoDataFrame | gpd.GeoSeries) -> pd.DataFrame:
    """Área (m²) e perímetro (m) de cada geometria, com uma chamada ao elipsoide por geometria.

    Colunas `area_m2` e `perimetro_m`, no índice de `gdf`.
    """
    colunas = ["area_m2", "perimetro_m"]
    if len(gdf) == 0:
        return pd.DataFrame(columns=colunas, index=gdf.index, dtype="float64")
    geometrias = gdf.geometry if gdf.crs is None else gdf.geometry.to_crs(CRS_GEOGRAFICO)
    valores = [area_e_perimetro(g) for g in geometrias]
    return pd.DataFrame(valores, columns=colunas, index=gdf.index, dtype="float64")


def area_m2(gdf: gpd.GeoDataFrame | gpd.GeoSeries) -> pd.Series:
    """Área de cada geometria em m², um número real positivo (ℝ₊), medida no elipsoide."""
    return medidas(gdf)["area_m2"].rename(None)


def perimetro_m(gdf: gpd.GeoDataFrame | gpd.GeoSeries) -> pd.Series:
    """Perímetro do contorno externo de cada geometria em m, medido no elipsoide."""
    return medidas(gdf)["perimetro_m"].rename(None)


def area_km2(gdf: gpd.GeoDataFrame | gpd.GeoSeries, casas: int = 3) -> pd.Series:
    """Área de cada geometria em km², arredondada para exibição."""
    return (area_m2(gdf) / METROS_QUADRADOS_POR_KM2).round(casas)
