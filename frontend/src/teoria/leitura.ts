/*
 * Como se lê cada fórmula, por extenso, para a dica "Como se lê" (item 9.3 do plano). As fórmulas
 * fixas do app têm leitura escrita à mão, em português corrido; qualquer outra notação passa pelo
 * leitor automático da notação compacta de Formula.tsx, que lê símbolo por símbolo.
 */

const LEITURAS: Readonly<Record<string, string>> = {
  // Teoria: a regra das classes
  'E(a) = { e ∈ E | e ∈ a }': 'E de a é o conjunto dos elementos e de E tais que e pertence a a.',
  'T(a) = { tipo(e) | e ∈ E(a) }':
    'T de a é o conjunto dos tipos de e, para cada e que pertence a E de a.',
  'Escolares = { a ∈ A | escola ∈ T(a) }':
    'Escolares é o conjunto das áreas a de A tais que escola pertence a T de a.',
  'Industriais = { a ∈ A | indústria ∈ T(a) }':
    'Industriais é o conjunto das áreas a de A tais que indústria pertence a T de a.',
  'Residenciais = { a ∈ A | T(a) ≠ ∅ ∧ T(a) ⊆ { residência } }':
    'Residenciais é o conjunto das áreas a de A tais que T de a não é vazio e T de a está contido no conjunto que só tem residência.',
  '"Sem classificação" = { a ∈ A | T(a) = ∅ }':
    'Sem classificação é o conjunto das áreas a de A tais que T de a é o conjunto vazio.',
  'Residenciais ∩ ( Escolares ∪ Industriais ) = ∅':
    'A intersecção de Residenciais com a união de Escolares e Industriais é o conjunto vazio.',
  'classes(p) = ⋃ { classes(a) | a ∈ A ∧ p ∈ a }':
    'Classes de p é a união das classes de a, para cada área a de A tal que p pertence a a.',

  // Conceitos das notas de aula
  'p ∈ A': 'p pertence a A.',
  'q ∉ A': 'q não pertence a A.',
  'E(a) = { "Fatec" , "ETEC" , … }':
    'E de a é o conjunto formado por Fatec, ETEC e os demais elementos.',
  'A ⊆ U': 'A está contido em U, ou é igual a U: A é subconjunto de U.',
  'B ⊆ U': 'B está contido em U, ou é igual a U: B é subconjunto de U.',
  'ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ':
    'Os naturais estão contidos nos inteiros, que estão contidos nos racionais, que estão contidos nos reais, sempre sem serem iguais.',
  'latitude ∈ [ −90 , 90 ] ⊂ ℝ':
    'A latitude pertence ao intervalo fechado de menos 90 a 90, que está contido nos reais.',
  'E(a) = ∅': 'E de a é o conjunto vazio: a área não tem nenhum elemento.',
  '#E(a)# = 3': 'A cardinalidade de E de a é 3: a área tem três elementos.',
  'A = B ↔ ∀x ( x ∈ A ↔ x ∈ B )':
    'A é igual a B se e somente se, para todo x, x pertence a A se e somente se x pertence a B.',
  'A ⊆ B ↔ ∀x ( x ∈ A → x ∈ B )':
    'A é subconjunto de B se e somente se, para todo x, se x pertence a A, então x pertence a B.',
  'A ⊂ B ↔ A ⊆ B ∧ A ≠ B':
    'A é subconjunto próprio de B se e somente se A é subconjunto de B e A é diferente de B.',
  'P(T) = { X | X ⊆ T }':
    'P de T, o conjunto das partes de T, é o conjunto de todos os X tais que X é subconjunto de T.',
  '#P(T)# = 2^3 = 8': 'A cardinalidade de P de T é 2 elevado a 3, que é igual a 8.',
  'x ∈ A ∪ B ↔ x ∈ A ∨ x ∈ B':
    'x pertence a A união B se e somente se x pertence a A ou x pertence a B.',
  'x ∈ A ∩ B ↔ x ∈ A ∧ x ∈ B':
    'x pertence a A intersecção B se e somente se x pertence a A e x pertence a B.',
  'x ∈ A − B ↔ x ∈ A ∧ x ∉ B':
    'x pertence a A menos B se e somente se x pertence a A e x não pertence a B.',
  'x ∈ B − A ↔ x ∈ B ∧ x ∉ A':
    'x pertence a B menos A se e somente se x pertence a B e x não pertence a A.',
  'A Δ B = ( A − B ) ∪ ( B − A )':
    'A diferença simétrica de A e B é a união de A menos B com B menos A.',
  'E × A = { ( e , a ) | e ∈ E ∧ a ∈ A }':
    'E cartesiano A é o conjunto dos pares ordenados e, a tais que e pertence a E e a pertence a A.',

  // Notações em linha
  'T(a)': 'T de a: os tipos dos locais da área a.',
  'e ∈ a': 'e pertence a a: o local e está no interior da área a.',
  'E × A': 'E cartesiano A: todos os pares de um local e uma área.',
  '∅': 'O conjunto vazio.',
  'A ∪ B': 'A união B.',
  'A ∩ B': 'A intersecção B.',
  'A − B': 'A menos B.',
  'B − A': 'B menos A.',
  'A Δ B': 'A diferença simétrica B.',
};

