"""Log da aplicação, com o id de cada requisição.

Toda linha de log do pacote leva o id da requisição em que nasceu (`-` fora de uma). O id vem
do cabeçalho `X-Request-ID`, quando um proxy o manda, ou é sorteado; ele volta na resposta, no
mesmo cabeçalho, e aparece no log de acesso do gunicorn. Assim, quem relata um erro 500 pode
passar o id, e a linha do log com o detalhe se acha por ele.
"""

import logging
import os
import re
import uuid

from flask import Flask, Response, g, has_request_context, request

#: Cabeçalho do id da requisição, o mesmo nos dois sentidos.
CABECALHO_ID = "X-Request-ID"
#: Id aceito de fora: curto e sem nada que quebre uma linha de log.
ID_ACEITO = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
#: Formato das linhas do log do pacote.
FORMATO = "%(asctime)s %(levelname)s [%(id_requisicao)s] %(name)s: %(message)s"


class _ComIdDaRequisicao(logging.Filter):
    """Põe em cada registro o id da requisição em curso."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.id_requisicao = g.get("id_requisicao", "-") if has_request_context() else "-"
        return True


def configurar_log(nivel: str | None = None) -> None:
    """Liga o log do pacote `zoneamento` na saída de erro, uma vez só por processo.

    O nível vem de `nivel` ou de ZONEAMENTO_LOG (padrão INFO). As linhas também sobem para o
    logger raiz, onde o pytest as captura; o gunicorn não põe nada no raiz, e não há linha
    repetida.
    """
    logger = logging.getLogger("zoneamento")
    if not any(isinstance(f, _ComIdDaRequisicao) for h in logger.handlers for f in h.filters):
        saida = logging.StreamHandler()
        saida.setFormatter(logging.Formatter(FORMATO))
        saida.addFilter(_ComIdDaRequisicao())
        logger.addHandler(saida)
    logger.setLevel((nivel or os.getenv("ZONEAMENTO_LOG") or "INFO").upper())


def registrar_id_da_requisicao(app: Flask) -> None:
    """Dá um id a cada requisição e o devolve no cabeçalho da resposta."""

    @app.before_request
    def _dar_id() -> None:
        recebido = request.headers.get(CABECALHO_ID, "")
        g.id_requisicao = recebido if ID_ACEITO.match(recebido) else uuid.uuid4().hex

    @app.after_request
    def _devolver_id(resposta: Response) -> Response:
        if "id_requisicao" in g:
            resposta.headers[CABECALHO_ID] = g.id_requisicao
        return resposta
