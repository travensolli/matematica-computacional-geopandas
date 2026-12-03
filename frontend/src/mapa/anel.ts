import type { GeometriaArea, Poligono } from '../api/esquemas';

/*
 * O contorno de uma área como lista de vértices, sem repetir o primeiro no fim. Funções puras: o
 * desenho de área nova e o redesenho mudam o contorno só por aqui, e cada mudança devolve uma lista
 * nova. As contas de cruzamento são feitas em graus: na escala de um bairro, o plano lng × lat
 * preserva o que cruza e o que não cruza.
 */

export interface Posicao {
  lat: number;
  lng: number;
}

/** Ponto na tela, em pixels do contêiner do mapa. */
export interface PontoTela {
  x: number;
  y: number;
}

export const mesmaPosicao = (a: Posicao, b: Posicao) => a.lat === b.lat && a.lng === b.lng;

/** O ponto do meio de uma aresta. */
export const pontoMedio = (a: Posicao, b: Posicao): Posicao => ({
  lat: (a.lat + b.lat) / 2,
  lng: (a.lng + b.lng) / 2,
});

export function mover(anel: readonly Posicao[], indice: number, ponto: Posicao): Posicao[] {
  return anel.map((vertice, i) => (i === indice ? ponto : vertice));
}

/** Um vértice novo logo depois do de `indice` (no fim, se `indice` é o último). */
export function inserir(anel: readonly Posicao[], indice: number, ponto: Posicao): Posicao[] {
  return [...anel.slice(0, indice + 1), ponto, ...anel.slice(indice + 1)];
}

export function remover(anel: readonly Posicao[], indice: number): Posicao[] {
  return anel.filter((_, i) => i !== indice);
}

/** Sinal da área do triângulo abc: de que lado de ab fica c. */
function orientacao(a: Posicao, b: Posicao, c: Posicao): number {
  const valor = (b.lng - a.lng) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lng - a.lng);
  return valor === 0 ? 0 : valor > 0 ? 1 : -1;
}

/** c, colinear com ab, está dentro do retângulo de ab. */
function noSegmento(a: Posicao, b: Posicao, c: Posicao): boolean {
  return (
    Math.min(a.lng, b.lng) <= c.lng &&
    c.lng <= Math.max(a.lng, b.lng) &&
    Math.min(a.lat, b.lat) <= c.lat &&
    c.lat <= Math.max(a.lat, b.lat)
  );
}

/** Os segmentos ab e cd se tocam ou se cruzam, inclusive quando se sobrepõem na mesma reta. */
export function segmentosSeCruzam(a: Posicao, b: Posicao, c: Posicao, d: Posicao): boolean {
  const o1 = orientacao(a, b, c);
  const o2 = orientacao(a, b, d);
  const o3 = orientacao(c, d, a);
  const o4 = orientacao(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  return (
    (o1 === 0 && noSegmento(a, b, c)) ||
    (o2 === 0 && noSegmento(a, b, d)) ||
    (o3 === 0 && noSegmento(c, d, a)) ||
    (o4 === 0 && noSegmento(c, d, b))
  );
}

/**
 * Alguma aresta da linha aberta toca outra que não é a sua vizinha. É a linha do desenho em
 * curso, antes de fechar.
 */
export function linhaSeCruza(vertices: readonly Posicao[]): boolean {
  for (let i = 0; i + 1 < vertices.length; i++) {
    for (let j = i + 2; j + 1 < vertices.length; j++) {
      if (segmentosSeCruzam(vertices[i]!, vertices[i + 1]!, vertices[j]!, vertices[j + 1]!)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * O contorno fechado (a última aresta volta ao primeiro vértice) cruza a si mesmo. Com menos de
 * três vértices não há contorno, e a resposta é sim: não há polígono a aceitar.
 */
export function contornoSeCruza(anel: readonly Posicao[]): boolean {
  const n = anel.length;
  if (n < 3) return true;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      // Arestas vizinhas dividem um vértice: tocam-se por construção.
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segmentosSeCruzam(anel[i]!, anel[(i + 1) % n]!, anel[j]!, anel[(j + 1) % n]!)) {
        return true;
      }
    }
  }
  return false;
}

/** Acrescentar `ponto` no fim da linha aberta a faria cruzar a si mesma. */
export function acrescentarCruza(vertices: readonly Posicao[], ponto: Posicao): boolean {
  return linhaSeCruza([...vertices, ponto]);
}

/** O contorno como polígono GeoJSON, fechado no primeiro vértice; os furos seguem como estavam. */
export function paraPoligono(
  anel: readonly Posicao[],
  furos: Poligono['coordinates'] = [],
): Poligono {
  const externo = anel.map((v) => [v.lng, v.lat]);
  const primeiro = externo[0];
  return {
    type: 'Polygon',
    coordinates: [primeiro ? [...externo, primeiro] : externo, ...furos],
  };
}

/**
 * O contorno externo de um polígono, sem o vértice repetido do fim, e os furos dele. Nulo para um
 * multipolígono: o redesenho trabalha com um contorno só.
 */
export function anelDoPoligono(
  geometria: GeometriaArea,
): { anel: Posicao[]; furos: Poligono['coordinates'] } | null {
  if (geometria.type !== 'Polygon') return null;
  const [externo = [], ...furos] = geometria.coordinates;
  const anel = externo.map(([lng = 0, lat = 0]) => ({ lat, lng }));
  const [primeiro] = anel;
  const ultimo = anel.at(-1);
  if (primeiro && ultimo && anel.length > 1 && mesmaPosicao(primeiro, ultimo)) anel.pop();
  return { anel, furos };
}

/** O ponto está no anel? Raio horizontal a partir do ponto, contando as arestas que ele cruza. */
function noAnel(anel: readonly number[][], { lng, lat }: Posicao): boolean {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi = 0, yi = 0] = anel[i]!;
    const [xj = 0, yj = 0] = anel[j]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/**
 * O ponto está na geometria (polígono ou multipolígono, com furos)? Pela regra par-ímpar: dentro
 * do contorno externo e fora de todos os furos. Em graus, como o resto deste arquivo: o contorno de
 * um município é pequeno o bastante para o plano lng × lat.
 */
export function pontoNaGeometria(geometria: GeometriaArea, ponto: Posicao): boolean {
  const poligonos = geometria.type === 'Polygon' ? [geometria.coordinates] : geometria.coordinates;
  return poligonos.some(
    ([externo = [], ...furos]) =>
      noAnel(externo, ponto) && !furos.some((furo) => noAnel(furo, ponto)),
  );
}

/** O índice do candidato mais perto do alvo, se algum estiver dentro do raio (em pixels). */
export function maisProximo(
  alvo: PontoTela,
  candidatos: readonly PontoTela[],
  raio: number,
): number | null {
  let melhor: number | null = null;
  let menor = raio * raio;
  candidatos.forEach((c, i) => {
    const d = (c.x - alvo.x) ** 2 + (c.y - alvo.y) ** 2;
    if (d <= menor) {
      menor = d;
      melhor = i;
    }
  });
  return melhor;
}
