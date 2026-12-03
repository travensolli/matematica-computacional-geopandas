import { useState } from 'react';
import type { Posicao } from '../mapa/anel';

/** O número digitado, com vírgula ou ponto e com o sinal de menos tipográfico. */
export function lerNumero(texto: string): number | null {
  const normalizado = texto.trim().replace(',', '.').replace('−', '-');
  if (normalizado === '') return null;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

/* No formato que o campo pede ao digitar, com vírgula decimal, e sem separador de milhar. */
export function paraCampo(grau: number): string {
  return grau.toFixed(5).replace('.', ',');
}

export interface TextoCoordenada {
  lat: string;
  lng: string;
}

export interface ErroCoordenada {
  campo: 'lat' | 'lng';
  mensagem: string;
}

/** A posição digitada, ou o erro do primeiro campo que não vale. */
export function lerPosicao(texto: TextoCoordenada): Posicao | ErroCoordenada {
  const lat = lerNumero(texto.lat);
  const lng = lerNumero(texto.lng);
  if (lat === null || lat < -90 || lat > 90) {
    return { campo: 'lat', mensagem: 'Informe a latitude entre −90 e 90.' };
  }
  if (lng === null || lng < -180 || lng > 180) {
    return { campo: 'lng', mensagem: 'Informe a longitude entre −180 e 180.' };
  }
  return { lat, lng };
}

export const ehErro = (valor: Posicao | ErroCoordenada): valor is ErroCoordenada =>
  'mensagem' in valor;

const textoDe = (posicao: Posicao | null): TextoCoordenada =>
  posicao ? { lat: paraCampo(posicao.lat), lng: paraCampo(posicao.lng) } : { lat: '', lng: '' };

/**
 * Os campos de latitude e longitude ligados a uma posição que também muda por fora (o clique no
 * mapa, o arraste do marcador). O texto é de quem digita: só é reescrito quando a posição muda por
 * fora, e uma posição digitada válida é repassada na hora, para o marcador acompanhar.
 */
export function useCamposDaPosicao(
  posicao: Posicao | null,
  aoMudar: (posicao: Posicao | null) => void,
) {
  const [texto, setTexto] = useState(() => textoDe(posicao));
  const [conhecida, setConhecida] = useState(posicao);
  const [erro, setErro] = useState<ErroCoordenada | null>(null);
  /* O erro só aparece depois que quem digita sai do campo: no meio da digitação, "-23," ainda
     não é uma latitude, e a mensagem atrapalharia. */
  const [tocado, setTocado] = useState(false);

  // A posição mudou por fora: os campos mostram a nova. É o padrão de ajustar o estado à prop.
  if (posicao !== conhecida) {
    setConhecida(posicao);
    setTexto(textoDe(posicao));
    setErro(null);
    setTocado(false);
  }

  function mudar(campo: keyof TextoCoordenada, valor: string) {
    const novo = { ...texto, [campo]: valor };
    setTexto(novo);
    if (!novo.lat.trim() && !novo.lng.trim()) {
      setErro(null);
      setConhecida(null);
      aoMudar(null);
      return;
    }
    const lida = lerPosicao(novo);
    if (ehErro(lida)) {
      setErro(lida);
      setConhecida(null);
      aoMudar(null);
      return;
    }
    setErro(null);
    setConhecida(lida);
    aoMudar(lida);
  }

  return { texto, erro: tocado ? erro : null, mudar, sair: () => setTocado(true) };
}
