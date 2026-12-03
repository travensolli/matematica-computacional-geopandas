import { ChevronDown, Layers } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import { juntarClasses } from '../utilitarios/classes';
import { ControleReact } from './ControleReact';
import { FUNDOS, useFundoDoMapa } from './fundos';
import { SobreOMapa } from './SobreOMapa';

const CHAVE = 'legenda-do-mapa';
/** Abaixo dessa largura de mapa, a legenda começa recolhida num botão (a folha do celular). */
const LARGURA_PARA_ABRIR = 560;

function lerEscolha(): boolean | null {
  try {
    const valor = localStorage.getItem(CHAVE);
    return valor === null ? null : valor === 'aberta';
  } catch {
    return null;
  }
}

function guardar(aberta: boolean) {
  try {
    localStorage.setItem(CHAVE, aberta ? 'aberta' : 'fechada');
  } catch {
    /* sem localStorage: vale só nesta visita */
  }
}

/** Uma linha da legenda: amostra, nome e, se a camada pode ser desligada, o interruptor. */
export function LinhaDaLegenda({
  amostra,
  rotulo,
  detalhe,
  ligada,
  aoMudar,
}: {
  amostra: ReactNode;
  rotulo: string;
  detalhe?: string;
  ligada?: boolean;
  aoMudar?: (ligada: boolean) => void;
}) {
  const conteudo = (
    <>
      <span className="legenda-amostra">{amostra}</span>
      <span className="min-w-0">
        <span className="block">{rotulo}</span>
        {detalhe ? <span className="block text-xs text-tinta-suave">{detalhe}</span> : null}
      </span>
    </>
  );
  if (aoMudar === undefined) return <li className="legenda-linha">{conteudo}</li>;
  return (
    <li>
      <label className="legenda-linha legenda-interruptor">
        <input
          type="checkbox"
          checked={ligada}
          onChange={(evento) => aoMudar(evento.target.checked)}
        />
        {conteudo}
      </label>
    </li>
  );
}

/**
 * Um grupo da legenda, por tipo de feição. Com `ligado`, o título vira o interruptor da camada
 * inteira, que fica indeterminado quando só parte dos itens está à vista.
 */
export function GrupoDaLegenda({
  titulo,
  estado,
  aoMudar,
  children,
}: {
  titulo: string;
  estado?: 'todos' | 'nenhum' | 'parte';
  aoMudar?: (ligado: boolean) => void;
  children: ReactNode;
}) {
  const caixa = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (caixa.current) caixa.current.indeterminate = estado === 'parte';
  }, [estado]);
  return (
    <fieldset className="legenda-grupo">
      <legend className="legenda-titulo">
        {aoMudar ? (
          <label className="legenda-interruptor">
            <input
              ref={caixa}
              type="checkbox"
              checked={estado === 'todos'}
              onChange={(evento) => aoMudar(evento.target.checked)}
            />
            {titulo}
          </label>
        ) : (
          titulo
        )}
      </legend>
      <ul>{children}</ul>
    </fieldset>
  );
}

function SeletorDeFundo() {
  const [fundo, escolher] = useFundoDoMapa();
  const nome = useId();
  return (
    <fieldset className="legenda-grupo">
      <legend className="legenda-titulo">Mapa base</legend>
      <ul>
        {FUNDOS.map((opcao) => (
          <li key={opcao.id}>
            <label className="legenda-linha legenda-interruptor">
              <input
                type="radio"
                name={nome}
                value={opcao.id}
                checked={fundo.id === opcao.id}
                onChange={() => escolher(opcao.id)}
              />
              {opcao.nome}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

export interface LegendaDoMapaProps {
  children: ReactNode;
  /** Ações ao lado de "Sobre o mapa", no pé do quadro: na tela Mapa, "Imprimir carta". */
  rodape?: ReactNode;
}

/**
 * A legenda junto do mapa (3.4): quadro no canto de cima à direita, aberto por padrão quando o
 * mapa é largo e recolhido num botão quando é estreito; a escolha fica guardada. Fica dentro do
 * contêiner e usa as mesmas variáveis do desenho: a amostra é sempre igual ao que está no mapa.
 * É também a lista de camadas e o seletor do mapa base.
 */
export function LegendaDoMapa({ children, rodape }: LegendaDoMapaProps) {
  const mapa = useMap();
  const idCorpo = useId();
  const botao = useRef<HTMLButtonElement>(null);
  const [aberta, setAberta] = useState(
    () => lerEscolha() ?? mapa.getContainer().clientWidth >= LARGURA_PARA_ABRIR,
  );

  function alternar() {
    setAberta((atual) => {
      guardar(!atual);
      return !atual;
    });
  }

  return (
    <ControleReact posicao="topright" classe="controle-legenda">
      <div
        className="legenda"
        data-aberta={aberta}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && aberta) {
            evento.stopPropagation();
            alternar();
            botao.current?.focus();
          }
        }}
      >
        <button
          ref={botao}
          type="button"
          className="legenda-botao"
          aria-expanded={aberta}
          aria-controls={idCorpo}
          onClick={alternar}
        >
          <Layers aria-hidden="true" className="size-4.5" />
          <span>Legenda</span>
          <ChevronDown
            aria-hidden="true"
            className={juntarClasses(
              'size-4 transition-transform duration-(--duracao-curta)',
              aberta && 'rotate-180',
            )}
          />
        </button>
        <div
          id={idCorpo}
          role="region"
          aria-label="Legenda e camadas do mapa"
          hidden={!aberta}
          className="legenda-corpo rolagem-fina"
        >
          {children}
          <SeletorDeFundo />
          <div className="legenda-rodape">
            <SobreOMapa />
            {rodape}
          </div>
        </div>
      </div>
    </ControleReact>
  );
}
