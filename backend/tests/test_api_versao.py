"""Versão do cadastro na API: ETag, 304, Location, derivados por versão e a trava do diretório."""

import logging

import pytest

from zoneamento import create_app
from zoneamento.api.erros import INDISPONIVEL
from zoneamento.config import Config
from zoneamento.repositorio import camadas
from zoneamento.servicos import leitura

LISTAGENS = [
    "/api/areas",
    "/api/estabelecimentos",
    "/api/sobreposicoes",
    "/api/municipio",
    "/api/conjuntos/produto",
]
NOVA = {
    "type": "Polygon",
    "coordinates": [
        [[-45.99, -23.34], [-45.98, -23.34], [-45.98, -23.33], [-45.99, -23.33], [-45.99, -23.34]]
    ],
}


@pytest.mark.parametrize("rota", LISTAGENS)
def test_listagem_com_etag_responde_304_sem_corpo(cliente, rota):
    primeira = cliente.get(rota)
    etag = primeira.headers["ETag"]
    assert primeira.status_code == 200
    assert "no-cache" in primeira.headers["Cache-Control"]

    r = cliente.get(rota, headers={"If-None-Match": etag})
    assert r.status_code == 304
    assert r.get_data() == b""
    assert r.headers["ETag"] == etag
    # O gzip do nginx enfraquece o ETag; a comparação do If-None-Match é a fraca.
    assert cliente.get(rota, headers={"If-None-Match": f"W/{etag}"}).status_code == 304


def test_gravar_muda_o_etag(cliente):
    etag = cliente.get("/api/areas").headers["ETag"]
    cliente.post("/api/areas", json={"nome": "Nova", "geometry": NOVA})
    r = cliente.get("/api/areas", headers={"If-None-Match": etag})
    assert r.status_code == 200
    assert r.headers["ETag"] != etag
    assert len(r.get_json()["features"]) == 5


def test_o_etag_muda_quando_o_servidor_reinicia(tmp_path, semente):
    dados = tmp_path / "dados"
    primeira = create_app(Config(dados, semente))
    etag = primeira.test_client().get("/api/areas").headers["ETag"]
    primeira.extensions["repositorio"].fechar()
    # O sistema novo pode mudar o formato da resposta sem mudar o cadastro.
    segunda = create_app(Config(dados, semente)).test_client()
    assert segunda.get("/api/areas", headers={"If-None-Match": etag}).status_code == 200


def test_location_nas_respostas_201(cliente):
    r = cliente.post("/api/areas", json={"nome": "Nova", "geometry": NOVA})
    assert r.headers["Location"] == "/api/areas/5"
    assert cliente.get(r.headers["Location"]).get_json() == r.get_json()

    corpo = {"nome": "Escola nova", "tipo": "escola", "lat": -23.3, "lng": -45.96}
    r = cliente.post("/api/estabelecimentos", json=corpo)
    assert r.headers["Location"] == "/api/estabelecimentos/10"
    assert cliente.get(r.headers["Location"]).get_json() == r.get_json()


def test_derivados_calculados_uma_vez_por_versao(cliente, monkeypatch):
    chamadas = []
    classificar = leitura.classificar_areas

    def contar(*args):
        chamadas.append(1)
        return classificar(*args)

    monkeypatch.setattr(leitura, "classificar_areas", contar)
    cliente.get("/api/areas")
    cliente.get("/api/areas")
    cliente.get("/api/consulta?lat=-23.3040&lng=-45.9600")
    cliente.get("/api/areas/1")
    assert len(chamadas) == 1
    cliente.delete("/api/estabelecimentos/1")
    cliente.get("/api/areas")
    cliente.get("/api/consulta?lat=-23.3040&lng=-45.9600")
    assert len(chamadas) == 2


def test_dois_servidores_no_mesmo_diretorio(tmp_path, semente, monkeypatch, caplog):
    monkeypatch.setattr(camadas, "ESPERA_TRAVA", 0)
    dados = tmp_path / "dados"
    no_ar = create_app(Config(dados, semente)).test_client()
    assert no_ar.get("/api/saude").status_code == 200

    # Criar a aplicação não trava; abrir o cadastro, na primeira requisição, sim.
    outro = create_app(Config(dados, semente))
    with caplog.at_level(logging.ERROR):
        r = outro.test_client().get("/api/saude")
    assert r.status_code == 503
    assert r.get_json()["erro"] == INDISPONIVEL
    # O motivo, com o diretório e o conselho para quem opera o servidor, vai só para o log.
    assert "já está aberto por outro processo" in caplog.text

    # O semear --reset com o servidor no ar recusa, em vez de ter o reset desfeito depois.
    resultado = outro.test_cli_runner().invoke(args=["semear", "--reset"])
    assert resultado.exit_code == 1
    assert "Pare o servidor e tente de novo." in resultado.output
    assert no_ar.get("/api/saude").get_json()["areas"] == 4


def test_cadastro_ilegivel_responde_503_sem_detalhes_internos(tmp_path, semente, caplog):
    dados = tmp_path / "dados"
    app = create_app(Config(dados, semente))
    assert app.test_client().get("/api/saude").status_code == 200
    app.extensions["repositorio"].fechar()
    for copia in dados.glob("*.bak"):
        copia.unlink()
    (dados / "areas.geojson").write_text("{", encoding="utf-8")

    with caplog.at_level(logging.ERROR):
        r = app.test_client().get("/api/areas")
    assert r.status_code == 503
    assert r.get_json() == {"erro": INDISPONIVEL, "campo": None, "detalhes": []}
    assert str(tmp_path) not in r.get_data(as_text=True)
    assert "areas.geojson não pôde ser lido" in caplog.text

    # O caminho de volta é o que a mensagem do log ensina: o semear --reset, servidor parado.
    resultado = app.test_cli_runner().invoke(args=["semear", "--reset"])
    assert resultado.exit_code == 0, resultado.output
    assert "4 áreas e 9 locais em " in resultado.output
    assert app.test_client().get("/api/areas").status_code == 200
