import { describe, expect, it } from 'vitest';
import { type CaixaDeRotulo, rotulosVisiveis } from './colisao';

const caixa = (id: number, x: number, y: number, area: number): CaixaDeRotulo => ({
  id,
  x,
  y,
  largura: 80,
  altura: 20,
  area,
});

describe('rótulos sem colisão', () => {
  it('rótulos afastados ficam todos', () => {
    const visiveis = rotulosVisiveis([caixa(1, 0, 0, 10), caixa(2, 200, 0, 20)]);
    expect([...visiveis].sort()).toEqual([1, 2]);
  });

  it('na colisão fica o da área menor', () => {
    const visiveis = rotulosVisiveis([caixa(1, 0, 0, 3_000_000), caixa(2, 40, 10, 36_000)]);
    expect([...visiveis]).toEqual([2]);
  });

  it('o da área selecionada vence mesmo sendo maior', () => {
    const visiveis = rotulosVisiveis([caixa(1, 0, 0, 3_000_000), caixa(2, 40, 10, 36_000)], 1);
    expect([...visiveis]).toEqual([1]);
  });

  it('a folga separa rótulos quase encostados', () => {
    // 82 px entre centros: as caixas de 80 px não se tocam, mas ficam a 2 px.
    expect(rotulosVisiveis([caixa(1, 0, 0, 1), caixa(2, 82, 0, 2)]).size).toBe(1);
    expect(rotulosVisiveis([caixa(1, 0, 0, 1), caixa(2, 90, 0, 2)]).size).toBe(2);
  });

  it('um rótulo escondido não esconde outro', () => {
    // 2 colide com 1 e com 3, e sai por causa do 1; 3, avaliado depois, não colide com 1.
    const visiveis = rotulosVisiveis([caixa(1, 0, 0, 1), caixa(2, 60, 0, 2), caixa(3, 120, 0, 5)]);
    expect([...visiveis].sort()).toEqual([1, 3]);
  });
});
