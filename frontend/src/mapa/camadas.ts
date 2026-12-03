import type { Classe, TipoEstabelecimento } from '../api/esquemas';
import { aparencia, type Aparencia } from '../dominio/classes';

/**
 * O que o mapa mostra. A legenda é a lista de camadas: liga e desliga uma classe de área, um tipo
 * de local ou uma camada inteira. A lista de áreas do painel segue o mesmo estado, então esconder
 * uma classe no mapa também a tira da lista.
 */
export interface CamadasVisiveis {
  aparencias: Record<Aparencia, boolean>;
  tipos: Record<TipoEstabelecimento, boolean>;
  municipio: boolean;
  sobreposicoes: boolean;
  /** Nomes das áreas escritos no mapa. */
  rotulos: boolean;
  /** Meridianos e paralelos. */
  graticula: boolean;
}

export const APARENCIAS: readonly Aparencia[] = [
  'escolar',
  'industrial',
  'residencial',
  'misto',
  'nenhuma',
];

/** Nome e explicação de cada aparência de área, na legenda do mapa e na da carta. */
export const ROTULO_APARENCIA: Record<Aparencia, { rotulo: string; detalhe: string }> = {
  escolar: { rotulo: 'Escolar', detalhe: 'contém ao menos uma escola' },
  industrial: { rotulo: 'Industrial', detalhe: 'contém ao menos uma indústria' },
  residencial: { rotulo: 'Residencial', detalhe: 'contém somente residências' },
  misto: { rotulo: 'Escolar e industrial', detalhe: 'as duas hachuras se cruzam' },
  nenhuma: { rotulo: 'Sem classificação', detalhe: 'nenhum local dentro' },
};

export const CAMADAS_INICIAIS: CamadasVisiveis = {
  aparencias: { escolar: true, industrial: true, residencial: true, misto: true, nenhuma: true },
  /* As residências são milhares (Overture Maps) e cobririam as áreas: a camada abre desligada,
     como na decisão da integração das residências reais. */
  tipos: { escola: true, industria: true, residencia: false },
  municipio: true,
  sobreposicoes: true,
  rotulos: true,
  graticula: false,
};

export const areaVisivel = (camadas: CamadasVisiveis, classes: readonly Classe[]) =>
  camadas.aparencias[aparencia(classes)];

/** Estado de um grupo de interruptores: todos ligados, nenhum ou parte (caixa indeterminada). */
export function estadoDoGrupo(valores: Record<string, boolean>): 'todos' | 'nenhum' | 'parte' {
  const lista = Object.values(valores);
  if (lista.every(Boolean)) return 'todos';
  return lista.some(Boolean) ? 'parte' : 'nenhum';
}

/** Liga ou desliga todos os itens de um grupo. */
export function todosIguais<K extends string>(valores: Record<K, boolean>, ligado: boolean) {
  return Object.fromEntries(Object.keys(valores).map((chave) => [chave, ligado])) as Record<
    K,
    boolean
  >;
}
