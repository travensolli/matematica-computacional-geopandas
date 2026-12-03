"""Cruzamentos geoespaciais: consulta de ponto, sobreposições e o município (U)."""

from flask import Blueprint, request

from zoneamento.api.contexto import areas_classificadas, repositorio
from zoneamento.api.serializacao import colecao
from zoneamento.dominio.erros import NaoEncontrado
from zoneamento.geo.medidas import METROS_QUADRADOS_POR_KM2, area_m2
from zoneamento.geo.zoneamento import consultar_ponto, sobreposicoes

bp = Blueprint("consultas", __name__, url_prefix="/api")


@bp.get("/consulta")
def consulta():
    """GET /api/consulta?lat=&lng=: classes do ponto e as áreas que o contêm."""
    return consultar_ponto(areas_classificadas(), request.args.get("lat"), request.args.get("lng"))


@bp.get("/sobreposicoes")
def listar_sobreposicoes():
    """GET /api/sobreposicoes: A ∩ B de cada par de áreas que se sobrepõem."""
    return colecao(sobreposicoes(repositorio().areas()))


@bp.get("/municipio")
def municipio():
    """O conjunto universo U da demonstração: o limite do município, com a área no elipsoide."""
    camada = repositorio().municipio()
    if camada is None or camada.empty:
        raise NaoEncontrado("O limite do município não foi carregado.")
    area = area_m2(camada)
    camada["area_m2"] = area.round(1)
    camada["area_km2"] = (area / METROS_QUADRADOS_POR_KM2).round(1)
    return colecao(camada)["features"][0]
