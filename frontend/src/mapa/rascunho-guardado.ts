import { z } from 'zod';
import { TipoSchema } from '../api/esquemas';
import { ROTULO_TIPO } from '../dominio/classes';
import { listarComE } from '../utilitarios/formatar';
import type { EstadoMapa } from './estado';

/*
 * O rascunho do Mapa guardado na sessão do navegador: sobrevive a sair da tela, a recarregar e a
 * fechar o painel no celular, mas não a fechar a aba. Na volta, ele é oferecido, e não imposto:
 * "Continuar" ou "Descartar". O que vem do armazenamento passa pelo zod, como as respostas do
 * servidor: um rascunho de outra versão da página é ignorado, e não quebra a tela.
 */

export const CHAVE_RASCUNHO = 'zoneamento:rascunho-do-mapa';

const PosicaoSchema = z.object({ lat: z.number(), lng: z.number() });
const NomeSchema = z.string().max(120);

export const RascunhoGuardadoSchema = z.object({
  versao: z.literal(1),
  modo: z.enum(['consultar', 'area', 'estabelecimento']),
  area: z
    .object({ vertices: z.array(PosicaoSchema), fechado: z.boolean(), nome: NomeSchema })
    .refine((area) => !area.fechado || area.vertices.length >= 3),
  local: z.object({ posicao: PosicaoSchema.nullable(), tipo: TipoSchema, nome: NomeSchema }),
  redesenho: z
    .object({ id: z.number().int(), nome: z.string(), vertices: z.array(PosicaoSchema).min(3) })
    .nullable(),
});

export type RascunhoGuardado = z.infer<typeof RascunhoGuardadoSchema>;

/** O que vale guardar do estado, ou nulo se não há trabalho em curso. */
export function rascunhoDoEstado(estado: EstadoMapa): RascunhoGuardado | null {
  const { area, local, ferramenta, redesenho } = estado;
  const redesenhoAlterado =
    ferramenta.tipo === 'redesenho' && redesenho?.alterado
      ? {
          id: ferramenta.area.properties.id,
          nome: ferramenta.area.properties.nome,
          vertices: redesenho.vertices,
        }
      : null;
  const temArea = area.vertices.length > 0 || area.nome.trim() !== '';
  const temLocal = local.posicao !== null || local.nome.trim() !== '';
  if (!temArea && !temLocal && !redesenhoAlterado) return null;
  return { versao: 1, modo: estado.modo, area, local, redesenho: redesenhoAlterado };
}

/** O armazenamento da sessão, se o navegador o oferece (pode estar bloqueado). */
export function armazenamentoDaSessao(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function lerRascunho(armazenamento: Storage | null): RascunhoGuardado | null {
  try {
    const texto = armazenamento?.getItem(CHAVE_RASCUNHO);
    if (!texto) return null;
    const analise = RascunhoGuardadoSchema.safeParse(JSON.parse(texto));
    return analise.success ? analise.data : null;
  } catch {
    return null;
  }
}

/** O rascunho pronto para guardar: o texto JSON, ou nulo quando não há o que guardar. */
export const textoDoRascunho = (rascunho: RascunhoGuardado | null) =>
  rascunho ? JSON.stringify(rascunho) : null;

/** Guarda o texto do rascunho, ou o apaga quando é nulo. Sem espaço ou permissão, não guarda. */
export function guardarRascunho(armazenamento: Storage | null, texto: string | null) {
  try {
    if (texto) armazenamento?.setItem(CHAVE_RASCUNHO, texto);
    else armazenamento?.removeItem(CHAVE_RASCUNHO);
  } catch {
    /* sem armazenamento, o rascunho dura só enquanto a tela está aberta */
  }
}

/** "um desenho com 4 vértices, “Vila nova” e o redesenho de “Centro”". */
export function descreverRascunho(rascunho: RascunhoGuardado): string {
  const { area, local, redesenho } = rascunho;
  const partes: string[] = [];
  if (area.vertices.length || area.nome.trim()) {
    const n = area.vertices.length;
    const forma = area.fechado
      ? `um polígono fechado com ${n} vértices`
      : n === 0
        ? 'uma área ainda sem vértices'
        : n === 1
          ? 'um desenho com 1 vértice'
          : `um desenho com ${n} vértices`;
    partes.push(area.nome.trim() ? `${forma}, “${area.nome.trim()}”` : forma);
  }
  if (local.posicao || local.nome.trim()) {
    const tipo = ROTULO_TIPO[local.tipo].toLowerCase();
    partes.push(local.nome.trim() ? `${tipo} “${local.nome.trim()}”` : `${tipo} sem nome`);
  }
  if (redesenho) partes.push(`o redesenho de “${redesenho.nome}”`);
  return listarComE(partes);
}
