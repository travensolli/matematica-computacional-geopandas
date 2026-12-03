import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import L, { type PathOptions } from 'leaflet';
import { useEffect, useRef } from 'react';
import { CircleMarker, Marker, Polygon, Polyline, useMap } from 'react-leaflet';
import type { Poligono, TipoEstabelecimento } from '../api/esquemas';
import { anelDoPoligono, maisProximo, paraPoligono, type Posicao } from './anel';
import { htmlMarcador, TAMANHO_MARCADOR } from './estilos';

const ESTILO_DESENHO: PathOptions = {
  color: 'var(--mapa-tinta)',
  weight: 2.5,
  fillColor: 'var(--mapa-tinta)',
  fillOpacity: 0.08,
  interactive: false,
};

const ESTILO_VERTICE: PathOptions = {
  color: 'var(--mapa-tinta)',
  weight: 2,
  fillColor: 'var(--mapa-halo)',
  fillOpacity: 1,
  interactive: false,
};

/** Distância, em pixels, em que o clique encaixa num vértice: o primeiro (fecha) ou o de outra
    área (as divisas ficam coladas, sem fresta nem sobreposição de um fio). */
const RAIO_ENCAIXE = 14;

/** Guarda a versão mais recente de um valor sem recriar os efeitos que o usam. */
function useUltima<T>(valor: T) {
  const ref = useRef(valor);
  useEffect(() => {
    ref.current = valor;
  });
  return ref;
}

const latLng = (p: Posicao): L.LatLngTuple => [p.lat, p.lng];

export interface DesenhoAreaProps {
  vertices: readonly Posicao[];
  fechado: boolean;
  /** Vértices das áreas cadastradas, onde o clique encaixa. */
  encaixes: readonly Posicao[];
  /** `origem` diz se veio do clique ou do Enter no mapa: fechado pelo teclado, o foco segue para
      o nome da área (4.3.2); fechado pelo clique, fica onde quem usa o mouse o deixou. */
  aoMarcar: (ponto: Posicao, origem: 'clique' | 'teclado') => void;
  aoDesfazer: () => void;
  aoRecomecar: () => void;
}

/**
 * Desenho de uma área nova, sem o Geoman: os vértices vivem no estado da página (mapa/estado.ts) e
 * este componente só traduz o mapa em pedidos. O clique marca um vértice; perto do primeiro, fecha;
 * perto de um vértice de outra área, encaixa nele. Com o foco no mapa, Enter marca o vértice no
 * centro (onde fica a mira), Backspace desfaz e Esc pede para recomeçar. Se o vértice faria o
 * contorno cruzar a si mesmo, o redutor o recusa e o painel diz por quê.
 */
