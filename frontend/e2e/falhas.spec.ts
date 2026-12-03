import { expect, test } from '@playwright/test';
import { abrirMapa } from './auxiliares';

/* O que a interface mostra quando uma parte da API falha: o resto continua de pé, e a parte que
   falhou diz o que houve e oferece tentar de novo. */

const ERRO = { erro: 'Erro interno no servidor. Tente de novo em instantes.', campo: null };

test('no mapa, a falha das sobreposições aparece junto da legenda', async ({ page }) => {
  await page.route('**/api/sobreposicoes', (rota) =>
    rota.fulfill({ status: 500, json: { ...ERRO, detalhes: [] } }),
  );
  await abrirMapa(page);
  const legenda = page.getByRole('region', { name: 'Legenda' });
  await expect(legenda.getByRole('alert')).toContainText('As sobreposições não carregaram.');
  await expect(legenda.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});

test('em Operações, a falha das relações entre A e B não fica carregando para sempre', async ({
  page,
}) => {
  await page.route('**/api/conjuntos/relacoes*', (rota) =>
    rota.fulfill({ status: 500, json: { ...ERRO, detalhes: [] } }),
  );
  await page.goto('/operacoes');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Erro interno no servidor' }),
  ).toBeVisible();
  await expect(page.getByRole('status', { name: 'Comparando as áreas' })).toHaveCount(0);
});
