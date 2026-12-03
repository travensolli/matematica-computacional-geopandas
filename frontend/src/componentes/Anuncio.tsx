/**
 * Região viva, invisível e sempre presente: o leitor de tela lê o texto cada vez que ele muda.
 * Precisa existir antes do resultado chegar; uma região criada junto com o texto nem sempre é
 * anunciada.
 */
export function Anuncio({ texto }: { texto: string }) {
  return (
    <p role="status" className="sr-only">
      {texto}
    </p>
  );
}
