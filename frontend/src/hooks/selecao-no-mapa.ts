import { useCallback, useMemo } from 'react';
import { lerId, useParametrosUrl } from './parametros-url';

/** Casas decimais das coordenadas na URL: cerca de 10 cm, mais que o clique alcança. */
const CASAS_URL = 6;

export interface Ponto {
  lat: number;
  lng: number;
}

function lerPonto(parametros: URLSearchParams): Ponto | null {
  if (!parametros.has('lat') || !parametros.has('lng')) return null;
  const lat = Number(parametros.get('lat'));
  const lng = Number(parametros.get('lng'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

/**
 * O que a tela Mapa guarda na URL: o ponto consultado (`lat` e `lng`) e a área escolhida na lista
 * (`area`). Um endereço copiado abre a mesma consulta e a mesma área; recarregar não perde nenhuma
 * das duas. Consultar um ponto desfaz a escolha da área, como antes.
 */
export function useSelecaoNoMapa() {
  const [parametros, mudarParametros] = useParametrosUrl();
  const ponto = useMemo(() => lerPonto(parametros), [parametros]);
  const selecionada = lerId(parametros.get('area'));

  const consultar = useCallback(
    (lat: number, lng: number) =>
      mudarParametros({ lat: lat.toFixed(CASAS_URL), lng: lng.toFixed(CASAS_URL), area: null }),
    [mudarParametros],
  );
  const limparConsulta = useCallback(
    () => mudarParametros({ lat: null, lng: null }),
    [mudarParametros],
  );
  const selecionar = useCallback(
    (id: number | null) => mudarParametros({ area: id }),
    [mudarParametros],
  );

  return { ponto, selecionada, consultar, limparConsulta, selecionar };
}
