import { describe, expect, it } from 'vitest';
import { OPERACOES } from '../operacoes/operacoes';
import { CONCEITOS } from './conceitos';
import {
  FORMULAS_COM_LEITURA,
  lerAutomaticamente,
  lerFormula,
  SIMBOLOS_DA_NOTACAO,
} from './leitura';

describe('como se lê uma fórmula', () => {
  it('lê o exemplo da Teoria por extenso', () => {
    expect(lerFormula('E(a) = { e ∈ E | e ∈ a }')).toBe(
      'E de a é o conjunto dos elementos e de E tais que e pertence a a.',
    );
  });

  it('ignora espaços a mais na fórmula', () => {
    expect(lerFormula('  p   ∈ A ')).toBe('p pertence a A.');
  });

  it('toda fórmula dos conceitos e das operações tem leitura escrita à mão', () => {
    const fixas = new Set(FORMULAS_COM_LEITURA);
    const formulas = [
      ...CONCEITOS.flatMap((c) => c.formulas),
      ...Object.values(OPERACOES).flatMap((o) => [o.formula, o.simbolo]),
      // As relações de RelacoesAreas.tsx
      ...['A = B', 'A ⊆ B', 'B ⊆ A', 'A ⊂ B', 'B ⊂ A', 'A ∩ B = ∅'],
    ];
    expect(formulas.filter((f) => !fixas.has(f))).toEqual([]);
  });

  it('nenhuma leitura escrita à mão sobra com símbolo da notação', () => {
    const comSimbolo = FORMULAS_COM_LEITURA.filter((f) => SIMBOLOS_DA_NOTACAO.test(lerFormula(f)));
    expect(comSimbolo).toEqual([]);
  });

  it('o leitor automático traduz todos os símbolos das fórmulas do app', () => {
    const comSimbolo = FORMULAS_COM_LEITURA.map(lerAutomaticamente).filter((leitura) =>
      SIMBOLOS_DA_NOTACAO.test(leitura),
    );
    expect(comSimbolo).toEqual([]);
  });

  it('o leitor automático lê função, conjunto por propriedade, enumeração, intervalo e cardinalidade', () => {
    expect(lerAutomaticamente('T(a) ⊆ B')).toBe('T de a é subconjunto de B');
    expect(lerAutomaticamente('{ x ∈ U | x ∉ A }')).toBe(
      'o conjunto dos x de U tais que x não pertence a A',
    );
    expect(lerAutomaticamente('{ 1 , 2 , 3 }')).toBe('o conjunto formado por 1, 2 e 3');
    expect(lerAutomaticamente('y ∈ [ −90 , 90 ]')).toBe('y pertence ao intervalo de menos 90 a 90');
    expect(lerAutomaticamente('#A ∪ B# = 2^3')).toBe(
      'a cardinalidade da união de A e B é igual a 2 elevado a 3',
    );
  });
});

it('lê os elementos de P(T) da tabela das partes', () => {
  expect(lerFormula('{escola, residência}')).toBe('O conjunto formado por escola e residência.');
  expect(lerFormula('∅')).toBe('O conjunto vazio.');
});

describe('o leitor automático, em frases inteiras', () => {
  it.each([
    ['∀ a ∈ A : a ⊆ U', 'Para todo a de A, a é subconjunto de U.'],
    ['∃x ( x ∈ A ∧ x ∉ B )', 'Existe x tal que x pertence a A e x não pertence a B.'],
    ['∃ e ∈ E : e ∈ a', 'Existe e em E tal que e pertence a a.'],
    ['( A ∪ B ) ∩ C = ∅', 'A intersecção da união de A e B com C é igual ao conjunto vazio.'],
    ['x ∈ A ∪ B ∪ C', 'x pertence à união de A, B e C.'],
    ['x ∈ A − B', 'x pertence a A menos B.'],
    ['A Δ ( B ∪ C )', 'A diferença simétrica entre A e a união de B e C.'],
    ['A ⊆ B → A ∩ B = A', 'Se A é subconjunto de B, então a intersecção de A e B é igual a A.'],
    ['#A# + #B#', 'A cardinalidade de A mais a cardinalidade de B.'],
    ['∅ ⊆ A', 'O conjunto vazio é subconjunto de A.'],
    ['classes(p) ⊆ T', 'Classes de p é subconjunto de T.'],
    ['T(a) = ∅', 'T de a é igual ao conjunto vazio.'],
  ])('%s', (formula, leitura) => {
    expect(lerFormula(formula)).toBe(leitura);
  });
});
