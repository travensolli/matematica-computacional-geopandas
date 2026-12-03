// Reproduz localmente as checagens do CI, na mesma ordem: `pnpm ci:local`.
// Roda em Linux, macOS e Windows; precisa do pnpm e do uv no PATH.
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

function git(...argumentos) {
  return execFileSync('git', argumentos, {
    cwd: RAIZ,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

/** Roda um passo no shell do sistema e para tudo, com o mesmo código de saída, se ele falhar. */
function passo(titulo, comando) {
  console.log(`== ${titulo}`);
  const { status } = spawnSync(comando, { cwd: RAIZ, stdio: 'inherit', shell: true });
  if (status !== 0) {
    console.error(`CI local: falhou em "${titulo}"`);
    process.exit(status ?? 1);
  }
}

/** Onde a branch saiu de develop; sem develop, o primeiro commit do repositório. */
function baseDosCommits() {
  try {
    return git('merge-base', 'develop', 'HEAD');
  } catch {
    return git('rev-list', '--max-parents=0', 'HEAD').split('\n').at(-1);
  }
}

const base = baseDosCommits();
if (base !== git('rev-parse', 'HEAD')) {
  passo(
    `commitlint de ${base.slice(0, 7)} até HEAD`,
    `pnpm exec commitlint --from ${base} --to HEAD --verbose`,
  );
}

passo('regras do repositório', 'pnpm test:repo');
passo(
  'backend: ruff',
  'uv run --locked --directory backend ruff check . && uv run --locked --directory backend ruff format --check .',
);
passo('backend: tipos', 'uv run --locked --directory backend mypy');
passo('backend: pytest', 'uv run --locked --directory backend pytest -q');
passo('frontend: lint', 'pnpm lint');
passo('prettier', 'pnpm format:check');
passo('tipos', 'pnpm typecheck');
passo('testes', 'pnpm test');
passo('build', 'pnpm build');
passo('ponta a ponta', 'pnpm e2e');
console.log('CI local: tudo passou');
