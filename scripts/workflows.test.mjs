// Regras dos workflows do GitHub Actions que nenhuma outra checagem pega antes do merge:
// `pnpm test:repo` (node --test). Lê os arquivos como texto, sem dependência de YAML, porque eles
// seguem o mesmo recuo de dois espaços que o Prettier impõe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const RAIZ = new URL('..', import.meta.url);
const ler = (caminho) => readFileSync(new URL(caminho, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const WORKFLOWS = ['.github/workflows/ci.yml', '.github/workflows/auditoria.yml'];

/** Linhas do bloco de primeiro nível `chave:`, até a próxima chave de primeiro nível. */
function bloco(texto, chave) {
  const linhas = texto.split('\n');
  const inicio = linhas.findIndex((linha) => linha === `${chave}:`);
  assert.notEqual(inicio, -1, `sem bloco "${chave}:"`);
  const fim = linhas.findIndex((linha, i) => i > inicio && /^\S/.test(linha));
  return linhas.slice(inicio + 1, fim === -1 ? undefined : fim).filter((linha) => linha.trim());
}

/** Cada job de `jobs:` com as linhas dele. */
function jobs(texto) {
  const resultado = new Map();
  let atual = null;
  for (const linha of bloco(texto, 'jobs')) {
    const nome = /^ {2}([\w-]+):\s*$/.exec(linha)?.[1];
    if (nome) resultado.set((atual = nome), []);
    else if (atual) resultado.get(atual).push(linha);
  }
  return resultado;
}

/** Avalia o pouco de expressão `${{ }}` que os workflows usam: `||`, `==`, textos e caminhos. */
function avaliar(expressao, contexto) {
  const alternativas = expressao.split('||').map((parte) => parte.trim());
  if (alternativas.length > 1) {
    for (const parte of alternativas) {
      const valor = avaliar(parte, contexto);
      if (valor) return valor;
    }
    return avaliar(alternativas.at(-1), contexto);
  }
  const igualdade = expressao.split('==').map((parte) => parte.trim());
  if (igualdade.length === 2) {
    return avaliar(igualdade[0], contexto) === avaliar(igualdade[1], contexto);
  }
  const texto = /^'(.*)'$/.exec(expressao);
  if (texto) return texto[1];
  return expressao.split('.').reduce((objeto, chave) => objeto?.[chave], contexto);
}

const interpolar = (valor, contexto) =>
  valor.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_, expressao) => String(avaliar(expressao, contexto)));

/** O grupo de concorrência e se ele cancela a execução em andamento, para um evento. */
function concorrencia(texto, github) {
  const campos = Object.fromEntries(
    bloco(texto, 'concurrency').map((linha) => {
      const [, chave, valor] = /^ {2}([\w-]+): (.*)$/.exec(linha);
      return [chave, interpolar(valor, { github })];
    }),
  );
  return { grupo: campos.group, cancela: campos['cancel-in-progress'] === 'true' };
}

const push = (sha) => ({ event_name: 'push', ref: 'refs/heads/develop', sha, event: {} });
const pullRequest = (sha) => ({
  event_name: 'pull_request',
  ref: 'refs/pull/7/merge',
  sha,
  event: { pull_request: { number: 7 } },
});

for (const caminho of WORKFLOWS) {
  describe(caminho, () => {
    const texto = ler(caminho);

    it('dá a cada job um tempo limite', () => {
      const semLimite = [...jobs(texto)]
        .filter(([, linhas]) => !linhas.some((linha) => /^ {4}timeout-minutes: \d+$/.test(linha)))
        .map(([nome]) => nome);
      assert.deepEqual(semLimite, [], `jobs sem timeout-minutes: ${semLimite.join(', ')}`);
    });

    it('deixa o token só com leitura', () => {
      assert.deepEqual(bloco(texto, 'permissions'), ['  contents: read']);
    });

    it('cancela a execução antiga quando o pull request recebe outro push', () => {
      const antes = concorrencia(texto, pullRequest('aaa'));
      const depois = concorrencia(texto, pullRequest('bbb'));
      assert.equal(antes.grupo, depois.grupo);
      assert.equal(depois.cancela, true);
    });

    it('roda até o fim cada push em develop, sem um substituir o que espera', () => {
      // Com o mesmo grupo, o GitHub deixa só uma execução pendente e cancela a anterior.
      const execucoes = ['aaa', 'bbb', 'ccc'].map((sha) => concorrencia(texto, push(sha)));
      assert.equal(new Set(execucoes.map(({ grupo }) => grupo)).size, execucoes.length);
      assert.ok(execucoes.every(({ cancela }) => !cancela));
    });
  });
}

describe('auditoria.yml', () => {
  it('audita tudo o que a imagem da API instala, inclusive os extras', () => {
    const extras = [...ler('backend/Dockerfile').matchAll(/--extra (\S+)/g)].map(
      ([, nome]) => nome,
    );
    assert.ok(extras.length > 0, 'o Dockerfile da API não instala nenhum extra?');
    const exportacao = ler('.github/workflows/auditoria.yml')
      .split('\n')
      .find((linha) => linha.includes('uv export'));
    assert.ok(exportacao, 'sem uv export na auditoria');
    const faltando = extras.filter(
      (nome) => !exportacao.includes('--all-extras') && !exportacao.includes(`--extra ${nome}`),
    );
    assert.deepEqual(faltando, [], `extras fora da auditoria: ${faltando.join(', ')}`);
  });
});
