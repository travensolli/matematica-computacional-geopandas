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
      'a cardinalidade de A união B é igual a 2 elevado a 3',
    );
  });
});
