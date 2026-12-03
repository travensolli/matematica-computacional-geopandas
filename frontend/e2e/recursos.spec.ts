import { readFile } from 'node:fs/promises';
import { expect, test } from './base';
import { abrirLegenda, abrirMapa, aviso, esperarParado, ROTA_POLO } from './auxiliares';

/* Os recursos de mapa e de conteúdo da fase 5, no navegador de verdade. */

const FATEC = { latitude: -23.29521, longitude: -45.96692 };

test('a lista de locais aparece sem digitar, com filtro por tipo e contagem', async ({ page }) => {
  await abrirMapa(page);
  const locais = page.getByRole('list', { name: 'Locais cadastrados' });
  await expect(locais.getByRole('listitem')).toHaveCount(25);
  const tipos = page.getByRole('radiogroup', { name: 'Filtrar locais por tipo' });
  const industrias = tipos.getByRole('radio', { name: /^Indústrias \(\d+\)$/ });
  const total = Number((await industrias.textContent())?.match(/\d+/)?.[0]);
  await industrias.click();
  await expect(page.getByText(new RegExp(`^${total} locais? de \\d+`))).toBeVisible();
  for (const item of await locais.getByRole('listitem').all()) {
    await expect(item).toContainText('Indústria');
  }
});

test('as sobreposições entre áreas aparecem em texto, com a área', async ({ page }) => {
  await abrirMapa(page);
  const lista = page.getByRole('list', { name: 'Sobreposições entre áreas' });
  await expect(lista.getByRole('listitem').first()).toContainText('∩');
  await expect(lista.getByRole('listitem').first()).toContainText(/(m²|ha|km²)$/);

  // Com a camada desligada na legenda, "Mostrar" a liga de volta e leva o mapa até ela.
  const camada = (await abrirLegenda(page)).getByRole('checkbox', {
    name: /^Sobreposições \(A ∩ B\)/,
  });
  await camada.uncheck();
  const desenhos = page.locator('path.sobreposicao');
  await expect(desenhos).toHaveCount(0);
  const area = page.locator('.leaflet-container path.leaflet-interactive').first();
  await esperarParado(area);
  const vistaAntes = await area.getAttribute('d');

  await lista
    .getByRole('button', { name: /^Mostrar a sobreposição de / })
    .first()
    .click();
  await expect(camada).toBeChecked();
  await expect(desenhos.first()).toBeAttached();
  await esperarParado(area);
  expect(await area.getAttribute('d')).not.toBe(vistaAntes);
});

test.describe('compartilhar', () => {
  test('no computador, "Copiar link" copia o endereço da consulta', async ({
    page,
    context,
    isMobile,
  }) => {
    test.skip(isMobile, 'no celular o botão abre a folha do sistema');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(ROTA_POLO);
    await page.getByRole('button', { name: 'Copiar link' }).click();
    await expect(aviso(page, 'Link copiado.')).toBeVisible();
    const copiado = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiado).toBe(page.url());
    expect(new URL(copiado).searchParams.get('lat')).toBe('-23.285');
  });

  test('no celular com Web Share, o botão abre a folha do sistema', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'só no toque');
    /* O Chromium de teste não tem a folha de compartilhar: a do celular é simulada, e o teste
       confere o que a página entrega a ela. */
    await page.addInitScript(() => {
      const janela = window as unknown as { compartilhado?: ShareData };
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (dados: ShareData) => {
          janela.compartilhado = dados;
          return Promise.resolve();
        },
      });
    });
    await page.goto(ROTA_POLO);
    await page.getByRole('button', { name: 'Compartilhar' }).click();
    const compartilhado = await page.evaluate(
      () => (window as unknown as { compartilhado?: ShareData }).compartilhado,
    );
    expect(compartilhado?.url).toBe(page.url());
    expect(compartilhado?.title).toMatch(/^Consulta no mapa: /);
  });

  test('o mapa base vai na URL e passa de uma tela para a outra', async ({ page }) => {
    await page.goto('/mapa?fundo=satelite');
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo', 'satelite');
    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Operações' })
      .click();
    await expect(page).toHaveURL(/\/operacoes\?.*fundo=satelite/);
    await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo', 'satelite');
  });

  test('com outro mapa base lembrado, o link da Teoria ainda leva ao produto', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fundo-do-mapa', 'satelite'));
    await page.goto('/operacoes#produto');
    await expect(page).toHaveURL(/\/operacoes\?fundo=satelite#produto$/);
    const produto = page.getByRole('region', { name: /Produto cartesiano/ });
    await expect(produto.getByRole('table')).toBeVisible();
    await expect(produto.getByRole('heading', { name: /Produto cartesiano/ })).toBeInViewport();
  });
});

