"""O contrato de saída: cada resposta real cabe no seu modelo, e o openapi.json está em dia."""

import json

import pytest
from pydantic import BaseModel, ValidationError

from zoneamento.api import respostas
from zoneamento.api.contrato import ARQUIVO_OPENAPI, documento_openapi, rotas_sem_contrato

NOVA = {
    "type": "Polygon",
    "coordinates": [
        [[-45.99, -23.34], [-45.98, -23.34], [-45.98, -23.33], [-45.99, -23.33], [-45.99, -23.34]]
    ],
}


def _valida(modelo: type[BaseModel], resposta) -> None:
    assert resposta.status_code < 300, resposta.get_json()
    modelo.model_validate(resposta.get_json())


@pytest.mark.parametrize(
    ("rota", "modelo"),
    [
        ("/api/saude", respostas.Saude),
        ("/api/areas", respostas.ColecaoAreas),
        ("/api/areas/1", respostas.FeatureArea),
        ("/api/estabelecimentos", respostas.ColecaoEstabelecimentos),
        ("/api/estabelecimentos/1", respostas.FeatureEstabelecimento),
        ("/api/consulta?lat=-23.3040&lng=-45.9600", respostas.Consulta),
        ("/api/sobreposicoes", respostas.ColecaoSobreposicoes),
        ("/api/municipio", respostas.Municipio),
        ("/api/conjuntos/operacao?a=1&b=4&op=uniao", respostas.ResultadoOperacao),
        ("/api/conjuntos/operacao?a=1&b=3&op=interseccao", respostas.ResultadoOperacao),
        ("/api/conjuntos/relacoes?a=1&b=4", respostas.Relacoes),
        ("/api/conjuntos/produto", respostas.Produto),
        ("/api/conjuntos/partes", respostas.Partes),
        ("/api/teoria/trechos", respostas.Trechos),
        ("/api/metadados", respostas.Metadados),
    ],
)
def test_leituras_cabem_no_contrato(cliente, rota, modelo):
    _valida(modelo, cliente.get(rota))


def test_escritas_cabem_no_contrato(cliente):
    _valida(respostas.FeatureArea, cliente.post("/api/areas", json={"nome": "N", "geometry": NOVA}))
    _valida(respostas.FeatureArea, cliente.patch("/api/areas/5", json={"nome": "M"}))
    cliente.delete("/api/areas/5")
    _valida(respostas.FeatureArea, cliente.post("/api/areas/5/restaurar"))
    local = {"nome": "E", "tipo": "escola", "lat": -23.3, "lng": -45.96}
    _valida(respostas.FeatureEstabelecimento, cliente.post("/api/estabelecimentos", json=local))
    _valida(
        respostas.FeatureEstabelecimento,
        cliente.patch("/api/estabelecimentos/10", json={"tipo": "industria"}),
    )
    cliente.delete("/api/estabelecimentos/10")
    _valida(respostas.FeatureEstabelecimento, cliente.post("/api/estabelecimentos/10/restaurar"))


@pytest.mark.parametrize(
    "pedido",
    [
        ("get", "/api/areas/99"),
        ("post", "/api/areas/99/restaurar"),
        ("get", "/api/consulta?lat=x&lng=1"),
        ("post", "/api/areas"),
        ("get", "/api/nao-existe"),
    ],
)
def test_erros_cabem_no_contrato(cliente, pedido):
    metodo, rota = pedido
    respostas.Erro.model_validate(getattr(cliente, metodo)(rota, json={}).get_json())


def test_o_contrato_recusa_o_que_falta():
    # Sem isso, o teste acima passaria com qualquer modelo.
    with pytest.raises(ValidationError):
        respostas.Saude.model_validate({"status": "ok", "areas": 1})
    with pytest.raises(ValidationError):
        respostas.Relacoes.model_validate({"a": {"id": 1, "nome": "A"}, "extra": True})


def test_toda_rota_da_api_tem_contrato(app):
    assert rotas_sem_contrato(app) == []


def test_openapi_json_em_dia(app):
    # Compara o conteúdo, não o texto: o prettier reformata o arquivo no commit.
    gravado = json.loads(ARQUIVO_OPENAPI.read_text(encoding="utf-8"))
    assert gravado == documento_openapi(app), (
        "backend/openapi.json está desatualizado: rode `uv run flask --app zoneamento openapi`."
    )


def test_openapi_descreve_as_rotas_novas(app):
    documento = documento_openapi(app)
    restaurar = documento["paths"]["/api/areas/{area_id}/restaurar"]["post"]
    assert set(restaurar["responses"]) == {"200", "404", "409"}
    listar = documento["paths"]["/api/areas"]["get"]
    assert "304" in listar["responses"]
    assert documento["paths"]["/api/consulta"]["get"]["parameters"][0]["name"] == "lat"
