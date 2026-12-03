"""Operações de conjuntos entre áreas, para o laboratório da parte teórica."""

from typing import Any

from flask import Blueprint, Response, request

from zoneamento.api.contexto import leitura
from zoneamento.api.esquemas import inteiro
from zoneamento.api.versao import por_versao
from zoneamento.dominio.classificacao import ordenar_classes, tabela_das_partes
from zoneamento.dominio.tipos import TIPOS

bp = Blueprint("conjuntos", __name__, url_prefix="/api/conjuntos")


@bp.get("/operacao")
def operacao() -> dict[str, Any]:
    """GET /api/conjuntos/operacao?a=&b=&op=: aplica a operação entre A e B."""
    return leitura().operar(inteiro("a"), inteiro("b"), request.args.get("op", ""))


@bp.get("/relacoes")
def relacoes_entre_areas() -> dict[str, Any]:
    """GET /api/conjuntos/relacoes?a=&b=: igualdade, inclusão e disjunção."""
    return leitura().relacoes(inteiro("a"), inteiro("b"))


@bp.get("/produto")
def produto() -> Response:
    """GET /api/conjuntos/produto: |E × A| e os pares com e ∈ a."""
    return por_versao(lambda derivados: derivados.produto)


@bp.get("/partes")
def partes() -> dict[str, Any]:
    """GET /api/conjuntos/partes: P(T) e a classificação de cada subconjunto, pela regra real."""
    return {
        "tipos": sorted(t.value for t in TIPOS),
        "linhas": [
            {
                "tipos": sorted(t.value for t in tipos),
                "classes": [c.value for c in ordenar_classes(classes)],
            }
            for tipos, classes in tabela_das_partes()
        ],
    }
