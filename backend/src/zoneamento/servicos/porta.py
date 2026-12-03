"""A porta do repositório: o que os casos de uso pedem a quem guarda o cadastro.

Os serviços e a API dependem só deste contrato, e não do GeoPandas gravado em GeoJSON. É o ponto
de troca para o PostgreSQL do PRJ.17: um repositório novo que cumpra o `Repositorio` entra no
lugar do `RepositorioGeo` sem mudar os serviços.
"""

from contextlib import AbstractContextManager
from dataclasses import dataclass
from typing import Any, Literal, Protocol

import geopandas as gpd
from shapely.geometry.base import BaseGeometry

#: As camadas editáveis. `estabelecimentos` guarda os locais.
Camada = Literal["areas", "estabelecimentos"]

#: Um registro como o repositório o devolve: as colunas da camada e a geometria.
Registro = dict[str, Any]

#: Casas decimais das coordenadas que o repositório guarda. 1e-7 grau ≈ 1 cm no equador.
CASAS_DECIMAIS = 7


@dataclass(frozen=True)
class Instantaneo:
    """As camadas e a versão do cadastro, lidas juntas, sem gravação no meio.

    As camadas são cópias: quem recebe pode alterá-las sem mexer no repositório.
    """

    areas: gpd.GeoDataFrame
    estabelecimentos: gpd.GeoDataFrame
    municipio: gpd.GeoDataFrame | None
    versao: int


@dataclass(frozen=True)
class Resumo:
    """Quantos registros há em cada camada, sem copiar nenhuma."""

    areas: int
    estabelecimentos: int
    municipio: bool
    versao: int


class RepositorioIndisponivel(RuntimeError):
    """O cadastro não pode ser aberto: outro processo o usa, ou os arquivos não se leem."""


class Repositorio(Protocol):
    """As operações que os casos de uso fazem sobre o cadastro.

    A versão cresce a cada gravação e serve de chave para o que se deriva do cadastro (a
    classificação, as sobreposições) e para o ETag das listagens.
    """

    def instantaneo(self) -> Instantaneo:
        """Áreas, locais, município e versão numa única leitura."""
        ...

    def resumo(self) -> Resumo:
        """Os tamanhos das camadas e a versão, sem copiar as camadas."""
        ...

    def versao(self) -> int:
        """A versão atual do cadastro."""
        ...

    def obter(self, camada: Camada, registro_id: int) -> Registro:
        """Um registro pelo id; levanta NaoEncontrado se ele não existir."""
        ...

    def transacao(self) -> AbstractContextManager[None]:
        """Leituras e escritas sem gravação de outra requisição no meio."""
        ...

    def inserir(
        self, camada: Camada, atributos: dict[str, Any], geometria: BaseGeometry
    ) -> Registro:
        """Acrescenta um registro com id novo, que nunca foi usado, e o devolve."""
        ...

    def atualizar(
        self,
        camada: Camada,
        registro_id: int,
        atributos: dict[str, Any],
        geometria: BaseGeometry | None = None,
    ) -> Registro:
        """Altera atributos e, se vier, a geometria de um registro."""
        ...

    def remover(self, camada: Camada, registro_id: int) -> None:
        """Exclui um registro e o guarda na lixeira."""
        ...

    def na_lixeira(self, camada: Camada, registro_id: int) -> Registro:
        """O registro excluído, sem tirá-lo da lixeira; NaoEncontrado se ele não estiver lá."""
        ...

    def restaurar(self, camada: Camada, registro_id: int) -> Registro:
        """Devolve à camada um registro da lixeira, com o mesmo id, e o devolve."""
        ...
