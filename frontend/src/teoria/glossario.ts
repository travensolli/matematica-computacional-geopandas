/*
 * Glossário da terminologia de conjuntos (item 9.3.1 do plano): uma definição curta, em uma frase,
 * para a dica do componente Termo, e o conceito da Teoria onde o termo é explicado por inteiro.
 */

/** Os conceitos da Teoria, pelo id da seção (teoria/conceitos.ts). */
export type IdConceito =
  | 'pertinencia'
  | 'notacoes'
  | 'universo'
  | 'numeros'
  | 'cardinalidade'
  | 'igualdade'
  | 'subconjunto'
  | 'partes'
  | 'uniao'
  | 'interseccao'
  | 'diferenca'
  | 'produto';

export interface EntradaGlossario {
  /** O termo como aparece no título da dica. */
  termo: string;
  /** A definição, numa frase que termina em ponto. */
  definicao: string;
  /** A notação, quando o termo tem uma. */
  notacao?: string;
  /** Onde a Teoria explica o termo. */
  conceito: IdConceito;
}

export const GLOSSARIO = {
  conjunto: {
    termo: 'Conjunto',
    definicao:
      'Uma coleção de elementos em que só importa quem está dentro, sem ordem nem repetição.',
    notacao: '{ … }',
    conceito: 'notacoes',
  },
  elemento: {
    termo: 'Elemento',
    definicao: 'Cada coisa que pertence a um conjunto; aqui, cada local cadastrado ou cada ponto.',
    notacao: 'e ∈ E',
    conceito: 'pertinencia',
  },
  pertinencia: {
    termo: 'Pertinência',
    definicao:
      'A relação entre um elemento e um conjunto: o elemento pertence ou não pertence a ele.',
    notacao: 'p ∈ A',
    conceito: 'pertinencia',
  },
  universo: {
    termo: 'Conjunto universo',
    definicao:
      'O conjunto de referência da pergunta, que contém todos os outros; aqui, o município.',
    notacao: 'U',
    conceito: 'universo',
  },
  vazio: {
    termo: 'Conjunto vazio',
    definicao: 'O conjunto sem nenhum elemento, como uma área sem nenhum local dentro.',
    notacao: '∅',
    conceito: 'cardinalidade',
  },
  cardinalidade: {
    termo: 'Cardinalidade',
    definicao: 'A quantidade de elementos de um conjunto.',
    notacao: '#A',
    conceito: 'cardinalidade',
  },
  igualdade: {
    termo: 'Igualdade',
    definicao: 'Dois conjuntos são iguais quando têm exatamente os mesmos elementos.',
    notacao: 'A = B',
    conceito: 'igualdade',
  },
  subconjunto: {
    termo: 'Subconjunto',
    definicao: 'A é subconjunto de B quando todo elemento de A também está em B.',
    notacao: 'A ⊆ B',
    conceito: 'subconjunto',
  },
  subconjuntoProprio: {
    termo: 'Subconjunto próprio',
    definicao: 'Um subconjunto que não é igual ao conjunto todo: B tem algo que A não tem.',
    notacao: 'A ⊂ B',
    conceito: 'subconjunto',
  },
  partes: {
    termo: 'Conjunto das partes',
    definicao: 'O conjunto de todos os subconjuntos de um conjunto, do vazio até ele inteiro.',
    notacao: 'P(T)',
    conceito: 'partes',
  },
  uniao: {
    termo: 'União',
    definicao: 'O conjunto do que está em A, em B ou nos dois.',
    notacao: 'A ∪ B',
    conceito: 'uniao',
  },
  interseccao: {
    termo: 'Intersecção',
    definicao:
      'O conjunto do que está em A e em B ao mesmo tempo; no mapa, onde as áreas se sobrepõem.',
    notacao: 'A ∩ B',
    conceito: 'interseccao',
  },
  disjuntos: {
    termo: 'Conjuntos disjuntos',
    definicao: 'Conjuntos sem nenhum elemento em comum: a intersecção deles é vazia.',
    notacao: 'A ∩ B = ∅',
    conceito: 'interseccao',
  },
  diferenca: {
    termo: 'Diferença',
    definicao: 'O conjunto do que está em A e não está em B.',
    notacao: 'A − B',
    conceito: 'diferenca',
  },
  diferencaSimetrica: {
    termo: 'Diferença simétrica',
    definicao: 'O conjunto do que está em só um dos dois, A ou B, mas não nos dois.',
    notacao: 'A Δ B',
    conceito: 'diferenca',
  },
  complemento: {
    termo: 'Complemento',
    definicao: 'O conjunto do que está no universo U e não está em A.',
    notacao: 'U − A',
    conceito: 'universo',
  },
  produtoCartesiano: {
    termo: 'Produto cartesiano',
    definicao: 'O conjunto de todos os pares ordenados com o primeiro de A e o segundo de B.',
    notacao: 'A × B',
    conceito: 'produto',
  },
  parOrdenado: {
    termo: 'Par ordenado',
    definicao: 'Dois elementos numa ordem que importa: (e, a) não é o mesmo que (a, e).',
    notacao: '(e, a)',
    conceito: 'produto',
  },
} as const satisfies Record<string, EntradaGlossario>;

export type IdTermo = keyof typeof GLOSSARIO;
