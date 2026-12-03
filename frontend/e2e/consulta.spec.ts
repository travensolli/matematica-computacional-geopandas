import { expect, test } from './base';
import {
  abrirMapa,
  consultarPorCoordenadas,
  esperarParado,
  escolherTipoDeMapa,
  ocultarLocais,
  ROTA_POLO,
} from './auxiliares';

test('um ponto no polo industrial é escolar e industrial', async ({ page }) => {
  await page.goto(ROTA_POLO);
  await expect(page.getByRole('heading', { name: 'Área escolar e industrial' })).toBeVisible();
  await expect(page.getByText('p ∈ Polo industrial da Via Dutra')).toBeVisible();
  await expect(page.getByText('classes(p) = {escolar, industrial}')).toBeVisible();
});

test('a Fatec está em duas áreas escolares, uma dentro da outra', async ({ page }) => {
  await page.goto('/mapa?lat=-23.29521&lng=-45.96692');
  await expect(page.getByRole('heading', { name: 'Área escolar' })).toBeVisible();
  await expect(page.getByText('Pertence a 2 de 7 áreas:')).toBeVisible();
  await expect(page.getByText('classes(p) = {escolar} ∪ {escolar} = {escolar}')).toBeVisible();
});

test('consulta por coordenadas, sem usar o mouse', async ({ page }) => {
  await abrirMapa(page);
  await consultarPorCoordenadas(page, -23.342, -45.93);
  await expect(
    page.getByRole('heading', { name: 'O ponto não está em nenhuma área cadastrada' }),
  ).toBeVisible();
  await expect(page.getByText('∀ a ∈ A: p ∉ a')).toBeVisible();
  await expect(page).toHaveURL(/lat=-23\.342000&lng=-45\.930000/);
  // O resultado também chega ao leitor de tela, por uma região viva que existe desde o início.
  await expect(
    page.getByRole('status').filter({ hasText: 'O ponto não está em nenhuma área cadastrada' }),
  ).toHaveCount(1);
});

test('consultar vários pontos não enche o histórico: Voltar sai do mapa', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Mapa' })
    .click();
  await expect(page.getByRole('button', { name: /^Residencial Fogaça/ })).toBeVisible();
  await consultarPorCoordenadas(page, -23.342, -45.93);
  await expect(page).toHaveURL(/lat=-23\.342000/);
  await page.getByLabel('Latitude').fill('-23,3');
  await page.getByRole('button', { name: 'Consultar ponto' }).click();
  await expect(page).toHaveURL(/lat=-23\.300000/);
  await page.goBack();
  await expect(page).toHaveTitle('Teoria – Conjuntos no mapa');
});

test('o cursor sobre o mapa é a mira de consulta', async ({ page }) => {
  await abrirMapa(page);
  await expect(page.locator('.leaflet-container')).toHaveCSS('cursor', 'crosshair');
});

test('os controles do mapa falam português e seguem a interface', async ({ page, isMobile }) => {
  await abrirMapa(page);
  const aproximar = page.getByRole('button', { name: 'Aproximar' });
  await expect(aproximar).toBeVisible();
  await expect(page.getByRole('button', { name: 'Afastar' })).toBeVisible();
  // O mesmo piso de alvo dos botões do painel: 44 px no toque, 32 px com mouse.
  expect((await aproximar.boundingBox())?.height).toBeGreaterThanOrEqual(isMobile ? 44 : 32);
  await expect(page.locator('.leaflet-container')).toHaveCSS('font-family', /^"?Atkinson/);
});

test('clicar num marcador consulta o local e o destaca na lista', async ({ page }) => {
  // Aberto na Fatec, no zoom de bairro: a mira da consulta fica sobre o marcador dela. A mira
  // não recebe clique, que cai no marcador por baixo.
  await abrirMapa(page, '/mapa?lat=-23.29521&lng=-45.96692');
  // Os locais chegam depois das áreas (são quase seis mil): o marcador precisa estar no mapa.
  await expect(page.locator('.leaflet-marker-pane .marcador-escola').first()).toBeVisible();
  const mira = page.locator('.icone-consulta');
  const caixa = (await mira.boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  // A consulta vai para a posição exata do marcador, escrita com as 6 casas da URL.
  await expect(page).toHaveURL(/lat=-23\.295210&lng=-45\.966920/);
  await expect(page.getByRole('heading', { name: 'Área escolar' })).toBeVisible();
  const lista = page.getByRole('region', { name: 'Locais', exact: true });
  await expect(lista.getByRole('listitem').filter({ hasText: 'Fatec Jacareí' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('o clique no mapa consulta o ponto clicado', async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('button', { name: /^Viveiro Municipal/ }).click();
  // No celular a lista fica abaixo do mapa: volta o mapa para a tela antes de clicar nele.
  await page.locator('.leaflet-container').scrollIntoViewIfNeeded();
  const viveiro = page.locator('path.area-6');
  await esperarParado(viveiro);
  const caixa = await viveiro.boundingBox();
  await page.mouse.click(caixa!.x + caixa!.width / 2, caixa!.y + caixa!.height / 2);
  await expect(page.getByText('p ∈ Viveiro Municipal')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'O ponto está numa área ainda sem locais' }),
  ).toBeVisible();
});

test('o mapa base troca para a imagem de satélite', async ({ page, blocos }) => {
  await abrirMapa(page);
  await expect(page.locator('.leaflet-layer.fundo-carta')).toHaveCount(1);
  await escolherTipoDeMapa(page, 'Satélite');
  await expect(page.locator('.leaflet-layer.fundo-satelite')).toHaveCount(1);
  await expect(page.locator('.leaflet-layer.fundo-carta')).toHaveCount(0);
  // O tom do fundo escolhe as cores do mapa e dos controles sobre ele.
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo-tom', 'escuro');
  await expect.poll(() => blocos.some((url) => url.includes('/World_Imagery/'))).toBe(true);
});
