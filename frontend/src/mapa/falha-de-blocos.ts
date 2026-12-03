/*
 * Quando desistir de um mapa base. O erro de um bloco não diz o motivo (o <img> não traz o status
 * HTTP), e um bloco isolado pode faltar sem que o servidor esteja fora. A regra: a cada rodada de
 * carregamento, três erros em blocos da vista sem nenhum bloco carregado, ou o prazo vencido sem
 * nenhum bloco, querem dizer que o servidor não responde.
 */

export const ERROS_PARA_DESISTIR = 3;
export const PRAZO_SEM_BLOCOS_MS = 10_000;

export interface ContagemDeBlocos {
  erros: number;
  carregados: number;
}

export const CONTAGEM_ZERADA: ContagemDeBlocos = { erros: 0, carregados: 0 };

export function servidorFora({ erros, carregados }: ContagemDeBlocos): boolean {
  return carregados === 0 && erros >= ERROS_PARA_DESISTIR;
}
