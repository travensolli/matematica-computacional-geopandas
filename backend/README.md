# zoneamento (backend)

API do PRJ.15 em Flask. O GeoPandas faz o papel do banco de dados e todo o cruzamento geoespacial:
as camadas são GeoDataFrames gravados em GeoJSON, e as operações são as da teoria dos conjuntos.

## Como rodar

```bash
uv sync                                         # cria .venv com as versões de uv.lock
uv run flask --app zoneamento run --port 5000
```

O `uv.lock` fixa a versão de cada dependência. Para mudar uma delas, edite o `pyproject.toml` e
rode `uv lock`. Sem o uv, `pip install -e . --group dev` (pip 25.1 ou mais novo) instala as
dependências pelo `pyproject.toml`, sem as versões travadas.

Na primeira execução, `dados/execucao/` é preenchido com a semente de Jacareí de `dados/semente/`.

## Variáveis de ambiente

| Variável             | Padrão                    | Para que serve                                               |
| -------------------- | ------------------------- | ------------------------------------------------------------ |
| `ZONEAMENTO_DADOS`   | `backend/dados/execucao/` | Onde fica o cadastro em uso (os GeoJSON gravados pela API)   |
| `ZONEAMENTO_SEMENTE` | `backend/dados/semente/`  | De onde vem o cadastro inicial, copiado se o anterior faltar |

No Docker, as duas apontam para `/dados` (um volume) e para a semente copiada na imagem.

## Mapa do pacote

| Módulo                         | Responsabilidade                                                           |
| ------------------------------ | -------------------------------------------------------------------------- |
| `dominio/tipos.py`             | Tipos de local (`TipoEstabelecimento`) e classes de área                   |
| `dominio/classificacao.py`     | A regra das classes sobre `set` do Python e o conjunto das partes de T     |
| `geo/conjuntos.py`             | Pertinência, igualdade, inclusão, união, intersecção, diferenças e produto |
| `geo/zoneamento.py`            | Classificação das áreas, consulta de ponto e sobreposições                 |
| `geo/operacoes.py`             | Operações e relações entre duas áreas, e o resumo do produto cartesiano    |
| `geo/medidas.py`, `geo/crs.py` | Área em km², medida em SIRGAS 2000 / UTM 23S                               |
| `geo/validacao.py`             | Nome, tipo, coordenada e polígono, com mensagens em português              |
| `repositorio/camadas.py`       | Camadas em memória gravadas em GeoJSON, com escrita atômica e trava        |
| `servicos/cadastro.py`         | Casos de uso do cadastro, incluindo a recusa de área igual a outra         |
| `api/`                         | Blueprints, contrato pydantic, serialização GeoJSON e erros em JSON        |
| `config.py`                    | Diretórios de dados e da semente, lidos do ambiente                        |

## API

Os locais (escolas, indústrias e residências) ficam em `/api/estabelecimentos`: rotas, chaves
e o arquivo da camada mantêm o nome antigo até o PRJ.17.

| Método        | Rota                                | Função                                                                          |
| ------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| GET           | `/api/saude`                        | Verificação de funcionamento                                                    |
| GET           | `/api/municipio`                    | O universo U, limite de Jacareí                                                 |
| GET, POST     | `/api/areas`                        | Áreas já classificadas / cria `{nome, geometry}`                                |
| PATCH, DELETE | `/api/areas/<id>`                   | Renomeia ou redesenha / exclui                                                  |
| GET, POST     | `/api/estabelecimentos`             | Locais: lista / cria `{nome, tipo, lat, lng}`                                   |
| PATCH, DELETE | `/api/estabelecimentos/<id>`        | Edita ou move / exclui um local                                                 |
| GET           | `/api/consulta?lat=&lng=`           | Classes do ponto e áreas que o contêm                                           |
| GET           | `/api/sobreposicoes`                | A ∩ B para cada par de áreas que se sobrepõem                                   |
| GET           | `/api/conjuntos/operacao?a=&b=&op=` | `uniao`, `interseccao`, `diferenca`, `diferenca_inversa`, `diferenca_simetrica` |
| GET           | `/api/conjuntos/relacoes?a=&b=`     | Igualdade, inclusão e disjunção                                                 |
| GET           | `/api/conjuntos/produto`            | Pares de E × A e os que têm e ∈ a                                               |
| GET           | `/api/conjuntos/partes`             | P(T) classificado pela regra real                                               |
| GET           | `/api/teoria/trechos`               | Código-fonte das funções de conjuntos, para a tela Teoria                       |

