import type { ReactNode } from 'react';
import { BlocoRolavel } from '../componentes/BlocoRolavel';
import { Dica } from '../componentes/Dica';
import { lerFormula } from './leitura';

/* Notação compacta para escrever fórmulas: letras isoladas viram variáveis (itálico),
   palavras e trechos entre aspas viram texto, números (inclusive negativos) viram números,
   "^" e "_" fazem expoente e índice do símbolo anterior, "#X#" vira a cardinalidade |X| e todo
   o resto vira operador. Exemplo: 'Escolares = { a ∈ A | escola ∈ T(a) }'. */

const LETRAS_CONJUNTO = new Set(['ℕ', 'ℤ', 'ℚ', 'ℝ', 'ℂ']);
const TOKEN = /"[^"]*"|[A-Za-zÀ-ÿ]+|−?\d+|\S/gu;

function elemento(token: string, chave: number): ReactNode {
  if (token.startsWith('"')) return <mtext key={chave}>{token.slice(1, -1)}</mtext>;
  if (/^−?\d+$/.test(token)) return <mn key={chave}>{token}</mn>;
  if (/^[A-Za-zÀ-ÿ]$/u.test(token) || LETRAS_CONJUNTO.has(token))
    return <mi key={chave}>{token}</mi>;
  if (/^[A-Za-zÀ-ÿ]+$/u.test(token)) return <mtext key={chave}>{token}</mtext>;
  return <mo key={chave}>{token}</mo>;
}

/** Converte a notação compacta em elementos MathML. */
function paraMathMl(texto: string): ReactNode[] {
  const tokens: string[] = texto.match(TOKEN) ?? [];
  const saida: ReactNode[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token === '#') {
      // |X|: as barras ficam num mrow próprio, como cercas, sem o espaçamento de operador.
      const fim = tokens.indexOf('#', i + 1);
      if (fim > i) {
        const interior = tokens.slice(i + 1, fim).join(' ');
        saida.push(
          <mrow key={`c${i}`}>
            <mo>|</mo>
            {paraMathMl(interior)}
            <mo>|</mo>
          </mrow>,
        );
        i = fim;
        continue;
      }
    }
    if ((token === '^' || token === '_') && saida.length && tokens[i + 1]) {
      const base = saida.pop();
      const expoente = elemento(tokens[++i]!, i);
      saida.push(
        token === '^' ? (
          <msup key={`s${i}`}>
            {base}
            {expoente}
          </msup>
        ) : (
          <msub key={`s${i}`}>
            {base}
            {expoente}
          </msub>
        ),
      );
      continue;
    }
    saida.push(elemento(token, i));
  }
  return saida;
}

export interface FormulaProps {
  texto: string;
  bloco?: boolean;
  className?: string;
}

/**
 * Fórmula em MathML, que os leitores de tela leem como matemática. Com o ponteiro, o foco ou o
 * toque, uma dica mostra como ela se lê por extenso (teoria/leitura.ts), que é também a descrição
 * acessível dela.
 */
export function Formula({ texto, bloco = false, className }: FormulaProps) {
  const formula = (
    <Dica titulo="Como se lê" texto={lerFormula(texto)} className={bloco ? undefined : className}>
      <math>
        <mrow>{paraMathMl(texto)}</mrow>
      </math>
    </Dica>
  );
  // Em bloco, a fórmula fica numa linha própria alinhada à esquerda, como no material; o
  // display="block" do MathML centralizaria.
  return bloco ? (
    <BlocoRolavel
      rotulo="Fórmula, role para ver inteira"
      className={className ? `py-0.5 ${className}` : 'py-0.5'}
    >
      {formula}
    </BlocoRolavel>
  ) : (
    formula
  );
}
