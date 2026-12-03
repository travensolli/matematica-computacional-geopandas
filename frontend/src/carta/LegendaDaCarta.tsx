import { Amostra } from '../componentes/MarcaClasse';
import { ROTULO_TIPO, TIPOS } from '../dominio/classes';
import { AmostraLinha, SimboloLocal } from '../mapa/AmostrasDoMapa';
import { APARENCIAS, ROTULO_APARENCIA } from '../mapa/camadas';
import { GrupoDaLegenda, LinhaDaLegenda } from '../mapa/LegendaDoMapa';

/** A legenda impressa: as mesmas amostras do mapa, sem interruptores. */
export function LegendaDaCarta() {
  return (
    <div className="legenda-da-carta">
      <GrupoDaLegenda titulo="Áreas, pela classe">
        {APARENCIAS.map((chave) => (
          <LinhaDaLegenda
            key={chave}
            amostra={<Amostra aparencia={chave} noMapa />}
            rotulo={ROTULO_APARENCIA[chave].rotulo}
            detalhe={ROTULO_APARENCIA[chave].detalhe}
          />
        ))}
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Locais">
        {TIPOS.map((tipo) => (
          <LinhaDaLegenda
            key={tipo}
            amostra={<SimboloLocal tipo={tipo} />}
            rotulo={ROTULO_TIPO[tipo]}
          />
        ))}
      </GrupoDaLegenda>
      <GrupoDaLegenda titulo="Referência">
        <LinhaDaLegenda
          amostra={<AmostraLinha tracejado="12 5 2 5" cor="var(--mapa-universo)" />}
          rotulo="Limite do município (U)"
        />
        <LinhaDaLegenda
          amostra={<AmostraLinha cor="var(--mapa-tinta)" espessura={0.8} />}
          rotulo="Meridianos e paralelos"
        />
      </GrupoDaLegenda>
    </div>
  );
}
