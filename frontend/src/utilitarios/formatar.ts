const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const INTEIRO = new Intl.NumberFormat('pt-BR');
const COORDENADA = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 5,
  maximumFractionDigits: 5,
});

export const formatarNumero = (valor: number) => NUMERO.format(valor);
export const formatarInteiro = (valor: number) => INTEIRO.format(valor);
export const formatarCoordenada = (valor: number) => COORDENADA.format(valor);

const M2_POR_HA = 10_000;
const M2_POR_KM2 = 1_000_000;
const ATE_DUAS_CASAS = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
/** Espaço que não quebra: o número e a unidade ficam na mesma linha. */
const ESPACO = ' ';

/** Três algarismos significativos, sem cortar a parte inteira: 3,6247 → 3,62; 1234,5 → 1235. */
function tresSignificativos(valor: number): number {
  return valor >= 100 ? Math.round(valor) : Number(valor.toPrecision(3));
}

/** Área em m² na unidade que cabe no tamanho: m² abaixo de 1 ha, ha até 1 km² (100 ha) e km²
    acima, com três algarismos significativos. A unidade é escolhida depois de arredondar: assim
    9.999,6 m² sai "1 ha", e não "10.000 m²", e 99,96 ha sai "1 km²", e não "100 ha". */
export function formatarArea(m2: number): string {
  const metros = Math.round(m2);
  if (metros < M2_POR_HA) return `${formatarInteiro(metros)}${ESPACO}m²`;
  const hectares = tresSignificativos(m2 / M2_POR_HA);
  if (hectares < 100) return `${ATE_DUAS_CASAS.format(hectares)}${ESPACO}ha`;
  const km2 = Math.max(1, tresSignificativos(m2 / M2_POR_KM2));
  return `${ATE_DUAS_CASAS.format(km2)}${ESPACO}km²`;
}

/** Comprimento em metros abaixo de 1 km e em km acima, com três algarismos significativos. Como
    na área, a unidade é escolhida depois de arredondar: 999,6 m sai "1 km". */
export function formatarComprimento(metros: number): string {
  const inteiro = Math.round(metros);
  if (inteiro < 1000) return `${formatarInteiro(inteiro)}${ESPACO}m`;
  return `${ATE_DUAS_CASAS.format(tresSignificativos(metros / 1000))}${ESPACO}km`;
}

/** "1 escola", "2 escolas": concordância de número sem gambiarra de "(s)". */
export function contar(quantidade: number, singular: string, plural: string): string {
  return `${formatarInteiro(quantidade)} ${quantidade === 1 ? singular : plural}`;
}

/** "a, b e c". */
export function listarComE(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}
