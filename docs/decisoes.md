# Registro de decisões

Formato: data, contexto, decisão e consequência. Dúvidas de interpretação do enunciado seguem
sempre a opção mais fiel ao texto original.

## 2026-11-24: Erro material no enunciado do PRJ.15

- **Contexto:** o PRJ.15 diz "Repita o projeto PRJ.13. mas utilizando como tecnologia para cadastro
  e cruzamento geoespacial o framework GeoPandas". O PRJ.13 do material é o modelo Naive Bayes de
  auto complementação de texto, que não tem cadastro nem cruzamento geoespacial.
- **Decisão:** o projeto repetido é o **PRJ.14** (cadastro de polígonos classificados em escolar,
  industrial ou residencial, mapa e consulta de ponto). O professor confirmou a correção.
- **Consequência:** todos os requisitos do PRJ.14 valem aqui, com o GeoPandas no lugar do banco.

## 2026-11-24: GeoPandas no lugar do banco de dados

- **Contexto:** o PRJ.14 pede PostgreSQL. Em conversa, o professor orientou que no PRJ.15 não se
  use banco de dados, e sim o GeoPandas. O próprio material reforça a leitura: o PRJ.17 pede para repetir
  o PRJ.15 usando operações em bancos de dados, com PostgreSQL.
- **Decisão:** o GeoPandas faz o cadastro e o cruzamento. As camadas vivem em memória como
  `GeoDataFrame` e são persistidas em arquivos GeoJSON por `GeoDataFrame.to_file` e lidas por
  `geopandas.read_file`. Não há SQL, PostGIS nem SQLite em lugar nenhum.
- **Consequência:** um protótipo anterior, que guardava as geometrias no PostGIS, foi descartado
  e não entrou no histórico. A lógica GeoPandas dele (classificação, consulta de ponto e
  sobreposições) foi reaproveitada.

## 2026-11-24: Classificação derivada do conteúdo da área

- **Contexto:** o enunciado define as classes pelo que há **no interior do polígono**: escolar
  contém ao menos uma escola, industrial contém ao menos uma fábrica ou indústria e residencial
  contém somente residências.
- **Decisão:** a área não recebe um tipo digitado. O sistema cadastra polígonos (áreas) e pontos
  (estabelecimentos do tipo escola, indústria ou residência) e calcula a classe de cada área a
  partir dos estabelecimentos que ela contém. Uma área com escola e indústria é escolar e
  industrial ao mesmo tempo. Uma área sem nenhum estabelecimento fica sem classificação.
- **Consequência:** cadastrar ou excluir um estabelecimento reclassifica as áreas na hora. A regra
  é escrita como operações de conjuntos e testada sobre todos os subconjuntos de tipos.

## 2026-11-24: Interior do polígono e consulta de ponto

- **Contexto:** "no interior do polígono" e "o tipo de área ao qual o ponto selecionado pertence",
  com polígonos que podem se sobrepor.
- **Decisão:** a pertinência usa o predicado `within` do GeoPandas: um ponto exatamente sobre a
  borda não pertence à área. A resposta da consulta é a união das classes de todas as áreas que
  contêm o ponto.
- **Consequência:** um ponto na sobreposição de uma área escolar com uma industrial responde
  "escolar e industrial" e lista as duas áreas.

## 2026-11-24: Jacareí como cidade da demonstração

- **Contexto:** o enunciado pede ilustrar o sistema com a cidade da faculdade, a Fatec Jacareí. O
  material de apoio usa o ponto "Fatec Jacareí" (−23,29521; −45,96692) e a malha municipal do IBGE,
  em que Jacareí tem o código 3524402.
- **Decisão:** o limite municipal do IBGE é o conjunto universo U da demonstração. Escolas e
  indústrias vêm do OpenStreetMap; a Fatec entra pela coordenada do material, porque não está
  nomeada no OpenStreetMap.
- **Consequência:** os dados são baixados uma vez por script e versionados. A aplicação não
  depende de serviço externo para funcionar.

## 2026-11-24: Arquitetura e versionamento

- **Backend:** Python com Flask e GeoPandas, em `backend/`. **Frontend:** React, Vite, TypeScript e
  Leaflet, em `frontend/`. As duas partes conversam só por HTTP, em JSON e GeoJSON.
- **Versionamento:** Gitflow com `main`, `develop`, `feature/*` e `release/*`, merges `--no-ff` e
  tags `vX.Y.Z`. Commits em Conventional Commits, em português, com escopos fixos (`geo`, `api`,
  `dados`, `web`, `docs`, `infra`, `repo`), conferidos por hook e pelo CI.

## 2026-11-24: Material de apoio fora do repositório

- **Contexto:** o material da disciplina autoriza cópia só para uso pessoal, sem disponibilizar
  acesso a terceiros, e o repositório é público.
- **Decisão:** o PDF fica fora do git. A parte teórica do sistema e do README parafraseia os
  conceitos e cita o material no formato pedido pelo autor.

## 2026-11-24: Contexto não informado

- O tempo de apresentação não foi informado. Por isso não há modo apresentação; o roteiro de
  demonstração com Jacareí fica no README.

## 2026-11-24: As operações de conjuntos ficam num módulo só

- **Contexto:** a parte teórica precisa mostrar o código que o sistema de fato executa, e não uma
  cópia que possa divergir dele.
- **Decisão:** `backend/src/zoneamento/geo/conjuntos.py` concentra pertinência, igualdade,
  inclusão, união, intersecção, diferenças e produto cartesiano. Cada função é curta e cita a
  seção e a equação das notas de aula. Classificação, consulta de ponto e sobreposições são
  compostas a partir dele.
- **Consequência:** a página Teoria pode exibir o código-fonte dessas funções lido do próprio
  backend. A regra de classificação fica em `dominio/classificacao.py`, sobre `set` do Python, e é
  testada em todo o conjunto das partes de T.

## 2026-11-24: Ambiente de desenvolvimento

- Python 3.14.4 com venv próprio em `backend/.venv`, criado com `python -m venv` e instalado com
  `pip install -e ".[dev]"`; o `uv` não está instalado na máquina.
- GeoPandas 1.2, Shapely 2.2, pandas 3.1, pyogrio 0.13 e pyproj 3.8.
- Node 22.22.1 e pnpm 10.34.5, fixado em `packageManager`.
- Os nomes das exceções do domínio ficam em português (`ErroValidacao`, `NaoEncontrado`); por
  isso a regra N818 do ruff está desligada.

## 2026-11-24: O que conta como sobreposição

- **Contexto:** o overlay da camada de áreas com ela mesma devolve também A ∩ A e os pares
  repetidos (B ∩ A), e duas áreas vizinhas que só dividem a borda têm interseção de área nula.
- **Decisão:** ficam só os pares com `id_1 < id_2` e área de pelo menos 1 m². Um estabelecimento
  pode pertencer a duas áreas ao mesmo tempo, e conta em ambas.
- **Consequência:** a camada de sobreposições mostra exatamente as regiões A ∩ B do diagrama de
  Venn do mapa, sem duplicatas.

## 2026-11-24: Como o GeoPandas faz o papel do banco

- **Contexto:** sem banco de dados, o cadastro precisa sobreviver a reinícios do servidor e a
  requisições simultâneas.
- **Decisão:**
  - cada camada (`areas`, `estabelecimentos`) é um GeoDataFrame em memória, gravado em
    `backend/dados/execucao/<camada>.geojson` com `to_file` a cada alteração;
  - a gravação vai para um arquivo temporário e só então substitui o original (`os.replace`);
  - uma trava (`threading.RLock`) serializa as escritas;
  - o id novo é o maior id existente mais um;
  - as coordenadas são gravadas com 7 casas decimais (cerca de 1 cm) e arredondadas para essa
    grade antes de comparar, para que a igualdade A = B funcione com o que está no arquivo;
  - na primeira execução, o diretório é preenchido com a semente versionada.
- **Consequência:** o servidor roda com um único processo (várias threads), para que todas as
  requisições vejam a mesma memória. O arquivo GeoJSON pode ser aberto em qualquer SIG ou no
  próprio Leaflet.

## 2026-11-24: Contrato da API

- **Erros:** entrada recusada responde 422 e registro ou rota inexistente responde 404, sempre no
  formato `{erro, campo, detalhes}` e em português. O pydantic confere a estrutura do corpo
  (campos obrigatórios, tipos, campos a mais) e a validação do domínio confere as regras
  (polígono válido, tipo de estabelecimento, coordenadas).
- **Classificação nunca gravada:** a classe de uma área é recalculada a cada leitura a partir dos
  estabelecimentos. A área criada ou editada já volta classificada na resposta.
- **A ⊆ U é informativo:** cada área traz `dentro_do_municipio`, mas o cadastro não é bloqueado
  fora de Jacareí. O sistema vale para qualquer região; Jacareí é a ilustração pedida.
- **Código exibido é o código executado:** `/api/teoria/trechos` devolve, com `inspect.getsource`,
  o código-fonte das funções de conjuntos e da regra de classificação, e `/api/conjuntos/partes`
  devolve a tabela de P(T) calculada pela própria regra.

## 2026-11-24: Mapa base e acessibilidade do mapa

- **Mapa base:** os blocos da CARTO passaram a exigir chave de API. O sistema usa os blocos padrão
  do OpenStreetMap, sem chave e com atribuição, e um filtro CSS só na camada de blocos os deixa em
  cinza (invertidos no tema escuro). As hachuras das classes ficam em destaque sobre a planta.
- **Marcadores fora da tabulação:** com mais de uma centena de estabelecimentos, os marcadores
  não entram na ordem do Tab. Quem navega pelo teclado tem a lista de áreas, a consulta por
  coordenadas e o botão "Usar o centro do mapa".
- **Consulta na URL:** `/mapa?lat=…&lng=…` abre a consulta pronta, para compartilhar um resultado.

## 2026-11-24: Cadastro pela interface

- **Desenho:** o Leaflet-Geoman substitui o Leaflet.draw do protótipo, que está sem manutenção.
  Ele tem dicas em português e recusa arestas que se cruzam já no desenho; o servidor valida de
  novo antes de gravar.
- **Reclassificação explicada:** ao salvar ou excluir um estabelecimento, a interface compara a
  classificação das áreas antes e depois e diz quais mudaram, por exemplo "Vila residencial passou
  de residencial para escolar".
- **Exclusão sempre confirmada** num diálogo que nomeia a ação ("Excluir área").
- **Restaurar a semente com o servidor parado:** `flask --app zoneamento semear --reset` regrava os
  arquivos, mas um servidor que já está rodando continua com o cadastro na memória. Pare o
  servidor, restaure e suba de novo.

## 2026-11-24: A parte teórica do sistema