Entrada recusada responde 422 e registro inexistente responde 404, sempre como
`{erro, campo, detalhes}`.

## Exemplos

Respostas reais, com a semente de Jacareí; as coordenadas das geometrias foram abreviadas.

**Consultar um ponto** no polo industrial da Via Dutra:

```bash
curl "http://127.0.0.1:5000/api/consulta?lat=-23.285&lng=-45.98"
```

```json
{
  "ponto": { "lat": -23.285, "lng": -45.98 },
  "classes": ["escolar", "industrial"],
  "areas": [
    { "id": 3, "nome": "Polo industrial da Via Dutra", "classes": ["escolar", "industrial"] }
  ],
  "total_areas": 7,
  "resumo": "Área escolar e industrial."
}
```

**Cadastrar uma área.** A resposta (201) já traz a classificação:

```bash
curl -X POST http://127.0.0.1:5000/api/areas -H "content-type: application/json" \
  -d '{"nome": "Quadra de exemplo", "geometry": {"type": "Polygon", "coordinates":
      [[[-45.97, -23.31], [-45.969, -23.31], [-45.969, -23.309], [-45.97, -23.309], [-45.97, -23.31]]]}}'
```

```json
{
  "type": "Feature",
  "properties": {
    "id": 8,
    "nome": "Quadra de exemplo",
    "fonte": "cadastro",
    "criado_em": "2026-11-29T18:43:47",
    "escolas": 0,
    "industrias": 0,
    "residencias": 0,
    "tipos_presentes": [],
    "classes": [],
    "estabelecimentos": [],
    "area_km2": 0.011,
    "dentro_do_municipio": true
  },
  "geometry": { "type": "Polygon", "coordinates": ["…"] }
}
```

**Entrada recusada (422).** Pela regra do domínio e pela estrutura do corpo:

```json
{
  "erro": "Polígono inválido: as arestas do polígono se cruzam.",
  "campo": "geometry",
  "detalhes": []
}
```

```json
{
  "erro": "lat: Deve ser um número.",
  "campo": "lat",
  "detalhes": [{ "campo": "lat", "mensagem": "Deve ser um número." }]
}
```

**Operar duas áreas e compará-las**, o entorno da Fatec (1) e o Parque da Cidade (7):

```bash
curl "http://127.0.0.1:5000/api/conjuntos/operacao?a=1&b=7&op=interseccao"
curl "http://127.0.0.1:5000/api/conjuntos/relacoes?a=1&b=7"
```

```json
{
  "operacao": "interseccao",
  "a": { "id": 1, "nome": "Entorno da Fatec Jacareí" },
  "b": { "id": 7, "nome": "Parque da Cidade" },
  "vazio": false,
  "geometria": { "type": "Polygon", "coordinates": ["…"] },
  "area_km2": 0.036,
  "estabelecimentos": []
}
```

```json
{
  "a": { "id": 1, "nome": "Entorno da Fatec Jacareí" },
  "b": { "id": 7, "nome": "Parque da Cidade" },
  "iguais": false,
  "a_subconjunto_b": false,
  "b_subconjunto_a": true,
  "a_subconjunto_proprio_b": false,
  "b_subconjunto_proprio_a": true,
  "disjuntos": false
}
```

**Excluir** responde 204, sem corpo: `curl -X DELETE http://127.0.0.1:5000/api/areas/8`.

## Dados

```bash
uv run flask --app zoneamento semear --reset   # volta à semente (com o servidor parado)
uv run python scripts/baixar_fontes.py         # IBGE e OpenStreetMap para dados/brutos/
uv run python scripts/montar_semente.py        # remonta dados/semente/
```

## Testes e qualidade

```bash
uv run pytest --cov=zoneamento
uv run ruff check . && uv run ruff format --check .
```

Os testes usam o exemplo sintético de `tests/fixtures/` (áreas e respostas conhecidas) e conferem
também os casos de demonstração da semente de Jacareí.
