import { describe, expect, it } from 'vitest';
import { anelDoPoligono, type Posicao } from './anel';
import { areaDoAnel, comprimento, distancia, raioLocal } from './medida';

/* O Entorno da Fatec Jacareí, da semente (backend/dados/semente/areas.geojson). Os valores de
   referência são do pyproj no GRS 80, a mesma conta do servidor: 1.251.866,0 m² e 4.246,65 m. */
const ENTORNO_DA_FATEC = anelDoPoligono({
  type: 'Polygon',
  coordinates: [
    [
      [-45.9735, -23.293],
      [-45.975, -23.2985],
      [-45.97, -23.303],
      [-45.964, -23.303],
      [-45.962, -23.299],
      [-45.963, -23.2925],
      [-45.9735, -23.293],
    ],
  ],
})!.anel;

const relativo = (valor: number, referencia: number) => Math.abs(valor - referencia) / referencia;

describe('medida do desenho', () => {
  it('a área fica a menos de um milésimo da do servidor, no elipsoide', () => {
    expect(relativo(areaDoAnel(ENTORNO_DA_FATEC), 1_251_866.0)).toBeLessThan(0.001);
  });

  it('o perímetro também', () => {
    expect(relativo(comprimento(ENTORNO_DA_FATEC, true), 4_246.65)).toBeLessThan(0.001);
  });

  it('não depende do sentido em que os vértices foram marcados', () => {
    const invertido = [...ENTORNO_DA_FATEC].reverse();
    expect(areaDoAnel(invertido)).toBeCloseTo(areaDoAnel(ENTORNO_DA_FATEC), 3);
  });

  it('a linha aberta não soma a aresta de volta', () => {
    const [a, b, c] = ENTORNO_DA_FATEC as [Posicao, Posicao, Posicao];
    expect(comprimento([a, b, c], false)).toBeCloseTo(distancia(a, b) + distancia(b, c), 3);
    expect(comprimento([a], false)).toBe(0);
    expect(areaDoAnel([a, b])).toBe(0);
  });

  it('o raio local vai do equador ao polo como no GRS 80', () => {
    expect(raioLocal(0)).toBeCloseTo(Math.sqrt(6_335_439.327 * 6_378_137), 0);
    expect(raioLocal(90)).toBeCloseTo(6_399_593.626, 0);
  });
});
