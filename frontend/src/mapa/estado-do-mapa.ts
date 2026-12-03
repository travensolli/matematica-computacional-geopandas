import { useEffect, useReducer } from 'react';
import { estadoInicial, type Modo, reduzirMapa } from './estado';
import {
  armazenamentoDaSessao,
  guardarRascunho,
  lerRascunho,
  rascunhoDoEstado,
  textoDoRascunho,
} from './rascunho-guardado';

/**
 * O estado da tela Mapa, com o rascunho guardado na sessão a cada mudança. Enquanto a oferta de
 * continuar um rascunho anterior espera resposta, nada é gravado por cima dele. `modoInicial` é a
 * ferramenta pedida por quem trouxe a pessoa até aqui ("Desenhar uma área no mapa", em Operações).
 */
export function useEstadoDoMapa(modoInicial?: Modo) {
  const [estado, despachar] = useReducer(reduzirMapa, null, () => {
    const inicial = estadoInicial(lerRascunho(armazenamentoDaSessao()));
    return modoInicial ? reduzirMapa(inicial, { tipo: 'trocar-modo', modo: modoInicial }) : inicial;
  });
  const pendente = estado.oferta !== null;
  const texto = textoDoRascunho(rascunhoDoEstado(estado));
  useEffect(() => {
    if (!pendente) guardarRascunho(armazenamentoDaSessao(), texto);
  }, [pendente, texto]);
  return [estado, despachar] as const;
}
