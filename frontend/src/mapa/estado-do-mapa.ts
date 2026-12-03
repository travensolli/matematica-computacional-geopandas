import { useEffect, useReducer } from 'react';
import { estadoInicial, type Modo, reduzirMapa } from './estado';
import {
  armazenamentoDaSessao,
  guardarRascunho,
  lerRascunho,
  rascunhoParaGuardar,
  textoDoRascunho,
} from './rascunho-guardado';

/**
 * O estado da tela Mapa, com o rascunho guardado na sessão a cada mudança. Enquanto a oferta de
 * continuar um rascunho anterior espera resposta, o que se grava é o trabalho desta visita somado
 * à oferta (rascunhoParaGuardar): recarregar sem responder não perde nenhum dos dois.
 * `modoInicial` é a ferramenta pedida por quem trouxe a pessoa até aqui ("Desenhar uma área no
 * mapa", em Operações).
 */
export function useEstadoDoMapa(modoInicial?: Modo) {
  const [estado, despachar] = useReducer(reduzirMapa, null, () => {
    const inicial = estadoInicial(lerRascunho(armazenamentoDaSessao()));
    return modoInicial ? reduzirMapa(inicial, { tipo: 'trocar-modo', modo: modoInicial }) : inicial;
  });
  const texto = textoDoRascunho(rascunhoParaGuardar(estado));
  useEffect(() => {
    guardarRascunho(armazenamentoDaSessao(), texto);
  }, [texto]);
  return [estado, despachar] as const;
}
