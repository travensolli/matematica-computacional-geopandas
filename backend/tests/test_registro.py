"""Log da aplicação: id de cada requisição no cabeçalho e nas linhas do log."""

import logging
import re

from zoneamento.registro import FORMATO, configurar_log


def test_cada_resposta_tem_um_id(cliente):
    primeiro = cliente.get("/api/saude").headers["X-Request-ID"]
    segundo = cliente.get("/api/saude").headers["X-Request-ID"]
    assert re.fullmatch(r"[0-9a-f]{32}", primeiro)
    assert primeiro != segundo


def test_o_id_do_proxy_e_mantido_e_o_invalido_trocado(cliente):
    r = cliente.get("/api/saude", headers={"X-Request-ID": "nginx-abc.123"})
    assert r.headers["X-Request-ID"] == "nginx-abc.123"
    r = cliente.get("/api/saude", headers={"X-Request-ID": "com espaço"})
    assert re.fullmatch(r"[0-9a-f]{32}", r.headers["X-Request-ID"])


def test_o_log_do_erro_leva_o_id_da_requisicao(cliente, monkeypatch, caplog):
    def falhar(*_):
        raise RuntimeError("detalhe interno")

    monkeypatch.setattr("zoneamento.servicos.leitura.classificar_areas", falhar)
    r = cliente.get("/api/areas", headers={"X-Request-ID": "pedido-42"})
    assert r.status_code == 500
    registro = next(r for r in caplog.records if r.levelno == logging.ERROR)
    assert registro.id_requisicao == "pedido-42"


def test_configurar_de_novo_nao_duplica_a_saida():
    configurar_log()
    configurar_log("debug")
    logger = logging.getLogger("zoneamento")
    assert len(logger.handlers) == 1
    assert logger.handlers[0].formatter._fmt == FORMATO
    assert logger.level == logging.DEBUG
    configurar_log("info")
