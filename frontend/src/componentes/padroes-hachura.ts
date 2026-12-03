import type { Aparencia } from '../dominio/classes';

/* Hachuras como notação: cada classe tem uma direção de traço e, onde dois conjuntos se
   cruzam, os traços se cruzam também. A legenda do painel e os diagramas de Venn usam as
   definições da interface; o mapa tem as suas, com outro prefixo, porque as cores de um
   <pattern> são resolvidas onde ele está, e as do mapa seguem o fundo, não o tema. */

export type ChaveHachura = Aparencia | 'a' | 'b';

/** Prefixo das definições da interface (main.tsx) e das do mapa (mapa/MapaZoneamento.tsx). */
export type PrefixoHachura = 'hachura' | 'mapa-hachura';

export const idHachura = (chave: ChaveHachura, prefixo: PrefixoHachura = 'hachura') =>
  `${prefixo}-${chave}`;

export const preenchimento = (chave: ChaveHachura, prefixo: PrefixoHachura = 'hachura') =>
  `url(#${idHachura(chave, prefixo)})`;

/** Preenchimento desenhado dentro do mapa, com as cores do fundo ativo. */
export const preenchimentoMapa = (chave: ChaveHachura) => preenchimento(chave, 'mapa-hachura');

const CONTORNO: Record<Aparencia, string> = {
  escolar: 'var(--escolar)',
  industrial: 'var(--industrial)',
  residencial: 'var(--residencial-traco)',
  misto: 'var(--tinta)',
  nenhuma: 'var(--sem-classe)',
};

/** As mesmas cores no mapa, onde seguem o fundo ativo e não o tema. */
const CONTORNO_MAPA: Record<Aparencia, string> = {
  escolar: 'var(--mapa-escolar)',
  industrial: 'var(--mapa-industrial)',
  residencial: 'var(--mapa-residencial-traco)',
  misto: 'var(--mapa-tinta)',
  nenhuma: 'var(--mapa-sem-classe)',
};

/** Cor do contorno de uma aparência: na interface ou no mapa. */
export const contorno = (chave: Aparencia, noMapa = false) =>
  (noMapa ? CONTORNO_MAPA : CONTORNO)[chave];
