import { ChevronDown, LocateFixed } from 'lucide-react';
import { useState } from 'react';
import type { ColecaoSobreposicoes } from '../api/esquemas';
import { Botao, BotaoIcone } from '../componentes/Botao';
import { contar, formatarArea, formatarInteiro } from '../utilitarios/formatar';
import { LinkTeoria } from './LinkTeoria';

export type Sobreposicao = ColecaoSobreposicoes['features'][number];

/** Quantas sobreposições a lista mostra antes de "Mostrar todas". */
const PAGINA = 10;

export interface ListaSobreposicoesProps {
  sobreposicoes: readonly Sobreposicao[];
  aoMostrar: (sobreposicao: Sobreposicao) => void;
}

/**
 * As sobreposições entre áreas, em texto: no mapa elas só aparecem como hachura tracejada e numa
 * dica ao passar o mouse, que não chega ao toque nem ao teclado. A maior vem primeiro.
 */
export function ListaSobreposicoes({ sobreposicoes, aoMostrar }: ListaSobreposicoesProps) {
  const [todas, setTodas] = useState(false);
  const ordenadas = [...sobreposicoes].sort((a, b) => b.properties.area_m2 - a.properties.area_m2);
  const exibidas = todas ? ordenadas : ordenadas.slice(0, PAGINA);

  return (
    <div className="space-y-2">
      <p className="text-sm text-tinta-suave">
        <span className="notacao">A ∩ B</span> é a parte do mapa que está nas duas áreas ao mesmo
        tempo. Um local ali conta para as duas.{' '}
        <LinkTeoria ancora="interseccao" conceito="Intersecção" />
      </p>
      {ordenadas.length === 0 ? (
        <p className="text-sm text-tinta-suave">Nenhuma área se sobrepõe a outra.</p>
      ) : (
        <>
          <p className="text-xs text-tinta-suave">
            {contar(ordenadas.length, 'sobreposição', 'sobreposições')}
          </p>
          <ul aria-label="Sobreposições entre áreas" className="divide-y divide-linha">
            {exibidas.map((s) => {
              const { id_1, id_2, nome_1, nome_2, area_m2 } = s.properties;
              return (
                <li key={`${id_1}-${id_2}`} className="flex items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold break-words">
                      <span aria-hidden="true">
                        {nome_1} <span className="notacao">∩</span> {nome_2}
                      </span>
                      <span className="sr-only">
                        {nome_1} e {nome_2}
                      </span>
                    </span>
                    <span className="block text-tinta-suave">{formatarArea(area_m2)}</span>
                  </span>
                  <BotaoIcone
                    icone={LocateFixed}
                    rotulo={`Mostrar a sobreposição de ${nome_1} e ${nome_2} no mapa`}
                    onClick={() => aoMostrar(s)}
                  />
                </li>
              );
            })}
          </ul>
          {!todas && ordenadas.length > PAGINA ? (
            <Botao
              variante="neutra"
              tamanho="pequeno"
              icone={ChevronDown}
              onClick={() => setTodas(true)}
            >
              {`Mostrar todas as ${formatarInteiro(ordenadas.length)}`}
            </Botao>
          ) : null}
        </>
      )}
    </div>
  );
}
