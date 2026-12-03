"""Contrato de saída da API, em pydantic: o formato de cada resposta.

Os modelos descrevem o que as rotas devolvem e geram o `openapi.json` (`flask openapi`). As
rotas não passam a resposta por eles, para não validar milhares de coordenadas a cada leitura:
um teste chama cada rota e valida a resposta real contra o modelo dela, e o frontend valida os
seus dados simulados contra o `openapi.json`.

As propriedades de áreas, locais e município aceitam chaves a mais: o cadastro guarda colunas
da semente que a interface não usa. O resto é fechado: chave nova exige mudar o contrato.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from zoneamento.api.metadados import Metadados

__all__ = ["Metadados"]


class _Fechado(BaseModel):
    model_config = ConfigDict(extra="forbid")


class _Aberto(BaseModel):
    model_config = ConfigDict(extra="allow")


Classe = Literal["escolar", "industrial", "residencial"]
Tipo = Literal["escola", "industria", "residencia"]
NomeOperacao = Literal[
    "uniao", "interseccao", "diferenca", "diferenca_inversa", "diferenca_simetrica"
]
#: [lng, lat], e às vezes a altitude.
Posicao = Annotated[list[float], Field(min_length=2)]


class Poligono(_Fechado):
    type: Literal["Polygon"]
    coordinates: list[list[Posicao]]


class MultiPoligono(_Fechado):
    type: Literal["MultiPolygon"]
    coordinates: list[list[list[Posicao]]]


GeometriaArea = Annotated[Poligono | MultiPoligono, Field(discriminator="type")]


class Ponto(_Fechado):
    type: Literal["Point"]
    coordinates: Posicao


class Identificacao(_Fechado):
    id: int
    nome: str


# ---- áreas ---------------------------------------------------------------------------------------


class PropriedadesArea(_Aberto):
    """Os atributos gravados e as propriedades derivadas, calculadas a cada versão."""

    id: int
    nome: str
    fonte: str | None
    criado_em: str | None
    escolas: int
    industrias: int
    residencias: int
    tipos_presentes: list[Tipo]
    classes: list[Classe]
    estabelecimentos: list[int] = Field(description="E(a): os ids dos locais no interior da área.")
    area_m2: float = Field(description="Área no elipsoide, em m², com uma casa.")
    area_km2: float = Field(description="A mesma área em km², com três casas.")
    perimetro_m: float
    dentro_do_municipio: bool | None = Field(description="A ⊆ U; null sem o limite do município.")
    ponto_do_rotulo: tuple[float, float] = Field(
        description="[lng, lat] do ponto mais afastado das bordas da parte visível da área."
    )


class FeatureArea(_Fechado):
    type: Literal["Feature"]
    properties: PropriedadesArea
    geometry: GeometriaArea


class ColecaoAreas(_Fechado):
    type: Literal["FeatureCollection"]
    features: list[FeatureArea]


# ---- locais --------------------------------------------------------------------------------------


class PropriedadesEstabelecimento(_Aberto):
    id: int
    nome: str
    tipo: Tipo
    fonte: str | None
    osm_id: str | int | None = None
    criado_em: str | None


class FeatureEstabelecimento(_Fechado):
    type: Literal["Feature"]
    properties: PropriedadesEstabelecimento
    geometry: Ponto


class ColecaoEstabelecimentos(_Fechado):
    type: Literal["FeatureCollection"]
    features: list[FeatureEstabelecimento]


# ---- cruzamentos ---------------------------------------------------------------------------------


class Coordenada(_Fechado):
    lat: float
    lng: float


class AreaDoPonto(Identificacao):
    classes: list[Classe]


class Consulta(_Fechado):
    ponto: Coordenada
    classes: list[Classe]
    areas: list[AreaDoPonto]
    total_areas: int
    resumo: str


class PropriedadesSobreposicao(_Fechado):
    id_1: int
    nome_1: str
    id_2: int
    nome_2: str
    area_m2: float


class FeatureSobreposicao(_Fechado):
    type: Literal["Feature"]
    properties: PropriedadesSobreposicao
    geometry: GeometriaArea


class ColecaoSobreposicoes(_Fechado):
    type: Literal["FeatureCollection"]
    features: list[FeatureSobreposicao]


class PropriedadesMunicipio(_Aberto):
    area_m2: float
    area_km2: float
    nome: str | None = None


class Municipio(_Fechado):
    type: Literal["Feature"]
    properties: PropriedadesMunicipio
    geometry: GeometriaArea


# ---- conjuntos e teoria --------------------------------------------------------------------------


class ResultadoOperacao(_Fechado):
    operacao: NomeOperacao
    a: Identificacao
    b: Identificacao
    vazio: bool
    geometria: GeometriaArea | None
    area_m2: float
    area_km2: float
    estabelecimentos: list[int]


class Relacoes(_Fechado):
    a: Identificacao
    b: Identificacao
    iguais: bool
    a_subconjunto_b: bool
    b_subconjunto_a: bool
    a_subconjunto_proprio_b: bool
    b_subconjunto_proprio_a: bool
    disjuntos: bool


class ParDoProduto(_Fechado):
    estabelecimento: str
    area: str
    pertence: bool


class Produto(_Fechado):
    estabelecimentos: int
    areas: int
    pares: int
    pares_com_pertinencia: int
    fora_de_todas: list[int]
    amostra: list[ParDoProduto]


class LinhaDasPartes(_Fechado):
    tipos: list[Tipo]
    classes: list[Classe]


class Partes(_Fechado):
    tipos: list[Tipo]
    linhas: list[LinhaDasPartes]


class Trecho(_Fechado):
    nome: str
    arquivo: str
    linha: int
    codigo: str


class Trechos(_Fechado):
    trechos: list[Trecho]


# ---- serviço -------------------------------------------------------------------------------------


class Saude(_Fechado):
    status: Literal["ok"]
    areas: int
    estabelecimentos: int
    municipio: bool
    versao: int = Field(description="Cresce a cada gravação e a cada abertura do cadastro.")


class DetalheErro(_Fechado):
    campo: str
    mensagem: str


class Erro(_Fechado):
    """Toda resposta de erro: a mensagem em português e o campo de origem, se houver."""

    erro: str
    campo: str | None
    detalhes: list[DetalheErro]
