import L, { type TileErrorEvent, type TileLayer as CamadaDeBlocos } from 'leaflet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TileLayer, useMap } from 'react-leaflet';
import { useAvisar } from '../componentes/avisos-contexto';
import { type Tema, useTema } from '../hooks/tema';
import {
  CONTAGEM_ZERADA,
  type ContagemDeBlocos,
  PRAZO_SEM_BLOCOS_MS,
  servidorFora,
} from './falha-de-blocos';
import { escolherFundo, type IdFundo, useFundoDoMapa, ZOOM_MAXIMO } from './fundos';

type Falha = 'servidor' | 'sem-conexao';

/** O bloco cruza a vista atual? Um bloco fora dela que falha não diz nada sobre o mapa à vista. */
function naVista(mapa: L.Map, camada: CamadaDeBlocos, evento: TileErrorEvent): boolean {
  const tamanho = camada.getTileSize();
  const { coords } = evento;
  const noroeste = mapa.unproject(coords.scaleBy(tamanho), coords.z);
  const sudeste = mapa.unproject(coords.add([1, 1]).scaleBy(tamanho), coords.z);
  return L.latLngBounds(noroeste, sudeste).intersects(mapa.getBounds());
}

/**
 * O mapa base escolhido na legenda, o mesmo nas duas telas. Marca o contêiner com o fundo e o
 * tom dele (data-fundo e data-fundo-tom), que escolhem o filtro dos blocos e as cores do mapa.
 * Se a Topográfica não responde, o mapa volta para a Carta e avisa; se outro fundo falha, uma
 * faixa diz que as áreas continuam visíveis e oferece tentar de novo. A carta impressa fixa o
 * tema claro: o papel é claro em qualquer tema da interface.
 */
export function FundoDoMapa({ temaFixo }: { temaFixo?: Tema } = {}) {
  const mapa = useMap();
  const [fundo] = useFundoDoMapa();
  const { tema: temaDaInterface } = useTema();
  const tema = temaFixo ?? temaDaInterface;
  const avisar = useAvisar();
  const camada = useRef<CamadaDeBlocos | null>(null);
  const contagem = useRef<ContagemDeBlocos>(CONTAGEM_ZERADA);
  const prazo = useRef<number | undefined>(undefined);
  /* A falha vale para o fundo em que aconteceu: trocar de fundo a esconde sem apagar o estado. */
  const [registro, setRegistro] = useState<{ fundo: IdFundo; falha: Falha } | null>(null);
  const falha = registro?.fundo === fundo.id ? registro.falha : null;
  const setFalha = useCallback(
    (nova: Falha | null) => setRegistro(nova ? { fundo: fundo.id, falha: nova } : null),
    [fundo.id],
  );
  const faixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conteiner = mapa.getContainer();
    conteiner.dataset.fundo = fundo.id;
    conteiner.dataset.fundoTom = fundo.tom[tema];
  }, [mapa, fundo, tema]);

  // O prazo é do fundo anterior; a contagem recomeça no evento loading da camada nova.
  useEffect(() => () => window.clearTimeout(prazo.current), [fundo.id]);

  useEffect(() => {
    if (faixa.current) L.DomEvent.disableClickPropagation(faixa.current);
  }, [falha]);

  const eventos = useMemo(() => {
    function desistir() {
      window.clearTimeout(prazo.current);
      if (fundo.id === 'topografica') {
        escolherFundo('carta', { guardar: false });
        avisar('A carta topográfica não respondeu. O mapa voltou para a Carta.', 'erro');
      } else {
        setFalha('servidor');
      }
    }
    return {
      loading() {
        contagem.current = CONTAGEM_ZERADA;
        window.clearTimeout(prazo.current);
        prazo.current = window.setTimeout(() => {
          if (contagem.current.carregados === 0) desistir();
        }, PRAZO_SEM_BLOCOS_MS);
      },
      load() {
        window.clearTimeout(prazo.current);
      },
      tileload() {
        contagem.current = { ...contagem.current, carregados: contagem.current.carregados + 1 };
        setFalha(null);
      },
      tileerror(evento: TileErrorEvent) {
        if (!navigator.onLine) {
          window.clearTimeout(prazo.current);
          setFalha('sem-conexao');
          return;
        }
        if (!camada.current || !naVista(mapa, camada.current, evento)) return;
        contagem.current = { ...contagem.current, erros: contagem.current.erros + 1 };
        if (servidorFora(contagem.current)) desistir();
      },
    };
  }, [fundo.id, mapa, avisar, setFalha]);

  return (
    <>
      <TileLayer
        key={fundo.id}
        ref={camada}
        url={fundo.url}
        attribution={fundo.atribuicao}
        maxNativeZoom={fundo.zoomNativoMaximo}
        maxZoom={ZOOM_MAXIMO}
        className={`fundo-${fundo.id}`}
        eventHandlers={eventos}
      />
      {falha ? (
        <div ref={faixa} role="status" className="faixa-do-mapa">
          <p>
            {falha === 'sem-conexao'
              ? 'Sem conexão: o mapa base não carrega.'
              : `O mapa base (${fundo.nome}) não carregou.`}{' '}
            As áreas e os locais continuam visíveis.
          </p>
          <button
            type="button"
            onClick={() => {
              setFalha(null);
              camada.current?.redraw();
            }}
          >
            Tentar de novo
          </button>
        </div>
      ) : null}
    </>
  );
}
