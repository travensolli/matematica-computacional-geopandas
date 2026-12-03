import { useEffect, useReducer } from 'react';
import { estadoInicial, reduzirMapa } from './estado';
import {
  armazenamentoDaSessao,
  guardarRascunho,
  lerRascunho,
  rascunhoDoEstado,
  textoDoRascunho,
} from './rascunho-guardado';

/**
 * O estado da tela Mapa, com o rascunho guardado na sessão a cada mudança. Enquanto a oferta de
 * continuar um rascunho anterior espera resposta, nada é gravado por cima dele.
 */
export function useEstadoDoMapa() {
  const [estado, despachar] = useReducer(reduzirMapa, null, () =>
    estadoInicial(lerRascunho(armazenamentoDaSessao())),
  );
  const pendente = estado.oferta !== null;
  const texto = textoDoRascunho(rascunhoDoEstado(estado));
  useEffect(() => {
    if (!pendente) guardarRascunho(armazenamentoDaSessao(), texto);
  }, [pendente, texto]);
  return [estado, despachar] as const;
}
