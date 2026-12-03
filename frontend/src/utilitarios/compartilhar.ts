/*
 * Compartilhar o endereço da tela: no celular, a folha de compartilhar do sistema (Web Share); no
 * computador, a cópia para a área de transferência. O estado das telas com mapa está inteiro na
 * URL (o ponto consultado, A, B e a operação, o mapa base): o link abre a mesma coisa.
 */

export type ResultadoCompartilhar = 'compartilhado' | 'copiado' | 'cancelado' | 'falhou';

/**
 * A folha do sistema só no toque: no computador, o Chrome e o Safari também têm Web Share, mas a
 * janela deles é estranha a quem só quer o link copiado.
 */
export function usaFolhaDoSistema(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof matchMedia === 'function' &&
    matchMedia('(pointer: coarse)').matches
  );
}

export async function compartilharLink(
  titulo: string,
  url: string,
): Promise<ResultadoCompartilhar> {
  if (usaFolhaDoSistema()) {
    try {
      await navigator.share({ title: titulo, url });
      return 'compartilhado';
    } catch (erro) {
      // Fechar a folha não é falha. Outro erro (permissão, tipo) ainda tenta a cópia.
      if (erro instanceof DOMException && erro.name === 'AbortError') return 'cancelado';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copiado';
  } catch {
    return 'falhou';
  }
}
