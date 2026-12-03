"""Desfazer a exclusão: POST /api/areas/<id>/restaurar e /api/estabelecimentos/<id>/restaurar."""

import pytest

A, B, D = 1, 2, 4


def _classes(cliente, area_id):
    return cliente.get(f"/api/areas/{area_id}").get_json()["properties"]["classes"]


def test_restaurar_area_devolve_o_mesmo_corpo_do_get_e_o_mesmo_id(cliente):
    antes = cliente.get(f"/api/areas/{B}").get_json()
    assert cliente.delete(f"/api/areas/{B}").status_code == 204
    assert cliente.get(f"/api/areas/{B}").status_code == 404

    r = cliente.post(f"/api/areas/{B}/restaurar")
    assert r.status_code == 200
    assert r.get_json() == antes
    assert r.get_json() == cliente.get(f"/api/areas/{B}").get_json()
    ids = [f["properties"]["id"] for f in cliente.get("/api/areas").get_json()["features"]]
    assert ids == [1, 2, 3, 4]


@pytest.mark.parametrize(
    ("rota", "mensagem"),
    [
        ("/api/areas/5/restaurar", "Área 5 não está na lixeira."),
        ("/api/estabelecimentos/5/restaurar", "Local 5 não está na lixeira."),
    ],
)
def test_restaurar_o_que_nao_esta_na_lixeira(cliente, rota, mensagem):
    r = cliente.post(rota)
    assert r.status_code == 404
    assert r.get_json() == {"erro": mensagem, "campo": None, "detalhes": []}


def test_restaurar_duas_vezes(cliente):
    cliente.delete(f"/api/areas/{A}")
    assert cliente.post(f"/api/areas/{A}/restaurar").status_code == 200
    r = cliente.post(f"/api/areas/{A}/restaurar")
    assert (r.status_code, r.get_json()["erro"]) == (404, "Área 1 não está na lixeira.")


def test_restaurar_area_igual_a_outra_cadastrada_depois_e_conflito(cliente):
    geometria = cliente.get(f"/api/areas/{B}").get_json()["geometry"]
    cliente.delete(f"/api/areas/{B}")
    criada = cliente.post("/api/areas", json={"nome": "Cópia", "geometry": geometria})
    assert criada.status_code == 201

    r = cliente.post(f"/api/areas/{B}/restaurar")
    assert r.status_code == 409
    assert r.get_json() == {
        "erro": "Já existe uma área com exatamente esses limites: Cópia.",
        "campo": "geometry",
        "detalhes": [],
    }
    # Depois de excluir a cópia, a original volta.
    cliente.delete(f"/api/areas/{criada.get_json()['properties']['id']}")
    assert cliente.post(f"/api/areas/{B}/restaurar").status_code == 200


def test_restaurar_local_reclassifica_a_area(cliente):
    # D só tem os locais 2 (escola) e 5 (indústria).
    assert _classes(cliente, D) == ["escolar", "industrial"]
    antes = cliente.get("/api/estabelecimentos/5").get_json()
    cliente.delete("/api/estabelecimentos/5")
    assert _classes(cliente, D) == ["escolar"]

    r = cliente.post("/api/estabelecimentos/5/restaurar")
    assert r.status_code == 200
    assert r.get_json() == antes
    assert _classes(cliente, D) == ["escolar", "industrial"]


def test_obter_um_registro(cliente):
    area = cliente.get(f"/api/areas/{A}").get_json()
    assert area["properties"]["id"] == A
    assert "ponto_do_rotulo" in area["properties"]
    local = cliente.get("/api/estabelecimentos/1").get_json()
    assert local["geometry"]["type"] == "Point"
    r = cliente.get("/api/estabelecimentos/99")
    assert (r.status_code, r.get_json()["erro"]) == (404, "Local 99 não encontrado.")
