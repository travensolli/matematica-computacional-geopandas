# Conjuntos no mapa: classificação de áreas de Jacareí com Flask, GeoPandas e Leaflet

**Trabalho:** PRJ.15 — Matemática Computacional\
**Curso:** Desenvolvimento de Software Multiplataforma (Fatec Jacareí), 2º período\
**Tema:** teoria dos conjuntos aplicada ao cadastro e ao cruzamento geoespacial\
**Dupla:** [Gabriel Travensolli da Silva](https://github.com/travensolli) e
[Andrea Turibio](https://github.com/DeaTuribio)

---

## Resumo

Este trabalho resolve o PRJ.15: um sistema web que cadastra áreas (polígonos) e locais (escolas,
indústrias e residências) marcados no mapa, classifica cada área em escolar, industrial ou
residencial pelo que existe no seu interior e responde a que tipo de área pertence um ponto
escolhido no mapa, considerando que as áreas podem se sobrepor. Por orientação do professor, o
banco de dados pedido no PRJ.14 foi substituído pelo GeoPandas: as camadas são GeoDataFrames
gravados em GeoJSON, e todo cruzamento é uma operação da teoria dos conjuntos das notas de aula —
pertinência pela junção espacial (`sjoin`), união, intersecção e diferenças pelo `overlay`, produto
cartesiano pelo `merge`. A demonstração usa Jacareí: o limite do IBGE é o universo U, 74 escolas e
32 indústrias reais vêm do OpenStreetMap, a Fatec entra pela coordenada do material de apoio e sete
áreas cobrem todos os casos do enunciado, inclusive um polo industrial que é também escolar e uma
cadeia de subconjuntos próprios (Parque da Cidade ⊂ entorno da Fatec ⊂ raio de 1 km). O backend
Flask e o frontend React têm testes unitários, e os de ponta a ponta conferem a acessibilidade
WCAG 2.2 AA com o axe. A tela inicial do sistema é a parte teórica, que liga cada conceito do
material ao código que o executa.

**Palavras-chave:** teoria dos conjuntos; junção espacial; GeoPandas; ponto em polígono;
zoneamento.

> **Para começar:** `docker compose up --build` e abra <http://localhost:8080>. Sem Docker, veja o
> [Apêndice A](#apêndice-a--como-executar).

---

## Sumário

1. [Introdução](#1-introdução)
2. [Fundamentação teórica](#2-fundamentação-teórica)
3. [Implementação](#3-implementação)
4. [Resultados com Jacareí](#4-resultados-com-jacareí)
5. [Discussão](#5-discussão)
6. [Conclusão](#6-conclusão)
7. [Apêndice A — Como executar](#apêndice-a--como-executar)
8. [Apêndice B — Mapa do repositório](#apêndice-b--mapa-do-repositório)
9. [Apêndice C — Problemas comuns](#apêndice-c--problemas-comuns)
10. [Como contribuir e licença](#como-contribuir-e-licença)
11. [Referências](#referências)

---

## 1. Introdução

### 1.1 Enunciado

> **PRJ.14.** Desenvolva um sistema que permita efetuar o cadastro de polígonos descritivos de uma
> certa área. As áreas podem ser classificadas como áreas escolares (contendo ao menos uma escola)
> no interior do polígono, áreas industriais (contendo ao menos uma fábrica ou indústria no interior
> do polígono) ou áreas residenciais (contendo somente residências no interior do polígono). Seu
> sistema deve possuir um mapa para mostrar os polígonos das áreas cadastradas, sobrepostos aos
> mapas, e deve permitir que o usuário selecione um ponto do mapa e obtenha como resposta o tipo de
> área ao qual o ponto selecionado pertence. Considere que um polígono de uma área eventualmente
> pode ser sobreposto a outro (e.g., pode haver uma área industrial que ao mesmo tempo é escolar).
> Para resolver este problema, utilize a tecnologia Python com framework Flask, banco de dados
> PostgreSQL e tecnologia Leaflet no _front end_. Ilustre o funcionamento do seu sistema
> considerando a cidade da sua faculdade.
>
> **PRJ.15.** Repita o projeto PRJ.13. mas utilizando como tecnologia para cadastro e cruzamento
> geoespacial o framework GeoPandas.

Duas observações valem para todo o trabalho e estão registradas em
[`docs/decisoes.md`](docs/decisoes.md):

- **Erro material:** o PRJ.15 cita o PRJ.13, que é o modelo Naive Bayes de auto complementação de
  texto. O projeto repetido é o PRJ.14, como o professor confirmou.
- **Sem banco de dados:** o professor orientou usar o GeoPandas no lugar do PostgreSQL. O próprio
  material reforça a leitura, porque o PRJ.17 pede o PRJ.15 com operações em banco de dados.

### 1.2 Objetivos

- Cadastrar áreas (polígonos) e marcar locais: escolas, indústrias e residências.
- Classificar cada área pelo que existe no seu interior, como define o enunciado.
- Mostrar as áreas sobre o mapa e responder o tipo de área de um ponto, com sobreposições.
- Fazer o cadastro e todo o cruzamento geoespacial com o GeoPandas, sem banco de dados.
- Ilustrar o sistema com Jacareí, cidade da Fatec Jacareí.
- Ligar cada operação à teoria dos conjuntos das notas de aula, numa parte teórica do sistema.

### 1.3 Onde cada pedido do enunciado é respondido

| Pedido                                             | Onde está                                                                                  | Onde é conferido                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Cadastro de polígonos                              | Tela Mapa, modo "Nova área"; `POST/PATCH/DELETE /api/areas`; `servicos/cadastro.py`        | `test_cadastro.py`, `test_api_cadastro.py`, e2e `cadastro.spec.ts` |
| Cadastro de locais                                 | Tela Mapa, modo "Novo local"; `/api/estabelecimentos`; `servicos/cadastro.py`              | `test_cadastro.py`, `test_api_cadastro.py`, e2e `cadastro.spec.ts` |
| Escolar, industrial e residencial pelo interior    | `dominio/classificacao.py`; `geo/zoneamento.py`, `classificar_areas`                       | `test_classificacao.py` (todo P(T)), `test_zoneamento.py`          |
| Mapa com os polígonos sobre o mapa                 | Tela Mapa, com Leaflet                                                                     | e2e `consulta.spec.ts`                                             |
| Ponto selecionado → tipo de área                   | Clique no mapa ou coordenadas; `GET /api/consulta`                                         | `test_zoneamento.py`, `test_api_cruzamentos.py`, e2e               |
| Sobreposição (industrial e escolar ao mesmo tempo) | União das classes das áreas que contêm o ponto; camada de sobreposições                    | Polo industrial da Via Dutra; `test_semente.py`                    |
| Python com Flask; Leaflet no front end             | [`backend/`](backend/README.md) e [`frontend/`](frontend/README.md)                        | CI no GitHub Actions                                               |
| GeoPandas no cadastro e no cruzamento (PRJ.15)     | `repositorio/camadas.py` (`read_file`, `to_file`); `geo/conjuntos.py` (`sjoin`, `overlay`) | `test_repositorio.py`, `test_conjuntos.py`                         |
| Cidade da faculdade                                | Semente de Jacareí em `backend/dados/semente/`                                             | `test_semente.py`                                                  |

---

## 2. Fundamentação teórica

Esta seção resume a parte teórica, que no sistema é a tela inicial. Os conceitos seguem as notas
de aula da disciplina (Carvalho, 2026) e aparecem aqui na ordem do material.

### 2.1 Áreas como conjuntos de pontos

Um conjunto é uma coleção de elementos, sem ordem nem repetição (§1). No sistema, cada área é um
conjunto com infinitos pontos do plano; cada local cadastrado (escola, indústria ou residência) é
um elemento; e o limite do município de Jacareí é o conjunto universo U, desenhado como o
retângulo dos diagramas de Venn (§2, Figura 1).
O mapa, portanto, é um diagrama de Venn em escala real: onde duas áreas se sobrepõem está a
intersecção delas.

A pergunta central do enunciado é uma pergunta de **pertinência** (§1, eq. 1 e 2): o ponto p está
ou não no interior da área a, $p \in a$ ou $p \notin a$.

### 2.2 A regra de classificação

Seja E o conjunto dos elementos, os locais cadastrados, e A o conjunto das áreas. Para cada área,
o sistema calcula os elementos no seu interior e os tipos desses elementos:

```math
E(a) = \{\, e \in E \mid e \in a \,\} \qquad T(a) = \{\, \text{tipo}(e) \mid e \in E(a) \,\}
```

As classes do enunciado ficam escritas por propriedade (§2), com os conectivos ∧ e ∨:

```math
\begin{aligned}
\text{Escolares} &= \{\, a \in A \mid \text{escola} \in T(a) \,\}\\
\text{Industriais} &= \{\, a \in A \mid \text{indústria} \in T(a) \,\}\\
\text{Residenciais} &= \{\, a \in A \mid T(a) \neq \emptyset \land T(a) \subseteq \{\text{residência}\} \,\}\\
\text{Sem classificação} &= \{\, a \in A \mid T(a) = \emptyset \,\}
\end{aligned}
```

"Contendo somente residências" é uma inclusão (§4.2, eq. 10). Escolar e industrial podem valer ao
mesmo tempo; residencial exclui as outras duas:

```math
\text{Residenciais} \cap (\text{Escolares} \cup \text{Industriais}) = \emptyset
```

Como as áreas podem se sobrepor, o tipo de um ponto é a **união** (§4.4, eq. 13) das classes de
todas as áreas que o contêm:

```math
\text{classes}(p) = \bigcup \{\, \text{classes}(a) \mid a \in A \land p \in a \,\}
```

O conjunto das partes (§4.3, eq. 12) dá a prova exaustiva da regra: com $|T| = 3$ tipos, existem
$|P(T)| = 2^3 = 8$ combinações possíveis de tipos dentro de uma área, e a regra as leva a só 5
classificações. O teste `test_classificacao.py` percorre os 8 subconjuntos.

| Tipos dentro da área, T(a)      | Classificação        |
| ------------------------------- | -------------------- |
| ∅                               | sem classificação    |
| {escola}                        | escolar              |
| {indústria}                     | industrial           |
| {residência}                    | residencial          |
| {escola, indústria}             | escolar e industrial |
| {escola, residência}            | escolar              |
| {indústria, residência}         | industrial           |
| {escola, indústria, residência} | escolar e industrial |

### 2.3 Do material ao código

Cada operação e relação das notas de aula tem uma função curta em
[`backend/src/zoneamento/geo/conjuntos.py`](backend/src/zoneamento/geo/conjuntos.py), que cita a
equação de origem. A tela Teoria mostra o código-fonte dessas funções lido do próprio backend.

| Conceito (notas de aula)            | No sistema                                                              | GeoPandas                                             |
| ----------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| Pertinência (§1, eq. 1 e 2)         | O ponto clicado está em quais áreas?                                    | `gpd.sjoin(pontos, areas, predicate="within")`        |
| Enumeração e propriedade (§2)       | E(a) listado; classes definidas por propriedade                         | máscaras booleanas e `groupby`                        |
| Venn e universo (§2, Figura 1)      | U = Jacareí (IBGE 3524402); cada área ⊆ U                               | `covers`                                              |
| Conjuntos numéricos (§3)            | ids e contagens em ℕ; coordenadas em ℝ, guardadas com 7 casas           | `float64`, `pyproj.Geod` para medir área no elipsoide |
| Vazio e cardinalidade (§2 e §2.1)   | área sem locais; contagem por tipo                                      | `len`, `size()`                                       |
| Igualdade (§4.1, eq. 9)             | o cadastro recusa uma área igual a outra, em qualquer ordem de vértices | `equals`                                              |
| Subconjunto (§4.2, eq. 10 e 11)     | regra residencial; Parque da Cidade ⊂ entorno da Fatec                  | `covers`, `equals`                                    |
| Conjunto das partes (§4.3, eq. 12)  | as 8 combinações de tipos e as 5 classes                                | `itertools.combinations`                              |
| União (§4.4, eq. 13)                | classes de um ponto; A ∪ B no laboratório                               | `gpd.overlay(..., how="union")`                       |
| Intersecção (§4.5, eq. 14)          | ponto em polígono; sobreposições A ∩ B                                  | `sjoin`, `gpd.overlay(..., how="intersection")`       |
| Diferença (§4.6, eq. 15; Figura 21) | A − B, B − A, A Δ B; locais fora de toda área                           | `overlay(how="difference")`, `sjoin(how="left")`      |
| Produto cartesiano (§4.7, eq. 16)   | E × A: a junção espacial é uma seleção sobre os pares                   | `merge(how="cross")`                                  |

### 2.4 A junção espacial como seleção sobre o produto cartesiano

O material mostra que um `select` sem `where` sobre duas tabelas é o produto cartesiano (§4.7) e
que a junção (`join`) funciona como uma intersecção (§4.5). A junção espacial junta as duas ideias:

```math
\{\, (e, a) \in E \times A \mid e \in a \,\}
```

O sistema calcula esse conjunto de dois jeitos. `juncao_pelo_produto` forma os $|E| \cdot |A|$ pares
com `merge(how="cross")` e testa um a um; `pertence` usa o `sjoin`, que consulta um índice espacial
e descarta de antemão os pares impossíveis. Um teste confere que os dois dão o mesmo resultado. Na
semente de Jacareí são 5.845 · 7 = 40.915 pares, dos quais só 7.912 têm $e \in a$.

### 2.5 Números no mapa

As coordenadas são números reais guardados como aproximações racionais, os números de ponto
flutuante (§3). O sistema grava 7 casas decimais, cerca de 1 cm, e leva toda geometria nova para
essa grade antes de compará-la, para a igualdade da §4.1 funcionar com o que está gravado. Área é
um real positivo, mas grau não é unidade de comprimento: a área e o perímetro são medidos sobre o
elipsoide WGS 84 (`pyproj.Geod`), em metros, como o PostGIS faz com `geography`, o que vale em
qualquer região e não só na zona UTM de Jacareí. A interface mostra a área em m², ha ou km²,
conforme o tamanho.

---

## 3. Implementação

### 3.1 Arquitetura

O repositório separa o backend (Python, Flask e GeoPandas) do frontend (React, Vite, TypeScript e
Leaflet). As duas partes conversam só por HTTP, em JSON e GeoJSON.

```mermaid
flowchart LR
  subgraph Navegador
    T["Teoria (/)"]
    M["Mapa (/mapa)"]
    O["Operações (/operacoes)"]
    C["Carta (/carta)"]
  end
  P["nginx (Docker) ou Vite (desenvolvimento): /api/ vai para o Flask"]
  subgraph Backend["Backend Flask (gunicorn, um processo)"]
    API["api/: blueprints, pydantic, erros"]
    S["servicos/cadastro"]
    G["geo/: conjuntos, zoneamento, operações, medidas, rótulos"]
    D["dominio/: regra de classificação"]
    R["repositorio/camadas"]
  end
  T & M & O & C -- "JSON e GeoJSON" --> P --> API
  API --> S --> R
  S --> G
  API --> G --> D
  API -- "leituras" --> R
  R <--> F[("GeoJSON em dados/execucao ou no volume /dados")]
  SEM[("semente de Jacareí")] -. "primeira execução" .-> R
  BL[("blocos dos mapas base: OpenStreetMap, OpenTopoMap, Esri")] -.-> M & O & C
```

| Camada         | Responsabilidade                                                               |
| -------------- | ------------------------------------------------------------------------------ |
| `dominio/`     | Tipos, classes e a regra de classificação sobre `set` do Python, sem GeoPandas |
| `geo/`         | Operações de conjuntos, classificação, consulta de ponto, medidas e validação  |
| `repositorio/` | O "banco" GeoPandas: camadas em memória gravadas em GeoJSON                    |
| `servicos/`    | Casos de uso do cadastro: validam a entrada e gravam pelo repositório          |
| `api/`         | Rotas Flask, contrato de entrada em pydantic e erros em JSON                   |

O frontend tem três telas e uma folha: a parte teórica, o mapa com o cadastro e a consulta, o
laboratório de operações e a carta para imprimir. Em produção, o nginx serve a interface e
encaminha `/api/` para o gunicorn, cada um no seu contêiner e sem root; no desenvolvimento, o Vite
faz o mesmo encaminhamento. Os blocos dos mapas base vêm direto dos servidores públicos para o
navegador. Os detalhes estão nos READMEs de [`backend/`](backend/README.md) e
[`frontend/`](frontend/README.md).

### 3.2 O GeoPandas no lugar do banco

Cada camada (`areas` e `estabelecimentos`, a dos locais) é um GeoDataFrame em memória, lido com
`geopandas.read_file` e gravado de novo com `GeoDataFrame.to_file` a cada alteração. A gravação vai
para um arquivo temporário e só então substitui o original (`os.replace`), e uma trava serializa as
escritas, porque o servidor atende várias requisições ao mesmo tempo. Na primeira execução, o
diretório de dados é preenchido com a semente versionada. Por guardar o cadastro em memória, o
servidor roda com um único processo e várias threads.

A interface chama de local a escola, a indústria ou a residência marcada no mapa. No código, nos
arquivos e na API, o local ainda se chama estabelecimento (`TipoEstabelecimento`,
`/api/estabelecimentos`, `estabelecimentos.geojson`); a troca desses nomes fica para o PRJ.17,
quando o esquema do banco for desenhado ([`docs/decisoes.md`](docs/decisoes.md)).

### 3.3 Classificação, consulta e sobreposições

- **Classificação:** a junção espacial associa cada local às áreas em cujo interior ele está; um
  `groupby` conta os tipos por área, e a regra da seção 2.2 decide as classes. A classe nunca é
  gravada: ela é recalculada a cada leitura, então cadastrar ou excluir um local reclassifica as
  áreas na hora.
- **Consulta de ponto:** o ponto vira um GeoDataFrame de uma linha e passa pela mesma junção. A
  resposta traz as áreas que o contêm e a união das classes delas.
- **Sobreposições:** o `overlay` da camada com ela mesma, guardando só os pares com `id_1 < id_2` e
  área de ao menos 1 m², o que descarta A ∩ A, os pares repetidos e as áreas que só se tocam.
- **Interior:** a pertinência usa o predicado `within`, que é o "no interior do polígono" do
  enunciado: um ponto exatamente sobre a borda não pertence à área.

### 3.4 Validação do cadastro

O pydantic confere a estrutura do corpo (campos obrigatórios, tipos, campos a mais) e a validação
do domínio confere as regras: nome de 1 a 120 caracteres, polígono GeoJSON válido, tipo de local
conhecido e coordenadas dentro dos intervalos. Polígonos inválidos são recusados com o motivo em
português ("as arestas do polígono se cruzam"), e uma área com exatamente os mesmos pontos de outra
é recusada pela igualdade de conjuntos. Todo erro volta como `{erro, campo, detalhes}`, com 422
para entrada recusada e 404 para registro inexistente.

### 3.5 Interface

A identidade visual parte da cartografia de zoneamento. As cores seguem a convenção dos mapas de
uso do solo (institucional em azul, industrial em violeta, residencial em amarelo), e cada classe
tem também uma **direção de hachura**: onde uma área escolar e uma industrial se sobrepõem, os
traços se cruzam, que é o desenho da intersecção. A mesma linguagem aparece no mapa, na legenda e
nos diagramas de Venn da tela Teoria. O limite do município é desenhado em traço e ponto, como as
divisas administrativas.

Decisões de usabilidade e acessibilidade:

- Cada classe tem cor, hachura, ícone e nome escrito; a cor nunca é a única pista.
- A consulta funciona por clique e também por coordenadas, com "Usar o centro do mapa".
- O resultado explica o porquê em notação de conjuntos: p ∈ cada área, p ∉ as demais e a união.
  "O que quer dizer esta notação?" explica cada símbolo ali mesmo e leva ao conceito na Teoria.
  Na legenda, o U e o A ∩ B também levam ao conceito.
- Um campo só busca áreas e locais pelo nome. A lista de locais aparece inteira, de 25 em 25,
  com filtro por tipo e a contagem de cada um, e as sobreposições A ∩ B têm uma lista em texto,
  com a área de cada uma e "Mostrar no mapa".
- "Mostrar onde estou" leva o mapa à posição do aparelho e avisa, pelo contorno do município, quem
  está fora de Jacareí; a recusa da permissão vira um aviso que diz como liberar.
- As áreas podem ser baixadas em GeoJSON, para SIG, e em CSV, para planilha (ponto e vírgula,
  vírgula decimal e a geometria em WKT). No CSV, um nome que começaria uma fórmula (=, +, -, @)
  ganha um apóstrofo e fica texto. A Teoria sai limpa na impressão, sempre no tema claro.
- Lista vazia não é beco: "Desenhar a primeira área", "Marcar o primeiro local" e, em Operações,
  "Desenhar uma área no mapa" levam ao próximo passo.
- Ao salvar ou excluir um local, um aviso diz quais áreas mudaram de classe.
- Toda exclusão é confirmada num diálogo que prende o foco e deixa o resto da página inerte. Logo
  depois, uma faixa no topo da lista oferece "Desfazer exclusão", que traz o registro de volta com
  o mesmo id.
- Nada se perde: o desenho, o local em andamento e a edição de um local sobrevivem à troca de modo
  e à saída da tela, também enquanto a oferta de continuar o rascunho espera resposta. Recomeçar,
  cancelar um redesenho alterado ou sair de uma edição alterada pede confirmação.
- Tudo funciona sem mouse: "Desenhar com o teclado no mapa" leva o foco ao mapa, onde as setas
  movem a mira, Enter marca um vértice no centro (no primeiro, fecha o polígono e leva ao nome) e
  Backspace desfaz o último; o redesenho tem um navegador de vértices; a localização de um local
  pode ser digitada. A área e o perímetro aparecem enquanto se desenha.
- O endereço guarda o estado: `/mapa?lat=…&lng=…&area=…&fundo=…` e
  `/operacoes?a=…&b=…&op=…&fundo=…` abrem prontos, com o mesmo mapa base. "Copiar link" (no
  celular, "Compartilhar") entrega esse endereço.
- Temas claro, escuro e automático (segue o sistema), pares de texto conferidos em WCAG AA, foco visível em anel duplo, alvos de
  ao menos 24 px e `prefers-reduced-motion` respeitado.
- As fontes (Atkinson Hyperlegible Next e Libertinus Math) são servidas pelo próprio app, e as
  fórmulas usam MathML, lido pelos leitores de tela como matemática.

### 3.6 Dados de Jacareí

O limite do município vem da API de malhas do IBGE. Escolas, indústrias, lotes industriais,
condomínios e parques vêm do OpenStreetMap, baixados uma vez por
[`backend/scripts/baixar_fontes.py`](backend/scripts/baixar_fontes.py);
[`backend/scripts/montar_semente.py`](backend/scripts/montar_semente.py) monta a semente versionada.
A Fatec Jacareí não está nomeada no OpenStreetMap e entra pela coordenada da Figura 14 das notas de
aula. Como o OpenStreetMap não mapeia as casas de Jacareí uma a uma, as residências vêm das
construções do Overture Maps (Google Open Buildings e Microsoft ML Buildings, extraídas de imagem de
satélite, e algumas do próprio OpenStreetMap), recortadas pelo raio de 1 km da Fatec unido ao Residencial Fogaça. As construções não
dizem o que são; por premissa, é residência toda construção que não contém escola ou indústria, que
o OpenStreetMap não marca com outro uso e que não fica dentro de um parque.

### 3.7 Qualidade e versionamento

Os testes cobrem as três camadas: os do backend (pytest), os unitários do frontend (Vitest, Testing
Library e MSW) e os de ponta a ponta (Playwright), que sobem o backend e a interface de verdade e
rodam o axe em todas as telas, no desktop e no celular. Os testes de `scripts/` conferem as regras
do commitlint e dos workflows. O GitHub Actions roda em cada pull request e em cada merge esses
testes, a checagem das mensagens de commit, o ruff, o mypy e o pytest do backend, o lint, os tipos, os
testes e o build do frontend, a suíte de ponta a ponta e a composição de produção do Docker,
conferida pelo nginx. O versionamento segue o Gitflow, com `main`, `develop`, `feature/*` e
`release/*`, e Conventional Commits em português com escopos fixos (`geo`, `api`, `dados`, `web`,
`docs`, `infra`, `repo`), conferidos por hook e pelo CI. Desde a v1.0.0, `main` e `develop` são
protegidas no GitHub: só mudam por pull request, com o CI verde e a aprovação de quem não o abriu
([`CONTRIBUTING.md`](CONTRIBUTING.md)).

---

## 4. Resultados com Jacareí

### 4.1 A semente

O universo U é o município de Jacareí, com 464 km². Dentro dele estão 5.845 locais: 75 escolas
(74 do OpenStreetMap e a Fatec Jacareí), 32 indústrias e 5.738 residências do Overture Maps. As
sete áreas cobrem todos os casos de classificação:

| Área                          | Origem da forma                            | km²   | Escolas | Indústrias | Residências | Classe               |
| ----------------------------- | ------------------------------------------ | ----- | ------- | ---------- | ----------- | -------------------- |
| Entorno da Fatec Jacareí      | desenhada sobre o mapa                     | 1,252 | 4       | 0          | 2.157       | escolar              |
| Raio de 1 km da Fatec         | `buffer` de 1 km calculado com o GeoPandas | 3,138 | 5       | 0          | 5.563       | escolar              |
| Polo industrial da Via Dutra  | envoltória dos lotes industriais do OSM    | 1,701 | 1       | 5          | 0           | escolar e industrial |
| Distrito industrial BASF–Sany | envoltória dos lotes industriais do OSM    | 0,622 | 0       | 2          | 0           | industrial           |
| Residencial Fogaça            | OpenStreetMap, way/769926686               | 0,220 | 0       | 0          | 175         | residencial          |
| Viveiro Municipal             | OpenStreetMap, way/618513666               | 0,555 | 0       | 0          | 0           | sem classificação    |
| Parque da Cidade              | OpenStreetMap, way/323308140               | 0,036 | 0       | 0          | 0           | sem classificação    |

Três casos merecem destaque, porque saem dos dados reais e não de exemplos montados:

- **Uma área industrial que é também escolar**, exatamente o exemplo do enunciado: o polo
  industrial da Via Dutra reúne Dow, Heineken, Betunel, Armco e Fitesa, e também o SEST SENAT, um
  centro de formação profissional que o OpenStreetMap registra como instituição de ensino
  (`amenity=college`).
- **Subconjuntos próprios:** Parque da Cidade ⊂ entorno da Fatec ⊂ raio de 1 km da Fatec.
- **Diferença:** dos 5.845 locais, 94 não estão em nenhuma área, que é a diferença
  $E - \bigcup A$ calculada pela junção à esquerda. São escolas e indústrias: as residências da
  semente foram recortadas pelo raio de 1 km e pelo Residencial Fogaça.

![O mapa de Jacareí com as sete áreas, as escolas e as indústrias](docs/figuras/mapa-jacarei.png)

O mapa se lê como uma carta: a legenda fica dentro dele e também liga e desliga as camadas; um
seletor próprio, à vista no canto de baixo à direita, troca o tipo de mapa (Carta do OpenStreetMap,
Topográfica, Satélite ou Fundo neutro); há escala gráfica, norte, coordenadas em SIRGAS 2000 e
gratícula opcional, e cada área tem o nome escrito no ponto mais afastado das bordas da sua parte
visível. "Sobre o mapa", no rodapé da legenda, diz a fonte, a escala, a licença e a data de cada
camada (`GET /api/metadados`). "Imprimir carta" abre a vista atual numa folha A4 com moldura,
legenda, mapa de situação e notas, e o navegador salva o PDF vetorial.

![A carta impressa: Jacareí com as áreas, a legenda, o mapa de situação e as notas](docs/figuras/carta.png)

### 4.2 Roteiro de demonstração

| Ação                                                               | Resposta do sistema                                              |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Consultar a Fatec (−23,29521; −45,96692)                           | Área escolar; o ponto está em 2 das 7 áreas, uma dentro da outra |
| Consultar o polo industrial (−23,285; −45,98)                      | Área escolar e industrial                                        |
| Consultar o Viveiro Municipal                                      | O ponto está numa área ainda sem locais                          |
| Consultar um ponto fora das áreas (−23,342; −45,93)                | O ponto não está em nenhuma área cadastrada: ∀ a ∈ A, p ∉ a      |
| Marcar uma escola (modo "Novo local") dentro do Residencial Fogaça | "Residencial Fogaça passou de residencial para escolar"          |
| Operações: entorno da Fatec ∩ Parque da Cidade                     | O próprio parque, 3,62 ha, e a relação B ⊂ A                     |

![Consulta de um ponto no polo industrial: escolar e industrial, com a explicação em conjuntos](docs/figuras/consulta-polo.png)

![Uma escola cadastrada no Residencial Fogaça o torna escolar, e o aviso explica a mudança](docs/figuras/reclassificacao.png)

![O laboratório de operações: a intersecção do entorno da Fatec com o Parque da Cidade](docs/figuras/operacoes-interseccao.png)

A parte teórica abre o sistema:

![A tela Teoria: cada área do mapa é um conjunto](docs/figuras/teoria.png)

---

## 5. Discussão

### 5.1 PRJ.14 com banco × PRJ.15 com GeoPandas

| Tarefa                | PRJ.14 (PostgreSQL e PostGIS)                   | PRJ.15 (GeoPandas)                            |
| --------------------- | ----------------------------------------------- | --------------------------------------------- |
| Guardar as geometrias | tabela com coluna `geometry`                    | GeoDataFrame gravado em GeoJSON com `to_file` |
| Ler                   | `SELECT ST_AsGeoJSON(geom)`                     | `geopandas.read_file`                         |
| Ponto em polígono     | `ST_Within` num `JOIN`                          | `gpd.sjoin(ponto, areas, predicate="within")` |
| Classificar as áreas  | `JOIN` espacial com `GROUP BY`                  | `sjoin` e `groupby` do pandas                 |
| Sobreposições         | `ST_Intersection`                               | `gpd.overlay(how="intersection")`             |
| União e diferenças    | `ST_Union`, `ST_Difference`, `ST_SymDifference` | `gpd.overlay(how="union"/"difference"/...)`   |
| Área em km²           | `ST_Area(geom::geography)`                      | `Geod(ellps="WGS84").geometry_area_perimeter` |

O laboratório de operações mostra, para cada operação, a chamada GeoPandas que o backend executa e
a consulta PostGIS equivalente. As duas soluções aplicam as mesmas operações de conjuntos; o que
muda é onde elas rodam.

### 5.2 Limites

- **Memória e processo único:** o cadastro vive em memória, o que serve ao volume de um trabalho
  acadêmico e exige um único processo no servidor. Com milhares de áreas, o próximo passo seria um
  banco espacial, que é justamente o PRJ.17.
- **Borda do polígono:** pelo predicado `within`, um ponto exatamente na borda não pertence à área.
- **Dados do OpenStreetMap:** a cobertura é desigual; a Fatec precisou da coordenada do material e
  as residências vêm de construções detectadas por satélite, que não dizem o que são.
- **Formas das áreas:** as áreas desenhadas e as envoltórias dos lotes ilustram o sistema e não
  representam o zoneamento oficial do município.
- **Restaurar a semente:** `flask semear --reset` regrava os arquivos e só roda com o servidor
  parado: o processo que abre o cadastro o trava, e o comando recusa com o servidor no ar. É também
  a saída para um cadastro que não se lê nem pela cópia `.bak`; descarta o que foi cadastrado.
- **Lixeira em memória:** desfazer uma exclusão depende do processo que a fez; se o servidor
  reinicia, a lixeira some.

---

## 6. Conclusão

O sistema atende ao PRJ.14 com a troca pedida no PRJ.15: o cadastro de áreas e locais, a
classificação das áreas, o mapa e a consulta de ponto com sobreposições funcionam sem banco de
dados, com o GeoPandas fazendo tanto a persistência quanto o cruzamento. O que o trabalho mostra
além disso é que esse cruzamento é teoria dos conjuntos: a consulta de um ponto é pertinência, a
classificação é uma inclusão sobre os tipos de E(a), a resposta para áreas sobrepostas é uma união,
e a junção espacial é uma seleção sobre o produto cartesiano. Com os dados reais de Jacareí, o caso
do enunciado — uma área industrial que é ao mesmo tempo escolar — apareceu por conta própria no
polo industrial da Via Dutra.

---

## Apêndice A — Como executar

### A.1 Com Docker, sem instalar nada

```bash
docker compose up --build
```

A interface fica em <http://localhost:8080>. Se a porta estiver ocupada, copie o `.env.example`
para `.env` e troque a `PORTA_WEB`, ou use `PORTA_WEB=8081 docker compose up` (no PowerShell,
veja a [A.7](#a7-no-windows)). O cadastro fica no volume `dados` e começa pela semente de Jacareí.

`docker compose ps` mostra os dois serviços como `healthy` quando estão prontos. A API e o nginx
rodam sem root, e os dois voltam sozinhos depois de uma falha ou de o Docker reiniciar. Para voltar
o cadastro à semente, descartando o que foi cadastrado, pare a API antes, porque ela trava o
cadastro:

```bash
docker compose stop api
docker compose run --rm api flask --app zoneamento semear --reset
docker compose up -d
```

### A.2 Sem Docker

Requisitos: [uv](https://docs.astral.sh/uv/) 0.11.7 ou mais novo, Node 22 e pnpm 10
(`corepack enable`). O uv instala o Python 3.14 do backend, se faltar.

```bash
uv sync --directory backend    # cria backend/.venv com as versões de backend/uv.lock
pnpm install
pnpm dev                       # Flask na porta 5000 e Vite na 5173
```

Abra <http://localhost:5173>, ou a porta que o Vite indicar se essa estiver ocupada. Os comandos
são os mesmos em Linux, macOS e Windows; o que muda no Windows está na [A.7](#a7-no-windows).

### A.3 Dados

```bash
cd backend
uv run flask --app zoneamento semear --reset    # volta o cadastro à semente (servidor parado)
uv run python scripts/baixar_fontes.py          # baixa de novo IBGE e OpenStreetMap
uv run python scripts/montar_semente.py         # remonta dados/semente/
```

### A.4 Testes e figuras

```bash
pnpm ci:local    # tudo o que o CI roda: commitlint, regras, ruff, pytest, lint, tipos, testes, build e e2e
pnpm figuras     # exporta docs/figuras/ com o app rodando (BASE=http://endereço-da-interface)
```

Para o e2e, instale o Chromium do Playwright uma vez:
`pnpm --filter @zoneamento/web exec playwright install chromium`.

### A.5 Todos os comandos

Rodados na raiz do repositório:

| Comando          | O que faz                                                                      |
| ---------------- | ------------------------------------------------------------------------------ |
| `pnpm dev`       | Sobe o Flask (porta 5000) e o Vite (5173) juntos                               |
| `pnpm dev:api`   | Sobe só o Flask, em modo de depuração                                          |
| `pnpm lint`      | ESLint no frontend (`pnpm lint:fix` corrige o que for automático)              |
| `pnpm format`    | Formata com o Prettier (`pnpm format:check` só confere)                        |
| `pnpm typecheck` | Confere os tipos do TypeScript                                                 |
| `pnpm test`      | Testes unitários do frontend (Vitest)                                          |
| `pnpm build`     | Build de produção da interface em `frontend/dist/`                             |
| `pnpm e2e`       | Testes de ponta a ponta (Playwright e axe), com backend e interface de verdade |
| `pnpm test:repo` | Testes das regras do commitlint e dos workflows do GitHub Actions              |
| `pnpm ci:local`  | Tudo o que o CI roda, na mesma ordem                                           |
| `pnpm figuras`   | Exporta as figuras de `docs/figuras/` com o app rodando                        |

No backend, dentro de `backend/`: `uv run pytest`, `uv run ruff check .`,
`uv run ruff format .`, `uv run mypy` e `uv run flask --app zoneamento openapi`, que regrava o
contrato da API em `backend/openapi.json`.

### A.6 Variáveis de ambiente

| Variável             | Padrão                    | Onde vale                                                                                                      |
| -------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `ZONEAMENTO_DADOS`   | `backend/dados/execucao/` | Backend: o cadastro em uso                                                                                     |
| `ZONEAMENTO_SEMENTE` | `backend/dados/semente/`  | Backend: o cadastro inicial                                                                                    |
| `VITE_PROXY_API`     | `http://127.0.0.1:5000`   | Vite: para onde ele encaminha `/api`                                                                           |
| `VITE_API_URL`       | vazio (mesma origem)      | Interface: prefixo das chamadas à API, sem encaminhamento                                                      |
| `VITE_FUNDO_*_URL`   | servidores públicos       | Interface: endereço dos blocos de cada mapa base (`CARTA`, `TOPOGRAFICA`, `SATELITE`, `NEUTRO`), lido no build |
| `PORTA_WEB`          | `8080`                    | Docker Compose: porta da interface na máquina                                                                  |
| `FLASK`              | `uv run flask`            | Testes de ponta a ponta: comando que sobe o Flask                                                              |
| `BASE`               | `http://127.0.0.1:5173`   | `pnpm figuras`: endereço da interface que será fotografada                                                     |

O [`.env.example`](.env.example) da raiz traz a `PORTA_WEB`, que o Docker Compose lê de um `.env`
ao lado dele, e o [`frontend/.env.example`](frontend/.env.example) traz as variáveis `VITE_*`, que
o Vite lê de um `frontend/.env`. As demais vêm do terminal. O `.env` nunca entra no Git nem na
imagem do Docker: o build da imagem usa sempre os endereços padrão dos blocos, os mesmos que a
política de segurança (CSP) do nginx libera.

### A.7 No Windows

Para o Windows 10 ou 11, no PowerShell.

- **Com Docker:** instale o [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/)
  com o WSL 2 e rode `docker compose up --build` na pasta do repositório. Para trocar a porta, use o
  `.env` ou `$env:PORTA_WEB = "8081"; docker compose up`.
- **Sem Docker:** instale as ferramentas pelo `winget` e abra um terminal novo depois, para o
  `PATH` valer:

  ```powershell
  winget install --id Git.Git
  winget install --id astral-sh.uv
  winget install --id OpenJS.NodeJS.LTS      # Node 22 ou mais novo
  npm install --global pnpm@10               # ou corepack enable, num terminal de administrador
  ```

  Depois, os mesmos comandos da [A.2](#a2-sem-docker).

- **Variáveis de ambiente:** a forma `NOME=valor comando` deste README é do shell do Linux e do
  macOS. No PowerShell, defina antes e rode depois, no mesmo terminal:
  `$env:BASE = "http://127.0.0.1:8080"; pnpm figuras`.
- **Fim de linha:** o `.gitattributes` grava tudo com LF, inclusive o `entrada.sh` do contêiner da
  API; não é preciso mudar o `core.autocrlf`.
- **Ganchos do Git:** o Husky roda os ganchos pelo shell do Git for Windows; `pnpm install`
  instala os ganchos também no Windows.

---

## Apêndice B — Mapa do repositório

```
backend/      Flask + GeoPandas: domínio, operações de conjuntos, repositório GeoJSON, API e semente
frontend/     React + Vite + Leaflet: Teoria, Mapa e Operações, com testes unitários e e2e
docs/         registro de decisões, figuras e o recorte do enunciado
scripts/      ci-local.mjs, que reproduz o CI, e os testes do commitlint e dos workflows
.github/      CI e auditoria no GitHub Actions, Dependabot, CODEOWNERS e modelo de pull request
.husky/       ganchos do git: lint-staged, commitlint e as regras do Gitflow
```

Cada parte tem um README próprio: [`backend/`](backend/README.md) e [`frontend/`](frontend/README.md).
O índice da documentação está em [`docs/README.md`](docs/README.md), e as decisões de
interpretação e de projeto, com data e motivo, em [`docs/decisoes.md`](docs/decisoes.md).

---

## Apêndice C — Problemas comuns

| Sintoma                                                          | Causa e saída                                                                                                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O Vite abre em outra porta, não na 5173                          | A 5173 já está em uso por outro programa. Use o endereço que o Vite mostra no terminal; o encaminhamento de `/api` continua valendo.                                            |
| `docker compose up` falha porque a porta 8080 está ocupada       | Escolha outra porta: `PORTA_WEB=8081 docker compose up`.                                                                                                                        |
| A interface mostra "Não foi possível falar com o servidor"       | O Flask não está rodando, ou está noutra porta. Suba com `pnpm dev:api` ou ajuste `VITE_PROXY_API`.                                                                             |
| `semear --reset` recusa: o cadastro já está aberto pelo servidor | O servidor está no ar e guarda o cadastro em memória. Pare o Flask, rode o `semear --reset` e suba de novo.                                                                     |
| A API responde 503, "O cadastro está indisponível no momento"    | O log da API diz o motivo. Se um arquivo do cadastro não se lê nem pela cópia `.bak`, pare a API e rode o `semear --reset` (no Docker, os comandos do A.1).                     |
| O fundo do mapa não aparece                                      | Os blocos vêm do OpenStreetMap, do OpenTopoMap ou da Esri e precisam de internet. Uma faixa avisa; as áreas, a consulta e o cadastro funcionam sem eles.                        |
| `baixar_fontes.py` demora ou falha                               | A Overpass API costuma ficar sobrecarregada; o script tenta de novo com espera crescente em cinco servidores. Rode outra vez mais tarde. A semente versionada não depende dele. |
| `pnpm` falha no PowerShell: execução de scripts desabilitada     | A política padrão do Windows bloqueia o `pnpm.ps1`. Libere para o seu usuário: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.                                           |
| `PORTA_WEB=8081 docker compose up` dá erro no PowerShell         | Essa forma é do shell do Linux e do macOS. Use `$env:PORTA_WEB = "8081"; docker compose up` ou o `.env` (veja a A.7).                                                           |
| `pip install` não acha o `geopandas` ou o `pyogrio`              | Use Python 3.12 ou mais novo, que têm pacotes prontos para Linux, macOS e Windows.                                                                                              |
| O `pnpm e2e` diz que falta o navegador                           | Instale o Chromium do Playwright: `pnpm --filter @zoneamento/web exec playwright install chromium`.                                                                             |
| O commit ou o push é recusado com "não é permitido"              | É a regra do Gitflow: trabalhe numa branch `feature/*` e abra um pull request. Veja o [CONTRIBUTING.md](CONTRIBUTING.md).                                                       |

---

## Como contribuir e licença

As regras de branches, commits, revisão e versões estão em [`CONTRIBUTING.md`](CONTRIBUTING.md).
Em resumo: `main` e `develop` só mudam por pull request com o CI verde e a aprovação de quem não
o abriu.

O código está sob a [licença MIT](LICENSE). Os dados de Jacareí seguem as licenças das fontes: o
OpenStreetMap, sob a ODbL, com a atribuição exibida no mapa, e a malha municipal do IBGE.

---

## Referências

CARVALHO, F. G. M. **Notas de aula da disciplina matemática para a computação**. São José dos
Campos, 2026.

GEOPANDAS DEVELOPERS. **GeoPandas documentation**. Disponível em: <https://geopandas.org/>. Acesso
em: 29 nov. 2026.

GILLIES, Sean et al. **Shapely documentation**. Disponível em: <https://shapely.readthedocs.io/>.
Acesso em: 29 nov. 2026.

IBGE. **API de malhas geográficas, versão 3**. Disponível em:
<https://servicodados.ibge.gov.br/api/docs/malhas?versao=3>. Acesso em: 24 nov. 2026.

LEAFLET. **Leaflet: an open-source JavaScript library for interactive maps**. Disponível em:
<https://leafletjs.com/>. Acesso em: 29 nov. 2026.

OPENSTREETMAP CONTRIBUTORS. **OpenStreetMap**. Dados sob a licença ODbL. Disponível em:
<https://www.openstreetmap.org/>. Acesso em: 24 nov. 2026.

PALLETS. **Flask documentation**. Disponível em: <https://flask.palletsprojects.com/>. Acesso em: 29
nov. 2026.

W3C. **Web Content Accessibility Guidelines (WCAG) 2.2**. 2023. Disponível em:
<https://www.w3.org/TR/WCAG22/>. Acesso em: 29 nov. 2026.