export function DesenhoArea({
  vertices,
  fechado,
  encaixes,
  aoMarcar,
  aoDesfazer,
  aoRecomecar,
}: DesenhoAreaProps) {
  const mapa = useMap();
  const atual = useUltima({ vertices, fechado, encaixes, aoMarcar, aoDesfazer, aoRecomecar });
  const guia = useRef<L.Polyline | null>(null);

  useEffect(() => {
    const conteiner = mapa.getContainer();
    const linhaGuia = L.polyline([], { ...ESTILO_DESENHO, dashArray: '4 6' }).addTo(mapa);
    guia.current = linhaGuia;

    /** O ponto pedido, encaixado no primeiro vértice ou num vértice vizinho, se estiver perto. */
    const resolver = (latlng: L.LatLng): Posicao => {
      const { vertices: marcados, encaixes: vizinhos } = atual.current;
      const alvo = mapa.latLngToContainerPoint(latlng);
      const primeiro = marcados[0];
      const candidatos = [...(primeiro && marcados.length >= 3 ? [primeiro] : []), ...vizinhos];
      const indice = maisProximo(
        alvo,
        candidatos.map((c) => mapa.latLngToContainerPoint(latLng(c))),
        RAIO_ENCAIXE,
      );
      return indice === null ? { lat: latlng.lat, lng: latlng.lng } : candidatos[indice]!;
    };
    const aoClicar = (evento: L.LeafletMouseEvent) => {
      if (atual.current.fechado) return;
      atual.current.aoMarcar(resolver(evento.latlng), 'clique');
    };
    const aoMover = (evento: L.LeafletMouseEvent) => {
      const { vertices: marcados, fechado: pronto } = atual.current;
      const ultimo = marcados.at(-1);
      linhaGuia.setLatLngs(ultimo && !pronto ? [latLng(ultimo), evento.latlng] : []);
    };
    const aoSair = () => linhaGuia.setLatLngs([]);
    const aoTeclar = (evento: KeyboardEvent) => {
      // A tecla dada num controle do mapa (a legenda, por exemplo) é dele, não do desenho.
      if (evento.target !== conteiner) return;
      if (evento.key === 'Enter') {
        if (!atual.current.fechado) atual.current.aoMarcar(resolver(mapa.getCenter()), 'teclado');
      } else if (evento.key === 'Backspace') {
        atual.current.aoDesfazer();
      } else if (evento.key === 'Escape') {
        atual.current.aoRecomecar();
      } else {
        return;
      }
      evento.preventDefault();
    };

    /* O duplo clique, que marcaria dois vértices no mesmo lugar, não aproxima o mapa enquanto se
       desenha: o segundo clique igual é ignorado pelo redutor. */
    mapa.doubleClickZoom.disable();
    mapa.on('click', aoClicar);
    mapa.on('mousemove', aoMover);
    mapa.on('mouseout', aoSair);
    /* Só o que é teclado no próprio mapa vale para o desenho. Ouvido no documento inteiro, o Esc
       apagaria os vértices de quem está com o foco no painel. O Leaflet foca o contêiner a cada
       clique: quem desenha com o mouse também tem o Esc. */
    conteiner.addEventListener('keydown', aoTeclar);
    return () => {
      conteiner.removeEventListener('keydown', aoTeclar);
      mapa.off('click', aoClicar);
      mapa.off('mousemove', aoMover);
      mapa.off('mouseout', aoSair);
      mapa.doubleClickZoom.enable();
      linhaGuia.remove();
      guia.current = null;
    };
  }, [mapa, atual]);

  // Um vértice novo, desfeito ou recomeçado: a guia volta a sair do último, no próximo movimento.
  useEffect(() => {
    guia.current?.setLatLngs([]);
  }, [vertices.length, fechado]);

  const pontos = vertices.map(latLng);
  return (
    <>
      {fechado ? (
        <Polygon positions={pontos} pathOptions={ESTILO_DESENHO} />
      ) : pontos.length > 1 ? (
        <Polyline positions={pontos} pathOptions={ESTILO_DESENHO} />
      ) : null}
      {vertices.map((v, i) => (
        <CircleMarker
          key={`${i}-${v.lat}-${v.lng}`}
          center={latLng(v)}
          radius={i === 0 && !fechado && vertices.length >= 3 ? 7 : 4.5}
          pathOptions={ESTILO_VERTICE}
          className={i === 0 ? 'vertice-desenho vertice-primeiro' : 'vertice-desenho'}
        />
      ))}
    </>
  );
}

/** Some com as alças do Geoman da ordem do Tab: o caminho de teclado é o navegador de vértices. */
function tirarDoTab(elemento: Node) {
  if (!(elemento instanceof HTMLElement) || !elemento.classList.contains('marker-icon')) return;
  elemento.tabIndex = -1;
  elemento.setAttribute('aria-hidden', 'true');
  elemento.removeAttribute('role');
}

export interface EdicaoPoligonoProps {
  vertices: readonly Posicao[];
  furos: Poligono['coordinates'];
  aoMudar: (vertices: Posicao[]) => void;
}

/**
 * Redesenho de uma área existente com o mouse: os vértices viram alças do Geoman que podem ser
 * arrastadas. O contorno mora no estado da página, que também muda pelo navegador de vértices:
 * a camada acompanha o estado, e o arraste volta para ele.
 */
