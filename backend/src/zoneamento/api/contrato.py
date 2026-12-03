"""O contrato de cada rota e o documento OpenAPI gerado a partir deles.

Cada rota declara, com `@contrato(...)`, o modelo da resposta, o corpo que aceita, os parâmetros
da consulta e os erros que pode devolver. `documento_openapi(app)` percorre as rotas registradas
e monta o OpenAPI 3.1; o comando `flask --app zoneamento openapi` o grava em
`backend/openapi.json`, versionado. Um teste confere que o arquivo está em dia com o código e
que toda rota sob /api tem contrato.
"""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from importlib.metadata import version
from pathlib import Path
from typing import Any, Literal

from flask import Flask
from pydantic import BaseModel
from pydantic.json_schema import JsonSchemaMode, models_json_schema

from zoneamento.config import RAIZ_BACKEND

#: Onde o comando grava o documento.
ARQUIVO_OPENAPI = RAIZ_BACKEND / "openapi.json"

#: O que cada código de erro quer dizer, nas respostas do documento.
DESCRICAO_ERROS = {
    304: "O cliente já tem esta versão do cadastro (If-None-Match).",
    404: "Registro ou rota inexistente.",
    409: "O estado atual do cadastro impede o pedido.",
    413: "Corpo da requisição acima do limite.",
    422: "Entrada recusada.",
    503: "O cadastro está aberto por outro processo, ou os arquivos não se leem.",
}

Tipo = Literal["integer", "number", "string"]


@dataclass(frozen=True)
class Parametro:
    """Um parâmetro obrigatório da query string."""

    nome: str
    tipo: Tipo
    descricao: str
    valores: tuple[str, ...] = ()


@dataclass(frozen=True)
class Contrato:
    resposta: type[BaseModel] | None
    status: int
    corpo: type[BaseModel] | None
    consulta: tuple[Parametro, ...]
    erros: tuple[int, ...]
    condicional: bool


def contrato[F: Callable[..., Any]](
    resposta: type[BaseModel] | None,
    *,
    status: int = 200,
    corpo: type[BaseModel] | None = None,
    consulta: tuple[Parametro, ...] = (),
    erros: tuple[int, ...] = (),
    condicional: bool = False,
) -> Callable[[F], F]:
    """Anota a rota com o seu contrato. Vai abaixo do `@bp.get(...)` e afins.

    `resposta=None` é a resposta sem corpo (204). `condicional` marca as rotas com ETag.
    """

    def anotar(funcao: F) -> F:
        funcao.contrato_api = Contrato(  # type: ignore[attr-defined]
            resposta, status, corpo, consulta, erros, condicional
        )
        return funcao

    return anotar


def contrato_da(funcao: Callable[..., Any]) -> Contrato | None:
    """O contrato de uma rota, ou None se ela não declarou um."""
    return getattr(funcao, "contrato_api", None)


def _caminho(regra: str) -> tuple[str, list[str]]:
    """`/api/areas/<int:area_id>` → `/api/areas/{area_id}` e os nomes dos parâmetros."""
    nomes = re.findall(r"<(?:\w+:)?(\w+)>", regra)
    return re.sub(r"<(?:\w+:)?(\w+)>", r"{\1}", regra), nomes


def _resumo(funcao: Callable[..., Any]) -> str:
    return (funcao.__doc__ or "").strip().splitlines()[0] if funcao.__doc__ else ""


def _json(ref: dict[str, Any]) -> dict[str, Any]:
    return {"application/json": {"schema": ref}}


def _rotas(app: Flask) -> list[tuple[str, str, str, Callable[..., Any]]]:
    """(caminho da regra, método, endpoint, função) de cada rota sob /api, em ordem."""
    rotas = []
    for regra in app.url_map.iter_rules():
        if not regra.rule.startswith("/api/"):
            continue
        for metodo in sorted((regra.methods or set()) - {"HEAD", "OPTIONS"}):
            rotas.append((regra.rule, metodo, regra.endpoint, app.view_functions[regra.endpoint]))
    return sorted(rotas, key=lambda r: (r[0], r[1]))


def rotas_sem_contrato(app: Flask) -> list[str]:
    """As rotas sob /api que não declararam contrato."""
    return [f"{m} {r}" for r, m, _, funcao in _rotas(app) if contrato_da(funcao) is None]


def documento_openapi(app: Flask) -> dict[str, Any]:
    """O documento OpenAPI 3.1 de todas as rotas da API."""
    # Aqui, e não no topo: respostas.py importa metadados.py, que importa este módulo.
    from zoneamento.api.respostas import Erro

    rotas = [(r, m, e, f, contrato_da(f)) for r, m, e, f in _rotas(app)]
    modelos: dict[tuple[type[BaseModel], JsonSchemaMode], None] = {(Erro, "serialization"): None}
    for *_, c in rotas:
        if c and c.resposta:
            modelos[(c.resposta, "serialization")] = None
        if c and c.corpo:
            modelos[(c.corpo, "validation")] = None
    referencias, definicoes = models_json_schema(
        list(modelos), ref_template="#/components/schemas/{model}"
    )

    caminhos: dict[str, dict[str, Any]] = {}
    for regra, metodo, endpoint, funcao, c in rotas:
        if c is None:
            continue
        caminho, nomes = _caminho(regra)
        parametros = [
            {"name": n, "in": "path", "required": True, "schema": {"type": "integer"}}
            for n in nomes
        ]
        for p in c.consulta:
            esquema: dict[str, Any] = {"type": p.tipo}
            if p.valores:
                esquema["enum"] = list(p.valores)
            parametros.append(
                {
                    "name": p.nome,
                    "in": "query",
                    "required": True,
                    "description": p.descricao,
                    "schema": esquema,
                }
            )
        respostas: dict[str, Any] = {}
        if c.resposta is None:
            respostas[str(c.status)] = {"description": "Feito, sem corpo."}
        else:
            respostas[str(c.status)] = {
                "description": "Feito.",
                "content": _json(referencias[(c.resposta, "serialization")]),
            }
        erros = set(c.erros) | ({304} if c.condicional else set())
        erros |= {422} if c.corpo or c.consulta else set()
        erros |= {404} if nomes else set()
        for codigo in sorted(erros):
            resposta = {"description": DESCRICAO_ERROS[codigo]}
            if codigo != 304:
                resposta["content"] = _json(referencias[(Erro, "serialization")])
            respostas[str(codigo)] = resposta
        operacao: dict[str, Any] = {
            "operationId": endpoint,
            "summary": _resumo(funcao),
            "responses": respostas,
        }
        if parametros:
            operacao["parameters"] = parametros
        if c.corpo:
            operacao["requestBody"] = {
                "required": True,
                "content": _json(referencias[(c.corpo, "validation")]),
            }
        caminhos.setdefault(caminho, {})[metodo.lower()] = operacao

    return {
        "openapi": "3.1.0",
        "info": {
            "title": "Conjuntos no mapa (PRJ.15)",
            "version": version("zoneamento"),
            "description": (
                "Cadastro e classificação de áreas de Jacareí com GeoPandas. Gerado por "
                "`flask --app zoneamento openapi`; não editar à mão."
            ),
        },
        "paths": caminhos,
        "components": {"schemas": definicoes.get("$defs", {})},
    }


def gravar_openapi(app: Flask, destino: Path = ARQUIVO_OPENAPI) -> Path:
    """Grava o documento em `destino`, em JSON com dois espaços, e devolve o caminho."""
    texto = json.dumps(documento_openapi(app), ensure_ascii=False, indent=2) + "\n"
    destino.write_text(texto, encoding="utf-8", newline="\n")
    return destino
