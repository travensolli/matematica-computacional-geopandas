import { describe, expect, it } from 'vitest';
import {
  acrescentarCruza,
  anelDoPoligono,
  contornoSeCruza,
  inserir,
  linhaSeCruza,
  maisProximo,
  mover,
  paraPoligono,
  pontoMedio,
  pontoNaGeometria,
  remover,
  segmentosSeCruzam,
  type Posicao,
} from './anel';

const p = (lng: number, lat: number): Posicao => ({ lat, lng });

/* Quadrado unitário em sentido anti-horário, a partir do canto de baixo à esquerda. */
const QUADRADO = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];

describe('mover, inserir e remover', () => {
  it('devolvem listas novas e não mexem na original', () => {
    const original = [...QUADRADO];
    expect(mover(QUADRADO, 2, p(2, 2))).toEqual([p(0, 0), p(1, 0), p(2, 2), p(0, 1)]);
    expect(inserir(QUADRADO, 1, p(1, 0.5))).toEqual([
      p(0, 0),
      p(1, 0),
      p(1, 0.5),
      p(1, 1),
      p(0, 1),
    ]);
    expect(inserir(QUADRADO, 3, p(0, 0.5))).toEqual([...QUADRADO, p(0, 0.5)]);
    expect(remover(QUADRADO, 0)).toEqual([p(1, 0), p(1, 1), p(0, 1)]);
    expect(QUADRADO).toEqual(original);
  });

  it('calcula o ponto do meio de uma aresta', () => {
    expect(pontoMedio(p(0, 0), p(1, 2))).toEqual(p(0.5, 1));
  });
});

describe('segmentosSeCruzam', () => {
  it('reconhece o X, o T e a sobreposição na mesma reta', () => {
    expect(segmentosSeCruzam(p(0, 0), p(1, 1), p(0, 1), p(1, 0))).toBe(true);
    expect(segmentosSeCruzam(p(0, 0), p(2, 0), p(1, 0), p(1, 1))).toBe(true);
    expect(segmentosSeCruzam(p(0, 0), p(2, 0), p(1, 0), p(3, 0))).toBe(true);
  });

  it('não acusa segmentos separados, paralelos ou na mesma reta sem encontro', () => {
    expect(segmentosSeCruzam(p(0, 0), p(1, 0), p(0, 1), p(1, 1))).toBe(false);
    expect(segmentosSeCruzam(p(0, 0), p(1, 0), p(2, 0), p(3, 0))).toBe(false);
    expect(segmentosSeCruzam(p(0, 0), p(1, 1), p(2, 0), p(3, -1))).toBe(false);
  });
});

describe('contornoSeCruza', () => {
  it('aceita um quadrado e recusa uma gravata', () => {
    expect(contornoSeCruza(QUADRADO)).toBe(false);
    expect(contornoSeCruza([p(0, 0), p(1, 1), p(1, 0), p(0, 1)])).toBe(true);
  });

  it('aceita um polígono côncavo', () => {
    expect(contornoSeCruza([p(0, 0), p(2, 0), p(2, 2), p(1, 0.5), p(0, 2)])).toBe(false);
  });

  it('recusa menos de três vértices e um vértice que volta a tocar outra aresta', () => {
    expect(contornoSeCruza([p(0, 0), p(1, 0)])).toBe(true);
    expect(contornoSeCruza([p(0, 0), p(2, 0), p(2, 2), p(1, 0), p(0, 2)])).toBe(true);
  });
});

describe('linhaSeCruza e acrescentarCruza', () => {
  it('a linha aberta só cruza com arestas que não são vizinhas', () => {
    expect(linhaSeCruza([p(0, 0), p(1, 0), p(1, 1)])).toBe(false);
    expect(linhaSeCruza([p(0, 0), p(2, 0), p(2, 1), p(1, -1)])).toBe(true);
  });

  it('diz se o próximo vértice faria a linha cruzar', () => {
    const linha = [p(0, 0), p(2, 0), p(2, 2)];
    expect(acrescentarCruza(linha, p(0, 2))).toBe(false);
    expect(acrescentarCruza(linha, p(1, -1))).toBe(true);
  });
});

describe('paraPoligono e anelDoPoligono', () => {
  it('fecha o contorno no primeiro vértice e o reabre na volta', () => {
    const poligono = paraPoligono(QUADRADO);
    expect(poligono).toEqual({
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ],
    });
    expect(anelDoPoligono(poligono)).toEqual({ anel: QUADRADO, furos: [] });
  });

  it('mantém os furos e recusa multipolígonos', () => {
    const furo = [
      [0.2, 0.2],
      [0.4, 0.2],
      [0.4, 0.4],
      [0.2, 0.2],
    ];
    const comFuro = paraPoligono(QUADRADO, [furo]);
    expect(anelDoPoligono(comFuro)?.furos).toEqual([furo]);
    expect(anelDoPoligono({ type: 'MultiPolygon', coordinates: [comFuro.coordinates] })).toBe(null);
  });
});

describe('maisProximo', () => {
  it('escolhe o candidato mais perto dentro do raio', () => {
    const candidatos = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 12, y: 0 },
    ];
    expect(maisProximo({ x: 11.5, y: 1 }, candidatos, 5)).toBe(2);
    expect(maisProximo({ x: 50, y: 50 }, candidatos, 5)).toBe(null);
  });
});

describe('pontoNaGeometria', () => {
  // Um "L": o canto de cima à direita está no retângulo envolvente, mas fora do polígono.
  const ele = {
    type: 'Polygon' as const,
    coordinates: [
      [
        [0, 0],
        [4, 0],
        [4, 2],
        [2, 2],
        [2, 4],
        [0, 4],
        [0, 0],
      ],
    ],
  };

  it('diz se o ponto está no polígono, e não só no retângulo que o envolve', () => {
    expect(pontoNaGeometria(ele, { lng: 1, lat: 1 })).toBe(true);
    expect(pontoNaGeometria(ele, { lng: 1, lat: 3 })).toBe(true);
    expect(pontoNaGeometria(ele, { lng: 3, lat: 3 })).toBe(false);
    expect(pontoNaGeometria(ele, { lng: 5, lat: 1 })).toBe(false);
  });

  it('o furo fica fora, e cada parte do multipolígono conta', () => {
    const comFuro = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [0, 0],
          [4, 0],
          [4, 4],
          [0, 4],
          [0, 0],
        ],
        [
          [1, 1],
          [3, 1],
          [3, 3],
          [1, 3],
          [1, 1],
        ],
      ],
    };
    expect(pontoNaGeometria(comFuro, { lng: 2, lat: 2 })).toBe(false);
    expect(pontoNaGeometria(comFuro, { lng: 0.5, lat: 2 })).toBe(true);
    const duas = {
      type: 'MultiPolygon' as const,
      coordinates: [
        ele.coordinates,
        comFuro.coordinates.map((anel) => anel.map(([x, y]) => [x! + 10, y!])),
      ],
    };
    expect(pontoNaGeometria(duas, { lng: 10.5, lat: 2 })).toBe(true);
    expect(pontoNaGeometria(duas, { lng: 12, lat: 2 })).toBe(false);
    expect(pontoNaGeometria(duas, { lng: 1, lat: 1 })).toBe(true);
  });
});
