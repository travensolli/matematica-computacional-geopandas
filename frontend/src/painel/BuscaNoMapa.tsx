import { MapPin, Pentagon } from 'lucide-react';
import { useId, useState } from 'react';
import type { FeatureArea, FeatureEstabelecimento } from '../api/esquemas';
import { Campo } from '../componentes/Campo';
import { descreverClasses, ROTULO_TIPO } from '../dominio/classes';
import { contar } from '../utilitarios/formatar';
import { buscarNoCadastro, type ResultadoBusca } from './busca';

export interface BuscaNoMapaProps {
  areas: readonly FeatureArea[];
  locais: readonly FeatureEstabelecimento[];
  aoEscolherArea: (area: FeatureArea) => void;
  aoEscolherLocal: (local: FeatureEstabelecimento) => void;
}

function chave(r: ResultadoBusca): string {
  return r.tipo === 'area' ? `area-${r.area.properties.id}` : `local-${r.local.properties.id}`;
}

/**
 * Um campo só para achar uma área ou um local pelo nome e levá-lo ao mapa. Os resultados são
 * botões numa lista logo abaixo, e a contagem é anunciada a cada tecla.
 */
export function BuscaNoMapa({ areas, locais, aoEscolherArea, aoEscolherLocal }: BuscaNoMapaProps) {
  const idCampo = useId();
  const idContagem = useId();
  const [texto, setTexto] = useState('');
  const { resultados, total } = buscarNoCadastro(texto, areas, locais);
  const buscando = texto.trim() !== '';

  return (
    <search className="block space-y-1.5">
      <label htmlFor={idCampo} className="text-sm font-semibold">
        Buscar área ou local
      </label>
      <Campo
        id={idCampo}
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-describedby={buscando ? idContagem : undefined}
        autoComplete="off"
      />
      {buscando ? (
        <p id={idContagem} className="text-xs text-tinta-suave" aria-live="polite">
          {total === 0
            ? 'Nenhuma área nem local com esse nome.'
            : contar(total, 'resultado', 'resultados')}
          {total > resultados.length ? `; mostrando os ${resultados.length} primeiros` : ''}
        </p>
      ) : null}
      {resultados.length ? (
        <ul aria-label="Resultados da busca" className="divide-y divide-linha">
          {resultados.map((r) => {
            const area = r.tipo === 'area';
            const nome = area ? r.area.properties.nome : r.local.properties.nome;
            const detalhe = area
              ? `Área ${descreverClasses(r.area.properties.classes).toLowerCase()}`
              : ROTULO_TIPO[r.local.properties.tipo];
            const Icone = area ? Pentagon : MapPin;
            return (
              <li key={chave(r)}>
                <button
                  type="button"
                  onClick={() => (area ? aoEscolherArea(r.area) : aoEscolherLocal(r.local))}
                  className="flex min-h-toque w-full items-center gap-2.5 rounded-controle px-1.5 py-1.5 text-left hover:bg-superficie-suave active:bg-linha"
                >
                  <Icone aria-hidden="true" className="size-4 shrink-0 text-tinta-suave" />
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold break-words">{nome}</span>{' '}
                    <span className="block text-tinta-suave">{detalhe}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </search>
  );
}
