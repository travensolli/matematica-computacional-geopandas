#!/bin/sh
# Reproduz localmente as checagens do CI, na mesma ordem.
set -eu
cd "$(dirname "$0")/.."

base=$(git merge-base develop HEAD 2>/dev/null || git rev-list --max-parents=0 HEAD | tail -1)
if [ "$base" != "$(git rev-parse HEAD)" ]; then
  echo "== commitlint de $base até HEAD"
  pnpm exec commitlint --from "$base" --to HEAD --verbose
fi

echo "== backend: ruff";    backend/.venv/bin/ruff check backend && backend/.venv/bin/ruff format --check backend
echo "== backend: pytest";  (cd backend && .venv/bin/pytest -q)
echo "== frontend: lint";   pnpm lint
echo "== prettier";         pnpm format:check
echo "== tipos";            pnpm typecheck
echo "== testes";           pnpm test
echo "== build";            pnpm build
echo "== ponta a ponta";    pnpm e2e
echo "CI local: tudo passou"
