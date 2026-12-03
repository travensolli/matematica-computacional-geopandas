import type { Map as MapaLeaflet } from 'leaflet';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router';
import {
  useAreas,
  useConsultaPonto,
  useEstabelecimentos,
  useMunicipio,
  useSobreposicoes,
} from '../api/consultas';
import type { FeatureArea } from '../api/esquemas';
import { ImprimirCarta } from '../carta/ImprimirCarta';
import { LimiteDeErro } from '../componentes/LimiteDeErro';
import { Amostra } from '../componentes/MarcaClasse';
import { aparencia } from '../dominio/classes';
import { useFocoPendente } from '../hooks/foco';
import { useFundoNaUrl } from '../hooks/fundo-na-url';
import { useSelecaoNoMapa } from '../hooks/selecao-no-mapa';
import { useTituloPagina } from '../hooks/titulo-pagina';
import { PainelComMapa } from '../layout/PainelComMapa';
import { usePainelComMapa } from '../layout/painel-com-mapa';
import { anelDoPoligono, type Posicao } from '../mapa/anel';
import { limitesDasGeometrias, useControleMapa } from '../mapa/controle';
import {
  DesenhoArea,
  EdicaoPoligono,
  MarcadorNovo,
  MiraDoCentro,
  VerticeAtual,
} from '../mapa/Desenho';
import { type Modo, modoAtivo, rascunhoLocalAtivo, reduzirMapa } from '../mapa/estado';
import { useEstadoDoMapa } from '../mapa/estado-do-mapa';
import { LegendaZoneamento } from '../mapa/LegendaZoneamento';
import { MapaZoneamento } from '../mapa/MapaZoneamento';
import { PainelMapa } from '../painel/PainelMapa';
import { formatarCoordenada } from '../utilitarios/formatar';

const SEM_DESTAQUE: readonly number[] = [];
const FOCO_NOME_DA_AREA = '[data-campo="nome-da-area"]';

/** A ferramenta pedida no estado da navegação: `<Link to="/mapa" state={{ modo: 'area' }}>`. */
function modoPedido(estado: unknown): Modo | undefined {
  const modo = (estado as { modo?: unknown } | null)?.modo;
  return modo === 'area' || modo === 'estabelecimento' ? modo : undefined;
}

/** Os vértices das áreas cadastradas, onde o desenho de uma área nova encaixa. */
function verticesDasAreas(areas: readonly FeatureArea[] | undefined): Posicao[] {
  return (areas ?? []).flatMap((area) => anelDoPoligono(area.geometry)?.anel ?? []);
}

/**
 * A tela Mapa só compõe: o estado mora no redutor (mapa/estado.ts), o painel em PainelMapa e o
 * mapa em MapaZoneamento, com as camadas da ferramenta em uso. Os comandos ao mapa passam por
 * mapa/controle.ts.
 */
