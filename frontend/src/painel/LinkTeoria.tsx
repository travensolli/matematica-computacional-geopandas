import { BookOpen } from 'lucide-react';
import { Link } from 'react-router';

export interface LinkTeoriaProps {
  /** O id da seção ou do conceito na Teoria: "pertinencia", "interseccao", "titulo-regra". */
  ancora: string;
  /** O nome do conceito, que vira o texto do link: "Pertinência na Teoria". */
  conceito: string;
}

/** O atalho da explicação curta para o conceito inteiro na Teoria (5.6). */
export function LinkTeoria({ ancora, conceito }: LinkTeoriaProps) {
  return (
    <Link to={`/#${ancora}`} className="inline-flex items-center gap-1 whitespace-nowrap">
      <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
      {conceito} na Teoria
    </Link>
  );
}
