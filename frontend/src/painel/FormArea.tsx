import { Crosshair, Keyboard, Pentagon, RotateCcw, Undo2 } from 'lucide-react';
import { useEffect, useId, useRef, type FormEvent } from 'react';
import { useCriarArea } from '../api/consultas';
import type { FeatureArea } from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { Botao } from '../componentes/Botao';
import { CampoTexto } from '../componentes/CampoTexto';
import { descreverClasses } from '../dominio/classes';
import { paraPoligono } from '../mapa/anel';
import type { RascunhoArea } from '../mapa/estado';
import { listarComE } from '../utilitarios/formatar';
import { erroDoCampo, erroGeral } from './erros';
import { MedidaDoDesenho } from './MedidaDoDesenho';

export interface FormAreaProps {
  rascunho: RascunhoArea;
  /** Por que o último vértice ou o fechamento foi recusado. */
  recusa: string | null;
  aoNomear: (nome: string) => void;
  aoMarcarNoCentro: () => void;
  aoFechar: () => void;
  aoDesfazer: () => void;
  aoRecomecar: () => void;
  /** Leva o foco ao mapa, onde as setas deslocam a mira e Enter marca o vértice. */
  aoDesenharPeloTeclado: () => void;
  aoSalvar: (area: FeatureArea) => void;
}

function mensagemAreaSalva(area: FeatureArea): string {
  const { nome, classes } = area.properties;
  return classes.length
    ? `Área salva: “${nome}”, classificada como ${descreverClasses(classes)}.`
    : `Área salva: “${nome}”. Sem locais dentro, ela fica sem classificação.`;
}

/** O que ainda falta para salvar, dito junto do botão desabilitado. */
function oQueFalta({ vertices, fechado, nome }: RascunhoArea): string | null {
  const falta = [
    fechado
      ? null
      : vertices.length < 3
        ? 'marcar ao menos três vértices e fechar o polígono'
        : 'fechar o polígono',
    nome.trim() ? null : 'dar um nome à área',
  ].filter((item): item is string => item !== null);
  return falta.length ? `Para salvar, falta ${listarComE(falta)}.` : null;
}

/**
 * Desenho de uma área nova: vértices no mapa, com o clique ou com a mira no centro, e o nome aqui.
 * O rascunho mora no estado da página, e não aqui: trocar de modo e voltar não o apaga.
 */
export function FormArea({
  rascunho,
  recusa,
  aoNomear,
  aoMarcarNoCentro,
  aoFechar,
  aoDesfazer,
  aoRecomecar,
  aoDesenharPeloTeclado,
  aoSalvar,
}: FormAreaProps) {
  const id = useId();
  const criar = useCriarArea();
  const avisar = useAvisar();
  const campoNome = useRef<HTMLInputElement>(null);
  const focarNome = useRef(false);
  const { vertices, fechado, nome } = rascunho;

  /* Fechado pelo botão, o próximo passo é o nome: o foco vai para ele (fechado com Enter no mapa,
     quem leva o foco ao nome é a página, que ouve o mapa). Fechado com o clique no mapa, o foco
     fica onde quem usa o mouse o deixou. */
  useEffect(() => {
    if (fechado && focarNome.current) campoNome.current?.focus();
    focarNome.current = false;
  }, [fechado]);

  const status = fechado
    ? `Polígono fechado com ${vertices.length} vértices.`
    : vertices.length === 0
      ? 'Nenhum vértice marcado.'
      : `${vertices.length} ${vertices.length === 1 ? 'vértice marcado' : 'vértices marcados'}. Clique no primeiro vértice para fechar.`;
  const falta = oQueFalta(rascunho);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (falta) return;
    try {
      const area = await criar.mutateAsync({ nome, geometry: paraPoligono(vertices) });
      avisar(mensagemAreaSalva(area));
      criar.reset();
      aoSalvar(area);
    } catch {
      /* o erro aparece junto do campo */
    }
  }

  const erroGeometria = erroDoCampo(criar.error, 'geometry');
  const outroErro = erroGeral(criar.error, ['nome', 'geometry']);

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-tinta-suave marker:font-semibold">
        <li>Clique no mapa para marcar cada vértice, ou centre a mira e use “Marcar vértice”.</li>
        <li>Clique no primeiro vértice ou use “Fechar polígono”.</li>
        <li>Dê um nome à área e salve.</li>
      </ol>
      <div className="space-y-2 rounded-painel bg-superficie-suave p-3">
        <p aria-live="polite" className="text-sm font-semibold">
          {status}
        </p>
        {recusa ? (
          <p role="alert" className="text-sm font-semibold text-erro">
            {recusa}
          </p>
        ) : null}
        <MedidaDoDesenho vertices={vertices} fechado={fechado} />
        <div className="flex flex-wrap gap-2">
          <Botao
            variante="neutra"
            tamanho="pequeno"
            icone={Crosshair}
            onClick={aoMarcarNoCentro}
            disabled={fechado}
          >
            Marcar vértice no centro
          </Botao>
          <Botao
            variante="neutra"
            tamanho="pequeno"
            icone={Pentagon}
            onClick={() => {
              focarNome.current = true;
              aoFechar();
            }}
            disabled={fechado || vertices.length < 3}
          >
            Fechar polígono
          </Botao>
          <Botao
            variante="neutra"
            tamanho="pequeno"
            icone={Undo2}
            onClick={aoDesfazer}
            disabled={fechado || vertices.length === 0}
          >
            Desfazer vértice
          </Botao>
          <Botao variante="neutra" tamanho="pequeno" icone={RotateCcw} onClick={aoRecomecar}>
            Recomeçar desenho
          </Botao>
        </div>
        <p className="text-xs text-tinta-suave">
          Com o foco no mapa, as setas deslocam a mira, Enter marca o vértice no centro, Backspace
          desfaz e Esc recomeça.
        </p>
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={Keyboard}
          onClick={aoDesenharPeloTeclado}
          disabled={fechado}
        >
          Desenhar com o teclado no mapa
        </Botao>
        {erroGeometria ? (
          <p role="alert" className="text-sm font-semibold text-erro">
            {erroGeometria}
          </p>
        ) : null}
      </div>
      <CampoTexto
        ref={campoNome}
        data-campo="nome-da-area"
        rotulo="Nome da área"
        placeholder="Ex.: Jardim Santa Maria"
        maxLength={120}
        aria-required="true"
        value={nome}
        onChange={(e) => aoNomear(e.target.value)}
        erro={erroDoCampo(criar.error, 'nome')}
      />
      {outroErro ? (
        <p role="alert" className="text-sm font-semibold text-erro">
          {outroErro}
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Botao
          type="submit"
          largo
          disabled={falta !== null}
          carregando={criar.isPending}
          aria-describedby={falta ? `${id}-falta` : undefined}
        >
          Salvar área
        </Botao>
        {falta ? (
          <p id={`${id}-falta`} className="text-sm text-tinta-suave">
            {falta}
          </p>
        ) : null}
      </div>
    </form>
  );
}
