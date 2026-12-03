"""Metadados das camadas: fonte, data, escala de origem, licença e o referencial dos cálculos.

Vêm de `metadados.json`, na pasta da semente versionada, e nunca do diretório de dados em uso:
descrevem a semente que acompanha o código. O arquivo é lido e validado uma vez, quando a
aplicação é criada. Sem ele (uma semente de teste, por exemplo), a rota responde com as camadas
vazias, em vez de falhar.
"""

import json
from datetime import date
from pathlib import Path
from typing import Any

from flask import Blueprint, current_app
from pydantic import BaseModel, ConfigDict

from zoneamento.api.contrato import contrato

ARQUIVO = "metadados.json"

bp = Blueprint("metadados", __name__, url_prefix="/api")


class _Modelo(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Origem(_Modelo):
    """De onde vêm (parte d)os registros de uma camada."""

    fonte: str
    descricao: str | None = None
    url: str | None = None
    periodo: str | None = None
    escala: str | None = None
    datum: str | None = None
    licenca: str | None = None
    atribuicao: str | None = None
    #: Data ou instante da extração; None quando não foi registrada.
    extraido_em: str | None = None
    quantidade: int | None = None
    area_oficial_km2: float | None = None


class Camada(_Modelo):
    """Uma camada do mapa e as origens dos seus registros."""

    camada: str
    titulo: str
    aviso: str | None = None
    origens: list[Origem]


class Semente(_Modelo):
    """Quando a semente foi montada, com alguma ressalva sobre as datas."""

    montada_em: date
    observacao: str | None = None


class Referencial(_Modelo):
    """Em que sistema as coordenadas são guardadas, calculadas, medidas e exibidas."""

    datum: str
    coordenadas: str
    conjuntos: str
    medidas: str
    exibicao: str


class Metadados(_Modelo):
    """Conteúdo de `metadados.json` e resposta de GET /api/metadados."""

    semente: Semente | None = None
    referencial: Referencial | None = None
    camadas: list[Camada] = []


def ler_metadados(diretorio_semente: Path | None) -> Metadados:
    """Lê e valida `metadados.json` da semente; sem o arquivo, metadados vazios."""
    if diretorio_semente is None or not (diretorio_semente / ARQUIVO).is_file():
        return Metadados()
    texto = (diretorio_semente / ARQUIVO).read_text(encoding="utf-8")
    return Metadados.model_validate(json.loads(texto))


@bp.get("/metadados")
@contrato(Metadados)
def metadados() -> dict[str, Any]:
    """GET /api/metadados: fonte, data, escala e licença de cada camada, e o referencial."""
    dados: Metadados = current_app.extensions["metadados"]
    return dados.model_dump(mode="json")
