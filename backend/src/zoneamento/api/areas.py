"""Cadastro de áreas: listagem já classificada, criação, edição, exclusão e restauração."""

from typing import Any

from flask import Blueprint, Response, jsonify, url_for

from zoneamento.api.contexto import leitura, repositorio
from zoneamento.api.contrato import contrato
from zoneamento.api.esquemas import EdicaoArea, NovaArea, corpo
from zoneamento.api.respostas import ColecaoAreas, FeatureArea
from zoneamento.api.serializacao import colecao, linha_como_feature
from zoneamento.api.versao import por_versao
from zoneamento.servicos import cadastro

bp = Blueprint("areas", __name__, url_prefix="/api/areas")


def _feature(area_id: int) -> dict[str, Any]:
    """A área como o mapa a recebe: classificada, medida e com o ponto do rótulo."""
    return linha_como_feature(leitura().atual().areas_do_mapa, "areas", area_id)


@bp.get("")
@contrato(ColecaoAreas, condicional=True)
def listar() -> Response:
    """GET /api/areas: as áreas já classificadas, em GeoJSON."""
    return por_versao(lambda derivados: colecao(derivados.areas_do_mapa))


@bp.get("/<int:area_id>")
@contrato(FeatureArea)
def obter(area_id: int) -> dict[str, Any]:
    """GET /api/areas/<id>: uma área, já classificada."""
    return _feature(area_id)


@bp.post("")
@contrato(FeatureArea, status=201, corpo=NovaArea, erros=(413,))
def criar() -> tuple[Response, int]:
    """POST /api/areas: cadastra e devolve a área já classificada (201)."""
    dados = corpo(NovaArea)
    registro = cadastro.cadastrar_area(repositorio(), dados.nome, dados.geometry)
    resposta = jsonify(_feature(registro["id"]))
    resposta.headers["Location"] = url_for(".obter", area_id=registro["id"])
    return resposta, 201


@bp.patch("/<int:area_id>")
@contrato(FeatureArea, corpo=EdicaoArea, erros=(413,))
def editar(area_id: int) -> dict[str, Any]:
    """PATCH /api/areas/<id>: renomeia ou redesenha a área."""
    dados = corpo(EdicaoArea)
    cadastro.editar_area(repositorio(), area_id, dados.nome, dados.geometry)
    return _feature(area_id)


@bp.delete("/<int:area_id>")
@contrato(None, status=204)
def excluir(area_id: int) -> tuple[str, int]:
    """DELETE /api/areas/<id>: exclui a área, que fica na lixeira (204)."""
    cadastro.excluir_area(repositorio(), area_id)
    return "", 204


@bp.post("/<int:area_id>/restaurar")
@contrato(FeatureArea, erros=(409,))
def restaurar(area_id: int) -> dict[str, Any]:
    """POST /api/areas/<id>/restaurar: desfaz a exclusão, com o mesmo id."""
    cadastro.restaurar_area(repositorio(), area_id)
    return _feature(area_id)
