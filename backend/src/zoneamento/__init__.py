"""Backend do PRJ.15: cadastro e classificação de áreas com GeoPandas.

flask --app zoneamento run              # servidor de desenvolvimento
flask --app zoneamento semear --reset   # volta o cadastro à semente (com o servidor parado)
flask --app zoneamento openapi          # grava backend/openapi.json
"""

from pathlib import Path

import click
from flask import Flask

from zoneamento.api import registrar_api
from zoneamento.api.contrato import ARQUIVO_OPENAPI, gravar_openapi
from zoneamento.api.metadados import ler_metadados
from zoneamento.api.versao import marca_da_aplicacao
from zoneamento.config import Config
from zoneamento.registro import configurar_log, registrar_id_da_requisicao
from zoneamento.repositorio.camadas import RepositorioGeo
from zoneamento.servicos.leitura import Leitura
from zoneamento.servicos.porta import RepositorioIndisponivel

#: Teto do corpo das requisições, em bytes. Um polígono no teto de vértices da validação, com as
#: coordenadas em precisão dupla, ocupa uns 42 KB; a maior área da semente, 2,4 KB.
TAMANHO_MAXIMO_CORPO = 256 * 1024


def create_app(config: Config | None = None) -> Flask:
    """Fábrica da aplicação Flask.

    Criar a aplicação não abre o cadastro: ele é aberto, sob a trava do diretório de dados, na
    primeira requisição que o usa (ver `repositorio/camadas.py`).
    """
    config = config or Config.do_ambiente()
    configurar_log()
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = TAMANHO_MAXIMO_CORPO
    app.json.ensure_ascii = False  # type: ignore[attr-defined]
    app.json.sort_keys = False  # type: ignore[attr-defined]
    repo = RepositorioGeo(config.diretorio_dados, config.diretorio_semente)
    app.extensions["repositorio"] = repo
    app.extensions["leitura"] = Leitura(repo)
    app.extensions["marca_etag"] = marca_da_aplicacao()
    # Os metadados descrevem a semente versionada, não o cadastro em uso: lidos uma vez, dela.
    app.extensions["metadados"] = ler_metadados(config.diretorio_semente)
    registrar_id_da_requisicao(app)
    registrar_api(app)

    @app.cli.command("semear")
    @click.option("--reset", is_flag=True, help="Descarta o cadastro atual e volta à semente.")
    def semear(reset: bool) -> None:
        """Mostra o cadastro em uso e, com --reset, o restaura a partir da semente.

        Recusa com o servidor no ar: o cadastro fica travado pelo processo que o abriu.
        """
        try:
            if reset:
                repo.voltar_a_semente()
            resumo = repo.resumo()
        except RepositorioIndisponivel as erro:
            raise click.ClickException(str(erro)) from None
        click.echo(f"{resumo.areas} áreas e {resumo.estabelecimentos} locais em {repo.diretorio}")

    @app.cli.command("openapi")
    @click.option(
        "--saida",
        type=click.Path(dir_okay=False, path_type=Path),
        default=ARQUIVO_OPENAPI,
        show_default=True,
        help="Onde gravar o documento.",
    )
    def openapi(saida: Path) -> None:
        """Grava o documento OpenAPI gerado a partir dos contratos das rotas."""
        click.echo(f"OpenAPI gravado em {gravar_openapi(app, saida)}")

    return app
