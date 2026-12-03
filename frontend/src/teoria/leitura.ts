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
    'A diferença simétrica entre A e B é a união de A menos B com B menos A.',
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
  'A Δ B': 'Diferença simétrica entre A e B (A delta B).',

  // Relações entre A e B, em Operações
  'A = B': 'A é igual a B: as duas têm exatamente os mesmos pontos.',
  'A ⊆ B': 'A está contido em B, ou é igual a B: A é subconjunto de B.',
  'B ⊆ A': 'B está contido em A, ou é igual a A: B é subconjunto de A.',
  'A ⊂ B': 'A está contido em B e é diferente de B: A é subconjunto próprio de B.',
  'B ⊂ A': 'B está contido em A e é diferente de A: B é subconjunto próprio de A.',
  'A ∩ B = ∅': 'A intersecção de A e B é o conjunto vazio: A e B não têm ponto em comum.',
};

/** As fórmulas que têm leitura escrita à mão. */
export const FORMULAS_COM_LEITURA: readonly string[] = Object.keys(LEITURAS);

/** Marca um artigo gerado pelo leitor: só ele se contrai com a preposição de antes. */
const ART = '\u0002';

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
  '+': 'mais',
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
  '∅': `${ART}o conjunto vazio`,
  '⋃': `${ART}a união de`,
  '⋂': `${ART}a intersecção de`,
  '…': `${ART}os demais`,
  ℕ: `${ART}os naturais`,
  ℤ: `${ART}os inteiros`,
  ℚ: `${ART}os racionais`,
  ℝ: `${ART}os reais`,
  ℂ: `${ART}os complexos`,
  '^': 'elevado a',
  _: 'índice',
};

/** Os símbolos que uma leitura nunca deve conter: se sobrar um, faltou traduzi-lo. */
export const SIMBOLOS_DA_NOTACAO = /[∈∉⊆⊂⊇∪∩−Δ×·+=<>≠≤≥↔→∧∨¬∀∃∅⋃⋂…ℕℤℚℝℂ^_{}|#[\]]/u;

const TOKEN = /"[^"]*"|[A-Za-zÀ-ÿ]+|−?\d+|\S/gu;
const NOME = /^[A-Za-zÀ-ÿ]+$/u;
const ABRE = new Set(['{', '(', '[']);
const FECHA = new Set(['}', ')', ']']);

function enumerar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

/** Dois termos de uma operação: o segundo vem com "com" quando o primeiro já é composto. */
function juntar(itens: string[]): string {
  if (itens.length !== 2) return enumerar(itens);
  const [x, y] = itens as [string, string];
  return `${x} ${x.includes(' ') ? 'com' : 'e'} ${y}`;
}

/** As operações entre conjuntos e números, do jeito que se falam. */
const FRASES: Readonly<Record<string, (itens: string[]) => string>> = {
  '∪': (itens) => `${ART}a união de ${juntar(itens)}`,
  '∩': (itens) => `${ART}a intersecção de ${juntar(itens)}`,
  Δ: (itens) => `${ART}a diferença simétrica entre ${enumerar(itens)}`,
  '×': (itens) => `${ART}o produto cartesiano de ${juntar(itens)}`,
  '−': (itens) => itens.join(' menos '),
  '-': (itens) => itens.join(' menos '),
  '+': (itens) => itens.join(' mais '),
  '·': (itens) => itens.join(' vezes '),
};
/** Repetidas, juntam-se numa lista só: "A ∪ B ∪ C" é a união de A, B e C. */
const ASSOCIATIVAS = new Set(['∪', '∩', 'Δ', '+', '·']);

/** Do que liga menos para o que liga mais: a fórmula se divide primeiro no mais fraco. */
const NIVEIS: readonly ReadonlySet<string>[] = [
  new Set(['↔']),
  new Set(['→']),
  new Set(['∨']),
  new Set(['∧']),
  new Set(['∈', '∉', '⊆', '⊂', '⊇', '=', '≠', '<', '>', '≤', '≥']),
  new Set(Object.keys(FRASES)),
];

