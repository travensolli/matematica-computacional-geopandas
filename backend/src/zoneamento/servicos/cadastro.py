"""Casos de uso do cadastro: validam a entrada e gravam pelo repositório."""

from typing import Any

import shapely
from shapely.geometry import Polygon
from shapely.geometry.base import BaseGeometry

from zoneamento.dominio.erros import Conflito, ErroValidacao
from zoneamento.geo import conjuntos
from zoneamento.geo.validacao import validar_nome, validar_poligono, validar_ponto, validar_tipo
from zoneamento.servicos.porta import CASAS_DECIMAIS, Registro, Repositorio

#: Grade das coordenadas gravadas, a mesma do arquivo GeoJSON.
GRADE = 10.0**-CASAS_DECIMAIS
#: Origem dos registros criados pela interface.
FONTE_CADASTRO = "cadastro"


def _na_grade[G: BaseGeometry](geometria: G) -> G:
    """Arredonda as coordenadas para a precisão gravada, antes de comparar e de gravar."""
    resultado: G = shapely.set_precision(geometria, GRADE)
    return resultado


def _area_igual(repo: Repositorio, poligono: BaseGeometry, ignorar: int | None) -> str | None:
    """Igualdade de conjuntos, eq. (9): o nome da área com exatamente os mesmos pontos, se houver.

    Chamar dentro de `repo.transacao()`, junto da gravação: se não, duas requisições
    simultâneas com a mesma área passam as duas pela conferência antes de qualquer gravação.
    """
    areas = repo.instantaneo().areas
    for area_id, nome, geometria in zip(areas["id"], areas["nome"], areas.geometry, strict=True):
        if area_id != ignorar and conjuntos.iguais(geometria, poligono):
            return str(nome)
    return None


def _mensagem_area_igual(nome: str) -> str:
    return f"Já existe uma área com exatamente esses limites: {nome}."


def _recusar_area_igual(repo: Repositorio, poligono: Polygon, ignorar: int | None) -> None:
    """Duas áreas com exatamente os mesmos pontos não: a entrada é recusada (422)."""
    nome = _area_igual(repo, poligono, ignorar)
    if nome is not None:
        raise ErroValidacao(_mensagem_area_igual(nome), "geometry")


def cadastrar_area(repo: Repositorio, nome: Any, geometria: Any) -> Registro:
    """Valida e grava uma área nova; recusa uma área igual a outra."""
    nome_valido = validar_nome(nome)
    poligono = _na_grade(validar_poligono(geometria))
    with repo.transacao():
        _recusar_area_igual(repo, poligono, ignorar=None)
        return repo.inserir("areas", {"nome": nome_valido, "fonte": FONTE_CADASTRO}, poligono)


def editar_area(
    repo: Repositorio, area_id: int, nome: Any = None, geometria: Any = None
) -> Registro:
    """Renomeia e/ou redesenha uma área existente."""
    atributos = {} if nome is None else {"nome": validar_nome(nome)}
    poligono = None if geometria is None else _na_grade(validar_poligono(geometria))
    if not atributos and poligono is None:
        raise ErroValidacao("Informe o nome ou a geometria a alterar.")
    with repo.transacao():
        repo.obter("areas", area_id)  # id inexistente falha antes de comparar geometrias
        if poligono is not None:
            _recusar_area_igual(repo, poligono, ignorar=area_id)
        return repo.atualizar("areas", area_id, atributos, poligono)


def excluir_area(repo: Repositorio, area_id: int) -> None:
    """Exclui uma área, que fica na lixeira; os locais dentro dela continuam cadastrados."""
    repo.remover("areas", area_id)


def restaurar_area(repo: Repositorio, area_id: int) -> Registro:
    """Desfaz a exclusão de uma área, com o mesmo id.

    Se, depois da exclusão, outra área com os mesmos limites foi cadastrada, a restauração é
    recusada (409), pela mesma regra de igualdade do cadastro.
    """
    with repo.transacao():
        registro = repo.na_lixeira("areas", area_id)
        nome = _area_igual(repo, registro["geometry"], ignorar=None)
        if nome is not None:
            raise Conflito(_mensagem_area_igual(nome), "geometry")
        return repo.restaurar("areas", area_id)


def cadastrar_estabelecimento(
    repo: Repositorio, nome: Any, tipo: Any, lat: Any, lng: Any
) -> Registro:
    """Valida e grava um estabelecimento novo."""
    atributos = {
        "nome": validar_nome(nome),
        "tipo": validar_tipo(tipo).value,
        "fonte": FONTE_CADASTRO,
    }
    return repo.inserir("estabelecimentos", atributos, _na_grade(validar_ponto(lat, lng)))


def editar_estabelecimento(
    repo: Repositorio,
    estabelecimento_id: int,
    nome: Any = None,
    tipo: Any = None,
    lat: Any = None,
    lng: Any = None,
) -> Registro:
    """Altera o nome, o tipo ou a posição de um estabelecimento."""
    atributos: dict[str, Any] = {}
    if nome is not None:
        atributos["nome"] = validar_nome(nome)
    if tipo is not None:
        atributos["tipo"] = validar_tipo(tipo).value
    ponto = None
    if (lat is None) != (lng is None):
        raise ErroValidacao(
            "Para mudar a localização, informe a latitude e a longitude.",
            "lng" if lng is None else "lat",
        )
    if lat is not None:
        ponto = _na_grade(validar_ponto(lat, lng))
    if not atributos and ponto is None:
        raise ErroValidacao("Informe o nome, o tipo ou a localização a alterar.")
    return repo.atualizar("estabelecimentos", estabelecimento_id, atributos, ponto)


def excluir_estabelecimento(repo: Repositorio, estabelecimento_id: int) -> None:
    """Exclui um estabelecimento, que fica na lixeira; as áreas se reclassificam."""
    repo.remover("estabelecimentos", estabelecimento_id)


def restaurar_estabelecimento(repo: Repositorio, estabelecimento_id: int) -> Registro:
    """Desfaz a exclusão de um estabelecimento, com o mesmo id."""
    return repo.restaurar("estabelecimentos", estabelecimento_id)
