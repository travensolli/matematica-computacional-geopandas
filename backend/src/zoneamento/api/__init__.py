"""API HTTP do backend: JSON e GeoJSON sob o prefixo /api."""

from flask import Flask

from zoneamento.api import areas, conjuntos, consultas, estabelecimentos, metadados, saude, teoria
from zoneamento.api.erros import registrar_erros


def registrar_api(app: Flask) -> None:
    """Registra os tratadores de erro e todos os blueprints sob /api."""
    registrar_erros(app)
    for modulo in (saude, areas, estabelecimentos, consultas, conjuntos, teoria, metadados):
        app.register_blueprint(modulo.bp)