test.describe('onde estou', () => {
  test('com a permissão, o mapa vai até a pessoa e a marca', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ ...FATEC, accuracy: 30 });
    await abrirMapa(page);
    await page.getByRole('button', { name: 'Mostrar onde estou' }).click();
    await expect(aviso(page, 'O mapa foi até você, com precisão de 30 m.')).toBeVisible();
    await expect(page.locator('path.onde-estou-ponto')).toHaveCount(1);
    await expect(page.locator('path.onde-estou-precisao')).toHaveCount(1);
  });

  test('fora do contorno de Jacareí, mesmo dentro do retângulo dele, o aviso diz', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['geolocation']);
    /* Um canto do retângulo que envolve o município, já fora dele (a uns 10 km da divisa). */
    await context.setGeolocation({ latitude: -23.41237, longitude: -46.14261, accuracy: 30 });
    await abrirMapa(page);
    await page.getByRole('button', { name: 'Mostrar onde estou' }).click();
    await expect(
      aviso(
        page,
        'O mapa foi até você, com precisão de 30 m. Você está fora de Jacareí, onde ficam as áreas.',
      ),
    ).toBeVisible();
  });

  test('sem a permissão, o aviso diz como liberar', async ({ page, context }) => {
    await context.clearPermissions();
    await abrirMapa(page);
    await page.getByRole('button', { name: 'Mostrar onde estou' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'A localização não foi liberada.' }),
    ).toBeVisible();
    await expect(page.locator('path.onde-estou-ponto')).toHaveCount(0);
  });
});

test('a busca única acha uma área ou um local e leva ao mapa', async ({ page }) => {
  await abrirMapa(page);
  await page.getByLabel('Buscar área ou local').fill('fatec');
  const resultados = page.getByRole('list', { name: 'Resultados da busca' });
  await expect(resultados.getByRole('button', { name: /^Fatec Jacareí Escola/ })).toBeVisible();
  await resultados.getByRole('button', { name: /^Entorno da Fatec Jacareí Área/ }).click();
  await expect(page).toHaveURL(/area=\d+/);
  await expect(
    page.getByRole('button', { name: /^Entorno da Fatec Jacareí/ }).first(),
  ).toBeVisible();
});

test('a ajuda da notação leva ao conceito na Teoria', async ({ page }) => {
  await page.goto(ROTA_POLO);
  await page.getByText('O que quer dizer esta notação?').click();
  await page.getByRole('link', { name: 'Pertinência na Teoria' }).click();
  await expect(page).toHaveURL(/\/#pertinencia$/);
  await expect(page.getByRole('heading', { name: 'Pertinência', level: 3 })).toBeInViewport();
});

test('na legenda, U e A ∩ B levam ao conceito na Teoria', async ({ page }) => {
  await abrirMapa(page);
  const legenda = await abrirLegenda(page);
  await expect(legenda.getByRole('link', { name: 'Intersecção na Teoria' })).toHaveAttribute(
    'href',
    '/#interseccao',
  );
  await legenda.getByRole('link', { name: 'Universo na Teoria' }).click();
  await expect(page).toHaveURL(/\/#universo$/);
  await expect(
    page.getByRole('heading', { name: 'Diagrama de Venn e universo', level: 3 }),
  ).toBeInViewport();
});

test.describe('exportar', () => {
  test('baixa as áreas em GeoJSON e em CSV', async ({ page }) => {
    await abrirMapa(page);
    const [geojson] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Baixar as áreas em GeoJSON' }).click(),
    ]);
    expect(geojson.suggestedFilename()).toMatch(/^areas-jacarei-\d{4}-\d{2}-\d{2}\.geojson$/);
    const colecao = JSON.parse(await readFile(await geojson.path(), 'utf8')) as {
      features: Array<{ properties: { nome: string } }>;
    };
    expect(colecao.features.map((f) => f.properties.nome)).toContain('Residencial Fogaça');

    const [csv] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Baixar as áreas em CSV' }).click(),
    ]);
    expect(csv.suggestedFilename()).toMatch(/\.csv$/);
    const texto = await readFile(await csv.path(), 'utf8');
    expect(texto.startsWith('﻿id;nome;classes;')).toBe(true);
    expect(texto).toContain(';Residencial Fogaça;');
  });

  test('a Teoria impressa sai clara e sem a navegação, mesmo no tema escuro', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tema', 'escuro'));
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/tema-escuro/);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('banner')).toBeHidden();
    await expect(page.getByRole('link', { name: 'Abrir o mapa' })).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(20, 33, 43)');
    await page.emulateMedia({ media: 'screen' });
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(231, 237, 242)');
  });
});

test('o tema volta ao automático e segue o sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/tema-escuro/);
  await page.getByRole('button', { name: 'Tema: automático' }).click();
  await page.getByRole('radio', { name: 'Claro' }).check();
  await expect(html).not.toHaveClass(/tema-escuro/);
  await page.reload();
  await expect(html).not.toHaveClass(/tema-escuro/);
  await page.getByRole('button', { name: 'Tema: claro' }).click();
  await page.getByRole('radio', { name: /^Automático/ }).check();
  await expect(html).toHaveClass(/tema-escuro/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).not.toHaveClass(/tema-escuro/);
});

test('o tema muda com o clique no texto da opção, fora do círculo do rádio', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tema: automático' }).click();
  await page.getByRole('group', { name: 'Tema' }).getByText('Escuro', { exact: true }).click();
  await expect(page.locator('html')).toHaveClass(/tema-escuro/);
  await expect(page.getByRole('button', { name: 'Tema: escuro' })).toBeVisible();
});

test('sem áreas, Operações leva a desenhar uma no mapa', async ({ page }) => {
  await page.route('**/api/areas', (rota) =>
    rota.request().method() === 'GET'
      ? rota.fulfill({ json: { type: 'FeatureCollection', features: [] } })
      : rota.fallback(),
  );
  await page.goto('/operacoes');
  await page.getByRole('link', { name: 'Desenhar uma área no mapa' }).click();
  await expect(page).toHaveURL(/\/mapa$/);
  await expect(page.getByRole('radio', { name: 'Nova área' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Desenhar a primeira área' })).toBeVisible();
});
