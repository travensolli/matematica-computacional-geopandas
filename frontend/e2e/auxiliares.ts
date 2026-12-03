import { expect, type Locator, type Page } from '@playwright/test';

export const ROTA_POLO = '/mapa?lat=-23.285&lng=-45.98';

/** Abre o mapa e espera as áreas da semente chegarem. */
export async function abrirMapa(pagina: Page, caminho = '/mapa') {
  await pagina.goto(caminho);
  await expect(pagina.locator('.leaflet-container')).toBeVisible();
  await expect(pagina.getByRole('button', { name: /^Residencial Fogaça/ })).toBeVisible();
}

/** Some com os marcadores, para que um clique no mapa caia no mapa e não num marcador. */
export async function ocultarEstabelecimentos(pagina: Page) {
  await pagina.getByRole('checkbox', { name: 'Escolas e indústrias' }).uncheck();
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