/** As fórmulas que têm leitura escrita à mão. */
export const FORMULAS_COM_LEITURA: readonly string[] = Object.keys(LEITURAS);

const SIMBOLOS: Readonly<Record<string, string>> = {
  '∈': 'pertence a',
  '∉': 'não pertence a',
  '⊆': 'é subconjunto de',
  '⊂': 'é subconjunto próprio de',
  '⊇': 'contém',
  '∪': 'união',
  '∩': 'intersecção',
  '−': 'menos',
  '-': 'menos',
  Δ: 'diferença simétrica',
  '×': 'cartesiano',
  '·': 'vezes',
  '=': 'é igual a',
  '≠': 'é diferente de',
  '<': 'é menor que',
  '>': 'é maior que',
  '≤': 'é menor ou igual a',
  '≥': 'é maior ou igual a',
  '↔': 'se e somente se',
  '→': 'implica',
  '∧': 'e',
  '∨': 'ou',
  '¬': 'não',
  '∀': 'para todo',
  '∃': 'existe',
  '∅': 'o conjunto vazio',
  '⋃': 'a união de',
  '⋂': 'a intersecção de',
  '…': 'e os demais',
  ℕ: 'os naturais',
  ℤ: 'os inteiros',
  ℚ: 'os racionais',
  ℝ: 'os reais',
  ℂ: 'os complexos',
  '^': 'elevado a',
  _: 'índice',
};

/** Os símbolos que uma leitura nunca deve conter: se sobrar um, faltou traduzi-lo. */
export const SIMBOLOS_DA_NOTACAO = /[∈∉⊆⊂⊇∪∩−Δ×·≠≤≥↔→∧∨¬∀∃∅⋃⋂…ℕℤℚℝℂ^_{}|#[\]]/u;

const TOKEN = /"[^"]*"|[A-Za-zÀ-ÿ]+|−?\d+|\S/gu;
const NOME = /^[A-Za-zÀ-ÿ]+$/u;

/** O índice do fechamento que casa com a abertura em `inicio`, contando os aninhados. */
function fechamento(tokens: string[], inicio: number, abre: string, fecha: string): number {
  let nivel = 0;
  for (let i = inicio; i < tokens.length; i++) {
    if (tokens[i] === abre) nivel++;
    else if (tokens[i] === fecha && --nivel === 0) return i;
  }
  return tokens.length;
}

