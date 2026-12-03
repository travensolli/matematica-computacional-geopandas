import type { Eixo } from './formato-coordenadas';

/*
 * Meridianos e paralelos (3.6.6). Na projeção de exibição (Web Mercator) eles são retas. O passo
 * é o menor da lista que deixa até `maximo` linhas na vista: em minutos de grau, valores redondos
 * como numa carta.
 */

const PASSOS_EM_SEGUNDOS = [3600, 1800, 1200, 900, 600, 300, 120, 60, 30, 15] as const;

/** O passo da gratícula, em graus, para uma vista com essa extensão em graus. */
export function passoDaGraticula(extensao: number, maximo = 6): number {
  let escolhido: number = PASSOS_EM_SEGUNDOS[0];
  for (const passo of PASSOS_EM_SEGUNDOS) {
    if (extensao / (passo / 3600) <= maximo) escolhido = passo;
    else break;
  }
  return escolhido / 3600;
}

/** Os múltiplos do passo entre `minimo` e `maximo`, contados em segundos para não acumular erro. */
export function valoresDaGraticula(minimo: number, maximo: number, passo: number): number[] {
  const emSegundos = Math.round(passo * 3600);
  const inicio = Math.ceil((minimo * 3600) / emSegundos);
  const fim = Math.floor((maximo * 3600) / emSegundos);
  const valores: number[] = [];
  for (let i = inicio; i <= fim; i += 1) valores.push((i * emSegundos) / 3600);
  return valores;
}

/** "45°58′ O", "23°18′30″ S": graus e minutos, e os segundos só quando o passo pede. */
export function rotuloDaGraticula(valor: number, eixo: Eixo): string {
  const segundosTotais = Math.round(Math.abs(valor) * 3600);
  const graus = Math.floor(segundosTotais / 3600);
  const minutos = Math.floor((segundosTotais % 3600) / 60);
  const segundos = segundosTotais % 60;
  const hemisferio =
    segundosTotais === 0
      ? ''
      : eixo === 'lat'
        ? valor < 0
          ? ' S'
          : ' N'
        : valor < 0
          ? ' O'
          : ' L';
  const resto = segundos ? `${String(segundos).padStart(2, '0')}″` : '';
  return `${graus}°${String(minutos).padStart(2, '0')}′${resto}${hemisferio}`;
}
