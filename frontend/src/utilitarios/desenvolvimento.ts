/**
 * Dica para quem desenvolve, acrescentada a uma mensagem só fora do build de produção: quem usa o
 * site publicado não tem um backend para conferir.
 */
export function dicaDeDesenvolvimento(dica: string): string {
  return import.meta.env.DEV ? ` ${dica}` : '';
}
