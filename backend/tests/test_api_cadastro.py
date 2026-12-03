"""Rotas de cadastro: áreas e estabelecimentos."""

import pytest

from zoneamento import TAMANHO_MAXIMO_CORPO
from zoneamento.geo.validacao import MAXIMO_VERTICES
from zoneamento.servicos import cadastro

A, C, D = 1, 3, 4
NOVA = {
    "type": "Polygon",
    "coordinates": [
        [[-45.99, -23.34], [-45.98, -23.34], [-45.98, -23.33], [-45.99, -23.33], [-45.99, -23.34]]
    ],
}


def _classes(cliente):
    areas = cliente.get("/api/areas").get_json()["features"]
    return {f["properties"]["id"]: f["properties"]["classes"] for f in areas}


def test_lista_areas_classificadas(cliente):
    colecao = cliente.get("/api/areas").get_json()
    assert colecao["type"] == "FeatureCollection"
    d = next(f for f in colecao["features"] if f["properties"]["id"] == D)
    p = d["properties"]
    assert p["classes"] == ["escolar", "industrial"]
    assert (p["escolas"], p["industrias"], p["residencias"]) == (1, 1, 0)
    assert p["estabelecimentos"] == [2, 5]
    assert p["dentro_do_municipio"] is True
    assert p["area_km2"] > 0
    assert p["area_m2"] == pytest.approx(p["area_km2"] * 1e6, abs=500)
    assert p["perimetro_m"] > 0
    assert d["geometry"]["type"] == "Polygon"


def test_cria_area_e_devolve_ja_classificada(cliente):
    r = cliente.post("/api/areas", json={"nome": "Nova", "geometry": NOVA})
    assert r.status_code == 201
    p = r.get_json()["properties"]
    assert (p["id"], p["nome"], p["classes"], p["fonte"]) == (5, "Nova", [], "cadastro")
    # A precisão da grade deixa o anel em sentido horário na memória: a área tem de sair
    # positiva mesmo assim, e igual à lida de novo do disco.
    assert p["area_m2"] == pytest.approx(1_137_000, rel=1e-2)
    relida = cliente.get("/api/areas").get_json()["features"][-1]["properties"]
    assert (relida["area_m2"], relida["perimetro_m"]) == (p["area_m2"], p["perimetro_m"])


@pytest.mark.parametrize(
    ("corpo", "campo", "trecho"),
    [
        ({"geometry": NOVA}, "nome", "Campo obrigatório"),
        ({"nome": "x", "geometry": NOVA, "cor": "azul"}, "cor", "Campo não reconhecido"),
        ({"nome": " ", "geometry": NOVA}, "nome", "Informe um nome"),
        (
            {"nome": "x", "geometry": {"type": "Point", "coordinates": [0, 0]}},
            "geometry",
            "polígono",
        ),
    ],
)
def test_cria_area_com_erro(cliente, corpo, campo, trecho):
    r = cliente.post("/api/areas", json=corpo)
    assert r.status_code == 422
    erro = r.get_json()
    assert erro["campo"] == campo
    assert trecho in erro["erro"]


def test_area_igual_a_existente(cliente):
    a = cliente.get("/api/areas").get_json()["features"][0]
    r = cliente.post("/api/areas", json={"nome": "cópia", "geometry": a["geometry"]})
    assert r.status_code == 422
    assert "exatamente esses limites" in r.get_json()["erro"]


def test_corpo_que_nao_e_json(cliente):
    r = cliente.post("/api/areas", data="nome=x", content_type="text/plain")
    assert r.status_code == 422
    assert "objeto JSON" in r.get_json()["erro"]


def test_corpo_grande_demais(cliente):
    r = cliente.post(
        "/api/areas", data="x" * (TAMANHO_MAXIMO_CORPO + 1), content_type="application/json"
    )
    assert r.status_code == 413
    assert r.get_json()["erro"] == "O corpo da requisição passa do limite de 256 KB."


def test_limite_de_vertices_cabe_no_limite_do_corpo(cliente, poligono_regular):
    # Quem passa do teto de vértices recebe o motivo (422), não a recusa genérica do corpo (413).
    demais = poligono_regular(MAXIMO_VERTICES + 1)
    r = cliente.post("/api/areas", json={"nome": "Demais", "geometry": demais})
    assert r.status_code == 422
    assert "no máximo" in r.get_json()["erro"]
    no_limite = poligono_regular(MAXIMO_VERTICES)
    assert (
        cliente.post("/api/areas", json={"nome": "No limite", "geometry": no_limite}).status_code
        == 201
    )


