import { Crosshair, LocateFixed } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Botao } from '../componentes/Botao';
import { CamposCoordenada } from './CamposCoordenada';
import {
  type ErroCoordenada,
  ehErro,
  lerPosicao,
  paraCampo,
  type TextoCoordenada,
} from './texto-coordenada';

export interface ConsultaPorCoordenadaProps {
  aoConsultar: (lat: number, lng: number) => void;
  /** Coordenadas do centro do mapa, para quem não usa o mouse. */
  centroDoMapa: () => { lat: number; lng: number } | null;
}

/** Consulta sem clicar no mapa: digitando as coordenadas ou usando o centro do mapa. */
export function ConsultaPorCoordenada({ aoConsultar, centroDoMapa }: ConsultaPorCoordenadaProps) {
  const [texto, setTexto] = useState<TextoCoordenada>({ lat: '', lng: '' });
  const [erro, setErro] = useState<ErroCoordenada | null>(null);

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const lida = lerPosicao(texto);
    if (ehErro(lida)) return setErro(lida);
    setErro(null);
    aoConsultar(lida.lat, lida.lng);
  }

  function usarCentro() {
    const centro = centroDoMapa();
    if (!centro) return;
    setTexto({ lat: paraCampo(centro.lat), lng: paraCampo(centro.lng) });
    setErro(null);
    aoConsultar(centro.lat, centro.lng);
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-2">
      <CamposCoordenada
        legenda="Coordenadas do ponto"
        legendaOculta
        texto={texto}
        aoMudar={(campo, valor) => setTexto((atual) => ({ ...atual, [campo]: valor }))}
        erro={erro}
      >
        <div className="flex flex-wrap gap-2">
          <Botao type="submit" tamanho="pequeno" icone={Crosshair}>
            Consultar ponto
          </Botao>
          <Botao variante="neutra" tamanho="pequeno" icone={LocateFixed} onClick={usarCentro}>
            Usar o centro do mapa
          </Botao>
        </div>
      </CamposCoordenada>
    </form>
  );
}
