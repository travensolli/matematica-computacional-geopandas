## O que foi feito e por quê

<!-- resumo curto do objetivo e das mudanças -->

## Como testar

```bash
pnpm install
pnpm ci:local
```

## Prints (se houver mudança visual)

## Checklist

- [ ] A origem e o destino seguem o Gitflow: `feature/*` → `develop`; `release/*` e `hotfix/*` →
      `main`, e depois de volta para `develop`
- [ ] Commits seguem Conventional Commits com escopo permitido
- [ ] `pnpm ci:local` passa
- [ ] Decisões de interpretação registradas em `docs/decisoes.md`, se houver
- [ ] Revisão pedida a quem não abriu o pull request