- **Lugar:** a tela inicial (`/`) é a parte teórica. Ela abre com a ideia central ("cada área do
  mapa é um conjunto"), define as classes em notação de conjuntos e percorre os conceitos das
  notas de aula na ordem do material, cada um ligado à tela onde trabalha.
- **Nada copiado à mão:** o código exibido vem de `/api/teoria/trechos`, a tabela de P(T) de
  `/api/conjuntos/partes` e os números do produto cartesiano de `/api/conjuntos/produto`.
- **Fórmulas em MathML**, legíveis por leitores de tela, sempre acompanhadas de uma leitura em
  português. A fonte é a Libertinus Math, servida pelo app: na STIX Two, o _e_ itálico parecia
  um _c_ em telas de densidade comum, como as de projetor.
- **Material citado, não reproduzido:** os conceitos são parafraseados e a referência segue o
  formato pedido pelo autor.

## 2026-11-24: A semente de Jacareí

- **Fontes:**
  - o limite do município vem da API de malhas do IBGE (código 3524402);
  - escolas, indústrias, lotes industriais, condomínios residenciais e parques vêm do
    OpenStreetMap, baixados uma vez por `scripts/baixar_fontes.py`;
  - `scripts/montar_semente.py` monta a semente versionada em `backend/dados/semente/`.
- **Áreas:**
  - o entorno da Fatec Jacareí, desenhado;
  - o raio de 1 km da Fatec, calculado com `buffer`;
  - o polo industrial da Via Dutra e o distrito BASF–Sany, envoltórias dos lotes industriais;
  - o Residencial Fogaça, o Viveiro Municipal e o Parque da Cidade, polígonos do OpenStreetMap.
- **Casos reais:**
  - o polo industrial é escolar e industrial porque o SEST SENAT, um centro de formação, fica
    dentro dele;
  - o Parque da Cidade ⊂ entorno da Fatec ⊂ raio de 1 km dá dois subconjuntos próprios.
- **Residências do Overture Maps:** o OpenStreetMap não mapeia as casas de Jacareí uma a uma (no
  Residencial Fogaça há uma só). As residências são as construções do Overture Maps (versão
  2026-11-18.0) no raio de 1 km da Fatec ∪ Residencial Fogaça, cada uma reduzida a um ponto dentro
  do próprio polígono. Ficam de fora as que contêm escola ou indústria, as que o OpenStreetMap marca
  com outro uso e as que ficam nos parques (quiosques e sedes), para o Parque da Cidade e o Viveiro
  seguirem sem classificação. São 5.738, e nenhuma classe das sete áreas mudou.
- **Fatec Jacareí:** a escola não tem nome no OpenStreetMap; entra pela coordenada da Figura 14
  do material de apoio.
- **Overpass:** a instância principal recusa o User-Agent padrão do curl e estava sobrecarregada.
  O script se identifica, espera cada vez mais entre as tentativas e alterna entre cinco
  servidores. O app nunca depende dela em execução.

## 2026-11-24: Laboratório de operações

- **Tela própria (`/operacoes`)** para as operações da teoria sobre áreas reais: A ∪ B, A ∩ B,
  A − B, B − A e A Δ B, mais as relações =, ⊆, ⊂ e a disjunção, e o produto cartesiano E × A.
- **PRJ.14 × PRJ.15 lado a lado:** cada resultado mostra a chamada GeoPandas executada
  (`gpd.overlay`) e a consulta equivalente em PostGIS (`ST_Intersection` e afins), que é o que
  o PRJ.14 faria no banco.
- **A e B como no diagrama de Venn:** no mapa, A tem hachura numa direção e contorno contínuo, B
  na outra e contorno tracejado, com a letra no centro, e o resultado aparece na cor de resultado
  da página Teoria.

## 2026-11-24: Testes de ponta a ponta, acessibilidade e Docker

- **Ponta a ponta de verdade:**
  - o Playwright sobe o Flask com a semente de Jacareí num diretório temporário novo a cada
    execução, além da interface;
  - os testes que alteram o cadastro desfazem o que criaram;
  - o projeto de celular roda só os testes que não alteram nada.
- **Clicar num lugar do mapa sem expor o Leaflet:** os testes convertem latitude e longitude
  em pixels pela caixa do polígono no SVG, depois de esperar o enquadramento animado terminar.
- **Acessibilidade conferida:** o axe roda nas três telas, no desktop e no celular, e não aceita
  violação séria nem crítica (WCAG 2.2 AA). Fórmulas, códigos e tabelas que transbordam viram
  regiões focáveis só quando de fato rolam, para não encher o teclado de paradas inúteis.
- **Docker:**
  - a API usa Python 3.14 slim e gunicorn com um único processo e quatro threads, pelo
    motivo registrado em "Como o GeoPandas faz o papel do banco", com o cadastro num volume;
  - a interface é o build do Vite no nginx, que encaminha `/api` para a API;
  - o healthcheck usa `127.0.0.1`, e não `localhost`, que pode resolver para IPv6.

## 2026-11-29: Gitflow protegido por regras e licença MIT

- **Contexto:** com a dupla trabalhando no mesmo repositório, `main` e `develop` não podem
  receber commit direto, como foi feito até a v1.0.0.
- **Decisão:**
  - `main` e `develop` só mudam por pull request, com o CI verde e a aprovação de quem não o
    abriu; o `CODEOWNERS` lista as duas pessoas da dupla;
  - a proteção no GitHub vale também para administradores e proíbe force push e exclusão;
  - o merge é sempre por merge commit, para preservar o histórico do Gitflow;
  - localmente, os ganchos recusam commit em `main` e `develop`, push para elas e nomes de branch
    fora do padrão;
  - no CI, o job Fluxo do Gitflow confere a origem e o destino de cada pull request.
- **Consequência:** as versões passam a sair por pull request (`release/*` para `main`, e `main`
  de volta para `develop`), como descreve o `CONTRIBUTING.md`. O código fica sob a licença MIT;
  os dados seguem as licenças das fontes (ODbL do OpenStreetMap e IBGE).

## 2026-12-03: uv e scripts que rodam em qualquer sistema

- **Contexto:** os scripts do projeto chamavam `.venv/bin/…`, `sh -c` e `mktemp`, que não existem
  no Windows, e as dependências do backend não tinham lock: duas instalações podiam terminar com
  versões diferentes. A entrada "Ambiente de desenvolvimento" registrou que o `uv` não estava
  instalado; agora está.
- **Decisão:**
  - o backend usa o `uv`: o `backend/uv.lock` fixa as versões, e o CI e o Docker instalam com
    `uv sync --locked`, que falha se o lock não acompanhar o `pyproject.toml`;
  - as ferramentas de desenvolvimento saem do extra `dev` e vão para o grupo `dev`
    (`[dependency-groups]`), que o `uv sync` e o `uv run` instalam por padrão;
  - `pnpm dev:api`, o lint-staged e o Playwright chamam o Flask e o ruff por `uv run`; o
    diretório temporário do ponta a ponta é criado em Node; o `pnpm ci:local` virou
    `scripts/ci-local.mjs`;
  - a action `astral-sh/setup-uv` não publica mais a tag da versão principal (`v10`), então o CI
    a fixa pelo SHA do commit, com a versão num comentário.
- **Consequência:** o mesmo `pnpm ci:local` roda em Linux, macOS e Windows. Para mudar uma
  dependência do backend, edite o `pyproject.toml` e rode `uv lock`.

## 2026-12-03: Mapa base da Esri, com imagem de satélite

- **Contexto:** a entrada "Mapa base e acessibilidade do mapa" descreve os blocos do
  OpenStreetMap acinzentados por filtro CSS. A demonstração passou a pedir também uma imagem de
  satélite, para reconhecer o terreno, e o CARTO Positron, alternativa clara, exige chave de API.
- **Decisão:**
  - dois fundos sem chave, no seletor do canto do mapa (`mapa/FundoDoMapa.tsx`): "Mapa" (Esri
    World Light Gray Canvas, padrão) e "Imagem de satélite" (Esri World Imagery);
  - o cinza-claro dispensa filtro no tema claro; no tema escuro, a curva de tons `#fundo-escuro`
    (`index.html`) escurece o fundo e mantém as ruas claras; o satélite nunca recebe filtro;
  - o cinza-claro só tem blocos até o zoom 16; até o 19, o Leaflet amplia o último nível;
  - a atribuição de cada fundo cita as fontes da Esri e o limite municipal do IBGE.
- **Consequência:** o mapa continua dependendo da internet, agora de um servidor da Esri. O
  cinza-claro está em suporte maduro, sem atualização; o plano de melhorias propõe a carta do
  OpenStreetMap em cores como fundo padrão.

## 2026-12-03: Mapa e painel em três formas, com folha no celular

- **Contexto:** no celular, o Mapa e Operações empilhavam o mapa e o painel na rolagem da página.
  As ações do painel (escolher uma área, mostrar um local) mexiam num mapa que já tinha saído da
  tela, e arrastar o mapa disputava com a rolagem.
- **Decisão:** um componente para as duas telas (`layout/PainelComMapa.tsx`), com a forma
  escolhida pela tela (`layout/painel-com-mapa.ts`):
  - **lado**, a partir de 48rem de largura ou com o celular deitado: painel à esquerda, de 18rem a
    26rem;
  - **folha**, no celular em pé: mapa em cima e painel embaixo, numa folha com três paradas
    (recolhida, metade e tela cheia). A barra da folha tem dois botões comuns, que também
    respondem às setas, e só ela arrasta. Recolhida, a barra mostra o resumo da consulta. Em tela
    cheia o mapa fica invisível com o tamanho da metade, e todo comando que mexe no mapa volta a
    folha para a metade. No toque, um campo de texto em foco leva a folha à tela cheia, acima do
    teclado virtual;
  - **pilha**, em tela estreita e baixa, como o zoom de 400%: painel e depois o mapa, com a
    rolagem da página.
  - Em lado e folha a página não rola; cada região rola por dentro. No DOM o painel vem antes do
    mapa, e os atalhos "Ir para o mapa" e "Voltar ao painel" levam de um ao outro.
  - O mapa remede o contêiner quando ele muda de tamanho (`mapa/AjusteDeTamanho.tsx`): o Leaflet
    só escuta o redimensionamento da janela.
- **Alternativas descartadas:** a folha sobreposta a um mapa em tela cheia, porque o Leaflet trata
  o contêiner inteiro como visível, e os enquadramentos, o centro do mapa e a atribuição ficariam
  debaixo da folha; e abas "Mapa" e "Painel", porque todo fluxo vai e volta entre os dois.
- **Consequência:** a atribuição do mapa base fica sempre à vista, na borda de baixo do mapa. O
  arraste da folha e o teclado virtual ainda precisam ser conferidos num celular de verdade.

## 2026-12-03: Vocabulário: local, localização e marcador

- **Contexto:**
  - o enunciado fala em escola, fábrica ou indústria e residência; "estabelecimento" foi um termo do projeto, não do professor;
  - no Cadastro Nacional de Endereços para Fins Estatísticos (CNEFE) do IBGE, moradia é "domicílio" e "estabelecimento" é o que não é moradia, então o termo deixava as residências de fora;
  - a interface também chamava de "Local" as coordenadas no formulário de cadastro, e o modo do mapa se chamava "Estabelecimento";
  - dois princípios do geoprocessamento orientam a troca: uma classe de feições leva o nome do que todos os seus membros são, e a coisa, a posição dela e o símbolo que a representa têm nomes diferentes.
- **Decisão:** a interface, as mensagens da API e a documentação usam este glossário:

  | Conceito                                                      | Antes, na tela           | Agora                                    |
  | ------------------------------------------------------------- | ------------------------ | ---------------------------------------- |
  | A feição pontual: uma escola, uma indústria ou uma residência | estabelecimento          | **local**                                |
  | Onde ela fica: latitude e longitude                           | "Local"                  | **localização**                          |
  | O atributo que a classifica                                   | tipo de estabelecimento  | **tipo de local**                        |
  | O símbolo dela no mapa                                        | marcador                 | marcador                                 |
  | Uma posição qualquer, clicada para consultar                  | ponto                    | ponto                                    |
  | Criar uma                                                     | modo "Estabelecimento"   | modo **"Novo local"**, verbo **marcar**  |
  | O conjunto, na teoria                                         | E, "os estabelecimentos" | E, "os elementos": os locais cadastrados |
  - Os identificadores (`TipoEstabelecimento`, `FormEstabelecimento`), as rotas (`/api/estabelecimentos`), as chaves JSON e o arquivo da camada (`estabelecimentos.geojson`) ficam como estão até o PRJ.17, quando o esquema do banco for desenhado.
  - Sob o código exibido, a Teoria avisa que o tipo de local ainda se chama `TipoEstabelecimento` porque os locais tinham outro nome no começo do projeto.
  - Nas entradas anteriores deste arquivo, "estabelecimento" quer dizer "local".

- **Alternativas descartadas:**
  - "localização" para a feição: nomeia a posição, não a coisa, e fica com as coordenadas;
  - "ponto de interesse": é o termo técnico dos mapas na web, mas é longo para um botão, e "ponto" já nomeia a posição consultada;
  - "edificação", a categoria da ET-EDGV: nomeia o prédio, e o cadastro marca a escola ou a fábrica inteira, que pode ter vários;
  - renomear também identificadores, rotas e arquivo agora: são mais de 400 ocorrências em dezenas de arquivos, mudam o contrato da API e o arquivo gravado, e `local` é difícil de buscar no código (`localStorage`, `locale`).
- **Consequência:**
  - na edição de um local, o seletor de modo some, como no redesenho de área, e o formulário mostra "Editar “Nome”": com o rótulo "Novo local", o modo de cadastro escolhido faria a edição parecer um cadastro novo; ao concluir ou cancelar, o painel volta ao modo em que estava;
  - os 404 dizem "Local 5 não encontrado." ou "Área 5 não encontrada." em vez de "Registro", também quando o registro some entre a gravação e a resposta;
  - um teste unitário que lê os fontes e um e2e que lê as três telas impedem a volta do termo ao texto visível e aos nomes acessíveis; a legenda do painel, que ainda dizia "Estabelecimentos", saiu com a legenda sobre o mapa.

## 2026-12-03: Área no elipsoide e unidade por tamanho

- **Contexto:** a área era medida projetando as geometrias para SIRGAS 2000 / UTM 23S
  (EPSG:31983). A zona fixa só vale perto de Jacareí, e mesmo aqui o fator de escala encolhe a
  área em cerca de 0,056%: o município dava 464,03 km², contra os 464,272 km² do IBGE. Na tela, a
  lista mostrava "0,036 km²" para o Parque da Cidade, e a dica do mapa mostrava a mesma grandeza
  em hectares.
- **Decisão:**
  - A área e o perímetro são medidos no elipsoide WGS 84 com
    `pyproj.Geod.geometry_area_perimeter` (`geo/medidas.py`), como o PostGIS faz com `geography`,
    numa só chamada por geometria (`medidas()`). O município passa a dar 464,29 km², a 0,003% do
    IBGE.
  - Cada polígono é orientado antes (`orient(p, 1.0)`): o `Geod` dá área negativa ao anel
    horário, e o `set_precision` do cadastro deixa o anel horário na memória.
  - A API manda `area_m2` e `perimetro_m` com uma casa, mantendo `area_km2`, agora geodésico,
    por compatibilidade. As operações e o município ganham `area_m2`.
  - O UTM 23S fica só para construir geometrias com distância em metros, como o buffer da
    semente.
  - No frontend, `formatarArea()` escolhe a unidade: m² abaixo de 1 ha, ha até 1 km², km² acima.
    Usa três algarismos significativos sem cortar a parte inteira, escolhe a unidade depois de
    arredondar e separa a unidade com espaço que não quebra.
- **Alternativas descartadas:**
  - Estimar a zona UTM de cada geometria (`estimate_utm_crs`). Ainda distorce na borda da zona,
    e uma área que cruza duas zonas não tem uma certa.
  - Uma projeção de área igual (Albers para o Brasil). Exige escolher parâmetros e não dá o
    perímetro certo.
  - Só `abs()` da área geodésica. Erra com buracos no mesmo sentido do anel externo.
  - Manter km² com mais casas. Áreas pequenas continuariam ilegíveis ("0,0036 km²").
- **Consequência:** as áreas mudam até 0,056%. Na semente, o Entorno passa de 1,251 para
  1,252 km², o Raio de 3,137 para 3,138 km² e o Polo de 1,700 para 1,701 km². Os números batem com
  os do PostGIS em `geography` (PRJ.17). A medida custa uma chamada ao PROJ por geometria, sem
  vetorização.

## 2026-12-03: Ponto do rótulo calculado no backend

- **Contexto:** o Raio de 1 km, o Entorno da Fatec e o Parque da Cidade são aninhados, e o
  centroide põe os três rótulos quase no mesmo lugar.
- **Decisão:** `geo/rotulos.py` calcula, para cada área, o polo de inacessibilidade
  (`shapely.ops.polylabel`) da parte visível: a área menos a união das áreas desenhadas por cima
  dela e que a cruzam, com a longitude escalada por cos φ. O cálculo supõe que o mapa desenhe por
  `area_m2` decrescente, com o id crescente no empate, e o mapa precisa seguir essa ordem. O ponto
  sai como `ponto_do_rotulo` `[lng, lat]` só nas rotas de `/api/areas`. A consulta de ponto não o
  calcula, e ele nunca é gravado.
- **Consequência:** na semente, os três rótulos aninhados ficam a mais de 600 m um do outro, e o
  cálculo leva cerca de 7 ms.

## 2026-12-03: Referencial, plano de cálculo e metadados das camadas

- **Contexto:** o limite do município vem do IBGE em SIRGAS 2000, e os locais e parte das áreas
  vêm do OpenStreetMap em WGS 84. O mapa não dizia de onde vinha cada camada, nem que a malha
  municipal é generalizada na escala 1:250.000 e fica grossa no zoom de rua. A data da extração
  do OpenStreetMap não foi guardada: o `baixar_fontes.py` grava a resposta inteira da Overpass,
  mas o `montar_semente.py` lia só os `elements` e descartava o `timestamp_osm_base`, e os
  dados brutos não são versionados.
- **Decisão:**
  - **Datum:** SIRGAS 2000 e WGS 84 são tratados como equivalentes, porque a diferença, de
    centímetros a poucos decímetros, fica abaixo da precisão dos dados (a malha 1:250.000 tem
    trechos de centenas de metros).
  - **Plano de cálculo:** as operações de conjunto (pertinência, união, intersecção, diferenças)
    rodam em longitude e latitude, sem projetar. Medidas de área e perímetro são feitas no
    elipsoide. O ponto do rótulo é calculado com a longitude escalada por cos φ.
  - **Exibição:** Web Mercator (EPSG:3857), a projeção dos mapas de fundo do Leaflet.
  - **Metadados:**
    - A semente ganha `metadados.json`, com fonte, período, escala, datum, licença, atribuição,
      data de extração e quantidade de cada origem, e o referencial acima. A malha do IBGE é a
      de 2022, com os limites de 31/07/2022.
    - O arquivo é servido em `GET /api/metadados`, lido uma vez da pasta da semente e nunca do
      cadastro em uso. Sem o arquivo, a rota responde com as camadas vazias.
    - O `baixar_fontes.py` pede a malha com `periodo=2022`. O `montar_semente.py` grava o
      arquivo com o `timestamp_osm_base` das respostas. A data da montagem é a constante
      `MONTADA_EM`, atualizada à mão a cada remontagem, e o script para se a Overpass trouxer
      uma data posterior a ela. A data do dia não foi usada para a saída continuar a mesma para
      os mesmos dados brutos.
    - O arquivo desta semente foi escrito agora e diz que a data da extração do OpenStreetMap
      não foi registrada.
- **Alternativas descartadas:**
  - Transformar SIRGAS 2000 em WGS 84 com parâmetros de época: o ganho fica abaixo do ruído dos
    dados.
  - Fazer as operações de conjunto numa projeção métrica: a topologia é a mesma em lon/lat para
    áreas deste tamanho, e projetar e voltar só acrescentaria arredondamento.
  - Guardar os metadados no próprio GeoJSON: o GeoJSON RFC 7946 não tem lugar para eles, e a
    cópia para o cadastro em uso os levaria junto.
- **Consequência:**
  - O quadro "Sobre o mapa" e o README podem citar fonte, escala e licença a partir da API.
  - O `municipio.geojson` é copiado para o diretório de dados, que no Docker é um volume, e é
    lido de lá. Uma imagem com semente nova não troca o limite de quem já tem o volume, e
    `/api/metadados`, lido da semente, passa a descrever um arquivo diferente do que está em uso.
    É uma consequência conhecida: resolve-se com `flask semear --reset`, que também descarta o
    cadastro, ou, numa mudança futura, lendo o município sempre da semente, que é só leitura.
  - A licença formal da malha do IBGE fica a confirmar.

## 2026-12-03: Carta do OpenStreetMap como mapa base, com Topográfica, Satélite e Fundo neutro

- **Contexto:** o cinza-claro da Esri, padrão desde a entrada "Mapa base da Esri, com imagem de
  satélite", desenha rio, vegetação e quadras quase no mesmo tom: o Rio Paraíba do Sul, principal
  referência de Jacareí, quase some. O serviço está em suporte maduro, sem atualização.
- **Decisão:** quatro fundos, escolhidos na legenda (`mapa/fundos.ts`, `mapa/FundoDoMapa.tsx`):
  - **Carta** (padrão): blocos padrão do OpenStreetMap, em cores, até o zoom 19;
  - **Topográfica**: OpenTopoMap, com curvas de nível e relevo, só até o zoom 17;
  - **Satélite**: Esri World Imagery;
  - **Fundo neutro**: o cinza-claro da Esri, para quando o tema precisa de toda a ênfase.
  - A base fica subordinada ao tema por filtro CSS no painel dos blocos (`.leaflet-tile-pane`; a
    opacidade da camada o Leaflet escreve no próprio elemento). Valores medidos nas pranchas:
    Carta clara `saturate(.6)` com opacidade 0,7 sobre o papel; Carta escura
    `invert(1) hue-rotate(180deg) saturate(.6) contrast(.85) brightness(.95)`; Satélite
    `brightness(.7)`; Fundo neutro escuro `invert(1) contrast(.9) brightness(1.1)`; Topográfica
    sem filtro, porque a inversão estraga o relevo sombreado.
  - Cada fundo declara o seu tom em cada tema da interface (`tom`): a Topográfica é sempre clara e
    o Satélite sempre escuro. O contêiner do mapa ganha `data-fundo` e `data-fundo-tom`, que
    escolhem as cores do mapa e as dos controles sobre ele. O filtro SVG `#fundo-escuro` saiu do
    `index.html`.
  - Se a Topográfica não responde (três blocos da vista com erro e nenhum carregado, ou 10 s sem
    bloco), o mapa volta para a Carta, sem guardar a troca, e avisa. Se outro fundo falha, uma
    faixa embaixo, ao centro, diz que as áreas continuam visíveis e oferece "Tentar de novo".
  - O endereço de cada fundo vem de `VITE_FUNDO_CARTA_URL`, `VITE_FUNDO_TOPOGRAFICA_URL`,
    `VITE_FUNDO_SATELITE_URL` e `VITE_FUNDO_NEUTRO_URL`, como recomenda a política de uso dos
    blocos do OpenStreetMap; sem elas, os endereços públicos.
- **Alternativas descartadas:** a Topográfica como padrão, pelo limite do zoom 17 e pela
  disponibilidade do servidor; o topográfico da Esri, da mesma família em suporte maduro; blocos
  vetoriais com estilo próprio (MapLibre), uma biblioteca de mapa a mais; e os serviços do IBGE,
  na escala 1:250.000, grossos demais para o zoom de bairro.
- **Consequência:** o crédito de cada fundo cita a fonte dele, e o crédito dos dados (IBGE,
  OpenStreetMap ODbL e cadastro) fica ligado às camadas de dados, não ao fundo. Os testes de ponta
  a ponta recebem blocos simulados e nunca chamam os servidores de blocos. O item 3.2.6 do plano
  (base própria, servida sem internet) ficou de fora: a demonstração continua dependendo da
  internet da sala.

## 2026-12-03: Simbologia do mapa: paleta medida, cores pelo fundo e locais por escala

- **Contexto:** `--escolar` e `--industrial` tinham a mesma luminância (0,11 e 0,10), as cores do
  mapa seguiam o tema da interface e não o fundo, e 118 marcadores de 22 px cobriam as áreas em
  qualquer zoom.
- **Decisão:**
  - Variáveis próprias do mapa (`--mapa-*`, em `estilos/tokens.css`), escolhidas pelo tom do
    fundo. O industrial ficou mais claro e mais magenta que o escolar. Um teste unitário confere o
    contraste de 3:1 de cada contorno contra a cor de referência de cada fundo e a distância
    entre as classes sob simulação de protanopia, deuteranopia e tritanopia.
  - As hachuras do mapa têm as suas próprias definições (`DefinicoesHachurasDoMapa`), com um véu
    claro semiopaco sob as linhas, para a carta recuar dentro da área.
  - Áreas maiores embaixo, menores em cima (`ordemDeDesenho`: `area_m2` decrescente, id crescente
    no empate). O Entorno da Fatec deixa de ficar sob o Raio de 1 km.
  - A área consultada ou selecionada ganha contorno duplo: halo largo na cor do fundo e o contorno
    da classe por cima.
  - Locais por faixa de zoom (`mapa/generalizacao.ts`): ponto de 10 px até o zoom 14 (região e
    cidade), símbolo de 20 px com ícone no bairro (15 e 16) e de 22 px na rua (17 em diante). Uma
    classe no contêiner troca a faixa sem recriar os marcadores. Cada tipo tem forma própria além
    da cor: escola redonda, indústria quadrada, residência em losango.
  - Sobre fundo escuro, o halo dos rótulos e dos contornos é escuro, e os matizes mais luminosos.
    O plano previa halo claro sobre fundo escuro; nas pranchas, o halo claro ofuscava o nome e
    apagava o satélite em volta.
- **Consequência:** a amostra da legenda usa as mesmas variáveis do mapa e muda junto com o fundo.

## 2026-12-03: Legenda dentro do mapa, que também liga e desliga as camadas

- **Contexto:** a legenda vivia no meio do painel e rolava para fora da tela; em Operações não
  existia. As camadas eram controladas em três lugares: duas listas da legenda do painel e o
  seletor de fundo do Leaflet, com título em inglês e fora do tema.
- **Decisão:**
  - Cada canto do mapa tem uma função, igual nas duas telas: em cima, à esquerda, navegação (zoom,
    "Enquadrar as áreas", "Enquadrar o município") e o norte; em cima, à direita, a legenda; embaixo,
    à esquerda, escala e coordenadas; embaixo, à direita, as fontes; embaixo, ao centro, os avisos
    do mapa.
  - A legenda (`mapa/LegendaDoMapa.tsx`) é um quadro recolhível, aberto quando o mapa é largo e
    reduzido a um botão quando é estreito; a escolha fica guardada. O Esc dentro dela a recolhe e
    devolve o foco ao botão, sem apagar o desenho em curso. Aberta, ela passa por cima dos controles
    de baixo, que no mapa baixo do celular ela alcança.
  - Grupos por tipo de feição: Áreas (por classe), Locais (por tipo, com o símbolo real),
    Limites (município e sobreposições), Consulta e Referência (nomes das áreas e gratícula), e o
    mapa base como opção única. Cada linha tem amostra, nome e interruptor; o título do grupo liga e
    desliga o grupo inteiro.
  - O filtro por classe da lista de áreas é o mesmo estado da legenda: a lista diz quantas áreas
    estão à vista e oferece "Mostrar todas".
  - O rodapé tem "Sobre o mapa" e, na tela Mapa, "Imprimir carta". Em Operações, a legenda mostra
    A, B, o resultado e os locais do resultado, com as amostras do diagrama de Venn.
- **Consequência:** o enquadramento desconta o quadro aberto, para a feição não ficar atrás dele.
  Os testes que clicam em frações fixas do mapa recolhem a legenda antes.

## 2026-12-03: Rótulos, escala, norte, coordenadas e gratícula

- **Contexto:** sobre o mapa só havia o zoom, o seletor de fundo e a atribuição, e o nome de uma
  área só aparecia ao passar o mouse, o que não existe no toque.
- **Decisão:**
  - **Rótulos:** nome permanente das áreas a partir do zoom de cidade, no ponto calculado pelo
    backend (entrada "Ponto do rótulo calculado no backend"). Em colisão, ficam o da área
    selecionada e o da menor; os outros voltam ao aproximar. As letras A e B de Operações usam o
    mesmo ponto, num painel acima dos locais.
  - **Escala gráfica** métrica, sem escala numérica, que fica falsa quando a figura é redimensionada.
  - **Norte:** seta discreta. O mapa nunca gira; a seta é convenção e vai para a carta impressa.
  - **Coordenadas:** do cursor, com mouse; do centro, no toque, com uma mira no meio do mapa. Em
    graus decimais, no formato dos campos de consulta, com o datum (SIRGAS 2000), botão de copiar e
    alternância para graus, minutos e segundos.
  - **Gratícula:** meridianos e paralelos opcionais, com os valores na borda, desligados por padrão.
  - **Fontes:** no mapa estreito, a atribuição vai para o canto de baixo à esquerda, sob a escala,
    para nunca ficar atrás de um botão.
  - **Enquadramento:** a vista inicial enquadra as áreas cadastradas, com zoom mínimo regional e
    sem cerca rígida, porque o cadastro aceita áreas fora do município.
- **Consequência:** a escala, o norte, as coordenadas, a gratícula e a falta de colisão entre os
  rótulos têm testes de ponta a ponta (`e2e/cartografia.spec.ts`).

## 2026-12-03: Carta para imprimir

- **Contexto:** as figuras do artigo eram capturas da interface, com botões e painel.
- **Decisão:** a rota `/carta`, fora do layout da aplicação, monta uma folha A4 deitada: título,
  moldura dupla, mapa com gratícula e valores na moldura, legenda estática, escala, norte, mapa de
  situação (o município com o retângulo da vista), fontes, referencial, data e autoria.
  - "Imprimir carta", na legenda, abre a carta com a vista atual (`limites`, cinco casas) e chama a
    impressão do navegador quando os blocos, os dados e as fontes estão prontos. O PDF sai
    vetorial, sem biblioteca de captura.
  - A folha é sempre clara, em qualquer tema da interface: o papel é claro.
  - Na impressão, o halo dos rótulos vira uma faixa clara atrás do nome: `text-shadow` e
    `-webkit-text-stroke` duplicavam o texto no PDF (cinco e duas cópias de cada nome).
- **Consequência:** o script de figuras passa a fotografar a carta. A barra de cima (voltar, mapa
  base, imprimir) some no papel.

## 2026-12-03: Seletor de tipo de mapa à vista, fora da legenda

- **Contexto:** a entrada "Legenda dentro do mapa, que também liga e desliga as camadas" pôs a
  escolha do mapa base no fim da legenda. No desktop ela ficava abaixo da dobra do quadro, só à
  vista rolando; no celular, atrás do botão da legenda recolhida. O seletor de camadas da
  implementação da Andrea (entrada "Mapa base da Esri, com imagem de satélite") era um controle
  próprio no canto do mapa, e a troca de tipo de mapa precisa continuar evidente.
- **Decisão:** o tipo de mapa sai da legenda e ganha um controle próprio
  (`mapa/MenuTipoDeMapa.tsx`), no canto de baixo à direita, acima das fontes, nas telas Mapa e
  Operações. Fechado, é um botão que diz o tipo atual ("Tipo de mapa: Carta", com o ícone dele);
  aberto, as quatro opções sobem acima do botão, por cima da legenda. Escolher com o ponteiro
  troca e fecha; com o teclado, as setas trocam e o Esc fecha e devolve o foco ao botão; um
  clique fora fecha.
- **Alternativas descartadas:** o seletor no topo da legenda, porque continuaria escondido com a
  legenda recolhida no celular; e os quatro botões sempre abertos, que disputariam a borda de
  baixo com as fontes no celular.
- **Consequência:** a legenda fica mais curta e só descreve e liga as camadas de dados. A carta
  impressa mantém o seu próprio seletor na barra de cima.

## 2026-12-03: "Como se lê" em toda fórmula e notação

- **Contexto:** pedido do usuário: ao passar o mouse sobre uma fórmula como
  `E(a) = {e ∈ E | e ∈ a}`, ver como ela se lê. A Teoria já tinha uma leitura em prosa por
  conceito, mas não por fórmula, e as notações em linha (`T(a)`, `e ∈ a`, `E × A`) não tinham
  nenhuma.
- **Decisão:**
  - Cada fórmula (`teoria/Formula.tsx`) e cada notação em linha (`teoria/Notacao.tsx`) ganha a
    dica "Como se lê" (`componentes/Dica.tsx`), com a leitura por extenso em português.
  - As leituras das fórmulas fixas do app são escritas à mão (`teoria/leitura.ts`); qualquer outra
    notação passa por um leitor automático da notação compacta, símbolo por símbolo. Um teste
    garante que toda fórmula dos conceitos e das operações tem leitura escrita à mão e que nenhuma
    leitura sobra com símbolo cru.
  - A dica abre com o ponteiro (depois de 250 ms, para não piscar de passagem), com o foco do
    teclado e com o toque; dá para passar o ponteiro para cima dela; fecha com o Esc, com o toque
    fora e quando o ponteiro e o foco saem (WCAG 1.4.13). Fica num portal com posição fixa, para
    um bloco com rolagem não a cortar, e acompanha a rolagem.
  - O gatilho é focável e não é um botão: dentro de um botão, a fórmula deixaria de ser lida como
    matemática. A leitura é também a descrição acessível dele (`aria-describedby`), aberta ou
    fechada.
- **Alternativas descartadas:** o atributo `title`, que não aparece no toque nem no teclado; e só
  o leitor automático, que lê "o conjunto dos e de E tais que…" de forma correta, mas dura, nas
  fórmulas que mais importam.
- **Consequência:** cada fórmula vira uma parada de Tab na Teoria. As notações do painel do mapa
  (o resultado da consulta) ganham a dica depois da fase 5, que mexe nesses arquivos.

## 2026-12-03: revisão do seletor de tipo de mapa e da dica "Como se lê"

- **Contexto:** a revisão das duas entregas anteriores achou falhas reais: no mapa estreito, o
  seletor aberto cobria as fontes do mapa; o Tab do botão aberto não chegava às opções, que
  vinham antes dele no DOM; a faixa de falha do mapa base ficava por cima das opções. Na dica, o
  leitor automático lia `∀x (…)` como função ("para todo x de x…"), perdia o agrupamento dos
  parênteses e não fazia as contrações; a dica subia por cima do cabeçalho fixo, ficava no ar
  quando a fórmula rolava para fora do painel e fechava ao perder o foco com o ponteiro em cima.
- **Decisão:**
  - O seletor de tipo de mapa vai para o canto de cima, à direita, quando o mapa é estreito (a
    mesma largura em que as fontes vão para a esquerda), e no DOM o botão vem antes das opções;
    só a ordem visual muda. Aberto, ele fica acima da legenda e da faixa de falha.
  - O leitor automático divide a fórmula pela precedência (↔, →, ∨, ∧, relações, operações) e lê
    as operações como frase ("a união de A e B"); lê os quantificadores ("para todo a de A, …",
    "existe x tal que …"); contrai a preposição só com o artigo que ele mesmo gerou ("pertence à
    união"), nunca com a variável a; e começa com maiúscula quando a frase começa com uma
    palavra.
  - A dica não sobe por cima do cabeçalho, some quando o gatilho sai de vista e não fecha ao
    perder o foco com o ponteiro sobre ela. O anel de foco do gatilho é desenhado por dentro,
    porque o bloco com rolagem da fórmula cortaria o de fora. A descrição acessível fica num
    portal em `body`, fora do conteúdo de quem contém a notação.
  - As relações de Operações (A = B, A ⊆ B, A ⊂ B, A ∩ B = ∅) e os elementos de P(T) na tabela
    das partes ganham a dica. Letras soltas (A, B, U) não ganham: a leitura seria a própria letra.
- **Consequência:** a leitura de "A Δ B" passa a ser "diferença simétrica entre A e B", e as
  fórmulas novas que alguém escrever sem leitura à mão já saem em português corrido.

## 2026-12-03: links da Teoria para outras telas abrem em nova aba

- **Contexto:** pedido do usuário: quem lê a Teoria e segue um link para o mapa ou para
  Operações perdia o ponto da leitura.
- **Decisão:** os botões da Teoria que levam a outra tela ("Abrir o mapa", "Experimentar as
  operações" e o link de cada conceito) abrem em nova aba, com `rel="noopener"`. O aviso é
  visível (ícone de seta para fora) e entra no nome acessível ("(abre em nova aba)"), como pede a
  técnica G201 da WCAG. Os atalhos do índice, para a própria página, continuam na mesma aba.
- **Consequência:** `BotaoLink` ganha a opção `novaAba`; o resto da aplicação continua abrindo
  na mesma aba.

## 2026-12-03: glossário e termos com definição

- **Contexto:** pedido do usuário: tooltips em cada terminologia matemática, para fácil leitura.
  A dica "Como se lê" cobre as fórmulas; faltavam as palavras (subconjunto, intersecção,
  cardinalidade) no meio do texto.
- **Decisão:** um glossário único (`teoria/glossario.ts`) com termo, definição em uma frase,
  notação e o conceito da Teoria que o explica; e o componente `Termo`, sublinhado em pontilhado,
  que mostra a definição na mesma dica das fórmulas e é um link para o conceito: na Teoria, um
  salto na página; nas outras telas, uma nova aba, avisada no nome acessível. O termo é marcado
  na primeira vez que aparece em cada trecho, não em toda ocorrência.
- **Alternativas descartadas:** o atributo `title`, que não aparece no toque nem no teclado; e
  um botão que abre um quadro com link dentro, que pediria um segundo Tab para chegar à Teoria.
- **Consequência:** um teste confere que todo termo aponta para um conceito que existe. Os textos
  dos conceitos, que são texto simples em `conceitos.ts`, continuam sem marcação.

## 2026-12-03: Repositório com porta, trava de arquivo, gravação durável e ids únicos

- **Contexto:** os serviços importavam o `RepositorioGeo` direto; a gravação não chegava ao disco
  com `fsync` nem guardava a versão anterior; nada impedia dois processos no mesmo diretório (o
  `semear --reset` com o servidor no ar era desfeito em silêncio pela gravação seguinte); e o id
  novo era o maior existente mais um, o que reaproveitava o id da área excluída por último.
- **Decisão:**
  - `servicos/porta.py` define a porta `Repositorio` (um `Protocol`) com as operações que os
    casos de uso usam, `Instantaneo` (áreas, locais, município e versão lidos numa única
    aquisição da trava) e `Resumo` (tamanhos e versão, sem copiar as camadas). É o ponto de troca
    para o PostgreSQL do PRJ.17.
  - Gravação: temporário com nome único, `fsync`, cópia `.bak` da versão anterior e `os.replace`;
    no POSIX, `fsync` também do diretório. Um arquivo que não se lê na abertura vai para
    `*.corrompido-<instante>` e o cadastro abre pelo `.bak`, com uma linha de erro no log.
  - Trava de arquivo (`.trava`, `fcntl.flock` no POSIX e `msvcrt.locking` no Windows), pega na
    **primeira operação** e não ao criar a aplicação: o processo vigia do recarregamento do Flask
    (`--debug`), que cria a aplicação e nunca atende, fica sem ela. Outro processo recebe 503; o
    `semear --reset` recusa com mensagem. O servidor espera até 5 s pela trava, o que cobre o
    processo antigo terminando num reinício.
  - `meta.json` guarda o esquema, a versão do cadastro e o último id dado em cada camada. A
    versão cresce a cada gravação e a cada abertura; o contador nunca desce, nem ao voltar à
    semente. Num diretório sem `meta.json` (o volume do Docker de antes), o contador parte do
    maior id existente e o arquivo é criado. A gravação reserva o id no `meta.json` antes de
    gravar a camada: uma falha no meio deixa um id sem uso, nunca um id repetido.
- **Alternativas descartadas:**
  - Trava pega na criação da aplicação: com `--debug`, o vigia do recarregamento a pegaria e o
    processo que atende não subiria.
  - Biblioteca `filelock`: são trinta linhas sobre a biblioteca padrão, sem dependência nova.
  - `.bak` por `os.replace` do arquivo atual: deixaria um instante sem o arquivo em uso.
- **Consequência:** o cadastro só tem um dono por vez; dois `RepositorioGeo` no mesmo diretório,
  mesmo no mesmo processo, também se recusam, e os testes fecham um antes de abrir outro. O
  usuário do gunicorn precisa poder criar `.trava`, `meta.json` e os `.bak` no volume.

## 2026-12-03: Desfazer exclusão com lixeira em memória e o mesmo id

- **Contexto:** o item 4.2.4 troca "não pode ser desfeita" por "Desfazer exclusão", sem prazo. O
  `DELETE` adiado deixaria a classificação errada durante a espera; recriar por `POST` mudaria o
  id, e os links `/operacoes?a=…&b=…` passariam a apontar para outra área.
- **Decisão:** o repositório guarda numa lixeira em memória o registro inteiro de cada exclusão
  (até 100 por camada, os mais antigos saem primeiro). `POST /api/areas/<id>/restaurar` e
  `POST /api/estabelecimentos/<id>/restaurar` devolvem o registro com o mesmo id e a mesma data
  de criação, na ordem dos ids, e respondem 200 com o mesmo corpo do `GET` do registro, rota que
  passa a existir. Fora da lixeira, 404 ("Área 5 não está na lixeira.", "Local 5 não está na
  lixeira."); se outra área com exatamente os mesmos limites foi cadastrada depois da exclusão,
  409, pela mesma regra de igualdade do cadastro (que, no cadastro, segue 422).
- **Consequência:** a lixeira some quando o processo reinicia e quando o cadastro volta à
  semente; desfazer depois disso responde 404, e a interface mostra o erro. O id excluído nunca
  é dado a outro registro (o contador do `meta.json`), então restaurar não colide.

## 2026-12-03: Leitura por versão, ETag e Location

- **Contexto:** cada clique de consulta reclassificava todas as áreas, refazia o A ⊆ U unindo o
  município a cada vez e, nas listagens, recalculava o ponto do rótulo; a API misturava HTTP e
  cálculo, e a latitude e a longitude eram validadas dentro de `geo`.
- **Decisão:**
  - `servicos/leitura.py` reúne os casos de uso de leitura. `Leitura.atual()` devolve os
    derivados da versão em uso (classificação, A ⊆ U, ponto do rótulo, sobreposições, produto e
    o município medido), cada um calculado na primeira vez que é pedido naquela versão. A API só
    traduz HTTP; a coordenada da consulta é validada na borda.
  - As listagens (`/api/areas`, `/api/estabelecimentos`, `/api/sobreposicoes`, `/api/municipio`
    e `/api/conjuntos/produto`) mandam `ETag` com a versão e uma marca sorteada a cada início do
    servidor, e `Cache-Control: no-cache`. `If-None-Match` igual, em comparação fraca (o gzip do
    nginx enfraquece o ETag), responde 304 sem calcular nada.
  - O `POST` que cria responde com `Location`.
- **Alternativas descartadas:** ETag só pela versão. A versão persiste entre reinícios; depois de
  uma atualização do sistema, o navegador receberia 304 para um corpo no formato antigo.
- **Consequência:** o `fetch` do navegador trata o 304 sozinho e entrega à página o corpo
  guardado, com status 200; a página nunca vê corpo vazio. Os derivados guardados são
  compartilhados entre requisições e não podem ser alterados por quem os lê.

## 2026-12-03: Log com id da requisição e saúde sem cópia

- **Contexto:** o log não tinha formato nem ligava uma linha à requisição; o gunicorn não
  escrevia log de acesso; `/api/saude`, chamada pelo Docker a cada dez segundos, copiava as
  camadas para contá-las.
- **Decisão:** a fábrica configura o log do pacote (nível em `ZONEAMENTO_LOG`), com o id da
  requisição em cada linha. O id vem do `X-Request-ID` de um proxy, se for curto e sem espaços, ou
  é sorteado, e volta no mesmo cabeçalho. O gunicorn escreve o log de acesso com o tempo de
  resposta e o mesmo id. `/api/saude` lê o `Resumo` do repositório e informa a versão do
  cadastro.
- **Consequência:** quem relata um erro 500 pode passar o id do cabeçalho, e a linha com o detalhe
  se acha por ele. A saúde ganhou a chave `versao`; o esquema do frontend aceita chaves a mais.

## 2026-12-03: Contrato de saída em pydantic e openapi.json versionado

- **Contexto:** o frontend valida cada resposta com zod, mas nada conferia que os dados simulados
  dos testes (`mocks/dados.ts`) seguem o formato que o backend manda de fato.
- **Decisão:**
  - `api/respostas.py` descreve a saída de cada rota em pydantic, com as propriedades de áreas,
    locais e município abertas a chaves a mais e o resto fechado. Cada rota declara o seu
    contrato com `@contrato(...)`, e `flask --app zoneamento openapi` grava
    `backend/openapi.json` (OpenAPI 3.1), versionado.
  - As rotas não passam a resposta pelo modelo em produção, para não validar milhares de
    coordenadas a cada leitura. Os testes do backend chamam cada rota e validam a resposta real
    contra o modelo, conferem que toda rota sob `/api` tem contrato e que o `openapi.json` está em
    dia (comparando o conteúdo, porque o prettier o reformata no commit).
  - No frontend, `src/mocks/contrato.test.ts` (Vitest e `ajv`, só nos testes) valida cada
    exportação de `mocks/dados.ts` contra o esquema da resposta da rota que ela imita, e falha se
    uma exportação nova não tiver rota no mapa do teste.
- **Alternativas descartadas:** gerar o OpenAPI com uma extensão do Flask (flask-smorest,
  apiflask): trocaria os blueprints e o tratamento de erros por outra convenção. Validar os
  dados simulados num script Python: exigiria executar TypeScript fora do Vitest.
- **Consequência:** mudar uma resposta exige regravar o `openapi.json`; se os dados simulados
  ficarem para trás, o teste do frontend falha no CI.

## 2026-12-03: mypy estrito, Hypothesis, ruff mais amplo e Python 3.12 no CI

- **Contexto:** o backend não tinha checagem de tipos; as leis de conjuntos eram conferidas com
  dois quadrados fixos; o ruff não olhava segurança, desempenho nem complexidade; o
  `requires-python` dizia 3.12 e só o 3.14 era testado.
- **Decisão:**
  - mypy em modo estrito sobre `dominio`, `servicos` e `repositorio`, no CI e no `ci:local`. O
    GeoPandas, o pandas e o Shapely não publicam tipos e entram como `Any`.
  - Hypothesis sorteia polígonos convexos e côncavos para comutatividade, idempotência, inclusão e
    exclusão, a partição de A em A − B e A ∩ B, a diferença simétrica e a junção espacial igual à
    seleção sobre o produto.
  - ruff com `S`, `PERF` e `C90` (complexidade até 10); `assert` e `subprocess` liberados só nos
    testes. `filterwarnings = error` no pytest.
  - O `requires-python` continua `>=3.12`: um job novo do CI, "Backend no Python 3.12
    (pytest)", roda a suíte na versão mínima, e o job de sempre segue no 3.14 do Docker e do
    `.python-version`, com o mesmo nome, que a proteção das branches pode exigir.
- **Alternativas descartadas:** subir o `requires-python` para 3.14, a única versão testada até
  aqui: a suíte inteira passa no 3.12, e a máquina de quem desenvolve tem as duas. Matriz no job
  de sempre: mudaria o nome da verificação.
- **Consequência:** o `conjunto_das_partes` passa a declarar elementos com nome (`T: str`), o que
  aparece no trecho exibido na Teoria.

## 2026-12-03: Saída para o cadastro ilegível e 503 sem detalhes internos

- **Contexto:** a revisão da fase 6 achou três defeitos de borda na recuperação do cadastro. O
  `semear --reset` lia as camadas atuais antes de copiar a semente, e por isso falhava justamente
  com uma camada ilegível e sem `.bak` (o volume do Docker de antes desta versão não tem `.bak`).
  Um arquivo de camada ausente com o `.bak` ao lado era tratado como corrompido e voltava pela
  cópia: a camada que a semente não tem, apagada pelo reset, ressuscitava em seguida, e quem
  apagasse o arquivo à mão para zerar a camada recebia a penúltima versão. E o 503 levava ao
  navegador o caminho do arquivo no servidor, o texto do leitor GDAL e o conselho de terminal
  "Pare o servidor e tente de novo.".
- **Decisão:**
  - Com o repositório fechado, o `voltar_a_semente` só pega a trava, copia a semente e então lê.
    Uma falha no meio solta a trava. A mensagem de arquivo ilegível ensina a saída: parar o
    servidor e rodar `flask --app zoneamento semear --reset`. No Docker, os READMEs mandam parar
    a API (`docker compose stop api`), rodar o comando num contêiner avulso
    (`docker compose run --rm api flask --app zoneamento semear --reset`) e subir de novo.
  - Arquivo de camada ausente é camada vazia, com ou sem `.bak`: a gravação troca o arquivo com
    `os.replace` e nunca o deixa faltando, então a falta é de propósito. O `.bak` só socorre um
    arquivo que existe e não se lê. O reset apaga, junto com a camada que a semente não tem, a
    cópia dela.
  - O 503 responde sempre "O cadastro está indisponível no momento. Tente de novo em
    instantes."; o motivo, com o caminho e o texto do leitor, vai para o log, como já faz o 500.
    O comando `semear` continua mostrando o motivo inteiro no terminal.
- **Alternativas descartadas:** apagar o `.bak` órfão ao abrir uma camada ausente: apagaria a
  única cópia de dados que alguém pode querer recuperar à mão.
- **Consequência:** a entrada "Referencial, plano de cálculo e metadados das camadas", que manda
  resolver o município antigo do volume com `flask semear --reset`, vale com a API parada; no
  Docker, pelos comandos acima. O frontend mostra a mensagem fixa no lugar do texto interno.

## 2026-12-03: Contêineres sem root

- **Contexto:** a API e o nginx rodavam como root. O cadastro em uso fica no volume `dados`, e os
  volumes já criados têm arquivos de root, gravados pela API antiga.
- **Decisão:** cada contêiner roda o seu processo com um usuário sem privilégio.
  - **API:** usuário `zoneamento` (uid 10001). A imagem não declara `USER`: o `entrada.sh` começa
    como root, passa para o usuário o dono do que em `/dados` não for dele e troca de usuário com o
    `setpriv` (util-linux, já presente na imagem) antes do gunicorn. Um volume antigo sobe sem
    intervenção; a partir da segunda subida o `find` não muda nada. Com `user:` no Compose, o
    script roda o comando direto.
  - **nginx:** a imagem oficial, com `USER nginx`, escutando na 8080, com o pid em `/tmp` e o
    cache temporário do usuário nginx.
  - No Compose, a API fica só com as capabilities do script (`CHOWN`, `DAC_OVERRIDE`, `SETUID`,
    `SETGID`), o nginx com nenhuma, e os dois com `no-new-privileges`. Depois da troca, o
    gunicorn roda sem nenhuma capability.
  - O `HEALTHCHECK` do nginx usa o `wget` do BusyBox numa rota `/saude` fora do log de acesso; o
    da API continua no Python da imagem.
- **Alternativas descartadas:** `USER` na imagem da API com um serviço de uma execução no Compose
  para o `chown`: deixa a imagem mais estrita, mas acrescenta um contêiner que fica parado na
  lista e não serve para quem roda a imagem com `docker run`. `gosu`: o `setpriv` já vem na imagem
  base.
- **Consequência:** `docker compose exec api` entra como root, como antes; o processo da API não.
  Comandos avulsos, como `docker compose run --rm api flask --app zoneamento semear --reset`,
  passam pelo mesmo script e gravam com o dono certo.

## 2026-12-03: Cabeçalhos de segurança no nginx

- **Contexto:** o nginx de produção só servia os arquivos e encaminhava `/api/`, sem compressão,
  sem política de cache para o `index.html`, sem tempo limite próprio para a API e sem cabeçalhos
  de segurança.
- **Decisão:** o `frontend/nginx.conf` passa a ter compressão gzip, cache longo e `immutable` só
  para `/assets/` (com hash no nome), `no-cache` no resto, `client_max_body_size` de 1 MB (acima
  do teto de 256 KB da API, que responde com a mensagem dela), `X-Forwarded-*` e tempos de espera
  do proxy coerentes com os 15 s da interface e os 30 s do gunicorn. Os cabeçalhos ficam todos no
  nível do `server`: um `add_header` num `location` descartaria os de cima. A CSP permite:
  - `default-src 'self'`, `connect-src 'self'`: a API é da mesma origem;
  - `script-src 'self'` e o hash do script de tema do `index.html`; nada de `unsafe-inline` nem
    `unsafe-eval`. O zod roda com `jitless`, porque o teste de `new Function` que ele faz seria
    recusado e apareceria como violação no console a cada página;
  - `style-src-elem 'self'`: só as folhas de estilo do build. `style-src-attr 'unsafe-inline'`:
    os marcadores do Leaflet levam a cor em `style="--cor:..."` dentro do HTML do ícone. React e
    Leaflet aplicam o resto dos estilos pelo CSSOM, que a CSP não bloqueia. `style-src 'self'
'unsafe-inline'` é só o recuo de navegadores sem as diretivas separadas;
  - `img-src 'self' data:` e os servidores de blocos de `src/mapa/fundos.ts`
    (`tile.openstreetmap.org`, `tile.opentopomap.org`, `server.arcgisonline.com`), sem
    subdomínios a/b/c, que o projeto não usa. `data:` cobre as imagens do Leaflet e do Geoman
    embutidas no CSS e o GIF vazio dos blocos que faltam;
  - `font-src 'self'`: as fontes vêm do build; `object-src 'none'`, `base-uri 'self'`,
    `form-action 'self'` e `frame-ancestors 'none'` (com `X-Frame-Options: DENY`).
  - Os demais: `Referrer-Policy: strict-origin-when-cross-origin` (a política do OpenStreetMap
    exige o `Referer`; `no-referrer` faria os blocos serem recusados), `nosniff` no
    `X-Content-Type-Options`, `Cross-Origin-Opener-Policy: same-origin` e `Permissions-Policy`
    com a geolocalização só para a própria página.
- **Alternativas descartadas:** sem `upgrade-insecure-requests` nem HSTS, porque a composição
  serve HTTP em `localhost`; quem publicar atrás de HTTPS acrescenta os dois no proxy da frente.
- **Consequência:** o teste `src/seguranca.test.ts` falha se o script de tema mudar sem o hash
  novo, se um mapa base vier de um servidor fora do `img-src` ou se um `add_header` entrar num
  `location`. Trocar o endereço dos blocos por `VITE_FUNDO_*_URL` num build de produção pede o
  servidor novo no `img-src`; o Docker ignora o `.env` e constrói sempre com os padrões.

## 2026-12-03: Dependências vigiadas

- **Contexto:** as dependências estão travadas (`uv.lock`, `pnpm-lock.yaml`), mas nada avisava de
  versão nova nem de vulnerabilidade publicada depois do lock.
- **Decisão:** o Dependabot propõe, toda segunda-feira, atualizações agrupadas do pnpm, do uv,
  das imagens dos Dockerfiles e das ações do GitHub, em pull requests para `develop`. Um workflow
  à parte, `auditoria.yml`, roda o `pip-audit` sobre o `uv.lock` exportado com hash e o
  `pnpm audit` sobre o lockfile, em cada pull request, em cada merge e toda segunda-feira, com o
  resultado no resumo da execução.
  - As auditorias não bloqueiam por enquanto (`continue-on-error`): passam a obrigatórias quando
    a lista zerar.
  - As branches do Dependabot (`dependabot/*`) entram no Gitflow só com destino `develop`, porque o
    Dependabot não deixa escolher o prefixo. O commitlint ignora os commits assinados por ele, cujo
    corpo traz as notas de versão em linhas longas.
- **Consequência:** na primeira execução, o `pnpm audit` aponta o `cross-spawn` 7.0.x, que o
  ESLint usa (só em desenvolvimento, crítico apenas no Windows ao chamar arquivos `.bat`). A
  correção é a 7.1.0, que vem pela atualização agrupada do Dependabot.

## 2026-12-03: CI com um disparo por mudança e a composição de produção testada

- **Contexto:** o CI rodava duas vezes em cada branch de trabalho (no push e no pull request),
  com o token padrão e sem tempo limite, e nada conferia as imagens do Docker, o nginx e o Compose
  juntos: o ponta a ponta usa os servidores de desenvolvimento.
- **Decisão:** o CI dispara no pull request para `main` e `develop` e no push nessas duas, com
  `workflow_dispatch` para uma branch sem pull request. O token só lê (`contents: read`), cada job
  tem `timeout-minutes`, e a concorrência cancela só as execuções antigas do mesmo pull request.
  O job "Composição de produção (Docker)" constrói as duas imagens, sobe o Compose com `--wait` e
  confere pelo nginx a interface, uma rota da aplicação, `/api/saude`, os cabeçalhos de segurança
  e de cache, que nenhum processo principal roda como root e que a API grava no volume, também
  depois de o volume voltar a ter arquivos de root.
- **Consequência:** um push numa `feature/*` sem pull request não roda o CI; o `pnpm ci:local`
  continua valendo antes do push. A proteção de `develop` e `main` no GitHub precisa listar o job
  novo entre os checks obrigatórios para ele bloquear o merge.

## 2026-12-03: Regras dos workflows conferidas por teste e concorrência por commit

- **Contexto:** a entrada "CI com um disparo por mudança e a composição de produção testada" diz
  que a concorrência cancela só as execuções antigas do mesmo pull request. Fora de pull request,
  porém, o grupo era a branch (`github.ref`) e, com o grupo ocupado, o GitHub mantém uma só
  execução pendente e cancela a pendente anterior: com três merges seguidos em `develop`, o do
  meio era cancelado sem rodar. A auditoria exportava o `uv.lock` sem os extras e deixava de fora
  o `gunicorn`, que a imagem da API instala pelo extra `prod` e que atende a rede. E o
  `timeout-minutes` de cada job dependia de quem acrescentasse um job lembrar dele, inclusive num
  merge que entra sem conflito.
- **Decisão:** fora de pull request, o grupo de concorrência do `ci.yml` e do `auditoria.yml` é o
  commit (`github.sha`); no pull request continua o número dele, e a execução nova cancela a
  antiga. O `uv export` da auditoria leva `--all-extras`. O `scripts/workflows.test.mjs`, rodado
  por `pnpm test:repo` no job "Mensagens de commit" e no `pnpm ci:local`, confere nos dois
  workflows que cada job tem `timeout-minutes`, que o token só lê e a concorrência nos dois
  casos, e que a auditoria cobre os extras que o Dockerfile da API instala.
- **Alternativas descartadas:** só corrigir o comentário e manter o grupo por branch, que põe as
  execuções de `develop` em fila e perde a do meio; ler os workflows com uma biblioteca de YAML,
  uma dependência a mais para arquivos que o Prettier mantém com recuo fixo.
- **Consequência:** merges seguidos em `develop` rodam em paralelo, cada um até o fim. Um job novo
  sem `timeout-minutes` reprova o CI: o `backend-minimo` da frente da API precisa ganhar o dele no
  merge.

## 2026-12-03: Commits do Dependabot conferidos pelo commitlint, com folga estreita

- **Contexto:** a entrada "Dependências vigiadas" fez o commitlint ignorar toda mensagem com a
  linha `Signed-off-by: dependabot[bot] <support@github.com>`. Como a decisão vinha só do texto,
  qualquer commit com essa linha passava sem checagem nenhuma, no gancho e no CI.
- **Decisão:** o `ignores` sai do `commitlint.config.js`. A mensagem com cabeçalho de atualização
  (`tipo(escopo): bump ...`) cujo último parágrafo é exatamente a assinatura do Dependabot ganha
  folga só em três regras locais: cabeçalho de até 100 colunas (o título de uma atualização
  agrupada passa de 72), linhas do corpo sem limite e a assinatura aceita como rodapé. Tipo,
  escopo, assunto em minúscula e ponto final continuam valendo para ela. As regras
  `header-max-length` e `body-max-line-length` do config-conventional dão lugar às locais, com os
  mesmos 72 e a mesma exceção para linhas com endereço. O `scripts/commitlint.test.mjs` passa
  pelo commitlint uma mensagem no formato do Dependabot para cada prefixo do `dependabot.yml` e
  as mensagens forjadas com a assinatura.
- **Alternativas descartadas:** pular o commitlint no CI quando o autor é o Dependabot: no push
  para `develop` depois do merge quem dispara é quem mesclou, o intervalo traz os commits do bot
  e o autor de um commit também se escreve à mão; e o gancho local não saberia distinguir.
- **Consequência:** quem forjar a assinatura num commit comum ganha no máximo um cabeçalho de 100
  colunas e linhas longas no corpo, e só se o assunto começar com `bump`.

## 2026-12-03: Estado do mapa num redutor e rascunho guardado na sessão

- **Contexto:** a página do mapa guardava o modo, os desenhos, a edição e as camadas em vários
  `useState` espalhados, e trocar de modo ou sair da tela apagava o desenho em andamento. O painel
  não podia ser testado sem o Leaflet.
- **Decisão:** um redutor puro (`mapa/estado.ts`) com a ferramenta ativa como união discriminada e
  um rascunho independente por ferramenta (área, local, redesenho); as confirmações também são
  estado. O rascunho vai para o `sessionStorage`, validado com Zod ao voltar, e a tela oferece
  "Continuar" ou "Descartar"; enquanto a oferta está aberta, nada é gravado por cima. A área
  escolhida vai para a URL (`area`). Os comandos que movem o mapa ficam num controle
  (`mapa/controle.ts`) que respeita `prefers-reduced-motion`, e o painel (`painel/PainelMapa.tsx`)
  recebe o estado, o despacho e o controle, sem importar o Leaflet.
- **Alternativas descartadas:** `localStorage`, que manteria um rascunho velho entre dias e abas;
  uma biblioteca de estado global, desnecessária para uma tela.
- **Consequência:** o redutor e o painel têm testes em jsdom; o rascunho some ao fechar a aba.

## 2026-12-03: Desenho próprio, Geoman só no redesenho

- **Contexto:** o desenho de áreas pelo Geoman só funcionava com mouse, não marcava pelo teclado,
  não media ao vivo e fechava o polígono num clique duplo difícil no toque. As alças de edição do
  Geoman são marcadores com `keyboard: true`: cada uma entra no Tab sem nome (162 paradas no Polo
  industrial).
- **Decisão:** o desenho de uma área nova é próprio (`mapa/Desenho.tsx`), com a geometria em
  funções puras e testadas (`mapa/anel.ts`): clique ou Enter no centro (com uma mira) marca um
  vértice, Backspace desfaz, o primeiro vértice ou "Fechar polígono" fecha, segmentos que se cruzam
  são recusados e o clique perto de um vértice existente se encaixa nele. O Geoman fica só no
  redesenho, com as alças fora do Tab (`tabindex=-1` e `aria-hidden`) e um navegador de vértices
  no painel como o caminho do teclado. A versão do Geoman é fixada em 2.20.8.
- **Alternativas descartadas:** manter o Geoman no desenho e só esconder as alças, que deixaria o
  desenho sem teclado; trocar o Geoman no redesenho também, trabalho sem ganho para o usuário.
- **Consequência:** uma atualização do Geoman passa por revisão, porque mexemos no DOM que ele
  cria. O teste de ponta a ponta `e2e/teclado.spec.ts` confere as alças.

## 2026-12-03: Desfazer exclusão numa faixa, com a lixeira no backend

- **Contexto:** excluir uma área ou um local era definitivo, e o diálogo dizia "não pode ser
  desfeita". Um clique errado custava redesenhar a área.
- **Decisão:** depois de excluir, uma faixa no topo da lista diz "“X” foi excluída." com
  "Desfazer exclusão" e "Dispensar", sem prazo; o foco vai para "Desfazer exclusão". O desfazer
  chama `POST /api/areas/<id>/restaurar` ou `POST /api/estabelecimentos/<id>/restaurar`, que
  devolvem o registro com o mesmo id; a lixeira fica na memória do backend.
- **Alternativas descartadas:** adiar o `DELETE` por alguns segundos no frontend, que perde a
  exclusão se a aba fecha e põe um prazo que o leitor de tela não acompanha; recriar por `POST`,
  que muda o id e quebra os endereços que apontam para a área.
- **Consequência:** a lixeira se perde quando o processo reinicia; a faixa diz o erro do backend
  nesse caso.

## 2026-12-03: Foco depois de cada ação

- **Contexto:** depois de salvar, excluir ou cancelar, o foco caía no `body` e quem usa teclado ou
  leitor de tela perdia o lugar.
- **Decisão:** cada ação pede o foco para onde o trabalho continua: salvar uma área foca o botão
  dela na lista; abrir uma edição foca o título do formulário; excluir foca "Desfazer exclusão";
  desfazer volta ao registro. O pedido é feito no evento e aplicado quando o alvo existe
  (`hooks/foco.ts`), com prazo de 5 s.
- **Consequência:** os testes do painel conferem o foco depois de cada ação.

## 2026-12-03: Medida ao vivo no desenho

- **Contexto:** a área e o perímetro só apareciam depois de salvar, calculados pelo backend.
- **Decisão:** o painel mostra a área e o comprimento enquanto se desenha (`mapa/medida.ts`),
  numa esfera com o raio médio de Gauss do GRS80 na latitude do desenho. Fica a menos de 0,1 % do
  cálculo geodésico do backend no Entorno da Fatec (1.251.866 m² e 4.246,65 m).
- **Alternativas descartadas:** pedir a medida ao backend a cada vértice, lento e dependente da
  rede; importar uma biblioteca geodésica para uma prévia.
- **Consequência:** o valor gravado continua sendo o do backend; a prévia é só uma estimativa.

## 2026-12-03: Busca única no painel e lista de locais à vista

- **Contexto:** a lista de locais ficava vazia até alguém digitar, e não havia como achar uma
  área pelo nome sem rolar a lista.
- **Decisão:** um campo no topo do painel do mapa procura áreas e locais pelo nome, no cadastro
  que já está no navegador; os nomes que começam pelo termo vêm antes. A lista de locais aparece
  desde o começo, de 25 em 25, com filtro por tipo e a contagem de cada tipo, e mantém a busca
  pelo nome só dentro dela. As sobreposições ganham uma lista em texto, com a área e "Mostrar no
  mapa".
- **Alternativas descartadas:** busca por endereço, que depende de um serviço externo e da
  política de uso dele; uma caixa de combinação (`combobox`) com lista suspensa, mais frágil no
  leitor de tela que uma lista de botões logo abaixo do campo.
- **Consequência:** o painel tem dois campos de busca, com rótulos diferentes ("Buscar área ou
  local" e, na seção dos locais, "Buscar pelo nome").

## 2026-12-03: Compartilhar pela URL, com o mapa base

- **Contexto:** o estado das telas com mapa já estava na URL, mas não havia como entregá-la sem
  copiar da barra do navegador, e o mapa base, lembrado no `localStorage`, ficava de fora.
- **Decisão:** "Copiar link" na consulta e na operação; no toque, o botão vira "Compartilhar" e
  abre a folha do sistema (Web Share). O mapa base vai para a URL (`fundo=`), sem o padrão: ao
  abrir, o do endereço vence o lembrado e passa a ser o lembrado; depois, cada troca vai para o
  endereço. O link da operação leva A, B e a operação sempre explícitos.
- **Alternativas descartadas:** Web Share também no computador, onde a janela do sistema é
  estranha a quem só quer o link; encurtador de URL, que é serviço externo.
- **Consequência:** abrir o link de alguém troca o mapa base lembrado neste navegador.

## 2026-12-03: Onde estou pela Geolocation API

- **Contexto:** quem abre o mapa no celular, em Jacareí, procurava a própria posição à mão.
- **Decisão:** "Mostrar onde estou", abaixo do enquadrar nos dois mapas, usa a Geolocation API do
  navegador, leva o mapa até a posição e a marca com o círculo de precisão (até 2 km). A recusa da
  permissão, o tempo esgotado e o endereço sem https viram um aviso que diz o que fazer; fora de
  Jacareí, o aviso diz que as áreas ficam no município.
- **Consequência:** no Docker acessado por IP da rede local (http), o navegador recusa a
  localização; o aviso explica.

## 2026-12-03: Exportar as áreas no navegador

- **Contexto:** o plano pedia baixar as áreas em GeoJSON e CSV.
- **Decisão:** os arquivos são montados no navegador com o que a API já entregou, sem rota nova.
  O GeoJSON leva as propriedades do cadastro, sem o ponto do rótulo, que é só de desenho. O CSV
  segue o costume das planilhas em português: ponto e vírgula, vírgula decimal, "sim" e "não", a
  marca de UTF-8 para o Excel ler os acentos e a geometria em WKT, que o QGIS importa.
- **Alternativas descartadas:** rotas de exportação no backend, que repetiriam o que o cliente já
  tem; CSV com vírgula e ponto decimal, que o Excel em português abre numa coluna só.
- **Consequência:** a exportação traz todas as áreas, inclusive as de classes desligadas na
  legenda.

## 2026-12-03: Tema em três estados e impressão sempre clara

- **Contexto:** depois da primeira escolha entre claro e escuro, não havia como voltar a seguir o
  sistema; e a Teoria impressa no tema escuro gastava tinta e saía com pouco contraste.
- **Decisão:** o botão do tema abre a escolha entre claro, escuro e automático, em rádios nativos.
  O automático apaga a escolha guardada, como antes da primeira escolha, e o script de
  `index.html` não muda. Os tokens do tema escuro valem só em `@media screen`: impressa, qualquer
  página sai no tema claro. A Teoria impressa esconde o cabeçalho, os botões e o código recolhido.
- **Alternativas descartadas:** um botão que gira entre os três estados, que esconde o estado
  seguinte de quem só vê o ícone.
- **Consequência:** a carta já fixava o tema claro; agora a regra vale para todas as telas.

## 2026-12-03: Estados vazios levam ao próximo passo

- **Contexto:** as listas vazias e o "São precisas duas áreas" de Operações diziam o que faltava,
  mas não levavam até lá.
- **Decisão:** cada estado vazio tem o botão do próximo passo. Em Operações, "Desenhar uma área no
  mapa" abre o Mapa já em "Nova área", pelo estado da navegação do React Router, que não fica na
  URL.
- **Alternativas descartadas:** um parâmetro `ferramenta=` na URL, que teria de ser apagado depois
  de lido para não reabrir a ferramenta a cada recarga.
- **Consequência:** recarregar o Mapa aberto por esse botão ainda abre em "Nova área", porque o
  navegador guarda o estado da navegação com a entrada do histórico.

## 2026-12-03: axe em mais estados, com a moderada só anotada

- **Contexto:** o axe rodava só na primeira vista de cada tela, no tema claro.
- **Decisão:** o ponta a ponta roda o axe em cada tela nos dois temas, na página 404, com o
  diálogo de exclusão aberto, em cada ferramenta do mapa e no redesenho, com a legenda, a busca e
  a escolha do tema abertas e, no celular, em cada parada da folha. Violação séria ou crítica
  reprova; a moderada vira anotação do teste, no relatório, sem reprovar.
- **Consequência:** a suíte de ponta a ponta fica mais longa; zerar as moderadas fica para depois.

## 2026-12-03: Rascunho gravado também enquanto a oferta espera, com a edição de um local

- **Contexto:** enquanto a faixa "Você deixou um rascunho" esperava resposta, nada era gravado, e
  o que se fazia nesse meio tempo sumia ao recarregar. A edição alterada de um local que existe
  também não ia para a sessão.
- **Decisão:** o que se grava é o trabalho desta visita somado à oferta, fatia por fatia
  (`rascunhoParaGuardar`): as fatias vazias ficam com a oferta, e a edição em curso (redesenho ou
  local) é uma só, a desta visita vencendo a da oferta. O rascunho guardado ganha a fatia
  `edicao`, com o id e o nome de antes do local; "Continuar" a reabre se o local ainda existe. Os
  rascunhos sem essa fatia continuam válidos. Trocar de ferramenta com uma edição alterada, pelos
  botões das listas vazias, pede a mesma confirmação de "Descartar as mudanças".
- **Alternativas descartadas:** uma segunda chave na sessão só para a oferta, que deixaria duas
  ofertas para conciliar na volta.
- **Consequência:** recarregar sem responder à oferta não perde nem o rascunho antigo nem o novo; a
  descrição da oferta passa a citar "a edição de “nome”".

## 2026-12-03: CSV exportado sem fórmulas

- **Contexto:** os nomes das áreas são digitados por qualquer pessoa, sem autenticação, e um nome
  que comece com =, +, - ou @ vira fórmula ao abrir o CSV no Excel ou no LibreOffice.
- **Decisão:** todo texto que começa com =, +, -, @, tabulação ou retorno ganha um apóstrofo na
  frente, como recomenda a OWASP (CSV injection). Números ficam fora: -2,5 continua número. O
  GeoJSON não muda, porque nenhum SIG avalia fórmulas.
- **Alternativas descartadas:** recusar esses nomes no backend, que impediria nomes legítimos como
  "-Centro antigo".
- **Consequência:** a planilha mostra o nome como foi digitado, precedido do apóstrofo nos casos
  raros em que ele começaria uma fórmula.

## 2026-12-03: Onde estou confere o polígono do município

- **Contexto:** o aviso "Você está fora de Jacareí" usava o retângulo que envolve o município, que
  pega pedaços dos vizinhos.
- **Decisão:** o ponto é testado no polígono do município, que o cliente já tem, pela regra
  par-ímpar em graus (`pontoNaGeometria`, com furos e multipolígonos). Sem o contorno carregado,
  ninguém é dado como fora.
- **Alternativas descartadas:** perguntar ao backend (`/api/consulta`), uma ida ao servidor a mais
  para algo que o cliente já sabe responder.
- **Consequência:** o aviso vale para quem está nos municípios vizinhos dentro do retângulo.

## 2026-12-03: Teclado até o fim do desenho e pelo Tab nos testes

- **Contexto:** o foco só ia para "Nome da área" quando o polígono fechava pelo botão; quem fechava
  com Enter no primeiro vértice ficava no mapa, onde Enter já não fazia nada. `controle.focar()`
  não tinha uso, e o teste "só com o teclado" chegava aos controles por `focus()`.
- **Decisão:** o desenho diz se o vértice veio do clique ou do teclado, e o Enter que fecha leva o
  foco ao nome; o clique que fecha deixa o foco onde estava. O formulário ganha "Desenhar com o
  teclado no mapa", que põe o foco no mapa pelo `controle.focar()`. O ponta a ponta tecla Tab até
  cada alvo (`tabAte`) e falha se ele estiver fora da ordem do Tab.
- **Consequência:** o desenho inteiro, do modo ao nome, se faz só com o teclado, e o teste quebra
  se algum controle sair do alcance do Tab.

## 2026-12-03: Revisão da interface do estado

- **Contexto:** a revisão da fase 4 e 5 achou defeitos pequenos fora do redutor.
- **Decisão:** os parâmetros da URL mudam navegando com o caminho, a busca nova, a âncora e o estado
  da navegação atuais: o `setSearchParams` do React Router apagaria os dois, e com eles a rolagem
  até `/operacoes#produto` vinda da Teoria quando o mapa base lembrado não é a Carta. O seletor de
  tema fecha quando o foco vai para outro elemento, e não quando sai sem destino, como no mousedown
  do Chrome sobre o texto de uma opção. O filtro da lista de locais passa a se chamar "Filtrar
  locais por tipo", distinto do "Tipo de local" do formulário. Na legenda, U e A ∩ B levam ao
  conceito na Teoria, com o link fora do rótulo do interruptor.
- **Consequência:** a entrada "Estados vazios levam ao próximo passo" passa a valer também com um
  mapa base lembrado: o estado `{ modo: 'area' }` sobrevive à URL reescrita com o fundo.

## 2026-12-03: residências do Overture Maps na estrutura nova do mapa

- **Contexto:** o PR #3, da Andrea, trocou as 11 residências ilustrativas por 5.738 construções
  do Overture Maps e as pôs numa camada própria da legenda, desligada ao abrir e desenhada como
  pontos no canvas. Ele partiu da `feature/web-mapa-base`, antes das fases 3 a 7, que trocaram a
  legenda do painel pela legenda dentro do mapa, separaram os locais por tipo e passaram os
  metadados das camadas a ser servidos pela API.
- **Decisão:**
  - Os dados e o script da semente entram como no PR. Os metadados ganham uma origem por base do
    Overture (Google Open Buildings, Microsoft ML Buildings e OpenStreetMap), com a versão
    2026-11-18.0 e a licença ODbL, no lugar da origem "ilustrativa"; a semente passa a ser
    montada em 2026-12-03.
  - Na legenda, a residência continua sendo um tipo de local, ao lado de escola e indústria, mas
    abre desligada e diz a fonte ("construções do Overture Maps"), como no PR.
  - A pedido do usuário, a residência tem o mesmo símbolo e o mesmo tamanho de escola e
    indústria (losango com o ícone da casa, que vira ponto no zoom de cidade). O símbolo é
    desenhado no canvas, com as cores do mapa: milhares de marcadores HTML travariam o mapa.
- **Alternativas descartadas:** o ponto de 2,5 px do PR, menor que os outros símbolos e sem o
  ícone; e a linha "Escolas e indústrias" separada de "Residências", que repetiria na legenda o
  grupo "Locais" por tipo.
- **Consequência:** com a camada ligada, o raio de 1 km fica coberto de residências no zoom de
  bairro; por isso ela abre desligada. A lista de locais, a busca e o resultado de Operações já
  paginam ou resumem, e seguem ágeis com quase seis mil locais.

## 2026-12-03: Losango da residência com o lado de escola e indústria

- **Contexto:** o losango da residência tinha 17 px de lado no zoom de bairro (9 px de longe e
  19 px no de rua), contra 20 px (10 e 22) do círculo da escola e do quadrado da indústria. Na
  legenda e no mapa ele parecia menor que os outros dois, e o usuário pediu o mesmo tamanho.
- **Decisão:** os três tipos usam o mesmo lado em cada faixa de zoom, guardado em `LADO_MARCADOR`
  (mapa/estilos.ts) para o canvas e repetido no CSS de `.marcador-local`; o CSS deixa de ter
  tamanho próprio para `.marcador-residencia`. O losango continua girado 45°, então a diagonal
  passa um pouco da caixa de 24 px do marcador, sem cortar o desenho.
- **Alternativas descartadas:** igualar a área do losango à do círculo (cerca de 18 px de lado),
  que ainda pareceria menor ao lado do quadrado da indústria.
- **Consequência:** com a camada ligada, as residências cobrem um pouco mais o mapa no zoom de
  bairro; o raio de clique do canvas cresce junto (16 px no zoom de rua).