def test_edita_e_exclui_area(cliente):
    r = cliente.patch(f"/api/areas/{A}", json={"nome": "Centro"})
    assert r.get_json()["properties"]["nome"] == "Centro"
    assert cliente.patch(f"/api/areas/{A}", json={}).status_code == 422
    assert cliente.delete(f"/api/areas/{A}").status_code == 204
    assert cliente.delete(f"/api/areas/{A}").status_code == 404
    assert cliente.patch("/api/areas/99", json={"nome": "x"}).status_code == 404


def test_registro_inexistente_diz_local_ou_area(cliente):
    r = cliente.delete("/api/estabelecimentos/999")
    assert (r.status_code, r.get_json()["erro"]) == (404, "Local 999 não encontrado.")
    r = cliente.delete("/api/areas/99")
    assert (r.status_code, r.get_json()["erro"]) == (404, "Área 99 não encontrada.")


def test_area_excluida_antes_da_resposta(cliente, monkeypatch):
    # Outra requisição exclui a área entre a gravação e a leitura que monta a resposta.
    def editar_e_perder(repo, area_id, *_):
        repo.remover("areas", area_id)

    monkeypatch.setattr(cadastro, "editar_area", editar_e_perder)
    r = cliente.patch(f"/api/areas/{A}", json={"nome": "Centro"})
    assert r.status_code == 404
    assert r.get_json()["erro"] == f"Área {A} não encontrada."


def test_local_excluido_antes_da_resposta(cliente, monkeypatch):
    # O mesmo com um local: a mensagem usa o nome da interface, não o da camada.
    def editar_e_perder(repo, estabelecimento_id, *_):
        repo.remover("estabelecimentos", estabelecimento_id)

    monkeypatch.setattr(cadastro, "editar_estabelecimento", editar_e_perder)
    r = cliente.patch("/api/estabelecimentos/1", json={"nome": "Outro"})
    assert r.status_code == 404
    assert r.get_json()["erro"] == "Local 1 não encontrado."


def test_escola_reclassifica_area_residencial(cliente):
    assert _classes(cliente)[C] == ["residencial"]
    r = cliente.post(
        "/api/estabelecimentos",
        json={"nome": "Escola nova", "tipo": "escola", "lat": -23.3250, "lng": -45.9650},
    )
    assert r.status_code == 201
    assert r.get_json()["properties"]["tipo"] == "escola"
    assert _classes(cliente)[C] == ["escolar"]


def test_estabelecimentos_crud(cliente):
    colecao = cliente.get("/api/estabelecimentos").get_json()
    assert len(colecao["features"]) == 9
    r = cliente.patch("/api/estabelecimentos/1", json={"tipo": "industria"})
    assert r.get_json()["properties"]["tipo"] == "industria"
    assert _classes(cliente)[A] == ["industrial"]
    assert cliente.delete("/api/estabelecimentos/1").status_code == 204
    assert _classes(cliente)[A] == ["residencial"]


@pytest.mark.parametrize(
    ("corpo", "campo"),
    [
        ({"nome": "x", "tipo": "escola", "lat": "abc", "lng": -45.9}, "lat"),
        ({"nome": "x", "tipo": "fabrica", "lat": -23.3, "lng": -45.9}, "tipo"),
        ({"nome": "x", "tipo": "escola", "lat": 95, "lng": -45.9}, "lat"),
        # O JSON do Python aceita NaN, e o pydantic também: quem recusa é a validação do domínio.
        ({"nome": "x", "tipo": "escola", "lat": -23.3, "lng": float("nan")}, "lng"),
    ],
)
def test_estabelecimento_invalido(cliente, corpo, campo):
    r = cliente.post("/api/estabelecimentos", json=corpo)
    assert r.status_code == 422
    assert r.get_json()["campo"] == campo


def test_mover_estabelecimento_com_uma_coordenada_so(cliente):
    r = cliente.patch("/api/estabelecimentos/1", json={"lat": -23.3})
    assert r.status_code == 422
    assert r.get_json()["campo"] == "lng"
