import L from 'leaflet';
import { LoaderCircle, Locate } from 'lucide-react';
import { useState } from 'react';
import { Circle, CircleMarker, useMap } from 'react-leaflet';
import type { GeometriaArea } from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { pontoNaGeometria } from './anel';
import { movimentoReduzido } from './controle';
import { ControleReact } from './ControleReact';
import { centrar } from './enquadramento';
import {
  avisoDaLocalizacao,
  ErroDeLocalizacao,
  type Localizacao,
  localizar,
  MENSAGEM_DA_FALHA,
} from './localizacao';

/** Zoom de rua, para a pessoa se reconhecer no mapa. */
const ZOOM_DE_RUA = 16;
/** Acima disso, o círculo de precisão cobriria a cidade e não diria nada. */
const PRECISAO_MAXIMA_DESENHADA = 2000;

export interface OndeEstouProps {
  /** O contorno do município, para avisar quem está fora de Jacareí. O retângulo que o envolve
      não serve: pega pedaços dos vizinhos. */
  municipio?: GeometriaArea | null;
}

/**
 * Botão "Mostrar onde estou", abaixo do enquadrar: leva o mapa até a posição do aparelho e a
 * marca, com o círculo de precisão. A recusa da permissão e as outras falhas viram um aviso.
 */
export function OndeEstou({ municipio }: OndeEstouProps) {
  const mapa = useMap();
  const avisar = useAvisar();
  const [buscando, setBuscando] = useState(false);
  const [posicao, setPosicao] = useState<Localizacao | null>(null);

  async function mostrar() {
    if (buscando) return;
    setBuscando(true);
    try {
      const achada = await localizar();
      setPosicao(achada);
      const ponto = L.latLng(achada.lat, achada.lng);
      centrar(mapa, ponto, Math.max(mapa.getZoom(), ZOOM_DE_RUA), {
        animate: !movimentoReduzido(),
      });
      // Sem o contorno (ainda carregando ou indisponível), não acusa ninguém de estar fora.
      const dentro = municipio ? pontoNaGeometria(municipio, achada) : true;
      avisar(avisoDaLocalizacao(achada, dentro));
    } catch (erro) {
      avisar(
        erro instanceof ErroDeLocalizacao ? erro.message : MENSAGEM_DA_FALHA.indisponivel,
        'erro',
      );
    } finally {
      setBuscando(false);
    }
  }

  return (
    <>
      <ControleReact posicao="topleft" classe="leaflet-bar controle-onde-estou">
        <button
          type="button"
          aria-label="Mostrar onde estou"
          title="Mostrar onde estou"
          aria-busy={buscando || undefined}
          onClick={() => void mostrar()}
        >
          {buscando ? (
            <LoaderCircle aria-hidden="true" className="size-4.5 animate-spin" />
          ) : (
            <Locate aria-hidden="true" className="size-4.5" />
          )}
        </button>
      </ControleReact>
      {posicao ? (
        <>
          {posicao.precisao <= PRECISAO_MAXIMA_DESENHADA ? (
            <Circle
              center={[posicao.lat, posicao.lng]}
              radius={posicao.precisao}
              pane="destaque"
              interactive={false}
              pathOptions={{ className: 'onde-estou-precisao' }}
            />
          ) : null}
          <CircleMarker
            center={[posicao.lat, posicao.lng]}
            radius={7}
            pane="letras"
            interactive={false}
            pathOptions={{ className: 'onde-estou-ponto' }}
          />
        </>
      ) : null}
    </>
  );
}
