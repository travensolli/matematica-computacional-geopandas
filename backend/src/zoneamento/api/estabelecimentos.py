"""Cadastro de locais (a camada `estabelecimentos`): escolas, indústrias e residências."""

from typing import Any

from flask import Blueprint, Response, jsonify, url_for

from zoneamento.api.contexto import leitura, repositorio
from zoneamento.api.contrato import contrato
from zoneamento.api.esquemas import EdicaoEstabelecimento, NovoEstabelecimento, corpo
from zoneamento.api.respostas import ColecaoEstabelecimentos, FeatureEstabelecimento
from zoneamento.api.serializacao import colecao, linha_como_feature
from zoneamento.api.versao import por_versao
from zoneamento.servicos import cadastro

bp = Blueprint("estabelecimentos", __name__, url_prefix="/api/estabelecimentos")


def _feature(estabelecimento_id: int) -> dict[str, Any]:
    estabelecimentos = leitura().atual().instantaneo.estabelecimentos
    return linha_como_feature(estabelecimentos, "estabelecimentos", estabelecimento_id)


@bp.get("")
@contrato(ColecaoEstabelecimentos, condicional=True)
def listar() -> Response:
    """GET /api/estabelecimentos: todos os locais, em GeoJSON."""
    return por_versao(lambda derivados: colecao(derivados.instantaneo.estabelecimentos))


@bp.get("/<int:estabelecimento_id>")
@contrato(FeatureEstabelecimento)
def obter(estabelecimento_id: int) -> dict[str, Any]:
    """GET /api/estabelecimentos/<id>: um local."""
    return _feature(estabelecimento_id)


@bp.post("")
@contrato(FeatureEstabelecimento, status=201, corpo=NovoEstabelecimento, erros=(413,))
def criar() -> tuple[Response, int]:
    """POST /api/estabelecimentos: cadastra e devolve o local (201)."""
    d = corpo(NovoEstabelecimento)
    registro = cadastro.cadastrar_estabelecimento(repositorio(), d.nome, d.tipo, d.lat, d.lng)
    resposta = jsonify(_feature(registro["id"]))
    resposta.headers["Location"] = url_for(".obter", estabelecimento_id=registro["id"])
    return resposta, 201


@bp.patch("/<int:estabelecimento_id>")
@contrato(FeatureEstabelecimento, corpo=EdicaoEstabelecimento, erros=(413,))
def editar(estabelecimento_id: int) -> dict[str, Any]:
    """PATCH /api/estabelecimentos/<id>: altera nome, tipo ou posição."""
    d = corpo(EdicaoEstabelecimento)
    cadastro.editar_estabelecimento(repositorio(), estabelecimento_id, d.nome, d.tipo, d.lat, d.lng)
    return _feature(estabelecimento_id)


@bp.delete("/<int:estabelecimento_id>")
@contrato(None, status=204)
def excluir(estabelecimento_id: int) -> tuple[str, int]:
    """DELETE /api/estabelecimentos/<id>: exclui o local, que fica na lixeira (204)."""
    cadastro.excluir_estabelecimento(repositorio(), estabelecimento_id)
    return "", 204


@bp.post("/<int:estabelecimento_id>/restaurar")
@contrato(FeatureEstabelecimento)
def restaurar(estabelecimento_id: int) -> dict[str, Any]:
    """POST /api/estabelecimentos/<id>/restaurar: desfaz a exclusão, com o mesmo id."""
    cadastro.restaurar_estabelecimento(repositorio(), estabelecimento_id)
    return _feature(estabelecimento_id)
