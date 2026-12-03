import type L from 'leaflet';
import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import { ControleReact } from './ControleReact';
import { formatarPar } from './formato-coordenadas';

const COM_MOUSE = '(hover: hover) and (pointer: fine)';

/**
 * Leitura de coordenadas (3.6.3): do cursor, com mouse; do centro do mapa, no toque, com uma mira
 * pequena marcando o centro. Em graus decimais, no formato dos campos de consulta, ou em graus,
 * minutos e segundos. O texto muda a cada quadro sem passar pelo estado do React; não é região
 * viva, para o leitor de tela não ler cada movimento.
 */
export function Coordenadas() {
  const mapa = useMap();
  const texto = useRef<HTMLSpanElement>(null);
  const atual = useRef(mapa.getCenter());
  const [gms, setGms] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [comMouse, setComMouse] = useState(() => matchMedia(COM_MOUSE).matches);
  const gmsAgora = useRef(gms);

  useEffect(() => {
    const consulta = matchMedia(COM_MOUSE);
    const mudar = () => setComMouse(consulta.matches);
    consulta.addEventListener('change', mudar);
    return () => consulta.removeEventListener('change', mudar);
  }, []);

  useEffect(() => {
    gmsAgora.current = gms;
    let quadro = 0;
    const escrever = () => {
      quadro = 0;
      const { lat, lng } = atual.current;
      if (texto.current) texto.current.textContent = formatarPar(lat, lng, gmsAgora.current);
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(escrever);
    };
    const doCentro = () => {
      atual.current = mapa.getCenter();
      pedir();
    };
    const doCursor = (evento: L.LeafletMouseEvent) => {
      atual.current = evento.latlng;
      pedir();
    };
    escrever();
    mapa.on('move', doCentro);
    if (comMouse) {
      mapa.on('mousemove', doCursor);
      mapa.on('mouseout', doCentro);
    }
    return () => {
      cancelAnimationFrame(quadro);
      mapa.off('move', doCentro);
      mapa.off('mousemove', doCursor);
      mapa.off('mouseout', doCentro);
    };
  }, [mapa, gms, comMouse]);

  useEffect(() => {
    const conteiner = mapa.getContainer();
    conteiner.classList.toggle('com-mira-central', !comMouse);
    return () => conteiner.classList.remove('com-mira-central');
  }, [mapa, comMouse]);

  useEffect(() => {
    if (!copiado) return;
    const espera = window.setTimeout(() => setCopiado(false), 2000);
    return () => window.clearTimeout(espera);
  }, [copiado]);

  async function copiar() {
    const { lat, lng } = atual.current;
    try {
      await navigator.clipboard.writeText(formatarPar(lat, lng, gms));
      setCopiado(true);
    } catch {
      /* sem permissão para a área de transferência: o texto continua à vista para copiar à mão */
    }
  }

  return (
    <ControleReact posicao="bottomleft" classe="controle-coordenadas">
      <div className="coordenadas">
        <span className="sr-only">{comMouse ? 'Posição do cursor' : 'Centro do mapa'}:</span>
        <span ref={texto} className="coordenadas-valor" />
        <abbr
          className="coordenadas-datum"
          title="Sistema de Referência Geocêntrico para as Américas, 2000"
        >
          SIRGAS 2000
        </abbr>
        <button
          type="button"
          className="coordenadas-botao"
          aria-pressed={gms}
          aria-label="GMS (graus, minutos e segundos)"
          title="Graus, minutos e segundos"
          onClick={() => setGms((valor) => !valor)}
        >
          GMS
        </button>
        <button
          type="button"
          className="coordenadas-botao"
          aria-label={copiado ? 'Coordenadas copiadas' : 'Copiar as coordenadas'}
          title={copiado ? 'Coordenadas copiadas' : 'Copiar as coordenadas'}
          onClick={() => void copiar()}
        >
          {copiado ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Copy aria-hidden="true" className="size-4" />
          )}
        </button>
        <span role="status" className="sr-only">
          {copiado ? 'Coordenadas copiadas.' : ''}
        </span>
      </div>
    </ControleReact>
  );
}
