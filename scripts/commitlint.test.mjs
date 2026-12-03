// As regras do commitlint.config.js, conferidas pelo commitlint de verdade: `pnpm test:repo`.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const CLI = fileURLToPath(new URL('../node_modules/@commitlint/cli/cli.js', import.meta.url));

/** Passa a mensagem pelo commitlint e diz se ela foi aceita e o que ele respondeu. */
function conferir(mensagem) {
  return new Promise((resolver) => {
    const processo = execFile(process.execPath, [CLI], { cwd: RAIZ }, (erro, stdout, stderr) =>
      resolver({ aceita: !erro, saida: stdout + stderr }),
    );
    processo.stdin.end(mensagem);
  });
}

/** Afirma o resultado de cada mensagem. Roda todas juntas: cada commitlint leva um segundo. */
async function esperar(aceita, mensagens) {
  const resultados = await Promise.all(mensagens.map(conferir));
  resultados.forEach(({ aceita: obtido, saida }, i) => {
    const cabecalho = mensagens[i].split('\n')[0];
    assert.equal(obtido, aceita, `${cabecalho}\n${saida}`);
  });
}

const ASSINATURA = 'Signed-off-by: dependabot[bot] <support@github.com>';

/** Mensagem no formato das que o Dependabot grava, com as notas de versão em linhas longas. */
const doDependabot = (cabecalho) => `${cabecalho}

Bumps the desenvolvimento group with 2 updates in the / directory: [eslint](https://github.com/eslint/eslint) and [typescript-eslint](https://github.com/typescript-eslint/typescript-eslint/tree/HEAD/packages/typescript-eslint).


Updates \`eslint\` from 10.15.0 to 10.16.0
- [Release notes](https://github.com/eslint/eslint/releases)
- [Commits](https://github.com/eslint/eslint/compare/v10.15.0...v10.16.0)

Updates \`typescript-eslint\` from 8.74.0 to 8.75.0
- [Release notes](https://github.com/typescript-eslint/typescript-eslint/releases)
- [Changelog](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/typescript-eslint/CHANGELOG.md)
- [Commits](https://github.com/typescript-eslint/typescript-eslint/commits/v8.75.0/packages/typescript-eslint)

---
updated-dependencies:
- dependency-name: eslint
  dependency-version: 10.16.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
  dependency-group: desenvolvimento
- dependency-name: typescript-eslint
  dependency-version: 8.75.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
  dependency-group: desenvolvimento
...

${ASSINATURA}
`;

/** Os prefixos de commit-message do .github/dependabot.yml. */
const PREFIXOS = [
  ...readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8').matchAll(
    /^\s+prefix: (\S+)\s*$/gm,
  ),
].map(([, prefixo]) => prefixo);

describe('commitlint.config.js', () => {
  it('aceita uma mensagem no padrão', () =>
    esperar(true, ['feat(web): legenda dentro do mapa\n\nCorpo curto.\n']));

  it('recusa cabeçalho longo, escopo desconhecido e rodapé fora da lista', () =>
    esperar(false, [
      `feat(web): ${'a'.repeat(62)}\n`,
      'feat(deps): escopo que não existe\n',
      'feat(web): algo\n\nCorpo.\n\nCo-Authored-By: X <x@y.z>\n',
    ]));

  it('aceita as atualizações do Dependabot, de cada prefixo configurado', () => {
    assert.ok(PREFIXOS.length > 0, 'nenhum prefixo no dependabot.yml');
    return esperar(
      true,
      PREFIXOS.flatMap((prefixo) => [
        // O título de uma atualização agrupada passa de 72 colunas.
        doDependabot(
          `${prefixo}: bump the desenvolvimento group across 1 directory with 12 updates`,
        ),
        doDependabot(`${prefixo}: bump typescript-eslint from 8.74.0 to 9.0.0`),
      ]),
    );
  });

  it('não deixa a assinatura do Dependabot liberar uma mensagem qualquer', () =>
    esperar(
      false,
      [
        'qualquer coisa fora do padrao com um cabecalho bem maior do que setenta e dois caracteres',
        'feat(deps): bump eslint from 10.15.0 to 10.16.0',
        'build(repo): Bump eslint from 10.15.0 to 10.16.0',
        `build(repo): bump ${'a'.repeat(100)}`,
        'feat(web): mudança comum, que não atualiza dependência',
        `feat(web): mudança comum\n\n${'palavra '.repeat(12).trim()}`,
      ].map((mensagem) => `${mensagem}\n\nCorpo.\n\n${ASSINATURA}\n`),
    ));
});