/** Divide nos separadores do nível de cima (fora de chaves, parênteses e colchetes). */
function dividir(tokens: string[], separador: string): string[][] {
  const partes: string[][] = [[]];
  let nivel = 0;
  for (const token of tokens) {
    if ('{(['.includes(token)) nivel++;
    if ('})]'.includes(token)) nivel--;
    if (token === separador && nivel === 0) partes.push([]);
    else partes.at(-1)!.push(token);
  }
  return partes;
}

function enumerar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

function lerTokens(tokens: string[]): string {
  const palavras: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const proximo = tokens[i + 1];
    if (token === '#') {
      const fim = tokens.indexOf('#', i + 1);
      const interior = tokens.slice(i + 1, fim < 0 ? tokens.length : fim);
      palavras.push(`a cardinalidade de ${lerTokens(interior)}`);
      i = fim < 0 ? tokens.length : fim;
    } else if (token === '{') {
      const fim = fechamento(tokens, i, '{', '}');
      const interior = tokens.slice(i + 1, fim);
      const [esquerda, direita] = dividir(interior, '|');
      palavras.push(
        direita
          ? `o conjunto dos ${lerGerador(esquerda!)} tais que ${lerTokens(direita)}`
          : `o conjunto formado por ${enumerar(dividir(interior, ',').map(lerTokens))}`,
      );
      i = fim;
    } else if (token === '[') {
      const fim = fechamento(tokens, i, '[', ']');
      const [de, ate] = dividir(tokens.slice(i + 1, fim), ',');
      palavras.push(`o intervalo de ${lerTokens(de ?? [])} a ${lerTokens(ate ?? [])}`);
      i = fim;
    } else if (token === '(') {
      // Parênteses de agrupamento: só a pausa, que a vírgula marca na leitura.
      const fim = fechamento(tokens, i, '(', ')');
      palavras.push(lerTokens(tokens.slice(i + 1, fim)));
      i = fim;
    } else if (NOME.test(token) && proximo === '(') {
      // Aplicação de função: T(a) se lê "T de a".
      const fim = fechamento(tokens, i + 1, '(', ')');
      palavras.push(
        `${token} de ${enumerar(dividir(tokens.slice(i + 2, fim), ',').map(lerTokens))}`,
      );
      i = fim;
    } else if (token.startsWith('"')) {
      palavras.push(token.slice(1, -1));
    } else if (/^−\d+$/.test(token)) {
      palavras.push(`menos ${token.slice(1)}`);
    } else if (token === ',') {
      if (palavras.length) palavras[palavras.length - 1] += ',';
    } else {
      palavras.push(SIMBOLOS[token] ?? token);
    }
  }
  return palavras.filter(Boolean).join(' ');
}

/** O lado esquerdo de um conjunto por propriedade: "x ∈ U" se lê "x de U". */
function lerGerador(tokens: string[]): string {
  const [variavel, simbolo, ...resto] = tokens;
  if (variavel && simbolo === '∈' && resto.length) return `${variavel} de ${lerTokens(resto)}`;
  return lerTokens(tokens);
}

/** Contrações do português: "pertence a o intervalo" vira "pertence ao intervalo". */
function contrair(texto: string): string {
  // Só diante dos artigos o e os: "de a" é a variável a ("E de a") e não se contrai.
  return texto
    .replace(/(^|\s)a (os?)(?=\s|$)/g, '$1a$2')
    .replace(/(^|\s)de (os?)(?=\s|$)/g, '$1d$2')
    .replace(/(^|\s)em (os?)(?=\s|$)/g, '$1n$2');
}

/** Lê a notação compacta símbolo por símbolo: "T(a) ⊆ B" vira "T de a é subconjunto de B". */
export function lerAutomaticamente(texto: string): string {
  return contrair(lerTokens(texto.match(TOKEN) ?? []));
}

/** Como a fórmula se lê: a leitura escrita à mão, se houver, ou a leitura automática. */
export function lerFormula(texto: string): string {
  const normalizado = texto.trim().replace(/\s+/g, ' ');
  return LEITURAS[normalizado] ?? `${lerAutomaticamente(normalizado)}.`;
}
