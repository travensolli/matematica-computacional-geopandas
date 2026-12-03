import { createContext, useContext } from 'react';

export type TipoAviso = 'sucesso' | 'erro';
export type Avisar = (mensagem: string, tipo?: TipoAviso) => void;

export const ContextoAvisos = createContext<Avisar>(() => {});

/** Avisa o resultado de uma ação: "Área salva", "Não foi possível excluir a área". */
export const useAvisar = () => useContext(ContextoAvisos);

const DURACAO_MINIMA_MS = 4000;
const DURACAO_MAXIMA_MS = 15_000;
/* Uns 17 caracteres por segundo, ritmo de leitura confortável de um texto curto. */
const MS_POR_CARACTERE = 60;

/** Quanto um aviso de sucesso fica na tela: o tempo de lê-lo, com piso e teto. */
export function duracaoDoAviso(mensagem: string): number {
  return Math.min(DURACAO_MAXIMA_MS, DURACAO_MINIMA_MS + mensagem.length * MS_POR_CARACTERE);
}