/** O índice do fechamento que casa com a abertura em `inicio`, contando os aninhados. */
function fechamento(tokens: string[], inicio: number, abre: string, fecha: string): number {
  let nivel = 0;
  for (let i = inicio; i < tokens.length; i++) {
    if (tokens[i] === abre) nivel++;
    else if (tokens[i] === fecha && --nivel === 0) return i;
  }
  return tokens.length;
}

/** Divide nos símbolos do nível de cima: fora de chaves, parênteses, colchetes e de #…#. */
function dividirEm(tokens: string[], simbolos: ReadonlySet<string>) {
  const operandos: string[][] = [[]];
  const operadores: string[] = [];
  let nivel = 0;
  let cardinalidade = false;
  for (const token of tokens) {
    if (token === '#') cardinalidade = !cardinalidade;
    else if (ABRE.has(token)) nivel++;
    else if (FECHA.has(token)) nivel--;
    if (nivel === 0 && !cardinalidade && simbolos.has(token)) {
      operadores.push(token);
      operandos.push([]);
    } else {
      operandos.at(-1)!.push(token);
    }
  }
  return { operandos, operadores };
}

function dividir(tokens: string[], separador: string): string[][] {
  return dividirEm(tokens, new Set([separador])).operandos;
}

/** "∀ a ∈ A : …" se lê "para todo a de A, …"; "∃x ( … )", "existe x tal que …". */
function lerQuantificador(tokens: string[]): string {
  const [quantificador, variavel = '', ...resto] = tokens;
  const todo = quantificador === '∀';
  let cabeca = todo ? `para todo ${variavel}` : `existe ${variavel}`;
  let corpo = resto;
  if (corpo[0] === '∈') {
    const corte = corpo.findIndex((token) => token === ':' || token === ',');
    const fim = corte < 0 ? corpo.length : corte;
    cabeca += ` ${todo ? 'de' : 'em'} ${lerExpressao(corpo.slice(1, fim))}`;
    corpo = corpo.slice(fim);
  }
  if (corpo[0] === ':' || corpo[0] === ',' || corpo[0] === '|') corpo = corpo.slice(1);
  if (!corpo.length) return cabeca;
  return `${cabeca}${todo ? ',' : ' tal que'} ${lerExpressao(corpo)}`;
}

/** Operações em sequência, da esquerda para a direita; as repetidas viram uma lista. */
function lerOperacoes(lidos: string[], operadores: string[]): string {
  let itens = [lidos[0]!];
  let anterior: string | undefined;
  operadores.forEach((operador, i) => {
    if (anterior && !(operador === anterior && ASSOCIATIVAS.has(operador))) {
      itens = [FRASES[anterior]!(itens)];
    }
    itens.push(lidos[i + 1]!);
    anterior = operador;
  });
  return FRASES[anterior!]!(itens);
}

/** Lê uma expressão: divide no conectivo mais fraco e lê cada lado. */
function lerExpressao(tokens: string[]): string {
  if (!tokens.length) return '';
  if (tokens[0] === '∀' || tokens[0] === '∃') return lerQuantificador(tokens);
  for (const simbolos of NIVEIS) {
    const { operandos, operadores } = dividirEm(tokens, simbolos);
    if (!operadores.length) continue;
    // Operador sem um dos lados (como o sinal de menos sozinho): lê símbolo por símbolo.
    if (operandos.some((operando) => !operando.length)) break;
    const lidos = operandos.map(lerExpressao);
    if (operadores[0]! in FRASES) return lerOperacoes(lidos, operadores);
    if (operadores.length === 1 && operadores[0] === '→') {
      return `se ${lidos[0]}, então ${lidos[1]}`;
    }
    return lidos.reduce((frase, lido, i) => `${frase} ${SIMBOLOS[operadores[i - 1]!]} ${lido}`);
  }
  return lerSequencia(tokens);
}

