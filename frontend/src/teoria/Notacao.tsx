import type { ReactNode } from 'react';
import { Dica } from '../componentes/Dica';
import { lerFormula } from './leitura';

export type NotacaoProps =
  | { texto: string; leitura?: string; children?: never }
  | { children: ReactNode; leitura: string; texto?: never };

/**
 * Notação matemática no meio do texto ("T(a)", "e ∈ a", "E × A"), com a dica "Como se lê". Com
 * `texto`, a leitura vem de teoria/leitura.ts; com conteúdo montado na hora (contagens do
 * cadastro), a leitura vem pronta em `leitura`.
 */
export function Notacao(props: NotacaoProps) {
  const leitura = props.leitura ?? lerFormula(props.texto ?? '');
  return (
    <Dica titulo="Como se lê" texto={leitura} className="notacao">
      {props.texto ?? props.children}
    </Dica>
  );
}
