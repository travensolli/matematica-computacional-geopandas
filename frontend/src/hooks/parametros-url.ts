import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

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
 * sai da tela, como o usuário espera. A âncora (#produto) e o estado da navegação ficam: o
 * `setSearchParams` do React Router navega para "?…" e apagaria os dois, e com eles a rolagem
 * até o conceito vindo da Teoria e a ferramenta pedida por um link.
 */
export function useParametrosUrl() {
  const [parametros] = useSearchParams();
  const { pathname, search, hash, state } = useLocation();
  const navegar = useNavigate();
  const mudar = useCallback(
    (mudancas: MudancaParametros) => {
      const novos = new URLSearchParams(search);
      for (const [chave, valor] of Object.entries(mudancas)) {
        if (valor === null) novos.delete(chave);
        else if (valor !== undefined) novos.set(chave, String(valor));
      }
      const busca = novos.toString();
      void navegar(
        { pathname, search: busca ? `?${busca}` : '', hash },
        { replace: true, state: state as unknown },
      );
    },
    [navegar, pathname, search, hash, state],
  );
  return [parametros, mudar] as const;
}
