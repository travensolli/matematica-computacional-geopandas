"""Conversão de GeoDataFrames e registros em GeoJSON, o formato que o Leaflet consome."""

import json
from typing import Any

import geopandas as gpd

from zoneamento.geo.crs import CRS_GEOGRAFICO


def colecao(gdf: gpd.GeoDataFrame) -> dict[str, Any]:
    """FeatureCollection com todas as colunas como propriedades."""
    if len(gdf) == 0:
        return {"type": "FeatureCollection", "features": []}
    return json.loads(gdf.to_crs(CRS_GEOGRAFICO).to_json(drop_id=True, na="null"))


def linha_como_feature(gdf: gpd.GeoDataFrame, registro_id: int) -> dict[str, Any]:
    """A linha de id `registro_id` de uma camada como Feature."""
    linha = gdf[gdf["id"] == registro_id]
    return colecao(linha)["features"][0]
