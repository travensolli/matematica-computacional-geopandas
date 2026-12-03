import { expect, test } from './base';
import { abrirMapa } from './auxiliares';

/* O que a interface mostra quando uma parte da API falha: o resto continua de pé, e a parte que
   falhou diz o que houve e oferece tentar de novo. */

const ERRO = { erro: 'Erro interno no servidor. Tente de novo em instantes.', campo: null };

test('no mapa, a falha das sobreposições aparece no painel', async ({ page }) => {
  await page.route('**/api/sobreposicoes', (rota) =>
    rota.fulfill({ status: 500, json: { ...ERRO, detalhes: [] } }),
  );
  await abrirMapa(page);
  const camadas = page.getByRole('region', { name: 'Camadas do mapa' });
  await expect(camadas.getByRole('alert')).toContainText('As sobreposições não carregaram.');
  await expect(camadas.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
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

test('a lista de áreas volta depois de uma falha, pelo Tentar de novo', async ({ page }) => {
  /* As áreas falham até o clique em Tentar de novo: sem isso, a tela que monta depois do erro
     pede de novo e a lista volta sozinha. Sem corpo, a mensagem vem da própria interface. */
  let falhas = 0;
  let liberado = false;
  await page.route('**/api/areas', (rota) => {
    if (rota.request().method() !== 'GET' || liberado) return rota.fallback();
    falhas += 1;
    return rota.fulfill({ status: 500, body: '' });
  });
  await page.goto('/mapa');
  const secao = page.getByRole('region', { name: 'Áreas cadastradas' });
  await expect(secao.getByRole('alert')).toHaveText(
    'O servidor teve um problema e não atendeu ao pedido (erro 500). Tente de novo em instantes.Tentar de novo',
  );
  // O pedido e uma única nova tentativa automática, ao menos.
  expect(falhas).toBeGreaterThanOrEqual(2);
  liberado = true;
  await secao.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(secao.getByRole('button', { name: /^Residencial Fogaça/ })).toBeVisible();
  await expect(secao.getByRole('alert')).toHaveCount(0);
});
