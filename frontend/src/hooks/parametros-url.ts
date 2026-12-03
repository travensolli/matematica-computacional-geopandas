import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/** Id de registro lido da URL, ou null se não for um inteiro positivo. */
export function lerId(valor: string | null): number | null {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/** Valor novo de cada parâmetro: `null` apaga e `undefined` deixa como está. */
export type MudancaParametros = Record<string, string | number | null | undefined>;

/**
 * Parâmetros da URL como estado da tela. Cada mudança se mescla aos parâmetros que já existem e
 * substitui a entrada do histórico: consultar dez pontos não cria dez passos para o Voltar, que
 * sai da tela, como o usuário espera.
 */
export function useParametrosUrl() {
  const [parametros, setParametros] = useSearchParams();
  const mudar = useCallback(
    (mudancas: MudancaParametros) => {
      setParametros(
        (atuais) => {
          const novos = new URLSearchParams(atuais);
          for (const [chave, valor] of Object.entries(mudancas)) {
            if (valor === null) novos.delete(chave);
            else if (valor !== undefined) novos.set(chave, String(valor));
          }
          return novos;
        },
        { replace: true },
      );
    },
    [setParametros],
  );
  return [parametros, mudar] as const;
}
