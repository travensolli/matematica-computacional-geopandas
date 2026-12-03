import type { Posicao } from './anel';

/*
 * Área e perímetro do desenho em curso, medidos no próprio navegador a cada vértice. O valor
 * gravado continua o do servidor, no elipsoide (geo/medidas.py); aqui a conta é numa esfera com o
 * raio médio de curvatura do elipsoide na latitude do desenho, o que, na escala de um bairro, fica
 * a menos de um milésimo do valor do servidor.
 */

/** Semieixo maior e achatamento do GRS 80, o elipsoide do SIRGAS 2000. */
const A = 6_378_137;
const F = 1 / 298.257_222_101;
const E2 = F * (2 - F);

const rad = (graus: number) => (graus * Math.PI) / 180;

/** Raio médio de Gauss, √(M·N), na latitude dada. */
export function raioLocal(latitude: number): number {
  const s = Math.sin(rad(latitude));
  const w = 1 - E2 * s * s;
  const n = A / Math.sqrt(w);
  const m = (A * (1 - E2)) / w ** 1.5;
  return Math.sqrt(m * n);
}

function latitudeMedia(vertices: readonly Posicao[]): number {
  return vertices.reduce((soma, v) => soma + v.lat, 0) / (vertices.length || 1);
}

/** Área do contorno fechado, em m², pela fórmula do excesso esférico. Zero com menos de 3. */
export function areaDoAnel(anel: readonly Posicao[]): number {
  const n = anel.length;
  if (n < 3) return 0;
  const r = raioLocal(latitudeMedia(anel));
  let soma = 0;
  for (let i = 0; i < n; i++) {
    const anterior = anel[(i + n - 1) % n]!;
    const atual = anel[i]!;
    const seguinte = anel[(i + 1) % n]!;
    soma += (rad(seguinte.lng) - rad(anterior.lng)) * Math.sin(rad(atual.lat));
  }
  return Math.abs((soma * r * r) / 2);
}

/** Distância entre dois pontos, em metros, pelo haversine. */
export function distancia(a: Posicao, b: Posicao, r = raioLocal((a.lat + b.lat) / 2)): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Comprimento da linha, em metros; fechada, soma a aresta que volta ao primeiro vértice. */
export function comprimento(vertices: readonly Posicao[], fechada: boolean): number {
  if (vertices.length < 2) return 0;
  const r = raioLocal(latitudeMedia(vertices));
  let total = 0;
  for (let i = 0; i + 1 < vertices.length; i++)
    total += distancia(vertices[i]!, vertices[i + 1]!, r);
  if (fechada && vertices.length > 2) total += distancia(vertices.at(-1)!, vertices[0]!, r);
  return total;
}
