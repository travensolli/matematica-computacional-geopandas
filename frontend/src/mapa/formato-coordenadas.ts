import { formatarCoordenada } from '../utilitarios/formatar';

export type Eixo = 'lat' | 'lng';

/** "-23,29500; -45,96600": o mesmo formato dos campos de consulta por coordenadas. */
export function formatarDecimal(lat: number, lng: number): string {
  return `${formatarCoordenada(lat)}; ${formatarCoordenada(lng)}`;
}

const HEMISFERIO: Record<Eixo, [positivo: string, negativo: string]> = {
  lat: ['N', 'S'],
  lng: ['L', 'O'],
};

const UM_DECIMAL = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Graus, minutos e segundos, com o hemisfério em português: "23°17′42,3″ S", "45°57′58,0″ O".
 * Um décimo de segundo são uns 3 m, a mesma ordem das cinco casas decimais.
 */
export function formatarGms(valor: number, eixo: Eixo): string {
  const [positivo, negativo] = HEMISFERIO[eixo];
  // Em décimos de segundo inteiros: 59,96″ vira 1′ 0,0″, e não 60,0″.
  const decimos = Math.round(Math.abs(valor) * 36_000);
  const graus = Math.floor(decimos / 36_000);
  const minutos = Math.floor((decimos % 36_000) / 600);
  const segundos = (decimos % 600) / 10;
  const hemisferio = valor < 0 && decimos > 0 ? negativo : positivo;
  return `${graus}°${String(minutos).padStart(2, '0')}′${UM_DECIMAL.format(segundos).padStart(4, '0')}″ ${hemisferio}`;
}

export function formatarPar(lat: number, lng: number, gms: boolean): string {
  return gms ? `${formatarGms(lat, 'lat')}; ${formatarGms(lng, 'lng')}` : formatarDecimal(lat, lng);
}
