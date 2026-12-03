"""Tradução dos erros em respostas JSON: {erro, campo, detalhes}."""

from typing import Any

from flask import Flask, current_app, jsonify, request
from pydantic import ValidationError
from werkzeug.exceptions import HTTPException

from zoneamento.dominio.erros import Conflito, ErroValidacao, NaoEncontrado
from zoneamento.servicos.porta import RepositorioIndisponivel

#: Mensagens em português para os tipos de erro mais comuns do pydantic.
MENSAGENS_PYDANTIC = {
    "missing": "Campo obrigatório.",
    "string_type": "Deve ser um texto.",
    "float_parsing": "Deve ser um número.",
    "float_type": "Deve ser um número.",
    "finite_number": "Deve ser um número finito.",
    "int_parsing": "Deve ser um número inteiro.",
    "int_type": "Deve ser um número inteiro.",
    "int_from_float": "Deve ser um número inteiro.",
    "dict_type": "Deve ser um objeto JSON.",
    "model_type": "Deve ser um objeto JSON.",
    "extra_forbidden": "Campo não reconhecido.",
}

#: Mensagens em português para os erros HTTP que a API produz.
MENSAGENS_HTTP = {
    400: "Requisição inválida.",
    404: "Rota não encontrada.",
    405: "Método não permitido nesta rota.",
}

#: O que a API responde quando o cadastro não abre; o motivo fica no log do servidor.
INDISPONIVEL = "O cadastro está indisponível no momento. Tente de novo em instantes."


def resposta_erro(
    mensagem: str, status: int, campo: str | None = None, detalhes: list[dict] | None = None
) -> tuple[Any, int]:
    """Resposta de erro no formato {erro, campo, detalhes}."""
    return jsonify(erro=mensagem, campo=campo, detalhes=detalhes or []), status


def _detalhes(erro: ValidationError) -> list[dict[str, str]]:
    return [
        {
            "campo": ".".join(str(parte) for parte in item["loc"]),
            "mensagem": MENSAGENS_PYDANTIC.get(item["type"], "Valor inválido."),
        }
        for item in erro.errors()
    ]


def _mensagem_http(erro: HTTPException) -> str:
    if erro.code == 413:
        # Só acontece com MAX_CONTENT_LENGTH definido, como faz a fábrica da aplicação.
        limite = current_app.config["MAX_CONTENT_LENGTH"] // 1024
        return f"O corpo da requisição passa do limite de {limite} KB."
    return MENSAGENS_HTTP.get(erro.code or 500, erro.description or "Erro.")


def registrar_erros(app: Flask) -> None:
    """Traduz os erros do domínio, do pydantic e do HTTP em respostas JSON."""

    @app.errorhandler(ErroValidacao)
    def _validacao(erro: ErroValidacao):
        return resposta_erro(erro.mensagem, 422, erro.campo)

    @app.errorhandler(Conflito)
    def _conflito(erro: Conflito):
        return resposta_erro(erro.mensagem, 409, erro.campo)

    @app.errorhandler(RepositorioIndisponivel)
    def _indisponivel(erro: RepositorioIndisponivel):
        # O motivo traz caminhos do servidor, o texto do leitor de arquivos e conselhos para
        # quem opera o servidor: vai para o log. Quem chamou recebe uma mensagem fixa.
        current_app.logger.error("Cadastro indisponível: %s", erro)
        return resposta_erro(INDISPONIVEL, 503)

    @app.errorhandler(ValidationError)
    def _pydantic(erro: ValidationError):
        detalhes = _detalhes(erro)
        primeiro = detalhes[0]
        return resposta_erro(
            f"{primeiro['campo']}: {primeiro['mensagem']}", 422, primeiro["campo"], detalhes
        )

    @app.errorhandler(NaoEncontrado)
    def _nao_encontrado(erro: NaoEncontrado):
        return resposta_erro(str(erro), 404)

    @app.errorhandler(HTTPException)
    def _http(erro: HTTPException):
        if not request.path.startswith("/api/"):
            return erro
        return resposta_erro(_mensagem_http(erro), erro.code or 500)

    @app.errorhandler(Exception)
    def _nao_previsto(erro: Exception):
        # Os tratadores acima são mais específicos e têm precedência. Este pega o resto: o
        # detalhe vai para o log, e quem chamou recebe uma mensagem sem nada interno.
        current_app.logger.exception("Erro não previsto em %s %s", request.method, request.path)
        return resposta_erro("Erro interno no servidor. Tente de novo em instantes.", 500)
