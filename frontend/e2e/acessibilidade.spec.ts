import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './base';
import { abrirLegenda, abrirMapa, acaoDaArea, ROTA_POLO } from './auxiliares';

/*
 * O axe em cada tela e nos estados que mudam a página: tema escuro, 404, diálogo aberto, cada
 * ferramenta do mapa, cada parada da folha no celular e a legenda aberta (7.4). Violação séria ou
 * crítica reprova; a moderada é anotada no relatório do teste, sem reprovar, até zerar.
 */

const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function semViolacoesGraves(pagina: Page, estado: string) {
  await pagina.waitForLoadState('networkidle');
  const resultado = await new AxeBuilder({ page: pagina }).withTags(ETIQUETAS).analyze();
  const resumo = (violacoes: typeof resultado.violations) =>
    violacoes.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  const moderadas = resultado.violations.filter((v) => v.impact === 'moderate');
  for (const linha of resumo(moderadas)) {
    test.info().annotations.push({ type: `axe moderada (${estado})`, description: linha });
  }
  const graves = resultado.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(resumo(graves), estado).toEqual([]);
}

const ROTAS = ['/', '/mapa', ROTA_POLO, '/operacoes?a=3&b=4&op=uniao', '/carta', '/nao-existe'];

for (const tema of ['claro', 'escuro'] as const) {
  test.describe(`tema ${tema}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((escolhido) => localStorage.setItem('tema', escolhido), tema);
    });

    for (const rota of ROTAS) {
      test(`sem violações sérias de acessibilidade em ${rota}`, async ({ page }) => {
        await page.goto(rota);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await semViolacoesGraves(page, `${rota}, tema ${tema}`);
      });
    }
  });
}

test('sem violações sérias com o diálogo de exclusão aberto', async ({ page }) => {
  await abrirMapa(page);
  await (await acaoDaArea(page, 'Excluir', 'Residencial Fogaça')).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await semViolacoesGraves(page, 'diálogo de exclusão');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
});

test('sem violações sérias em cada ferramenta do mapa', async ({ page }) => {
  await abrirMapa(page);
  for (const ferramenta of ['Nova área', 'Novo local', 'Consultar']) {
    await page.getByRole('radio', { name: ferramenta }).click();
    await expect(page.getByRole('radio', { name: ferramenta })).toBeChecked();
    await semViolacoesGraves(page, `ferramenta ${ferramenta}`);
  }
  await (await acaoDaArea(page, 'Redesenhar', 'Residencial Fogaça')).click();
  await expect(
    page.getByRole('heading', { name: 'Redesenhar “Residencial Fogaça”' }),
  ).toBeVisible();
  await semViolacoesGraves(page, 'redesenho');
  await page.getByRole('button', { name: 'Cancelar' }).click();
});

test('sem violações sérias com a legenda aberta, a busca e o tema abertos', async ({ page }) => {
  await abrirMapa(page);
  await abrirLegenda(page);
  await semViolacoesGraves(page, 'legenda aberta');
  await page.getByLabel('Buscar área ou local').fill('fatec');
  await expect(page.getByRole('list', { name: 'Resultados da busca' })).toBeVisible();
  await semViolacoesGraves(page, 'resultados da busca');
  await page.getByRole('button', { name: /^Tema:/ }).click();
  await expect(page.getByRole('group', { name: 'Tema' })).toBeVisible();
  await semViolacoesGraves(page, 'escolha do tema');
});

test('sem violações sérias em cada parada da folha', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A folha só existe no celular.');
  await page.goto(ROTA_POLO);
  const barra = page.getByRole('button', { name: /^Painel do mapa/ });
  const telaCheia = page.getByRole('button', { name: 'Painel em tela cheia' });
  await expect(barra).toHaveAttribute('aria-expanded', 'true');
  await semViolacoesGraves(page, 'folha na metade');
  await telaCheia.click();
  await expect(telaCheia).toHaveAttribute('aria-pressed', 'true');
  await semViolacoesGraves(page, 'folha em tela cheia');
  await telaCheia.click();
  await barra.click();
  await expect(barra).toHaveAttribute('aria-expanded', 'false');
  await semViolacoesGraves(page, 'folha recolhida');
});
