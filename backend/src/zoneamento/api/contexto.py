"""Acesso ao repositório e aos casos de uso de leitura desta aplicação."""

from flask import current_app

from zoneamento.servicos.leitura import Leitura
from zoneamento.servicos.porta import Repositorio


def repositorio() -> Repositorio:
    """O repositório desta aplicação, pela porta que os serviços usam."""
    repo: Repositorio = current_app.extensions["repositorio"]
    return repo


def leitura() -> Leitura:
    """Os casos de uso de leitura, com os derivados calculados uma vez por versão."""
    casos: Leitura = current_app.extensions["leitura"]
    return casos
