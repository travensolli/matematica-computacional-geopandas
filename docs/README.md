# Documentação

O [`README.md`](../README.md) da raiz é o **artigo** do trabalho: enunciado, fundamentação teórica,
implementação, resultados com Jacareí, discussão e instruções de execução.

Aqui ficam o registro de decisões, as figuras e o recorte do enunciado. A documentação de cada
parte fica junto do código, no README de [`backend/`](../backend/README.md) e de
[`frontend/`](../frontend/README.md).
As regras de contribuição e do Gitflow estão em [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Índice

| Documento                                    | Para que serve                                               | Origem           |
| -------------------------------------------- | ------------------------------------------------------------ | ---------------- |
| [decisoes.md](decisoes.md)                   | Registro de decisões: data, contexto, decisão e consequência | Vivo             |
| [figuras/](figuras/)                         | Telas do sistema com os dados de Jacareí, usadas no artigo   | Exportado do app |
| [enunciado-PRJ-15.png](enunciado-PRJ-15.png) | Recorte do enunciado do PRJ.14 e do PRJ.15                   | Fixo             |

## Figuras

| Arquivo                             | O que mostra                                                              |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `figuras/teoria.png`                | A abertura da parte teórica e a regra das classes                         |
| `figuras/mapa-jacarei.png`          | As sete áreas da semente sobre o mapa de Jacareí                          |
| `figuras/consulta-polo.png`         | Um ponto no polo industrial: escolar e industrial, explicado em conjuntos |
| `figuras/reclassificacao.png`       | Uma escola nova torna o Residencial Fogaça escolar                        |
| `figuras/operacoes-interseccao.png` | A intersecção do entorno da Fatec com o Parque da Cidade                  |
| `figuras/mapa-escuro.png`           | O mapa no tema escuro                                                     |
| `figuras/celular-consulta.png`      | A consulta no celular, com o veredito sobre o mapa                        |
| `figuras/carta.png`                 | A carta impressa de Jacareí, com legenda, escala e mapa de situação       |
| `figuras/carta.pdf`                 | A mesma carta em PDF vetorial, como sai da impressão do navegador         |

Para exportar de novo, com o app rodando: `BASE=http://endereço-da-interface pnpm figuras` (no
PowerShell, `$env:BASE = "http://endereço-da-interface"; pnpm figuras`). A figura da
reclassificação cadastra uma escola e a exclui no fim.

## Regras destes documentos

- Português do Brasil, frases curtas e tom didático.
- `decisoes.md` só recebe decisões já tomadas, no formato data, contexto, decisão e consequência.
- O material de apoio da disciplina é citado, nunca copiado: o PDF fica fora do repositório.
