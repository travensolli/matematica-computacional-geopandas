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

### O diretório de dados

Além das camadas (`areas.geojson`, `estabelecimentos.geojson`, `municipio.geojson`), o diretório
de dados guarda:

| Arquivo          | Para que serve                                                                        |
| ---------------- | ------------------------------------------------------------------------------------- |
| `meta.json`      | O último id dado em cada camada e a versão do cadastro; um id excluído não volta      |
| `*.bak`          | A versão anterior de cada camada, para o caso de o arquivo em uso aparecer corrompido |
| `.trava`         | A trava do processo que abriu o cadastro; o sistema operacional a solta no fim        |
| `*.corrompido-*` | Um arquivo que não se leu na abertura, guardado para diagnóstico                      |

Um diretório de antes desses arquivos (o volume do Docker de uma versão anterior) abre sem
cuidado nenhum: o contador de ids parte do maior id gravado e o `meta.json` é criado.

O cadastro é aberto no primeiro uso, não quando a aplicação é criada, sob uma trava de arquivo:
um segundo processo no mesmo diretório responde 503, e o log diz "já está aberto por outro
processo". Por isso o `flask semear --reset` com o servidor no ar recusa, em vez de ter o reset
desfeito pela próxima gravação do servidor. Cada gravação vai para um temporário com nome único, passa por
`fsync`, copia a versão anterior para o `.bak` e só então troca o arquivo (`os.replace`); se um
arquivo não se lê na abertura, o cadastro abre pelo `.bak`, com uma linha de erro no log. Um
arquivo de camada ausente é camada vazia, mesmo com o `.bak` ao lado.

