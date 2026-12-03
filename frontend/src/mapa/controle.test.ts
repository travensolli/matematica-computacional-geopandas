import type L from 'leaflet';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarControleMapa, limitesDasGeometrias } from './controle';

/** Um mapa de mentira, com o que o controle usa do Leaflet. */
function mapaFalso() {
  const conteiner = document.createElement('div');
  conteiner.tabIndex = 0;
  document.body.append(conteiner);
  conteiner.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
  return {
    conteiner,
    getContainer: () => conteiner,
    getZoom: vi.fn(() => 13),
    getCenter: vi.fn(() => ({ lat: -23.3, lng: -45.96 })),
    setView: vi.fn(),
    fitBounds: vi.fn(),
    panInside: vi.fn(),
  };
}

function reduzirMovimento(reduzido: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (consulta) =>
      ({
        media: consulta,
        matches: reduzido && consulta.includes('reduced-motion'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('limitesDasGeometrias', () => {
  it('envolve polígonos e multipolígonos sem o Leaflet', () => {
    expect(
      limitesDasGeometrias([
        {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [2, 1],
              [1, 3],
              [0, 0],
            ],
          ],
        },
        {
          type: 'MultiPolygon',
          coordinates: [
            [
              [
                [-1, -2],
                [0, 0],
                [-1, 0],
                [-1, -2],
              ],
            ],
          ],
        },
      ]),
    ).toEqual([
      [-2, -1],
      [3, 2],
    ]);
    expect(limitesDasGeometrias([])).toBeNull();
  });
});

describe('controle do mapa', () => {
  it('antes de o mapa abrir, os comandos não fazem nada', () => {
    const controle = criarControleMapa(() => null);
    expect(controle.centro()).toBeNull();
    expect(() => controle.irPara({ lat: 0, lng: 0 })).not.toThrow();
  });

  it('lê o centro, centra sem afastar o zoom e põe o foco no mapa', () => {
    reduzirMovimento(false);
    const mapa = mapaFalso();
    const controle = criarControleMapa(() => mapa as unknown as L.Map);
    expect(controle.centro()).toEqual({ lat: -23.3, lng: -45.96 });

    controle.irPara({ lat: -23.31, lng: -45.97 }, 16);
    expect(mapa.setView).toHaveBeenCalledWith([-23.31, -45.97], 16, {});
    mapa.getZoom.mockReturnValue(18);
    controle.irPara({ lat: -23.31, lng: -45.97 }, 16);
    expect(mapa.setView).toHaveBeenLastCalledWith([-23.31, -45.97], 18, {});

    controle.focar();
    expect(mapa.conteiner).toHaveFocus();
  });

  it('com movimento reduzido, salta sem animar', () => {
    reduzirMovimento(true);
    const mapa = mapaFalso();
    const controle = criarControleMapa(() => mapa as unknown as L.Map);
    controle.irPara({ lat: 1, lng: 2 });
    expect(mapa.setView).toHaveBeenCalledWith([1, 2], 13, { animate: false });
    controle.enquadrar([
      [0, 0],
      [1, 1],
    ]);
    expect(mapa.fitBounds).toHaveBeenCalledWith(
      [
        [0, 0],
        [1, 1],
      ],
      expect.objectContaining({ animate: false }),
    );
    controle.mostrar({ lat: 1, lng: 2 });
    expect(mapa.panInside).toHaveBeenCalledWith(
      [1, 2],
      expect.objectContaining({ animate: false }),
    );
  });
});
