import L from 'leaflet';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Faixa } from './generalizacao';
import type * as ModuloSimbolo from './SimboloResidencia';
import type { OpcoesResidencia } from './SimboloResidencia';

/* O jsdom não tem Path2D, que o módulo cria ao carregar o ícone da casa. */
vi.stubGlobal(
  'Path2D',
  class {
    constructor(public d?: string) {}
  },
);

let modulo: typeof ModuloSimbolo;
beforeAll(async () => {
  modulo = await import('./SimboloResidencia');
});

const ZOOM: Record<Faixa, number> = { regiao: 12, cidade: 14, bairro: 15, rua: 17 };

/** Desenha o símbolo num contexto falso e devolve o lado do losango (o primeiro roundRect). */
function ladoDesenhado(zoom: number, destacado = false): number {
  const roundRect = vi.fn();
  const ctx = new Proxy({ roundRect } as Record<string, unknown>, {
    get: (alvo, chave: string) => alvo[chave] ?? (() => undefined),
  });
  const opcoes: OpcoesResidencia = { corIcone: '#000', corTinta: '#000', destacado };
  const simbolo = new modulo.SimboloResidencia([0, 0], opcoes);
  Object.assign(simbolo, {
    _renderer: { _ctx: ctx, _drawing: true },
    _point: L.point(50, 50),
    _map: { getZoom: () => zoom },
    _empty: () => false,
  });
  simbolo._updatePath();
  // No destacado, os dois primeiros losangos são o anel; o do símbolo vem depois.
  const chamada = roundRect.mock.calls[destacado ? 2 : 0] as number[];
  return chamada[2]!;
}

describe('SimboloResidencia', () => {
  /* O círculo da escola e o quadrado da indústria (global.css, .marcador-local) têm 10 px nos
     zooms de região e cidade, 20 px no de bairro e 22 px no de rua. */
  it.each([
    ['regiao', 10],
    ['cidade', 10],
    ['bairro', 20],
    ['rua', 22],
  ] as const)('no zoom de %s, o losango tem o lado de escola e indústria (%i px)', (faixa, px) => {
    expect(ladoDesenhado(ZOOM[faixa])).toBe(px);
  });

  it('destacado, cresce na mesma escala do marcador HTML', () => {
    expect(ladoDesenhado(ZOOM.bairro, true)).toBeCloseTo(20 * 1.35);
  });

  it('o raio de clique cobre a meia diagonal do losango no zoom de rua', () => {
    expect(modulo.raioDaResidencia(false)).toBeGreaterThanOrEqual((22 * Math.SQRT2) / 2);
  });
});