Se nem o `.bak` se lê, a API responde 503 com uma mensagem fixa ("O cadastro está indisponível
no momento"), e o caminho do arquivo e o motivo vão só para o log. A saída é voltar à semente
com o servidor parado, o que descarta o cadastro: o `semear --reset` não lê as camadas atuais
antes de copiar a semente. No Docker:

```bash
docker compose stop api
docker compose run --rm api flask --app zoneamento semear --reset
docker compose up -d
```

## Variáveis de ambiente

| Variável             | Padrão                    | Para que serve                                               |
| -------------------- | ------------------------- | ------------------------------------------------------------ |
| `ZONEAMENTO_DADOS`   | `backend/dados/execucao/` | Onde fica o cadastro em uso (os GeoJSON gravados pela API)   |
| `ZONEAMENTO_SEMENTE` | `backend/dados/semente/`  | De onde vem o cadastro inicial, copiado se o anterior faltar |
| `ZONEAMENTO_LOG`     | `INFO`                    | Nível do log do pacote (`DEBUG`, `INFO`, `WARNING`, `ERROR`) |

No Docker, as duas apontam para `/dados` (um volume) e para a semente copiada na imagem. A API
roda com o usuário `zoneamento`, sem root: o `entrada.sh` acerta o dono de `/dados` na subida,
inclusive num volume criado por uma versão anterior, e troca de usuário antes do gunicorn.

## Mapa do pacote

| Módulo                         | Responsabilidade                                                           |
| ------------------------------ | -------------------------------------------------------------------------- |
| `dominio/tipos.py`             | Tipos de local (`TipoEstabelecimento`) e classes de área                   |
| `dominio/classificacao.py`     | A regra das classes sobre `set` do Python e o conjunto das partes de T     |
| `dominio/erros.py`             | Entrada recusada (422), registro inexistente (404) e conflito (409)        |
| `geo/conjuntos.py`             | Pertinência, igualdade, inclusão, união, intersecção, diferenças e produto |
| `geo/zoneamento.py`            | Classificação das áreas, consulta de ponto e sobreposições                 |
| `geo/operacoes.py`             | Operações e relações entre duas áreas, e o resumo do produto cartesiano    |
| `geo/medidas.py`, `geo/crs.py` | Área e perímetro medidos no elipsoide WGS 84 (`pyproj.Geod`)               |
| `geo/rotulos.py`               | Ponto do rótulo: o mais afastado das bordas da parte visível de cada área  |
| `geo/validacao.py`             | Nome, tipo, coordenada e polígono, com mensagens em português              |
| `servicos/porta.py`            | A porta `Repositorio` (um `Protocol`): o que os casos de uso pedem         |
| `servicos/cadastro.py`         | Casos de uso do cadastro: recusa de área igual a outra e restauração       |
| `servicos/leitura.py`          | Casos de uso de leitura, com os derivados calculados uma vez por versão    |
| `repositorio/camadas.py`       | Camadas em memória gravadas em GeoJSON, `meta.json` e lixeira              |
| `repositorio/arquivos.py`      | Gravação durável: temporário, `fsync`, cópia `.bak` e `os.replace`         |
| `repositorio/trava.py`         | Trava de arquivo no diretório de dados, em Linux, macOS e Windows          |
| `api/`                         | Blueprints, contrato pydantic, ETag, serialização GeoJSON e erros em JSON  |
| `api/respostas.py`             | Modelos de saída de cada rota, que geram o `openapi.json`                  |
| `registro.py`                  | Log do pacote com o id de cada requisição (`X-Request-ID`)                 |
| `config.py`                    | Diretórios de dados e da semente, lidos do ambiente                        |

## API

Os locais (escolas, indústrias e residências) ficam em `/api/estabelecimentos`: rotas, chaves
e o arquivo da camada mantêm o nome antigo até o PRJ.17.

| Método             | Rota                                   | Função                                                                          |
| ------------------ | -------------------------------------- | ------------------------------------------------------------------------------- |
| GET                | `/api/saude`                           | Verificação de funcionamento, com a versão do cadastro                          |
| GET                | `/api/municipio`                       | O universo U, limite de Jacareí                                                 |
| GET, POST          | `/api/areas`                           | Áreas já classificadas / cria `{nome, geometry}`                                |
| GET, PATCH, DELETE | `/api/areas/<id>`                      | Uma área / renomeia ou redesenha / exclui (vai para a lixeira)                  |
| POST               | `/api/areas/<id>/restaurar`            | Desfaz a exclusão, com o mesmo id                                               |
| GET, POST          | `/api/estabelecimentos`                | Locais: lista / cria `{nome, tipo, lat, lng}`                                   |
| GET, PATCH, DELETE | `/api/estabelecimentos/<id>`           | Um local / edita ou move / exclui (vai para a lixeira)                          |
| POST               | `/api/estabelecimentos/<id>/restaurar` | Desfaz a exclusão de um local, com o mesmo id                                   |
| GET                | `/api/consulta?lat=&lng=`              | Classes do ponto e áreas que o contêm                                           |
| GET                | `/api/sobreposicoes`                   | A ∩ B para cada par de áreas que se sobrepõem                                   |
| GET                | `/api/conjuntos/operacao?a=&b=&op=`    | `uniao`, `interseccao`, `diferenca`, `diferenca_inversa`, `diferenca_simetrica` |
| GET                | `/api/conjuntos/relacoes?a=&b=`        | Igualdade, inclusão e disjunção                                                 |
| GET                | `/api/conjuntos/produto`               | Pares de E × A e os que têm e ∈ a                                               |
| GET                | `/api/conjuntos/partes`                | P(T) classificado pela regra real                                               |
| GET                | `/api/teoria/trechos`                  | Código-fonte das funções de conjuntos, para a tela Teoria                       |
| GET                | `/api/metadados`                       | Fonte, data, escala e licença de cada camada, e o referencial dos cálculos      |

Entrada recusada responde 422, registro inexistente 404, conflito com o estado do cadastro 409
e cadastro indisponível (aberto por outro processo, ou ilegível) 503, sempre como
`{erro, campo, detalhes}`. O contrato de cada rota está em `openapi.json` (OpenAPI 3.1), gerado a
partir dos modelos de `api/respostas.py` por `uv run flask --app zoneamento openapi`; um teste
falha se ele ficar desatualizado.

**Desfazer exclusão.** O `DELETE` guarda o registro inteiro numa lixeira em memória (até 100 por
camada). `POST .../<id>/restaurar` o devolve com o mesmo id e a mesma data de criação e responde
200 com o mesmo corpo do `GET` do registro. Fora da lixeira, 404 ("Área 5 não está na
lixeira."); se, depois da exclusão, outra área com exatamente os mesmos limites foi cadastrada, 409. A lixeira some quando o processo reinicia e quando o cadastro volta à semente.

**Versão, ETag e Location.** O cadastro tem uma versão que cresce a cada gravação. As listagens
(`/api/areas`, `/api/estabelecimentos`, `/api/sobreposicoes`, `/api/municipio` e
`/api/conjuntos/produto`) respondem com `ETag` (a versão e uma marca sorteada a cada início do
servidor) e `Cache-Control: no-cache`; com `If-None-Match` igual, 304 sem corpo, e o navegador
entrega à página o corpo que guardou. A classificação, o teste A ⊆ U, o ponto do rótulo, as
sobreposições e o produto são calculados uma vez por versão. O `POST` que cria responde 201 com
`Location` apontando para o registro novo.

**Log.** Cada linha do log traz o id da requisição, que vem do cabeçalho `X-Request-ID` (se um
proxy o manda) ou é sorteado e volta na resposta. No Docker, o gunicorn escreve também o log de
acesso, com o tempo de resposta e o mesmo id.

### Medidas e propriedades derivadas

Cada área chega com propriedades calculadas a cada leitura e nunca gravadas no GeoJSON:

| Propriedade                  | O que é                                                               |
| ---------------------------- | --------------------------------------------------------------------- |
| `escolas`, `industrias`, ... | Quantos elementos de E(a) há de cada tipo; E(a) em `estabelecimentos` |
| `tipos_presentes`, `classes` | T(a) e as classes que a regra dá a ele                                |
| `area_m2`, `perimetro_m`     | Área (m²) e perímetro do contorno externo (m), com uma casa decimal   |
| `area_km2`                   | A mesma área em km², com três casas, mantida por compatibilidade      |
| `dentro_do_municipio`        | A ⊆ U contra o limite do município, ou `null` sem o limite            |
| `ponto_do_rotulo`            | `[lng, lat]` onde escrever o nome da área no mapa                     |

**Área geodésica.** Grau não é unidade de comprimento, e uma projeção de zona fixa só vale perto
da zona. A área e o perímetro são medidos sobre o elipsoide WGS 84 com
`pyproj.Geod.geometry_area_perimeter`, como o PostGIS faz com `geography`. Cada polígono é
orientado antes (anel externo anti-horário), porque o `Geod` dá área negativa ao anel horário, e
a precisão da grade aplicada no cadastro pode inverter o sentido do anel. Em Jacareí, a medida
geodésica fica cerca de 0,056% acima da medida em SIRGAS 2000 / UTM 23S, e a do município
(464,29 km²) fica a 0,003% da área oficial do IBGE (464,272 km²). O resultado das operações
(`area_m2`, `area_km2`), as sobreposições (`area_m2`, arredondada ao m²) e o município
(`area_m2`, `area_km2` com uma casa) são medidos da mesma forma. O UTM 23S ficou só para construir
geometrias com distâncias em metros, como o buffer de 1 km da semente.

**Ponto do rótulo.** O cálculo supõe que o mapa desenhe as áreas da maior para a menor
(`area_m2` decrescente, `id` crescente no empate), cada uma cobrindo as anteriores; o mapa precisa
seguir essa ordem para o rótulo cair na parte que se vê. O rótulo de uma área vai para o ponto mais
afastado das bordas (`shapely.ops.polylabel`) da parte dela que fica à vista: a área menos a união
das que são desenhadas por cima e a cruzam. Se essa parte se divide, vale a maior; se some, vale
a área inteira. A longitude é escalada por cos φ antes do cálculo, para o "mais afastado" valer
em metros. O ponto só é calculado nas rotas de `/api/areas`; a consulta de ponto não o usa. Na
semente, os rótulos do Raio de 1 km, do Entorno da Fatec e do Parque da Cidade, que são
aninhados, ficam a mais de 600 m um do outro.

**Metadados.** `GET /api/metadados` devolve `dados/semente/metadados.json`, lido e validado uma
vez, quando a aplicação é criada, sempre da pasta da semente (`ZONEAMENTO_SEMENTE`) e nunca do
cadastro em uso. Sem o arquivo, a resposta é `{"semente": null, "referencial": null,
"camadas": []}`. Cada camada lista as origens dos seus registros, com fonte, período, escala,
datum, licença, atribuição, data da extração e quantidade, e o município traz o aviso de que o
limite é generalizado (escala 1:250.000). Nesta semente, a data da extração do OpenStreetMap não
foi registrada, e o arquivo diz isso em `semente.observacao`.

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
    "area_m2": 11328.2,
    "area_km2": 0.011,
    "perimetro_m": 426.1,
    "dentro_do_municipio": true,
    "ponto_do_rotulo": [-45.9695, -23.3094592]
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
  "area_m2": 36226.4,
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

**Metadados das camadas** (trecho):

```bash
curl http://127.0.0.1:5000/api/metadados
```

```json
{
  "semente": {
    "montada_em": "2026-11-24",
    "observacao": "A data da extração do OpenStreetMap não foi registrada nesta semente: …"
  },
  "referencial": {
    "datum": "SIRGAS 2000 (IBGE) e WGS 84 (OpenStreetMap), tratados como equivalentes: …",
    "medidas": "Área e perímetro medidos no elipsoide WGS 84 (pyproj.Geod).",
    "exibicao": "Web Mercator (EPSG:3857), a projeção dos mapas de fundo.",
    "…": "…"
  },
  "camadas": [
    {
      "camada": "municipio",
      "titulo": "Limite do município",
      "aviso": "Limite generalizado, publicado na escala 1:250.000: de perto, o traço é aproximado.",
      "origens": [
        {
          "fonte": "IBGE, Malha Municipal 2022",
          "periodo": "2022",
          "escala": "1:250.000",
          "datum": "SIRGAS 2000",
          "area_oficial_km2": 464.272,
          "…": "…"
        }
      ]
    },
    "…"
  ]
}
```

**Excluir** responde 204, sem corpo: `curl -X DELETE http://127.0.0.1:5000/api/areas/8`.

## Dados

```bash
uv run flask --app zoneamento semear --reset   # volta à semente (com o servidor parado)
uv run flask --app zoneamento openapi          # regrava openapi.json a partir dos contratos
uv run python scripts/baixar_fontes.py         # IBGE e OpenStreetMap para dados/brutos/
uv run python scripts/montar_semente.py        # remonta dados/semente/
```

O `baixar_fontes.py` pede ao IBGE a malha municipal de 2022 com o período explícito, para o limite
não mudar sozinho quando sair uma malha nova, e guarda os metadados dela. O `montar_semente.py`
grava também `metadados.json`, com o `timestamp_osm_base` das respostas da Overpass como data da
extração. A data da montagem é a constante `MONTADA_EM` do script, atualizada à mão a cada
remontagem com dados novos: o script para se a Overpass trouxer uma data posterior a ela. O
`municipio.geojson` é copiado para o cadastro em uso junto com as outras camadas: quem já tem o
volume do Docker continua com o limite antigo depois de uma semente nova, até rodar
`semear --reset`.

## Testes e qualidade

```bash
uv run pytest --cov=zoneamento
uv run ruff check . && uv run ruff format --check .
uv run mypy
```

Os testes usam o exemplo sintético de `tests/fixtures/` (áreas e respostas conhecidas) e conferem
também os casos de demonstração da semente de Jacareí. As leis de conjuntos (comutatividade,
idempotência, inclusão e exclusão) são conferidas também com polígonos sorteados pelo Hypothesis
(`tests/test_propriedades_conjuntos.py`). Aviso vira erro no pytest (`filterwarnings = error`).

O mypy roda em modo estrito sobre `dominio`, `servicos` e `repositorio`. O ruff confere, além do
estilo, segurança (`S`), desempenho (`PERF`) e complexidade (`C90`, até 10). O CI roda tudo no
Python 3.14 e o pytest também no 3.12, a versão mínima do `requires-python`.

O frontend valida os seus dados simulados (`frontend/src/mocks/dados.ts`) contra o
`openapi.json`, num teste do Vitest (`src/mocks/contrato.test.ts`). Depois de mudar uma resposta,
rode `uv run flask --app zoneamento openapi`; o prettier formata o arquivo no commit.