export function EdicaoPoligono({ vertices, furos, aoMudar }: EdicaoPoligonoProps) {
  const mapa = useMap();
  const mudar = useUltima(aoMudar);
  const camada = useRef<L.Polygon | null>(null);
  /** O contorno que o próprio Geoman acabou de emitir: não precisa voltar para a camada. */
  const emitido = useRef<string | null>(null);
  const inicial = useRef({ vertices, furos });
  const chave = JSON.stringify(vertices);

  useEffect(() => {
    mapa.pm.setLang('pt_br');
    const { vertices: v, furos: f } = inicial.current;
    const poligono = L.geoJSON(paraPoligono(v, f) as GeoJSON.Geometry, {
      style: () => ({ ...ESTILO_DESENHO, interactive: true }),
    }).getLayers()[0] as L.Polygon;
    poligono.addTo(mapa);
    camada.current = poligono;
    emitido.current = JSON.stringify(v);

    /* Cada alça é um L.Marker com tabindex e sem nome: até 162 paradas de Tab na maior área. As
       alças nascem a cada vértice novo e a cada ponto médio, por isso o observador. */
    const painel = mapa.getPane('markerPane');
    const observador = new MutationObserver((mudancas) => {
      for (const m of mudancas) m.addedNodes.forEach(tirarDoTab);
    });
    if (painel) observador.observe(painel, { childList: true });

    poligono.pm.enable({ allowSelfIntersection: false, snappable: true });
    painel?.querySelectorAll('.marker-icon').forEach(tirarDoTab);
    const atualizar = () => {
      const contorno = anelDoPoligono(poligono.toGeoJSON().geometry as Poligono);
      if (!contorno) return;
      emitido.current = JSON.stringify(contorno.anel);
      mudar.current(contorno.anel);
    };
    poligono.on('pm:edit', atualizar);
    return () => {
      observador.disconnect();
      poligono.off('pm:edit', atualizar);
      poligono.pm.disable();
      poligono.remove();
      camada.current = null;
    };
  }, [mapa, mudar]);

  // O contorno mudou por fora (o navegador de vértices): a camada e as alças acompanham.
  useEffect(() => {
    const poligono = camada.current;
    if (!poligono || chave === emitido.current) return;
    emitido.current = chave;
    const atual = JSON.parse(chave) as Posicao[];
    poligono.pm.disable();
    poligono.setLatLngs([
      atual.map(latLng),
      ...furos.map((anel) => anel.map(([lng = 0, lat = 0]) => [lat, lng] as L.LatLngTuple)),
    ]);
    poligono.pm.enable({ allowSelfIntersection: false, snappable: true });
  }, [chave, furos]);

  return null;
}

/** O vértice escolhido no navegador de vértices, em destaque sobre as alças. */
export function VerticeAtual({ posicao }: { posicao: Posicao }) {
  return (
    <CircleMarker
      center={latLng(posicao)}
      radius={11}
      pathOptions={{ ...ESTILO_VERTICE, fillOpacity: 0, weight: 3 }}
      className="vertice-atual"
    />
  );
}

/**
 * A mira no centro do mapa, para quem marca sem mouse: Enter no mapa, "Marcar vértice no centro",
 * "Usar o centro do mapa" e "Mover para o centro" agem onde ela está.
 */
export function MiraDoCentro() {
  const mapa = useMap();
  useEffect(() => {
    const conteiner = mapa.getContainer();
    conteiner.classList.add('com-mira-de-desenho');
    return () => conteiner.classList.remove('com-mira-de-desenho');
  }, [mapa]);
  return null;
}

export interface MarcadorNovoProps {
  posicao: { lat: number; lng: number };
  tipo: TipoEstabelecimento;
  aoMover: (posicao: { lat: number; lng: number }) => void;
}

/** O local sendo cadastrado: maior que os demais e arrastável para o lugar certo. */
export function MarcadorNovo({ posicao, tipo, aoMover }: MarcadorNovoProps) {
  const icone = L.divIcon({
    className: 'icone-local',
    html: htmlMarcador(tipo, { novo: true }),
    iconSize: [TAMANHO_MARCADOR, TAMANHO_MARCADOR],
  });
  return (
    <Marker
      position={[posicao.lat, posicao.lng]}
      icon={icone}
      draggable
      keyboard={false}
      eventHandlers={{
        dragend: (evento) => {
          const { lat, lng } = (evento.target as L.Marker).getLatLng();
          aoMover({ lat, lng });
        },
      }}
    />
  );
}
