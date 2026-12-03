import { describe, expect, it } from 'vitest';
import { formatarArea, formatarComprimento } from './formatar';

const NBSP = ' ';

describe('formatarArea', () => {
  it.each([
    [0, '0 m²'],
    [5400, '5.400 m²'],
    [9999.4, '9.999 m²'],
    // A unidade é escolhida depois de arredondar: 9.999,6 m² arredonda para 1 ha.
    [9999.6, '1 ha'],
    [36_226.4, '3,62 ha'],
    [555_476.2, '55,5 ha'],
    [999_400, '99,9 ha'],
    // 99,96 ha arredonda para 100 ha, que é 1 km².
    [999_600, '1 km²'],
    [1_251_866, '1,25 km²'],
    [12_345_678, '12,3 km²'],
    // Acima de 100, a parte inteira fica inteira.
    [464_285_900, '464 km²'],
    [1_234_567_890, '1.235 km²'],
  ])('%d m² → %s', (m2, esperado) => {
    expect(formatarArea(m2)).toBe(esperado.replace(' ', NBSP));
  });

  it('separa o número da unidade com espaço que não quebra', () => {
    expect(formatarArea(36_226.4)).toContain(`3,62${NBSP}ha`);
    expect(formatarArea(36_226.4)).not.toContain(' ');
  });
});

describe('formatarComprimento', () => {
  it.each([
    [0, '0 m'],
    [850.4, '850 m'],
    [999.4, '999 m'],
    // A unidade é escolhida depois de arredondar: 999,6 m arredonda para 1 km.
    [999.6, '1 km'],
    [4444.4, '4,44 km'],
    [12_345, '12,3 km'],
    [123_456, '123 km'],
  ])('%d m → %s', (metros, esperado) => {
    expect(formatarComprimento(metros)).toBe(esperado.replace(' ', NBSP));
  });
});
