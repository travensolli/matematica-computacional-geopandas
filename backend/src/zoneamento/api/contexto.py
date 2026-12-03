"""Acesso ao repositório da aplicação e às áreas já classificadas."""

import geopandas as gpd
from flask import current_app

from zoneamento.geo import conjuntos
from zoneamento.geo.rotulos import pontos_de_rotulo
from zoneamento.geo.zoneamento import classificar_areas
from zoneamento.repositorio.camadas import RepositorioGeo


def repositorio() -> RepositorioGeo:
    """O repositório GeoPandas desta aplicação."""
    return current_app.extensions["repositorio"]


def areas_classificadas() -> gpd.GeoDataFrame:
    """Áreas com a classificação, o teste A ⊆ U e o ponto do rótulo, tudo derivado."""
    repo = repositorio()
    classificadas = classificar_areas(repo.areas(), repo.estabelecimentos())
    municipio = repo.municipio()
    if municipio is None or municipio.empty:
        classificadas["dentro_do_municipio"] = None
    else:
        universo = municipio.geometry.union_all()
        classificadas["dentro_do_municipio"] = [
            conjuntos.subconjunto(area, universo) for area in classificadas.geometry
        ]
    classificadas["ponto_do_rotulo"] = pontos_de_rotulo(classificadas)
    return classificadas
