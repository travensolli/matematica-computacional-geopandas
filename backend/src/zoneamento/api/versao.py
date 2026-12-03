"""Respostas condicionais pela versão do cadastro: ETag e If-None-Match.

O ETag de uma listagem é a versão do cadastro e uma marca sorteada quando a aplicação é
criada. A versão muda a cada gravação; a marca muda a cada reinício, para que um corpo guardado
pelo navegador antes de uma atualização do sistema não volte com 304 depois dela, num formato
que a página nova talvez não reconheça.

O navegador guarda o corpo junto com o ETag e, na leitura seguinte, manda o If-None-Match
sozinho. Se a versão não mudou, a resposta é 304 sem corpo, e o `fetch` entrega à página o
corpo guardado, com status 200: a página nunca vê o 304. `Cache-Control: no-cache` obriga o
navegador a perguntar sempre, em vez de reaproveitar o corpo sem conferir.
"""

import secrets
from collections.abc import Callable
from typing import Any

from flask import Response, current_app, jsonify, request

from zoneamento.api.contexto import leitura
from zoneamento.servicos.leitura import Derivados


def marca_da_aplicacao() -> str:
    """Uma marca nova a cada criação da aplicação."""
    return secrets.token_hex(4)


def _etag(versao: int) -> str:
    return f"v{versao}-{current_app.extensions['marca_etag']}"


def _condicional(resposta: Response, versao: int) -> Response:
    resposta.set_etag(_etag(versao))
    resposta.cache_control.no_cache = True
    return resposta


def por_versao(gerar: Callable[[Derivados], Any]) -> Response:
    """Responde `gerar(derivados)` com ETag, ou 304 se o cliente já tem esta versão.

    A comparação é a fraca, como manda o If-None-Match: um proxy que comprime a resposta (o
    nginx com gzip) troca o ETag forte por um fraco, e ele continua valendo.
    """
    casos = leitura()
    versao = casos.versao()
    if request.if_none_match.contains_weak(_etag(versao)):
        return _condicional(current_app.response_class(status=304), versao)
    derivados = casos.atual()
    return _condicional(jsonify(gerar(derivados)), derivados.versao)
