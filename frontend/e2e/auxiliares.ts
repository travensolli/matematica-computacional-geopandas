import { expect, type Locator, type Page } from '@playwright/test';

export const ROTA_POLO = '/mapa?lat=-23.285&lng=-45.98';

/** Abre o mapa e espera as áreas da semente chegarem. */
export async function abrirMapa(pagina: Page, caminho = '/mapa') {
  await pagina.goto(caminho);
  await expect(pagina.locator('.leaflet-container')).toBeVisible();
  await expect(pagina.getByRole('button', { name: /^Residencial Fogaça/ })).toBeVisible();
}

/**
 * Uma ação de uma área da lista (Renomear, Redesenhar, Excluir). Seleciona a área antes, como faz
 * quem usa: as ações são da área escolhida.
 */
export async function acaoDaArea(pagina: Page, acao: string, area: string) {
  const inicio = new RegExp(`^${area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  await pagina.getByRole('button', { name: inicio }).click();
  return pagina.getByRole('button', { name: `${acao} ${area}` });
}

/**
 * Clica no mapa numa fração da largura e da altura, mais um deslocamento em pixels. Traz o mapa
 * para a tela antes: no celular, focar o painel pode tê-lo rolado para fora.
 */
export async function clicarNoMapa(pagina: Page, fx: number, fy: number, dx = 0, dy = 0) {
  const mapa = pagina.locator('.leaflet-container');
  await mapa.scrollIntoViewIfNeeded();
  const caixa = (await mapa.boundingBox())!;
  await pagina.mouse.click(caixa.x + caixa.width * fx + dx, caixa.y + caixa.height * fy + dy);
}

/**
 * Escolhe o tipo de mapa (o mapa base) no seletor próprio do canto de baixo à direita, fora da
 * legenda: abre o seletor, se fechado, e marca a opção.
 */
export async function escolherTipoDeMapa(pagina: Page, nome: string) {
  const botao = pagina.getByRole('button', { name: /^Tipo de mapa/ });
  if ((await botao.getAttribute('aria-expanded')) === 'false') await botao.click();
  await pagina
    .getByRole('group', { name: 'Tipo de mapa' })
    .getByRole('radio', { name: nome })
    .click();
}

/** O botão que abre e recolhe a legenda sobre o mapa. */
export const botaoDaLegenda = (pagina: Page) =>
  pagina.getByRole('button', { name: 'Legenda', exact: true });

/**
 * O quadro da legenda, aberto. Ela começa recolhida num botão quando o mapa é estreito, como no
 * celular, e aberta quando é largo.
 */
export async function abrirLegenda(pagina: Page) {
  const botao = botaoDaLegenda(pagina);
  await expect(botao).toBeVisible();
  if ((await botao.getAttribute('aria-expanded')) === 'false') await botao.click();
  return pagina.getByRole('region', { name: 'Legenda e camadas do mapa' });
}

/** Recolhe a legenda num botão, para que ela não cubra a parte do mapa que o teste vai clicar. */
export async function recolherLegenda(pagina: Page) {
  const botao = botaoDaLegenda(pagina);
  if ((await botao.getAttribute('aria-expanded')) === 'true') await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
}

/**
 * Some com os marcadores e recolhe a legenda, para que um clique no mapa caia no mapa e não num
 * marcador nem no quadro da legenda.
 */
export async function ocultarLocais(pagina: Page) {
  const legenda = await abrirLegenda(pagina);
  await legenda.getByRole('checkbox', { name: 'Locais', exact: true }).uncheck();
  await recolherLegenda(pagina);
}

export async function consultarPorCoordenadas(pagina: Page, lat: number, lng: number) {
  await pagina.getByText('Consultar por coordenadas').click();
  await pagina.getByLabel('Latitude').fill(String(lat).replace('.', ','));
  await pagina.getByLabel('Longitude').fill(String(lng).replace('.', ','));
  await pagina.getByRole('button', { name: 'Consultar ponto' }).click();
}

/**
 * Clica num ponto geográfico dentro de um polígono desenhado no mapa. Os limites do polígono, em
 * graus, são conhecidos pela semente; a caixa do caminho SVG dá a escala em pixels. Na escala de
 * um bairro, a projeção do mapa é praticamente linear.
 */
export async function clicarNoPoligono(
  pagina: Page,
  poligono: Locator,
  limites: { oeste: number; sul: number; leste: number; norte: number },
  ponto: { lat: number; lng: number },
) {
  await esperarParado(poligono);
  const caixa = await poligono.boundingBox();
  if (!caixa) throw new Error('Polígono fora da tela');
  const x = caixa.x + ((ponto.lng - limites.oeste) / (limites.leste - limites.oeste)) * caixa.width;
  const y = caixa.y + ((limites.norte - ponto.lat) / (limites.norte - limites.sul)) * caixa.height;
  await pagina.mouse.click(x, y);
}

/** Espera o enquadramento animado do mapa terminar: a caixa do polígono para de mudar. */
export async function esperarParado(poligono: Locator) {
  let anterior = '';
  await expect
    .poll(
      async () => {
        const caixa = JSON.stringify(await poligono.boundingBox());
        const parado = caixa === anterior;
        anterior = caixa;
        return parado;
      },
      { intervals: [150, 150, 250, 400] },
    )
    .toBe(true);
}

/** Aviso que contém o texto, entre os avisos de sucesso. */
export const aviso = (pagina: Page, texto: string | RegExp) =>
  pagina.getByRole('status').filter({ hasText: texto });

/**
 * Espera o mapa parar de se mover: o deslocamento pelas setas e o enquadramento são animados. A
 * leitura de coordenadas do centro para de mudar quando o mapa para; o mouse fica fora do mapa.
 */
export async function esperarMapaParado(pagina: Page) {
  await pagina.mouse.move(0, 0);
  const leitura = pagina.locator('.coordenadas-valor');
  let anterior = '';
  await expect
    .poll(
      async () => {
        const atual = (await leitura.textContent()) ?? '';
        const parado = atual !== '' && atual === anterior;
        anterior = atual;
        return parado;
      },
      { intervals: [150, 150, 250, 400] },
    )
    .toBe(true);
}

/** O id da área escolhida, lido do parâmetro `area` da URL. */
export function areaDaUrl(pagina: Page): number | null {
  const valor = new URL(pagina.url()).searchParams.get('area');
  return valor ? Number(valor) : null;
}

/**
 * Tecla Tab até o foco chegar ao alvo, como faz quem usa só o teclado. Falha se o alvo não estiver
 * na ordem do Tab: um `focus()` direto passaria mesmo com o controle fora do alcance.
 */
export async function tabAte(pagina: Page, alvo: Locator, maximo = 80) {
  for (let i = 0; i < maximo; i++) {
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
    await pagina.keyboard.press('Tab');
  }
  await expect(alvo, `fora da ordem do Tab depois de ${maximo} teclas`).toBeFocused({
    timeout: 1,
  });
}