export default function PaginaMapa() {
  useTituloPagina('Mapa');
  useFundoNaUrl();
  const { state: estadoDaNavegacao } = useLocation();
  const [estado, despachar] = useEstadoDoMapa(modoPedido(estadoDaNavegacao));
  const { controle, ligar } = useControleMapa();
  const painel = usePainelComMapa();
  const { ponto, selecionada, consultar } = useSelecaoNoMapa();

  const areas = useAreas();
  const estabelecimentos = useEstabelecimentos();
  const sobreposicoes = useSobreposicoes();
  const municipio = useMunicipio();
  const consulta = useConsultaPonto(ponto);
  const { mostrarMapa } = painel;
  const pedirFoco = useFocoPendente();

  const modo = modoAtivo(estado);
  const consultando = modo === 'consultar';
  const listaAreas = areas.data?.features;
  const encaixes = useMemo(() => verticesDasAreas(listaAreas), [listaAreas]);

  /* A primeira vista enquadra a área escolhida na URL ou, sem ela, todas as áreas. Com um ponto
     consultado na URL, o mapa já nasce centrado nele. */
  const enquadrou = useRef(false);
  const enquadrarInicio = useCallback(
    (lista: FeatureArea[] | undefined) => {
      if (enquadrou.current || !lista?.length || ponto || !controle.centro()) return;
      const escolhida = lista.find((a) => a.properties.id === selecionada);
      if (escolhida) {
        controle.enquadrar(limitesDasGeometrias([escolhida.geometry]), {
          margem: 40,
          maxZoom: 17,
        });
      } else {
        controle.enquadrar(limitesDasGeometrias(lista.map((a) => a.geometry)));
      }
      enquadrou.current = true;
    },
    [controle, ponto, selecionada],
  );
  useEffect(() => {
    enquadrarInicio(listaAreas);
  }, [enquadrarInicio, listaAreas]);

  const aoCriar = useCallback(
    (instancia: MapaLeaflet) => {
      ligar(instancia);
      if (ponto) controle.irPara(ponto, 15);
      enquadrarInicio(listaAreas);
    },
    [controle, enquadrarInicio, ligar, listaAreas, ponto],
  );

  /** O vértice marcado no mapa. O Enter que fecha o polígono leva o foco ao nome da área, o
      próximo passo de quem desenha pelo teclado (4.3.2); no mapa, Enter já não faria nada. */
  function marcarVertice(pontoMarcado: Posicao, origem: 'clique' | 'teclado') {
    const acao = { tipo: 'marcar-vertice', ponto: pontoMarcado } as const;
    const fecha =
      origem === 'teclado' && !estado.area.fechado && reduzirMapa(estado, acao).area.fechado;
    despachar(acao);
    if (fecha) pedirFoco(FOCO_NOME_DA_AREA);
  }

  const aoClicarMapa =
    modo === 'area' || modo === 'redesenho'
      ? undefined
      : modo === 'consultar'
        ? (lat: number, lng: number) => {
            consultar(lat, lng);
            controle.irPara({ lat, lng });
            mostrarMapa();
          }
        : (lat: number, lng: number) =>
            despachar({ tipo: 'posicionar-local', posicao: { lat, lng } });

  /* Memorizada: uma lista nova a cada renderização faria o mapa reaplicar o estilo de todas as
     áreas a cada tecla digitada no painel. */
  const areasDaConsulta = consulta.data?.areas;
  const destacadas = useMemo(
    () =>
      consultando && areasDaConsulta
        ? areasDaConsulta.map((a) => a.id)
        : selecionada !== null
          ? [selecionada]
          : SEM_DESTAQUE,
    [consultando, areasDaConsulta, selecionada],
  );

  /* O resumo da consulta para o leitor de tela. Com o ponto no texto, duas consultas seguidas de
     mesmo resultado também são anunciadas. */
  const anuncio =
    consultando && consulta.data
      ? `Ponto ${formatarCoordenada(consulta.data.ponto.lat)}; ${formatarCoordenada(consulta.data.ponto.lng)}: ${consulta.data.resumo}`
      : '';

  /* Com a folha recolhida, a barra ainda diz o resultado da consulta. */
  const resumo =
    consultando && ponto && consulta.data ? (
      <>
        <Amostra aparencia={aparencia(consulta.data.classes)} tamanho={20} />
        <span className="line-clamp-2">{consulta.data.resumo.replace(/.$/, '')}</span>
      </>
    ) : null;

  const { redesenho, ferramenta } = estado;
  const local = rascunhoLocalAtivo(estado);
  const verticeAtual = redesenho?.vertices[redesenho.atual];

  return (
    <PainelComMapa
      controle={painel}
      rotulo="Painel do mapa"
      resumo={resumo}
      anuncio={anuncio}
      mapa={
        <LimiteDeErro titulo="O mapa não abriu." className="absolute inset-0 z-(--z-sobre-o-mapa)">
          <MapaZoneamento
            rotulo="Mapa de Jacareí com as áreas e os locais cadastrados"
            areas={listaAreas}
            versaoAreas={areas.dataUpdatedAt}
            estabelecimentos={estabelecimentos.data?.features}
            versaoEstabelecimentos={estabelecimentos.dataUpdatedAt}
            sobreposicoes={sobreposicoes.data}
            versaoSobreposicoes={sobreposicoes.dataUpdatedAt}
            municipio={municipio.data}
            camadas={estado.camadas}
            destacadas={destacadas}
            selecionada={selecionada}
            legenda={
              <LegendaZoneamento
                camadas={estado.camadas}
                aoMudar={(camadas) => despachar({ tipo: 'mudar-camadas', camadas })}
                rodape={<ImprimirCarta />}
              />
            }
            pontoConsulta={consultando ? ponto : null}
            aoClicar={aoClicarMapa}
            aoClicarEstabelecimento={
              consultando ? (id) => despachar({ tipo: 'destacar-local', id }) : undefined
            }
            estabelecimentoDestacado={estado.localDestacado}
            cursorDeMira={modo !== 'redesenho'}
            aoCriar={aoCriar}
          >
            {modo === 'consultar' ? null : <MiraDoCentro />}
            {modo === 'area' ? (
              <DesenhoArea
                vertices={estado.area.vertices}
                fechado={estado.area.fechado}
                encaixes={encaixes}
                aoMarcar={marcarVertice}
                aoDesfazer={() => despachar({ tipo: 'desfazer-vertice' })}
                aoRecomecar={() => despachar({ tipo: 'pedir-recomecar' })}
              />
            ) : null}
            {ferramenta.tipo === 'redesenho' && redesenho ? (
              <>
                <EdicaoPoligono
                  key={ferramenta.area.properties.id}
                  vertices={redesenho.vertices}
                  furos={redesenho.furos}
                  aoMudar={(vertices) => despachar({ tipo: 'forma-arrastada', vertices })}
                />
                {verticeAtual ? <VerticeAtual posicao={verticeAtual} /> : null}
              </>
            ) : null}
            {(modo === 'estabelecimento' || modo === 'edicao') && local.posicao ? (
              <MarcadorNovo
                posicao={local.posicao}
                tipo={local.tipo}
                aoMover={(posicao) => despachar({ tipo: 'posicionar-local', posicao })}
              />
            ) : null}
          </MapaZoneamento>
        </LimiteDeErro>
      }
    >
      <PainelMapa estado={estado} despachar={despachar} controle={controle} painel={painel} />
    </PainelComMapa>
  );
}
