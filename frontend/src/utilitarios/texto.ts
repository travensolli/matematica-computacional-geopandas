/** Sem acento e em minúsculas: "Indústria" e "industria" se encontram na busca. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** O nome contém o termo, já normalizado? Termo vazio não filtra nada. */
export function contemTermo(nome: string, termoNormalizado: string): boolean {
  return !termoNormalizado || normalizar(nome).includes(termoNormalizado);
}
