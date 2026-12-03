"""Cadastro de áreas: listagem já classificada, criação, edição e exclusão."""

import geopandas as gpd
from flask import Blueprint

from zoneamento.api.contexto import areas_classificadas, repositorio
from zoneamento.api.esquemas import EdicaoArea, NovaArea, corpo
from zoneamento.api.serializacao import colecao, linha_como_feature
from zoneamento.geo.rotulos import pontos_de_rotulo
from zoneamento.servicos import cadastro

bp = Blueprint("areas", __name__, url_prefix="/api/areas")


def _areas_do_mapa() -> gpd.GeoDataFrame:
    """As áreas classificadas e o ponto do rótulo de cada uma, o que o mapa desenha.

    O rótulo só serve a quem desenha as áreas: a consulta de ponto não o calcula.
    """
    areas = areas_classificadas()
    areas["ponto_do_rotulo"] = pontos_de_rotulo(areas)
    return areas


@bp.get("")
def listar():
    """GET /api/areas: as áreas já classificadas, em GeoJSON."""
    return colecao(_areas_do_mapa())


@bp.post("")
def criar():
    """POST /api/areas: cadastra e devolve a área já classificada (201)."""
    dados = corpo(NovaArea)
    registro = cadastro.cadastrar_area(repositorio(), dados.nome, dados.geometry)
    return linha_como_feature(_areas_do_mapa(), "areas", registro["id"]), 201


@bp.patch("/<int:area_id>")
def editar(area_id: int):
    """PATCH /api/areas/<id>: renomeia ou redesenha a área."""
    dados = corpo(EdicaoArea)
    cadastro.editar_area(repositorio(), area_id, dados.nome, dados.geometry)
    return linha_como_feature(_areas_do_mapa(), "areas", area_id)


@bp.delete("/<int:area_id>")
def excluir(area_id: int):
    """DELETE /api/areas/<id>: exclui a área (204)."""
    cadastro.excluir_area(repositorio(), area_id)
    return "", 204
