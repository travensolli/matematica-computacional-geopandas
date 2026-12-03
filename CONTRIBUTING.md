# Como contribuir

O repositório segue o Gitflow. `main` guarda só as versões entregues e `develop` guarda o trabalho
já integrado. **Nenhuma das duas recebe commit nem push direto:** toda mudança entra por pull
request, com o CI verde e a aprovação de quem não abriu o pull request.

## Branches

| Tipo    | Nome                         | Sai de    | Entra em, por pull request                |
| ------- | ---------------------------- | --------- | ----------------------------------------- |
| feature | `feature/<escopo>-<assunto>` | `develop` | `develop`                                 |
| release | `release/X.Y.Z`              | `develop` | `main`; depois, `main` entra em `develop` |
| hotfix  | `hotfix/<assunto>`           | `main`    | `main`; depois, `main` entra em `develop` |

Nomes em minúsculas, com hífens. Os escopos são os mesmos dos commits: `geo`, `api`, `dados`,
`web`, `docs`, `infra` e `repo`. Exemplos: `feature/web-filtro-por-classe`, `release/1.1.0`,
`hotfix/consulta-na-borda`.

O Dependabot abre, toda segunda-feira, pull requests de `dependabot/*` para `develop` com as
dependências atualizadas, agrupadas ([`.github/dependabot.yml`](.github/dependabot.yml)). O CI
aceita essa origem. O commitlint confere os commits dele como os outros, com folga só no tamanho
do cabeçalho e das linhas e na assinatura `Signed-off-by` do fim.
Revise e mescle como qualquer outro pull request.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/pt-br/) em português:
`tipo(escopo): descrição`.

- Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `build`, `perf`, `style` e
  `revert`.
- O escopo é obrigatório e vem da lista acima.
- A descrição começa em minúscula, usa o verbo na terceira pessoa do presente ("adiciona",
  "corrige") e não termina com ponto.
- O cabeçalho e cada linha do corpo têm até 72 colunas.
- O rodapé aceita só `BREAKING CHANGE:` e `Refs:`.

```text
feat(web): filtra a lista de áreas pela classe

O filtro usa as mesmas aparências da legenda e avisa quantas áreas
restaram.
```

## Do começo ao merge

```bash
git switch develop && git pull
git switch -c feature/web-filtro-por-classe
# ... commits ...
pnpm ci:local                                  # o mesmo que o CI roda
git push -u origin feature/web-filtro-por-classe
gh pr create --base develop                    # o modelo de pull request abre preenchido
```

O pull request só pode ser mesclado quando:

1. os checks do CI passaram: Fluxo do Gitflow, Mensagens de commit, Backend, Frontend, Ponta a
   ponta e Composição de produção (que constrói as imagens, sobe o `docker compose` e confere a
   interface e a API pelo nginx);
2. uma pessoa que não abriu o pull request aprovou (o `CODEOWNERS` pede a revisão
   automaticamente);
3. todas as conversas da revisão foram resolvidas.

O merge é feito pelo botão **Create a merge commit**. Squash e rebase ficam desligados, para
preservar o histórico do Gitflow com os commits de cada branch.

## Versões

1. Crie `release/X.Y.Z` a partir de `develop`. Nela entram só o ajuste de versão
   (`package.json`, `frontend/package.json` e `backend/pyproject.toml`) e correções da entrega.
2. Abra o pull request de `release/X.Y.Z` para `main`.
3. Depois do merge, crie a tag anotada em `main` e envie:
   `git switch main && git pull && git tag -a vX.Y.Z -m "..." && git push origin vX.Y.Z`.
4. Abra o pull request de `main` para `develop`, para a versão voltar ao trabalho integrado.

Uma correção urgente segue o mesmo caminho a partir de `main`, numa branch `hotfix/*`.

## O que impede atalhos

| Onde                     | Regra                                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gancho `pre-commit`      | Recusa commit com `main` ou `develop` em uso e roda o lint-staged                                                                                                                     |
| Gancho `commit-msg`      | Confere a mensagem com o commitlint                                                                                                                                                   |
| Gancho `pre-push`        | Recusa push para `main` e `develop` e nomes de branch fora do padrão                                                                                                                  |
| CI, job Fluxo do Gitflow | Recusa pull request com origem e destino fora da tabela de branches                                                                                                                   |
| Proteção no GitHub       | `main` e `develop`: pull request obrigatório, 1 aprovação de code owner, os 5 checks verdes, conversas resolvidas, sem force push e sem exclusão, valendo também para administradores |

Os ganchos são instalados pelo `pnpm install` (husky) e podem ser contornados com `--no-verify`;
a proteção no GitHub, não.
