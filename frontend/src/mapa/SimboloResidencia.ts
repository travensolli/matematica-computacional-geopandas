import L from 'leaflet';
import { caminhosDoIcone, LADO_MARCADOR } from './estilos';
import { faixaDoZoom } from './generalizacao';

/*
 * O símbolo da residência desenhado no canvas, igual ao marcador HTML de escola e indústria
 * (global.css, .marcador-local): losango na cor da classe, borda de halo e o ícone da casa,
 * com o mesmo lado do círculo da escola e do quadrado da indústria em cada faixa de zoom. As
 * residências são milhares (Overture Maps): um marcador HTML para cada uma travaria o mapa, e
 * o canvas desenha todas num elemento só.
 */

/** Lado do losango e borda, por faixa de zoom, como no CSS do marcador. */
const LADO = LADO_MARCADOR;
const BORDA = { regiao: 1.5, cidade: 1.5, bairro: 2, rua: 2 } as const;
/** O destacado cresce como o marcador HTML (scale 1.35) e ganha o anel duplo. */
const ESCALA_DESTAQUE = 1.35;
/** Ícone de 13 px numa caixa de 16 unidades, traço de 1,6, como em htmlMarcador. */
const ICONE_PX = 13;
const CAMINHOS = caminhosDoIcone('residencia').map((d) => new Path2D(d));

export interface OpcoesResidencia extends L.CircleMarkerOptions {
  /** Cor do ícone da casa. */
  corIcone: string;
  /** Cor do anel externo do destaque. */
  corTinta: string;
  destacado: boolean;
}

/** O raio de clique e de redesenho: meia diagonal do losango, com folga para o anel. */
export function raioDaResidencia(destacado: boolean): number {
  const meiaDiagonal = (LADO.rua * Math.SQRT2) / 2;
  return Math.ceil(destacado ? meiaDiagonal * ESCALA_DESTAQUE + 4 : meiaDiagonal);
}

interface Interno {
  _renderer: { _ctx?: CanvasRenderingContext2D; _drawing?: boolean };
  _point: L.Point;
  _map: L.Map | null;
  _empty(): boolean;
}

function losango(ctx: CanvasRenderingContext2D, lado: number) {
  ctx.beginPath();
  ctx.roundRect(-lado / 2, -lado / 2, lado, lado, 2);
}

export class SimboloResidencia extends L.CircleMarker {
  declare options: OpcoesResidencia;

  /* Substitui o círculo do Leaflet pelo losango com o ícone. Os métodos com sublinhado são do
     renderizador de canvas do Leaflet 1.9, a versão fixada no package.json. */
  _updatePath() {
    const interno = this as unknown as Interno;
    const ctx = interno._renderer._ctx;
    if (!ctx || !interno._renderer._drawing || interno._empty() || !interno._map) return;
    const faixa = faixaDoZoom(interno._map.getZoom());
    const { fillColor, color, corIcone, corTinta, destacado } = this.options;
    const escala = destacado ? ESCALA_DESTAQUE : 1;
    const lado = LADO[faixa] * escala;
    const borda = BORDA[faixa] * escala;
    const { x, y } = interno._point;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    if (destacado) {
      // Anel duplo por fora, como o box-shadow do marcador destacado.
      losango(ctx, lado + 6);
      ctx.lineWidth = 2;
      ctx.strokeStyle = corTinta;
      ctx.stroke();
      losango(ctx, lado + 2);
      ctx.strokeStyle = color ?? '#ffffff';
      ctx.stroke();
    }
    losango(ctx, lado);
    ctx.fillStyle = fillColor ?? '#e8b730';
    ctx.fill();
    // A borda do CSS fica por dentro da caixa.
    losango(ctx, lado - borda);
    ctx.lineWidth = borda;
    ctx.strokeStyle = color ?? '#ffffff';
    ctx.stroke();
    ctx.restore();

    // Em zoom de cidade e de região, só o ponto, sem o ícone, como no marcador HTML.
    if (faixa === 'regiao' || faixa === 'cidade') return;
    const unidade = (ICONE_PX * escala) / 16;
    ctx.save();
    ctx.translate(x - 8 * unidade, y - 8 * unidade);
    ctx.scale(unidade, unidade);
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = corIcone;
    for (const caminho of CAMINHOS) ctx.stroke(caminho);
    ctx.restore();
  }
}
