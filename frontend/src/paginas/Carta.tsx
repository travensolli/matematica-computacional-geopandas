import type L from 'leaflet';
import { ArrowLeft, Printer } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAreas, useEstabelecimentos, useMunicipio } from '../api/consultas';
import { Botao, BotaoLink } from '../componentes/Botao';
import { EstadoErro } from '../componentes/Estados';
import { LegendaDaCarta } from '../carta/LegendaDaCarta';
import { MapaDaCarta } from '../carta/MapaDaCarta';
import { MapaDeSituacao } from '../carta/MapaDeSituacao';
import { lerLimites, textoSemHtml } from '../carta/parametros';
import { useTituloPagina } from '../hooks/titulo-pagina';
import { escolherFundo, FUNDOS, type IdFundo, useFundoDoMapa } from '../mapa/fundos';

const AUTORIA = 'Gabriel Travensolli da Silva e Andrea Turibio';
const TRABALHO = 'PRJ.15, Matemática Computacional, Fatec Jacareí';

/**
 * A carta (3.7): a vista do mapa num layout de folha A4 deitada, sem os controles da interface,
 * com título, moldura, legenda, escala, norte, gratícula, mapa de situação, fontes, referencial,
 * data e autoria. Imprimir usa a impressão do navegador, e o PDF sai vetorial. A folha é clara em
 * qualquer tema: é papel.
 */
export default function PaginaCarta() {
  useTituloPagina('Carta');
  const [parametros] = useSearchParams();
  const limites = useMemo(() => lerLimites(parametros.get('limites')), [parametros]);
  const imprimirAoAbrir = parametros.get('imprimir') === '1';

  const areas = useAreas();
  const locais = useEstabelecimentos();
  const municipio = useMunicipio();
  const [fundo] = useFundoDoMapa();

  const [vista, setVista] = useState<L.LatLngBounds | null>(null);
  const [pronta, setPronta] = useState(false);
  const imprimiu = useRef(false);
  const aoCarregar = useCallback(() => setPronta(true), []);

  const dadosProntos = areas.isSuccess && locais.isSuccess && !municipio.isPending;
  useEffect(() => {
    if (!imprimirAoAbrir || imprimiu.current || !pronta || !dadosProntos) return;
    imprimiu.current = true;
    // As fontes e o último quadro dos blocos antes da janela de impressão.
    void document.fonts.ready.then(() => window.setTimeout(() => window.print(), 300));
  }, [imprimirAoAbrir, pronta, dadosProntos]);

  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const erro = areas.error ?? locais.error;

  return (
    <div className="carta-tela">
      <div className="carta-barra so-na-tela">
        <BotaoLink to="/mapa" variante="discreta" icone={ArrowLeft}>
          Voltar ao mapa
        </BotaoLink>
        <label className="flex items-center gap-2 text-sm">
          Mapa base
          <select
            className="min-h-toque rounded-controle border border-linha-forte bg-superficie px-2"
            value={fundo.id}
            onChange={(evento) => escolherFundo(evento.target.value as IdFundo)}
          >
            {FUNDOS.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.nome}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-tinta-suave">
          Arraste e aproxime o mapa para ajustar a vista antes de imprimir.
        </p>
        <Botao icone={Printer} onClick={() => window.print()} className="ml-auto">
          Imprimir
        </Botao>
      </div>

      {erro ? (
        <EstadoErro
          erro={erro}
          titulo="A carta não carregou."
          aoTentarDeNovo={() => {
            void areas.refetch();
            void locais.refetch();
          }}
          className="mx-auto my-6 max-w-xl so-na-tela"
        />
      ) : null}

      <article className="carta-folha" data-fundo-tom="claro" aria-labelledby="titulo-carta">
        <header className="carta-titulo">
          <h1 id="titulo-carta">Zoneamento escolar, industrial e residencial de Jacareí (SP)</h1>
          <p>Áreas cadastradas, classificadas pelos locais que estão no seu interior</p>
        </header>

        <div className="carta-moldura">
          <MapaDaCarta
            areas={areas.data?.features ?? []}
            locais={locais.data?.features ?? []}
            municipio={municipio.data}
            limites={limites}
            aoMover={setVista}
            aoCarregar={aoCarregar}
          />
        </div>

        <aside className="carta-coluna" aria-label="Legenda e informações da carta">
          <section data-fundo-tom={fundo.tom.claro} className="carta-quadro">
            <h2>Legenda</h2>
            <LegendaDaCarta />
          </section>
          <section className="carta-quadro">
            <h2>Situação</h2>
            <div className="carta-situacao">
              <MapaDeSituacao municipio={municipio.data} vista={vista} />
            </div>
            <p className="carta-nota">Município de Jacareí, com o recorte da carta.</p>
          </section>
          <section className="carta-quadro carta-notas">
            <h2>Notas</h2>
            <dl>
              <dt>Fontes</dt>
              <dd>
                Limite municipal: IBGE. Locais e áreas: OpenStreetMap (ODbL) e cadastro do projeto.
                Mapa base: {textoSemHtml(fundo.atribuicao)}.
              </dd>
              <dt>Referencial</dt>
              <dd>
                SIRGAS 2000 (o WGS 84 do OpenStreetMap, tratado como equivalente). Exibição em Web
                Mercator; áreas medidas no elipsoide.
              </dd>
              <dt>Data</dt>
              <dd>{hoje}</dd>
              <dt>Autoria</dt>
              <dd>
                {AUTORIA}. {TRABALHO}.
              </dd>
            </dl>
          </section>
        </aside>
      </article>
    </div>
  );
}
