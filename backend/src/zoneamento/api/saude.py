"""Verificação de funcionamento, usada pelo Docker e pelos testes de ponta a ponta."""

from typing import Any

from flask import Blueprint

from zoneamento.api.contexto import repositorio
from zoneamento.api.contrato import contrato
from zoneamento.api.respostas import Saude

bp = Blueprint("saude", __name__, url_prefix="/api")


@bp.get("/saude")
@contrato(Saude, erros=(503,))
def saude() -> dict[str, Any]:
    """GET /api/saude: estado do servidor, o tamanho de cada camada e a versão do cadastro.

    Não copia as camadas: o Docker a chama a cada dez segundos.
    """
    resumo = repositorio().resumo()
    return {
        "status": "ok",
        "areas": resumo.areas,
        "estabelecimentos": resumo.estabelecimentos,
        "municipio": resumo.municipio,
        "versao": resumo.versao,
    }
