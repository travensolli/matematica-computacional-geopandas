import { useId, type ReactNode } from 'react';
import { Campo } from '../componentes/Campo';
import type { ErroCoordenada, TextoCoordenada } from './texto-coordenada';

export interface CamposCoordenadaProps {
  legenda: string;
  /** A legenda só para o leitor de tela, quando o título da seção já diz o mesmo. */
  legendaOculta?: boolean;
  texto: TextoCoordenada;
  aoMudar: (campo: keyof TextoCoordenada, valor: string) => void;
  aoSair?: () => void;
  erro: ErroCoordenada | null;
  /** Ações abaixo dos campos, como "Usar o centro do mapa". */
  children?: ReactNode;
}

/**
 * Latitude e longitude digitáveis, em graus decimais com vírgula, o mesmo formato que as
 * coordenadas do mapa mostram e copiam. O caminho sem mouse para dizer um ponto: a consulta e a
 * localização de um local.
 */
export function CamposCoordenada({
  legenda,
  legendaOculta = false,
  texto,
  aoMudar,
  aoSair,
  erro,
  children,
}: CamposCoordenadaProps) {
  const id = useId();
  const idErro = `${id}-erro`;
  const campo = (nome: keyof TextoCoordenada, rotulo: string, exemplo: string) => (
    <label className="text-sm font-semibold">
      {rotulo}
      <Campo
        className="mt-1 font-normal tabular-nums"
        inputMode="decimal"
        autoComplete="off"
        placeholder={exemplo}
        value={texto[nome]}
        onChange={(e) => aoMudar(nome, e.target.value)}
        onBlur={aoSair}
        erro={erro?.campo === nome}
        aria-describedby={erro?.campo === nome ? idErro : undefined}
      />
    </label>
  );
  return (
    <fieldset className="space-y-2">
      <legend className={legendaOculta ? 'sr-only' : 'mb-1 text-sm font-semibold'}>
        {legenda}
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {campo('lat', 'Latitude', '-23,29521')}
        {campo('lng', 'Longitude', '-45,96692')}
      </div>
      {erro ? (
        <p id={idErro} role="alert" className="text-sm font-semibold text-erro">
          {erro.mensagem}
        </p>
      ) : null}
      {children}
    </fieldset>
  );
}
