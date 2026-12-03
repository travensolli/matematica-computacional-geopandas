# @zoneamento/web

A interface do PRJ.15 em React, Vite, TypeScript, Tailwind e Leaflet. Fala com o backend só por
HTTP, em JSON e GeoJSON.

## Como rodar

```bash
pnpm dev         # da raiz: sobe o Flask (5000) e o Vite (5173), que encaminha /api ao Flask
```

## Variáveis de ambiente

| Variável                                                                                                 | Padrão                               | Para que serve                                                                            |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `VITE_PROXY_API`                                                                                         | `http://127.0.0.1:5000`              | Para onde o Vite (dev e preview) encaminha `/api`                                         |
| `VITE_API_URL`                                                                                           | vazio (mesma origem)                 | Prefixo das chamadas à API, para servir a interface sem encaminhamento                    |
| `VITE_FUNDO_CARTA_URL`, `VITE_FUNDO_TOPOGRAFICA_URL`, `VITE_FUNDO_SATELITE_URL`, `VITE_FUNDO_NEUTRO_URL` | os servidores públicos de cada fundo | Endereço dos blocos de cada mapa base, no formato `{z}/{x}/{y}` do Leaflet, lido no build |
| `FLASK`                                                                                                  | `uv run flask`                       | Comando que sobe o Flask nos testes de ponta a ponta                                      |
| `BASE`                                                                                                   | `http://127.0.0.1:5173`              | Endereço da interface que o `pnpm figuras` fotografa                                      |

As variáveis `VITE_API_URL` e `VITE_FUNDO_*` podem ficar num `frontend/.env`: copie o
[`.env.example`](.env.example). As outras vêm do terminal. A imagem do Docker ignora o `.env` e usa
sempre os servidores padrão, os únicos que a CSP do `nginx.conf` libera; quem trocar o servidor
num build próprio acrescenta o endereço novo no `img-src` (o teste `src/seguranca.test.ts` avisa).

## Telas

| Tela      | Rota                           | O que faz                                                              |
| --------- | ------------------------------ | ---------------------------------------------------------------------- |
| Teoria    | `/`                            | A parte teórica: os conceitos das notas de aula ligados ao sistema     |
| Mapa      | `/mapa?lat=&lng=&area=&fundo=` | Consulta de ponto, cadastro de áreas e locais, busca, legenda e listas |
| Operações | `/operacoes?a=&b=&op=&fundo=`  | ∪, ∩, A − B, B − A e Δ entre duas áreas, relações e produto cartesiano |

## Mapa das pastas

| Pasta              | Responsabilidade                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/api/`         | Esquemas Zod do contrato, cliente fetch e consultas do TanStack Query                                                                                             |
| `src/paginas/`     | Uma página por tela                                                                                                                                               |
| `src/mapa/`        | Mapa do zoneamento, camadas, desenho próprio e redesenho com o Leaflet-Geoman; estado do mapa num redutor, rascunho guardado na sessão e controle que move o mapa |
| `src/painel/`      | Painel do mapa, testável sem Leaflet: busca, consulta, formulários, navegador de vértices, listas e exportação                                                    |
| `src/teoria/`      | Conceitos, fórmulas em MathML com a dica "Como se lê", glossário, diagramas de Venn e trechos de código                                                           |
| `src/operacoes/`   | Laboratório de operações: mapa, resultado, relações e produto cartesiano                                                                                          |
| `src/componentes/` | Botões, diálogo, seletores (inclusive o do tema), compartilhar, avisos, estados, hachuras e blocos roláveis                                                       |
| `src/estilos/`     | Tokens de cor e tipografia (temas claro e escuro; na impressão, sempre o claro) e estilos globais                                                                 |
| `src/mocks/`       | Respostas simuladas com o MSW, conferidas contra o `openapi.json`                                                                                                 |
| `e2e/`             | Testes de ponta a ponta com Playwright e axe                                                                                                                      |

## Identidade visual

Cada classe tem uma cor da convenção dos mapas de uso do solo e uma direção de hachura (escolar
"/", industrial "\", residencial "|"). Onde duas áreas se sobrepõem, os traços se cruzam. As
hachuras são definidas uma vez (`componentes/Hachuras.tsx`) e usadas pelo mapa, pela legenda e
pelos diagramas de Venn. Os pares de texto dos dois temas foram conferidos em WCAG AA.

## Testes

```bash
pnpm --filter @zoneamento/web test   # Vitest, Testing Library e MSW
pnpm e2e                             # Playwright: backend e interface de verdade, axe em telas e estados
pnpm figuras                         # exporta docs/figuras/ com o app rodando (variável BASE)
```

Antes do primeiro e2e: `pnpm --filter @zoneamento/web exec playwright install chromium`.
