"""Conversão de GeoDataFrames e registros em GeoJSON, o formato que o Leaflet consome."""

import json
from typing import Any

import geopandas as gpd

from zoneamento.dominio.erros import NaoEncontrado
from zoneamento.geo.crs import CRS_GEOGRAFICO
from zoneamento.repositorio.camadas import NAO_ENCONTRADO


def colecao(gdf: gpd.GeoDataFrame) -> dict[str, Any]:
    """FeatureCollection com todas as colunas como propriedades."""
    if len(gdf) == 0:
        return {"type": "FeatureCollection", "features": []}
    return json.loads(gdf.to_crs(CRS_GEOGRAFICO).to_json(drop_id=True, na="null"))


def linha_como_feature(gdf: gpd.GeoDataFrame, camada: str, registro_id: int) -> dict[str, Any]:
    """A linha de id `registro_id` da camada `camada` como Feature.

    A rota grava e depois lê a camada de novo para responder. Se outra requisição excluiu o
    registro nesse meio-tempo, a resposta é 404, como seria se a exclusão viesse antes, e com a
    mesma mensagem do repositório ("Local 5 não encontrado.", "Área 5 não encontrada.").
    """
    linha = gdf[gdf["id"] == registro_id]
    if linha.empty:
        raise NaoEncontrado(NAO_ENCONTRADO[camada].format(id=registro_id))
    return colecao(linha)["features"][0]
