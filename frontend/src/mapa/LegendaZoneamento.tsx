import type { ReactNode } from 'react';
import type { TipoEstabelecimento } from '../api/esquemas';
import { Amostra } from '../componentes/MarcaClasse';
import { type Aparencia, ROTULO_TIPO, TIPOS } from '../dominio/classes';
import {
  AmostraDestaque,
  AmostraLinha,
  AmostraPontoConsulta,
  SimboloLocal,
} from './AmostrasDoMapa';
import { APARENCIAS, type CamadasVisiveis, estadoDoGrupo, todosIguais } from './camadas';
import { GrupoDaLegenda, LegendaDoMapa, LinhaDaLegenda } from './LegendaDoMapa';

const ROTULO_APARENCIA: Record<Aparencia, { rotulo: string; detalhe: string }> = {
  escolar: { rotulo: 'Escolar', detalhe: 'contém ao menos uma escola' },
  industrial: { rotulo: 'Industrial', detalhe: 'contém ao menos uma indústria' },
  residencial: { rotulo: 'Residencial', detalhe: 'contém somente residências' },
  misto: { rotulo: 'Escolar e industrial', detalhe: 'as duas hachuras se cruzam' },
  nenhuma: { rotulo: 'Sem classificação', detalhe: 'nenhum local dentro' },
};

export interface LegendaZoneamentoProps {
  camadas: CamadasVisiveis;
  aoMudar: (camadas: CamadasVisiveis) => void;
  rodape?: ReactNode;
}

/**
 * A legenda da tela Mapa, por tipo de feição: áreas por classe, locais por tipo, limites,
 * consulta e referência. Cada linha liga e desliga o que mostra.
 */
export function LegendaZoneamento({ camadas, aoMudar, rodape }: LegendaZoneamentoProps) {
  const mudar = (parcial: Partial<CamadasVisiveis>) => aoMudar({ ...camadas, ...parcial });
  return (
    <LegendaDoMapa rodape={rodape}>
      <GrupoDaLegenda
        titulo="Áreas"
        estado={estadoDoGrupo(camadas.aparencias)}
        aoMudar={(ligado) => mudar({ aparencias: todosIguais(camadas.aparencias, ligado) })}
      >
        {APARENCIAS.map((chave) => (
          <LinhaDaLegenda
            key={chave}
            amostra={<Amostra aparencia={chave} noMapa />}
            rotulo={ROTULO_APARENCIA[chave].rotulo}
            detalhe={ROTULO_APARENCIA[chave].detalhe}
            ligada={camadas.aparencias[chave]}
            aoMudar={(ligada) => mudar({ aparencias: { ...camadas.aparencias, [chave]: ligada } })}
          />
        ))}
      </GrupoDaLegenda>
      <GrupoDaLegenda
        titulo="Locais"
        estado={estadoDoGrupo(camadas.tipos)}
        aoMudar={(ligado) => mudar({ tipos: todosIguais(camadas.tipos, ligado) })}
      >
        {TIPOS.map((tipo: TipoEstabelecimento) => (
          <LinhaDaLegenda
            key={tipo}
            amostra={<SimboloLocal tipo={tipo} />}
            rotulo={ROTULO_TIPO[tipo]}
            ligada={camadas.tipos[tipo]}
            aoMudar={(ligada) => mudar({ tipos: { ...camadas.tipos, [tipo]: ligada } })}
          />
        ))}
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Limites">
        <LinhaDaLegenda
          amostra={<AmostraLinha tracejado="12 5 2 5" cor="var(--mapa-universo)" />}
          rotulo="Limite do município (U)"
          ligada={camadas.municipio}
          aoMudar={(municipio) => mudar({ municipio })}
        />
        <LinhaDaLegenda
          amostra={<AmostraLinha tracejado="2 4" espessura={1.5} />}
          rotulo="Sobreposições (A ∩ B)"
          ligada={camadas.sobreposicoes}
          aoMudar={(sobreposicoes) => mudar({ sobreposicoes })}
        />
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Consulta">
        <LinhaDaLegenda amostra={<AmostraPontoConsulta />} rotulo="Ponto consultado" />
        <LinhaDaLegenda
          amostra={<AmostraDestaque />}
          rotulo="Área destacada"
          detalhe="a consultada ou a escolhida na lista"
        />
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Referência">
        <LinhaDaLegenda
          amostra={<span className="rotulo-area rotulo-amostra">Aa</span>}
          rotulo="Nomes das áreas"
          ligada={camadas.rotulos}
          aoMudar={(rotulos) => mudar({ rotulos })}
        />
        <LinhaDaLegenda
          amostra={<AmostraLinha cor="var(--mapa-tinta)" espessura={0.8} />}
          rotulo="Meridianos e paralelos"
          ligada={camadas.graticula}
          aoMudar={(graticula) => mudar({ graticula })}
        />
      </GrupoDaLegenda>
    </LegendaDoMapa>
  );
}
