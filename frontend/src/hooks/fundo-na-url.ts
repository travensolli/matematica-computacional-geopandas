import { useEffect, useRef } from 'react';
import { escolherFundo, FUNDO_PADRAO, FUNDOS, type IdFundo, useFundoDoMapa } from '../mapa/fundos';
import { useParametrosUrl } from './parametros-url';

function idValido(valor: string | null): valor is IdFundo {
  return FUNDOS.some((fundo) => fundo.id === valor);
}

/**
 * O mapa base na URL (`fundo=satelite`), além de lembrado entre as telas: um link copiado abre o
 * mesmo fundo. Ao abrir, o fundo do endereço vence o lembrado; depois, cada troca vai para o
 * endereço. O padrão (Carta) não aparece na URL.
 */
export function useFundoNaUrl() {
  const [parametros, mudarParametros] = useParametrosUrl();
  const [fundo] = useFundoDoMapa();
  /* O fundo pedido pelo endereço, até ele valer: enquanto isso, a URL não é reescrita com o
     fundo lembrado, que o apagaria. */
  const pedido = useRef(parametros.get('fundo'));

  useEffect(() => {
    const doEndereco = pedido.current;
    if (doEndereco !== null) {
      if (idValido(doEndereco) && doEndereco !== fundo.id) {
        escolherFundo(doEndereco);
        return;
      }
      pedido.current = null;
    }
    const desejado = fundo.id === FUNDO_PADRAO.id ? null : fundo.id;
    if (parametros.get('fundo') !== desejado) mudarParametros({ fundo: desejado });
  }, [fundo.id, parametros, mudarParametros]);
}
