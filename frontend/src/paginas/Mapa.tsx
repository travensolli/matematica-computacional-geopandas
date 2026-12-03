import type { Map as MapaLeaflet } from 'leaflet';
import { ChevronRight, Crosshair, MapPinPlus, Pentagon } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GeoJSON } from 'react-leaflet';
import {
  useAreas,
  useConsultaPonto,
  useEstabelecimentos,
  useMunicipio,
  useSobreposicoes,
} from '../api/consultas';
import type {
  FeatureArea,
  FeatureEstabelecimento,
  Poligono,
  TipoEstabelecimento,
} from '../api/esquemas';
import { ImprimirCarta } from '../carta/ImprimirCarta';
import { EstadoErro, Esqueleto } from '../componentes/Estados';
import { LimiteDeErro } from '../componentes/LimiteDeErro';
import { Amostra } from '../componentes/MarcaClasse';
import { SeletorSegmentado } from '../componentes/SeletorSegmentado';
import { aparencia } from '../dominio/classes';
import { useParametrosUrl } from '../hooks/parametros-url';
import { useTituloPagina } from '../hooks/titulo-pagina';
import { PainelComMapa } from '../layout/PainelComMapa';
import { usePainelComMapa } from '../layout/painel-com-mapa';
import { formatarCoordenada } from '../utilitarios/formatar';
import { DesenhoPoligono, EdicaoPoligono, MarcadorNovo } from '../mapa/Desenho';
import { limitesDasAreas } from '../mapa/geometria';
import { CAMADAS_INICIAIS, type CamadasVisiveis, todosIguais } from '../mapa/camadas';
import { centrar, enquadrar } from '../mapa/enquadramento';
import { LegendaZoneamento } from '../mapa/LegendaZoneamento';
import { MapaZoneamento } from '../mapa/MapaZoneamento';
import { AcoesArea } from '../painel/AcoesArea';
import { ConsultaPorCoordenada } from '../painel/ConsultaPorCoordenada';
import { FormArea } from '../painel/FormArea';
import { FormEstabelecimento } from '../painel/FormEstabelecimento';
import { FormRedesenho } from '../painel/FormRedesenho';
import { ListaAreas } from '../painel/ListaAreas';
import { ListaEstabelecimentos } from '../painel/ListaEstabelecimentos';
import { ResultadoConsulta } from '../painel/ResultadoConsulta';

type Modo = 'consultar' | 'area' | 'estabelecimento';
type Posicao = { lat: number; lng: number };

const CASAS_URL = 6;
const SEM_DESTAQUE: readonly number[] = [];

const MODOS = [
  { valor: 'consultar' as const, rotulo: 'Consultar', icone: Crosshair },
  { valor: 'area' as const, rotulo: 'Nova área', icone: Pentagon },
  { valor: 'estabelecimento' as const, rotulo: 'Novo local', icone: MapPinPlus },
];

const ESTILO_RASCUNHO = {
  color: 'var(--tinta)',
  weight: 2.5,
  dashArray: '6 4',
  fillColor: 'var(--tinta)',
  fillOpacity: 0.1,
};

