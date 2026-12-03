import type { FeatureArea, FeatureEstabelecimento } from '../api/esquemas';
import { normalizar } from '../utilitarios/texto';

/*
 * A busca única do mapa (5.5): áreas e locais pelo nome, no cadastro que já está no navegador, sem
 * serviço externo. Os nomes que começam pelo termo vêm antes dos que só o contêm; dentro de cada
 * grupo, a ordem é a alfabética.
 */

export type ResultadoBusca =
  { tipo: 'area'; area: FeatureArea } | { tipo: 'local'; local: FeatureEstabelecimento };

export interface Busca {
  resultados: ResultadoBusca[];
  /** Quantos nomes casam com o termo, inclusive os que ficaram fora do limite. */
  total: number;
}

/** Quantos resultados a lista mostra: mais que isso pede um termo mais preciso. */
export const LIMITE_DA_BUSCA = 8;

const nomeDe = (r: ResultadoBusca) =>
  r.tipo === 'area' ? r.area.properties.nome : r.local.properties.nome;

export function buscarNoCadastro(
  texto: string,
  areas: readonly FeatureArea[],
  locais: readonly FeatureEstabelecimento[],
  limite = LIMITE_DA_BUSCA,
): Busca {
  const termo = normalizar(texto.trim());
  if (!termo) return { resultados: [], total: 0 };
  const todos: ResultadoBusca[] = [
    ...areas.map((area) => ({ tipo: 'area' as const, area })),
    ...locais.map((local) => ({ tipo: 'local' as const, local })),
  ];
  const pontuados = todos
    .map((r) => ({ r, nome: normalizar(nomeDe(r)) }))
    .filter(({ nome }) => nome.includes(termo))
    .map(({ r, nome }) => ({ r, prefixo: nome.startsWith(termo) ? 0 : 1 }));
  pontuados.sort(
    (a, b) => a.prefixo - b.prefixo || nomeDe(a.r).localeCompare(nomeDe(b.r), 'pt-BR'),
  );
  return { resultados: pontuados.slice(0, limite).map(({ r }) => r), total: pontuados.length };
}
