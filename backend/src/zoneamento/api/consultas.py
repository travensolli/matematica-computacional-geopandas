"""Cruzamentos geoespaciais: consulta de ponto, sobreposições e o município (U)."""

from typing import Any

from flask import Blueprint, Response, request

from zoneamento.api.contexto import leitura
from zoneamento.api.serializacao import colecao
from zoneamento.api.versao import por_versao
from zoneamento.dominio.erros import NaoEncontrado
from zoneamento.geo.validacao import validar_coordenada
from zoneamento.servicos.leitura import Derivados

bp = Blueprint("consultas", __name__, url_prefix="/api")


@bp.get("/consulta")
def consulta() -> dict[str, Any]:
    """GET /api/consulta?lat=&lng=: classes do ponto e as áreas que o contêm."""
    # A entrada é validada aqui, na borda; o cálculo recebe números.
    lat, lng = validar_coordenada(request.args.get("lat"), request.args.get("lng"))
    return leitura().consultar(lat, lng)


@bp.get("/sobreposicoes")
def listar_sobreposicoes() -> Response:
    """GET /api/sobreposicoes: A ∩ B de cada par de áreas que se sobrepõem."""
    return por_versao(lambda derivados: colecao(derivados.sobreposicoes))


def _municipio(derivados: Derivados) -> dict[str, Any]:
    camada = derivados.municipio
    if camada is None:
        raise NaoEncontrado("O limite do município não foi carregado.")
    feature: dict[str, Any] = colecao(camada)["features"][0]
    return feature


@bp.get("/municipio")
def municipio() -> Response:
    """GET /api/municipio: o universo U, o limite do município, com a área no elipsoide."""
    return por_versao(_municipio)