/** Lê o que não tem operador no nível de cima: termos, conjuntos, funções e símbolos soltos. */
function lerSequencia(tokens: string[]): string {
  const palavras: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const proximo = tokens[i + 1];
    if (token === '#') {
      const fim = tokens.indexOf('#', i + 1);
      const interior = tokens.slice(i + 1, fim < 0 ? tokens.length : fim);
      palavras.push(`${ART}a cardinalidade de ${lerExpressao(interior)}`);
      i = fim < 0 ? tokens.length : fim;
    } else if (token === '{') {
      const fim = fechamento(tokens, i, '{', '}');
      const interior = tokens.slice(i + 1, fim);
      const [esquerda, direita] = dividir(interior, '|');
      palavras.push(
        direita
          ? `${ART}o conjunto dos ${lerGerador(esquerda!)} tais que ${lerExpressao(direita)}`
          : `${ART}o conjunto formado por ${enumerar(dividir(interior, ',').map(lerExpressao))}`,
      );
      i = fim;
    } else if (token === '[') {
      const fim = fechamento(tokens, i, '[', ']');
      const [de, ate] = dividir(tokens.slice(i + 1, fim), ',');
      palavras.push(`${ART}o intervalo de ${lerExpressao(de ?? [])} a ${lerExpressao(ate ?? [])}`);
      i = fim;
    } else if (token === '(') {
      // Parênteses de agrupamento: o de dentro vira uma frase só ("a união de B e C").
      const fim = fechamento(tokens, i, '(', ')');
      palavras.push(lerExpressao(tokens.slice(i + 1, fim)));
      i = fim;
    } else if (NOME.test(token) && proximo === '(') {
      // Aplicação de função: T(a) se lê "T de a".
      const fim = fechamento(tokens, i + 1, '(', ')');
      palavras.push(
        `${token} de ${enumerar(dividir(tokens.slice(i + 2, fim), ',').map(lerExpressao))}`,
      );
      i = fim;
    } else if (token.startsWith('"')) {
      palavras.push(token.slice(1, -1));
    } else if (/^−\d+$/.test(token)) {
      palavras.push(`menos ${token.slice(1)}`);
    } else if (token === ',' || token === ':') {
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
  if (variavel && simbolo === '∈' && resto.length) return `${variavel} de ${lerExpressao(resto)}`;
  return lerExpressao(tokens);
}

const CONTRACOES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  a: { a: 'à', as: 'às', o: 'ao', os: 'aos' },
  de: { a: 'da', as: 'das', o: 'do', os: 'dos' },
  em: { a: 'na', as: 'nas', o: 'no', os: 'nos' },
  por: { a: 'pela', as: 'pelas', o: 'pelo', os: 'pelos' },
};
const CONTRACAO = new RegExp(`(^|\\s)(a|de|em|por) ${ART}(as?|os?)(?=\\s|$)`, 'gu');

/**
 * Contrai a preposição com o artigo que o leitor gerou: "pertence a o intervalo" vira "pertence
 * ao intervalo". A variável a ("E de a") não tem a marca e não se contrai.
 */
function contrair(texto: string): string {
  return texto
    .replace(
      CONTRACAO,
      (_, antes: string, preposicao: string, artigo: string) =>
        `${antes}${CONTRACOES[preposicao]![artigo]}`,
    )
    .replaceAll(ART, '');
}

function separar(texto: string): string[] {
  return texto.match(TOKEN) ?? [];
}

/** Lê a notação compacta: "T(a) ⊆ B" vira "T de a é subconjunto de B". */
export function lerAutomaticamente(texto: string): string {
  return contrair(lerExpressao(separar(texto)));
}

/** Como a fórmula se lê: a leitura escrita à mão, se houver, ou a leitura automática. */
export function lerFormula(texto: string): string {
  const normalizado = texto.trim().replace(/\s+/g, ' ');
  const manual = LEITURAS[normalizado];
  if (manual) return manual;
  const crua = lerExpressao(separar(normalizado));
  const leitura = contrair(crua);
  // Maiúscula quando a frase começa com uma palavra; uma variável (p, x, a) fica como está.
  const comPalavra = crua.startsWith(ART) || /^[^\s,]{2,}/u.test(crua);
  return `${comPalavra ? leitura.charAt(0).toUpperCase() + leitura.slice(1) : leitura}.`;
}