function lerPonto(parametros: URLSearchParams): Posicao | null {
  const lat = Number(parametros.get('lat'));
  const lng = Number(parametros.get('lng'));
  if (!parametros.has('lat') || !parametros.has('lng')) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function SecaoRecolhivel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-toque cursor-pointer list-none items-center gap-1.5 rounded-controle text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform duration-(--duracao-curta) group-open:rotate-90"
        />
        {titulo}
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

export default function PaginaMapa() {
  useTituloPagina('Mapa');
  const [parametros, mudarParametros] = useParametrosUrl();
  const ponto = useMemo(() => lerPonto(parametros), [parametros]);

  const areas = useAreas();
  const estabelecimentos = useEstabelecimentos();
  const sobreposicoes = useSobreposicoes();
  const municipio = useMunicipio();
  const consulta = useConsultaPonto(ponto);
  const painel = usePainelComMapa();
  const { mostrarMapa } = painel;

  const [modo, setModo] = useState<Modo>('consultar');
  const [camadas, setCamadas] = useState<CamadasVisiveis>(CAMADAS_INICIAIS);
  const [selecionada, setSelecionada] = useState<number | null>(null);

  // desenho de área nova
  const [rascunho, setRascunho] = useState<Poligono | null>(null);
  const [vertices, setVertices] = useState(0);
  const [rodada, setRodada] = useState(0);
  const [pedidosDesfazer, setPedidosDesfazer] = useState(0);
  // redesenho de área existente
  const [redesenho, setRedesenho] = useState<FeatureArea | null>(null);
  const [novaForma, setNovaForma] = useState<Poligono | null>(null);
  // local novo ou em edição
  const [posicaoNova, setPosicaoNova] = useState<Posicao | null>(null);
  const [tipoNovo, setTipoNovo] = useState<TipoEstabelecimento>('escola');
  const [editandoEstabelecimento, setEditandoEstabelecimento] =
    useState<FeatureEstabelecimento | null>(null);
  const [estabelecimentoDestacado, setEstabelecimentoDestacado] = useState<number | null>(null);

  const mapa = useRef<MapaLeaflet | null>(null);
  const enquadrou = useRef(false);

  const enquadrarInicio = useCallback(
    (instancia: MapaLeaflet | null, lista: FeatureArea[] | undefined) => {
      if (enquadrou.current || !instancia || !lista?.length || ponto) return;
      const limites = limitesDasAreas(lista);
      if (limites) enquadrar(instancia, limites);
      enquadrou.current = true;
    },
    [ponto],
  );

  const listaAreas = areas.data?.features;
  useEffect(() => {
    enquadrarInicio(mapa.current, listaAreas);
  }, [enquadrarInicio, listaAreas]);

  function limparRascunhos() {
    setRascunho(null);
    setVertices(0);
    setPosicaoNova(null);
    setEditandoEstabelecimento(null);
    setRedesenho(null);
    setNovaForma(null);
  }

  function trocarModo(novo: Modo) {
    limparRascunhos();
    setModo(novo);
    setRodada((r) => r + 1);
    // Desenhar e marcar um local acontecem no mapa.
    if (novo !== 'consultar') mostrarMapa();
  }

  const consultar = useCallback(
    (lat: number, lng: number) => {
      setSelecionada(null);
      mudarParametros({ lat: lat.toFixed(CASAS_URL), lng: lng.toFixed(CASAS_URL) });
      if (mapa.current) centrar(mapa.current, [lat, lng]);
      mostrarMapa();
    },
    [mudarParametros, mostrarMapa],
  );

  function selecionarArea(area: FeatureArea) {
    setSelecionada(area.properties.id);
    const limites = limitesDasAreas([area]);
    if (limites && mapa.current) enquadrar(mapa.current, limites, { margem: 40, maxZoom: 17 });
    mostrarMapa();
  }

  /* A edição não troca o modo: o seletor some, como no redesenho, e quem conclui volta ao modo em
     que estava. Com o modo "Novo local" escolhido, a edição pareceria um cadastro novo. */
  function editarEstabelecimento(e: FeatureEstabelecimento) {
    limparRascunhos();
    setEditandoEstabelecimento(e);
    setTipoNovo(e.properties.tipo);
    const [lng = 0, lat = 0] = e.geometry.coordinates;
    setPosicaoNova({ lat, lng });
    if (mapa.current) centrar(mapa.current, [lat, lng], Math.max(mapa.current.getZoom(), 16));
    mostrarMapa();
  }

  function mostrarEstabelecimento(e: FeatureEstabelecimento) {
    setEstabelecimentoDestacado(e.properties.id);
    const [lng = 0, lat = 0] = e.geometry.coordinates;
    if (mapa.current) centrar(mapa.current, [lat, lng], Math.max(mapa.current.getZoom(), 17));
    mostrarMapa();
  }

  const emRedesenho = redesenho !== null;
  const emEdicao = editandoEstabelecimento !== null;
  // Na edição de um local, o mapa age como no modo "Novo local".
  const modoAtivo: Modo = emEdicao ? 'estabelecimento' : modo;
  const aoClicarMapa =
    emRedesenho || modoAtivo === 'area'
      ? undefined
      : modoAtivo === 'estabelecimento'
        ? (lat: number, lng: number) => setPosicaoNova({ lat, lng })
        : consultar;

  /* Memorizada: uma lista nova a cada renderização faria o mapa reaplicar o estilo de todas as
     áreas a cada tecla digitada no painel. */
  const areasDaConsulta = consulta.data?.areas;
  const destacadas = useMemo(
    () =>
      modoAtivo === 'consultar' && areasDaConsulta
        ? areasDaConsulta.map((a) => a.id)
        : selecionada !== null
          ? [selecionada]
          : SEM_DESTAQUE,
    [modoAtivo, areasDaConsulta, selecionada],
  );

  /* O resumo da consulta para o leitor de tela. Com o ponto no texto, duas consultas seguidas de
     mesmo resultado também são anunciadas. */
  const anuncio =
    modoAtivo === 'consultar' && !emRedesenho && consulta.data
      ? `Ponto ${formatarCoordenada(consulta.data.ponto.lat)}; ${formatarCoordenada(consulta.data.ponto.lng)}: ${consulta.data.resumo}`
      : '';

  /* Na folha, o resultado de um clique no mapa chega ao painel, que pode estar rolado para baixo:
     a seção da consulta volta à vista. */
  const { forma } = painel;
  const dadosDaConsulta = consulta.data;
  useEffect(() => {
    if (forma === 'folha' && dadosDaConsulta) {
      document.getElementById('consulta')?.scrollIntoView({ block: 'nearest' });
    }
  }, [forma, dadosDaConsulta]);

  /* Com a folha recolhida, a barra ainda diz o resultado da consulta. */
  const resumo =
    modoAtivo === 'consultar' && !emRedesenho && ponto && consulta.data ? (
      <>
        <Amostra aparencia={aparencia(consulta.data.classes)} tamanho={20} />
        <span className="line-clamp-2">{consulta.data.resumo.replace(/.$/, '')}</span>
      </>
    ) : null;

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
            camadas={camadas}
            destacadas={destacadas}
            selecionada={selecionada}
            legenda={
              <LegendaZoneamento
                camadas={camadas}
                aoMudar={setCamadas}
                rodape={<ImprimirCarta />}
              />
            }
            pontoConsulta={modoAtivo === 'consultar' && !emRedesenho ? ponto : null}
            aoClicar={aoClicarMapa}
            aoClicarEstabelecimento={
              modoAtivo === 'consultar' && !emRedesenho ? setEstabelecimentoDestacado : undefined
            }
            estabelecimentoDestacado={estabelecimentoDestacado}
            cursorDeMira={!emRedesenho}
            aoCriar={(instancia) => {
              mapa.current = instancia;
              if (ponto) centrar(instancia, [ponto.lat, ponto.lng], 15);
              enquadrarInicio(instancia, listaAreas);
            }}
          >
            {modoAtivo === 'area' && !emRedesenho && !rascunho ? (
              <DesenhoPoligono
                rodada={rodada}
                pedidosDesfazer={pedidosDesfazer}
                aoFechar={setRascunho}
                aoMudarVertices={setVertices}
              />
            ) : null}
            {modoAtivo === 'area' && rascunho ? (
              <GeoJSON key={JSON.stringify(rascunho)} data={rascunho} style={ESTILO_RASCUNHO} />
            ) : null}
            {emRedesenho ? (
              <EdicaoPoligono geometria={redesenho.geometry} aoMudar={setNovaForma} />
            ) : null}
            {modoAtivo === 'estabelecimento' && posicaoNova ? (
              <MarcadorNovo posicao={posicaoNova} tipo={tipoNovo} aoMover={setPosicaoNova} />
            ) : null}
          </MapaZoneamento>
        </LimiteDeErro>
      }
    >
      <div className="space-y-7 p-4">
        <header>
          <h1 className="text-xl font-bold">Mapa de Jacareí</h1>
          <p className="prosa mt-1 text-sm text-tinta-suave">
            Cada área é um conjunto de pontos. A classe dela vem dos locais que estão no seu
            interior.
          </p>
        </header>

        {emRedesenho ? (
          <FormRedesenho
            area={redesenho}
            novaForma={novaForma}
            aoConcluir={() => {
              setSelecionada(redesenho.properties.id);
              limparRascunhos();
              mostrarMapa();
            }}
          />
        ) : (
          <section id="consulta" aria-label="Modo do mapa" className="space-y-5">
            {emEdicao ? null : (
              <SeletorSegmentado
                rotulo="O que fazer no mapa"
                valor={modo}
                aoMudar={trocarModo}
                opcoes={MODOS}
              />
            )}
            {modoAtivo === 'consultar' ? (
              <>
                {ponto ? (
                  <ResultadoConsulta
                    consulta={consulta.data}
                    carregando={consulta.isPending}
                    erro={consulta.error}
                    aoTentarDeNovo={() => void consulta.refetch()}
                    aoLimpar={() => mudarParametros({ lat: null, lng: null })}
                  />
                ) : (
                  <div className="rounded-painel border border-dashed border-linha-forte p-4">
                    <h2 className="font-bold">Consulte um ponto</h2>
                    <p className="mt-1 text-sm text-tinta-suave">
                      Clique em qualquer lugar do mapa para saber a que tipo de área o ponto
                      pertence.
                    </p>
                  </div>
                )}
                <SecaoRecolhivel titulo="Consultar por coordenadas">
                  <ConsultaPorCoordenada
                    aoConsultar={consultar}
                    centroDoMapa={() => {
                      const centro = mapa.current?.getCenter();
                      return centro ? { lat: centro.lat, lng: centro.lng } : null;
                    }}
                  />
                </SecaoRecolhivel>
              </>
            ) : modoAtivo === 'area' ? (
              <FormArea
                geometria={rascunho}
                vertices={vertices}
                aoDesfazer={() => setPedidosDesfazer((n) => n + 1)}
                aoRecomecar={() => {
                  setRascunho(null);
                  setVertices(0);
                  setRodada((r) => r + 1);
                }}
                aoSalvar={(area) => {
                  setSelecionada(area.properties.id);
                  mostrarMapa();
                  setRascunho(null);
                  setVertices(0);
                  setRodada((r) => r + 1);
                }}
              />
            ) : (
              <FormEstabelecimento
                key={editandoEstabelecimento?.properties.id ?? 'novo'}
                posicao={posicaoNova}
                tipo={tipoNovo}
                aoMudarTipo={setTipoNovo}
                editando={editandoEstabelecimento}
                aoConcluir={() => {
                  setPosicaoNova(null);
                  setEditandoEstabelecimento(null);
                }}
              />
            )}
          </section>
        )}

        {/* Camadas que só o mapa mostra: sem este aviso, a falha passaria despercebida. */}
        {sobreposicoes.isError || municipio.isError ? (
          <section aria-label="Camadas do mapa" className="space-y-3">
            {sobreposicoes.isError ? (
              <EstadoErro
                titulo="As sobreposições não carregaram."
                erro={sobreposicoes.error}
                aoTentarDeNovo={() => void sobreposicoes.refetch()}
              />
            ) : null}
            {municipio.isError ? (
              <EstadoErro
                titulo="O limite do município não carregou."
                erro={municipio.error}
                aoTentarDeNovo={() => void municipio.refetch()}
              />
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="titulo-areas">
          <h2 id="titulo-areas" className="mb-2 font-bold">
            Áreas cadastradas
          </h2>
          {areas.isError ? (
            <EstadoErro erro={areas.error} aoTentarDeNovo={() => void areas.refetch()} />
          ) : areas.isPending ? (
            <Esqueleto rotulo="Carregando as áreas" linhas={5} />
          ) : (
            <ListaAreas
              areas={areas.data.features}
              selecionada={selecionada}
              aoSelecionar={selecionarArea}
              aparencias={camadas.aparencias}
              aoMostrarTodas={() =>
                setCamadas((atuais) => ({
                  ...atuais,
                  aparencias: todosIguais(atuais.aparencias, true),
                }))
              }
              acoes={(area) => (
                <AcoesArea
                  area={area}
                  aoRedesenhar={(alvo) => {
                    limparRascunhos();
                    setRedesenho(alvo);
                    mostrarMapa();
                  }}
                />
              )}
            />
          )}
        </section>

        <section aria-labelledby="titulo-estabelecimentos">
          <h2 id="titulo-estabelecimentos" className="mb-2 font-bold">
            Locais
          </h2>
          {estabelecimentos.isError ? (
            <EstadoErro
              erro={estabelecimentos.error}
              aoTentarDeNovo={() => void estabelecimentos.refetch()}
            />
          ) : estabelecimentos.isPending ? (
            <Esqueleto rotulo="Carregando os locais" linhas={3} />
          ) : (
            <ListaEstabelecimentos
              estabelecimentos={estabelecimentos.data.features}
              destacado={estabelecimentoDestacado}
              aoMostrar={mostrarEstabelecimento}
              aoEditar={editarEstabelecimento}
            />
          )}
        </section>
      </div>
    </PainelComMapa>
  );
}
