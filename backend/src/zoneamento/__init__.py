"""Backend do PRJ.15: cadastro e classificação de áreas com GeoPandas.

flask --app zoneamento run              # servidor de desenvolvimento
flask --app zoneamento semear --reset   # volta o cadastro à semente
"""

import click
from flask import Flask

from zoneamento.api import registrar_api
from zoneamento.api.metadados import ler_metadados
from zoneamento.config import Config
from zoneamento.repositorio.camadas import RepositorioGeo

#: Teto do corpo das requisições, em bytes. Um polígono no teto de vértices da validação, com as
#: coordenadas em precisão dupla, ocupa uns 42 KB; a maior área da semente, 2,4 KB.
TAMANHO_MAXIMO_CORPO = 256 * 1024


def create_app(config: Config | None = None) -> Flask:
    """Fábrica da aplicação Flask."""
    config = config or Config.do_ambiente()
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = TAMANHO_MAXIMO_CORPO
    app.json.ensure_ascii = False  # type: ignore[attr-defined]
    app.json.sort_keys = False  # type: ignore[attr-defined]
    app.extensions["repositorio"] = RepositorioGeo(config.diretorio_dados, config.diretorio_semente)
    # Os metadados descrevem a semente versionada, não o cadastro em uso: lidos uma vez, dela.
    app.extensions["metadados"] = ler_metadados(config.diretorio_semente)
    registrar_api(app)

    @app.cli.command("semear")
    @click.option("--reset", is_flag=True, help="Descarta o cadastro atual e volta à semente.")
    def semear(reset: bool) -> None:
        """Mostra o cadastro em uso e, com --reset, o restaura a partir da semente."""
        repo: RepositorioGeo = app.extensions["repositorio"]
        if reset:
            repo.restaurar()
        click.echo(
            f"{len(repo.areas())} áreas e {len(repo.estabelecimentos())} estabelecimentos "
            f"em {repo.diretorio}"
        )

    return app
