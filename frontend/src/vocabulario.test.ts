import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/*
 * Guarda do vocabulário: a interface diz "local", e "estabelecimento" ficou só nos identificadores,
 * nas rotas e nas chaves da API, até o PRJ.17. O teste lê os fontes e procura o termo nos textos:
 * literais de JSX, strings e trechos de template. Comentários não são textos, e o que está dentro
 * de <code> ou <pre> é código. Ficam de fora os testes, os dados simulados, a camada da API (que
 * fala com o servidor pelos nomes da rota) e os auxiliares de teste. O e2e vocabulario.spec.ts
 * confere o mesmo na página montada.
 */
const FONTES = import.meta.glob<string>(
  ['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./mocks/**', '!./api/**', '!./testes/**'],
  { query: '?raw', import: 'default', eager: true },
);

/**
 * O termo como palavra solta. Colado a hífen, barra ou ponto, ele é parte de um nome: a rota
 * '/api/estabelecimentos', o id 'titulo-estabelecimentos', a classe 'marcador-estabelecimento'.
 */
const TERMO = /(?<![\w\-/.])estabelecimentos?(?![\w\-/])/i;

/**
 * Uma string que é só uma palavra minúscula é um valor interno, como o modo 'estabelecimento' ou a
 * chave de consulta 'estabelecimentos'. É a brecha da guarda: a mesma palavra, mostrada sozinha e
 * em minúsculas, passaria. O e2e vocabulario.spec.ts cobre esse caso na página montada.
 */
const VALOR_INTERNO = /^[a-z0-9_]+$/;

/**
 * Arquivos que ainda usam o termo e vão ser substituídos por outra tarefa: a legenda do painel dá
 * lugar à legenda sobre o mapa (item 3.4 do plano). Quando ela chegar, sai daqui.
 */
const PENDENTES = new Set(['./painel/Legenda.tsx']);

const ELEMENTOS_DE_CODIGO = new Set(['code', 'pre']);

function dentroDeCodigo(no: ts.Node): boolean {
  for (let pai = no.parent; pai; pai = pai.parent) {
    if (ts.isJsxElement(pai) && ELEMENTOS_DE_CODIGO.has(pai.openingElement.tagName.getText())) {
      return true;
    }
  }
  return false;
}

function textoDo(no: ts.Node): string | null {
  if (ts.isJsxText(no)) return no.text;
  if (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) return no.text;
  if (ts.isTemplateHead(no) || ts.isTemplateMiddle(no) || ts.isTemplateTail(no)) return no.text;
  return null;
}

/** Os textos de um fonte que usam o termo antigo, com a linha de cada um. */
function textosComOTermo(arquivo: string, fonte: string): string[] {
  const raiz = ts.createSourceFile(
    arquivo,
    fonte,
    ts.ScriptTarget.Latest,
    true,
    arquivo.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const achados: string[] = [];
  const visitar = (no: ts.Node) => {
    const texto = textoDo(no)?.trim();
    if (texto && TERMO.test(texto) && !VALOR_INTERNO.test(texto) && !dentroDeCodigo(no)) {
      const { line } = raiz.getLineAndCharacterOfPosition(no.getStart());
      achados.push(`${arquivo}:${line + 1}: ${texto}`);
    }
    ts.forEachChild(no, visitar);
  };
  visitar(raiz);
  return achados;
}

describe('vocabulário da interface', () => {
  it('lê os fontes da interface', () => {
    const arquivos = Object.keys(FONTES);
    expect(arquivos).toContain('./paginas/Mapa.tsx');
    expect(arquivos).toContain('./painel/FormEstabelecimento.tsx');
    expect(arquivos.some((a) => a.includes('.test.'))).toBe(false);
  });

  it('acha o termo nos textos e deixa os identificadores e o código', () => {
    const fonte = [
      "import { ListaEstabelecimentos } from './painel/ListaEstabelecimentos';",
      '// os estabelecimentos são carregados aqui',
      "const rota = '/api/estabelecimentos';",
      "const modo = 'estabelecimento';",
      'const x = `/api/estabelecimentos/${id}`;',
      'const y = `${n} estabelecimentos fora`;',
      'const html = `<span class="marcador-estabelecimento">${nome}</span>`;',
      "const classe = 'marcador-estabelecimento novo';",
      'export const A = () => (',
      '  <section aria-labelledby="titulo-estabelecimentos">',
      '    <h2>Estabelecimentos</h2>',
      '    <Esqueleto rotulo="Carregando os estabelecimentos" />',
      '    <p>No código, <code>TipoEstabelecimento</code> e <pre>estabelecimento novo</pre>.</p>',
      '  </section>',
      ');',
    ].join('\n');
    expect(textosComOTermo('exemplo.tsx', fonte)).toEqual([
      'exemplo.tsx:6: estabelecimentos fora',
      'exemplo.tsx:11: Estabelecimentos',
      'exemplo.tsx:12: Carregando os estabelecimentos',
    ]);
  });

  it('nenhum texto da interface diz "estabelecimento"', () => {
    const achados = Object.entries(FONTES)
      .filter(([arquivo]) => !PENDENTES.has(arquivo))
      .flatMap(([arquivo, fonte]) => textosComOTermo(arquivo, fonte));
    expect(achados).toEqual([]);
  });

  it.each([...PENDENTES])('%s ainda usa o termo (quando não usar, saia da lista)', (arquivo) => {
    const fonte = FONTES[arquivo];
    expect(fonte, `${arquivo} não existe mais`).toBeDefined();
    expect(textosComOTermo(arquivo, fonte ?? '')).not.toEqual([]);
  });
});
