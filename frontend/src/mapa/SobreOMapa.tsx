import { Info } from 'lucide-react';
import { useState } from 'react';
import type { Metadados } from '../api/esquemas';
import { useMetadados } from '../api/consultas';
import { Botao } from '../componentes/Botao';
import { Dialogo } from '../componentes/Dialogo';
import { EstadoErro, Esqueleto } from '../componentes/Estados';
import { textoSemHtml } from '../carta/parametros';
import { contar } from '../utilitarios/formatar';
import { useFundoDoMapa } from './fundos';

type Origem = Metadados['camadas'][number]['origens'][number];

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

/** "2026-11-24" ou um instante ISO, por extenso; o texto original se não for uma data. */
function formatarData(texto: string): string {
  const data = new Date(texto.length === 10 ? `${texto}T00:00:00Z` : texto);
  return Number.isNaN(data.getTime()) ? texto : DATA.format(data);
}

function DetalhesDaOrigem({ origem }: { origem: Origem }) {
  const detalhes = [
    origem.escala ? `escala ${origem.escala}` : null,
    origem.datum,
    origem.periodo ? `período ${origem.periodo}` : null,
    origem.licenca ? `licença: ${origem.licenca}` : null,
    origem.extraido_em ? `extraído em ${formatarData(origem.extraido_em)}` : null,
    origem.quantidade !== null ? contar(origem.quantidade, 'registro', 'registros') : null,
  ].filter(Boolean);
  return (
    <li>
      <span className="font-semibold">{origem.fonte}</span>
      {origem.descricao ? <span>: {origem.descricao}</span> : null}
      {detalhes.length ? (
        <span className="block text-tinta-suave">{detalhes.join(' · ')}</span>
      ) : null}
      {origem.url && origem.atribuicao ? (
        <span className="block">
          Crédito:{' '}
          <a href={origem.url} target="_blank" rel="noreferrer">
            {origem.atribuicao}
          </a>
        </span>
      ) : null}
    </li>
  );
}

function ConteudoSobreOMapa({ metadados }: { metadados: Metadados }) {
  const [fundo] = useFundoDoMapa();
  const { referencial, camadas, semente } = metadados;
  return (
    <div className="flex flex-col gap-4 text-sm">
      {referencial ? (
        <section aria-labelledby="sobre-referencial">
          <h3 id="sobre-referencial" className="mb-1 font-semibold">
            Referencial
          </h3>
          <dl className="grid gap-1">
            {(
              [
                ['Datum', referencial.datum],
                ['Coordenadas', referencial.coordenadas],
                ['Conjuntos', referencial.conjuntos],
                ['Medidas', referencial.medidas],
                ['Exibição', referencial.exibicao],
              ] as const
            ).map(([termo, texto]) => (
              <div key={termo}>
                <dt className="inline font-semibold">{termo}: </dt>
                <dd className="inline">{texto}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {camadas.map((camada) => (
        <section key={camada.camada} aria-labelledby={`sobre-${camada.camada}`}>
          <h3 id={`sobre-${camada.camada}`} className="mb-1 font-semibold">
            {camada.titulo}
          </h3>
          {camada.aviso ? <p className="mb-1 text-tinta-suave">{camada.aviso}</p> : null}
          <ul className="grid list-disc gap-1 pl-5">
            {camada.origens.map((origem) => (
              <DetalhesDaOrigem key={`${origem.fonte}-${origem.descricao}`} origem={origem} />
            ))}
          </ul>
        </section>
      ))}
      <section aria-labelledby="sobre-fundo">
        <h3 id="sobre-fundo" className="mb-1 font-semibold">
          Mapa base
        </h3>
        <p>
          {fundo.nome}: {textoSemHtml(fundo.atribuicao)}. Não faz parte dos dados: só situa as áreas
          e os locais.
        </p>
      </section>
      {semente ? (
        <p className="text-tinta-suave">
          Dados de exemplo montados em {formatarData(semente.montada_em)}.
          {semente.observacao ? ` ${semente.observacao}` : ''}
        </p>
      ) : null}
    </div>
  );
}

/**
 * "Sobre o mapa" (3.6.4): de onde vem cada camada, em que escala e com que licença, e o
 * referencial usado nas contas e na exibição. Os metadados vêm de /api/metadados, lidos da
 * semente.
 */
export function SobreOMapa() {
  const [aberto, setAberto] = useState(false);
  const metadados = useMetadados();
  return (
    <>
      <Botao variante="discreta" tamanho="pequeno" icone={Info} onClick={() => setAberto(true)}>
        Sobre o mapa
      </Botao>
      <Dialogo
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        titulo="Sobre o mapa"
        descricao="Fontes, escalas, licenças e referencial das camadas."
      >
        {metadados.isPending ? (
          <Esqueleto rotulo="Carregando as informações do mapa" linhas={5} />
        ) : metadados.isError ? (
          <EstadoErro
            erro={metadados.error}
            titulo="As informações do mapa não carregaram."
            aoTentarDeNovo={() => void metadados.refetch()}
          />
        ) : (
          <ConteudoSobreOMapa metadados={metadados.data} />
        )}
      </Dialogo>
    </>
  );
}
