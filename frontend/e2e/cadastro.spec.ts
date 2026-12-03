import { expect, test } from '@playwright/test';
import {
  abrirMapa,
  aviso,
  clicarNoPoligono,
  esperarParado,
  ocultarEstabelecimentos,
} from './auxiliares';

/* Limites do Residencial Fogaça na semente (OpenStreetMap, way/769926686). */
const FOGACA = { oeste: -45.9905, sul: -23.3211, leste: -45.9825, norte: -23.3168 };

test('desenha uma área, salva e exclui com confirmação', async ({ page }) => {
  await abrirMapa(page);
  await ocultarEstabelecimentos(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();

  const mapa = (await page.locator('.leaflet-container').boundingBox())!;
  const x = mapa.x + mapa.width * 0.62;
  const y = mapa.y + mapa.height * 0.78;
  const vertices = [
    [x, y],
    [x + 90, y - 10],
    [x + 100, y + 70],
    [x + 5, y + 80],
  ] as const;
  for (const [vx, vy] of vertices) await page.mouse.click(vx, vy);
  await expect(
    page.getByText('4 vértices marcados. Clique no primeiro vértice para fechar.'),
  ).toBeVisible();
  await page.mouse.click(vertices[0][0], vertices[0][1]);
  await expect(page.getByText('Polígono fechado com 4 vértices.')).toBeVisible();

  await page.getByLabel('Nome da área').fill('Área do teste e2e');
  await page.getByRole('button', { name: 'Salvar área' }).click();
  await expect(aviso(page, 'Área salva: “Área do teste e2e”')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Área do teste e2e/ })).toBeVisible();

  await page.getByRole('button', { name: 'Excluir Área do teste e2e' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Excluir a área “Área do teste e2e”?' });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Excluir área' }).click();
  await expect(aviso(page, 'Área excluída: “Área do teste e2e”.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Área do teste e2e/ })).toHaveCount(0);
});

test('Esc só recomeça o desenho com o foco no mapa', async ({ page }) => {
  await abrirMapa(page);
  await ocultarEstabelecimentos(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();
  const mapa = (await page.locator('.leaflet-container').boundingBox())!;
  const x = mapa.x + mapa.width * 0.62;
  const y = mapa.y + mapa.height * 0.78;
  await page.mouse.click(x, y);
  await page.mouse.click(x + 90, y - 10);
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();

  // Com o foco no painel, o Esc não é com o mapa: o terceiro vértice soma aos dois.
  await page.getByRole('radio', { name: 'Nova área' }).focus();
  await page.keyboard.press('Escape');
  await page.mouse.click(x + 100, y + 70);
  await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();

  // Com o foco no mapa, que o clique de cada vértice já dá, o Esc recomeça.
  await page.keyboard.press('Escape');
  await expect(page.getByText('Nenhum vértice marcado.')).toBeVisible();
});

test('a falha ao excluir aparece dentro do diálogo', async ({ page }) => {
  const mensagem = 'Erro interno no servidor. Tente de novo em instantes.';
  await abrirMapa(page);
  await page.route('**/api/areas/*', (rota) =>
    rota.request().method() === 'DELETE'
      ? rota.fulfill({ status: 500, json: { erro: mensagem, campo: null, detalhes: [] } })
      : rota.fallback(),
  );
  await page.getByRole('button', { name: 'Excluir Residencial Fogaça' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Excluir a área “Residencial Fogaça”?' });
  await dialogo.getByRole('button', { name: 'Excluir área' }).click();
  await expect(dialogo.getByRole('alert')).toHaveText(mensagem);
  await expect(dialogo).toBeVisible();
});

test('as sobreposições acompanham a geometria nova, mesmo chegando depois das áreas', async ({
  page,
}) => {
  /* O Parque da Cidade (id 7) fica inteiro dentro de duas áreas. Deslocado 30 m para leste,
     muda a forma das duas sobreposições sem mudar quantas são. */
  const PARQUE = 7;
  await abrirMapa(page);
  const areas = (await (await page.request.get('/api/areas')).json()) as {
    features: Array<{ properties: { id: number }; geometry: { coordinates: number[][][] } }>;
  };
  const original = areas.features.find((a) => a.properties.id === PARQUE)!.geometry;
  const deslocada = {
    type: 'Polygon',
    coordinates: original.coordinates.map((anel) => anel.map(([x, y]) => [x! + 0.0003, y])),
  };
  const sobreposicoes = page.locator('path[stroke-dasharray="2 4"]');
  const formas = async () =>
    (await sobreposicoes.evaluateAll((ps) => ps.map((p) => p.getAttribute('d')))).join();
  await esperarParado(sobreposicoes.first());
  const antes = await formas();

  // As sobreposições respondem depois das áreas, como acontece quando o cálculo demora.
  await page.route('**/api/sobreposicoes', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1500));
    await rota.fallback();
  });
  try {
    await page.request.patch(`/api/areas/${PARQUE}`, { data: { geometry: deslocada } });
    // Qualquer edição pela interface recarrega o cadastro: aqui, renomear sem mudar o nome.
    await page.getByRole('button', { name: 'Renomear Parque da Cidade' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar nome' }).click();
    await expect.poll(formas, { timeout: 10_000 }).not.toBe(antes);
  } finally {
    await page.request.patch(`/api/areas/${PARQUE}`, { data: { geometry: original } });
  }
});

test('uma escola dentro do Residencial Fogaça o torna escolar', async ({ page }) => {
  await abrirMapa(page);
  await ocultarEstabelecimentos(page);
  await page.getByRole('button', { name: /^Residencial Fogaça/ }).click();
  await page.getByRole('radio', { name: 'Estabelecimento' }).click();

  const fogaca = page.locator('path[stroke="var(--residencial-traco)"]').first();
  await clicarNoPoligono(page, fogaca, FOGACA, { lat: -23.3189, lng: -45.9861 });
  await expect(page.getByText(/^Local: -23,31/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Escola do teste e2e');
  await page.getByRole('button', { name: 'Salvar estabelecimento' }).click();
  await expect(
    aviso(
      page,
      'Escola salva: “Escola do teste e2e”. Residencial Fogaça passou de residencial para escolar.',
    ),
  ).toBeVisible();

  // Desfaz pelo caminho do teclado: a busca de estabelecimentos.
  await page.getByLabel('Buscar pelo nome').fill('escola do teste');
  await page.getByRole('button', { name: 'Excluir Escola do teste e2e' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir estabelecimento' }).click();
  await expect(aviso(page, 'Residencial Fogaça passou de escolar para residencial')).toBeVisible();
});
