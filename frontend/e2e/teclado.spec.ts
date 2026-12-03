import { ALTERA_CADASTRO, expect, test } from './base';
import {
  abrirMapa,
  areaDaUrl,
  aviso,
  clicarNoMapa,
  esperarMapaParado,
  ocultarLocais,
  tabAte,
} from './auxiliares';

/*
 * Fase 4 do plano: o trabalho não se perde e nada exige o mouse. O fluxo inteiro (desenhar,
 * salvar, redesenhar, excluir e desfazer) só com o teclado, chegando a cada controle pelo Tab; o
 * rascunho que volta depois de recarregar; e as alças do Geoman fora da ordem do Tab.
 */

test(
  'desenha, salva, redesenha, exclui e desfaz só com o teclado',
  ALTERA_CADASTRO,
  async ({ page }) => {
    await abrirMapa(page);
    await tabAte(page, page.getByRole('radio', { name: 'Consultar' }));
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Nova área' })).toBeChecked();

    // O botão leva o foco ao mapa, onde as setas deslocam a mira e Enter marca o vértice.
    await tabAte(page, page.getByRole('button', { name: 'Desenhar com o teclado no mapa' }));
    await page.keyboard.press('Enter');
    await expect(page.locator('.leaflet-container')).toBeFocused();
    const setas = ['ArrowRight', 'ArrowDown', 'ArrowLeft', null];
    for (const [indice, seta] of setas.entries()) {
      await esperarMapaParado(page);
      await page.keyboard.press('Enter');
      const marcados = indice === 0 ? '1 vértice marcado' : `${indice + 1} vértices marcados`;
      await expect(page.getByText(new RegExp(`^${marcados}`))).toBeVisible();
      if (seta) await page.keyboard.press(seta);
    }
    // Backspace desfaz o último, e Enter o marca de novo.
    await page.keyboard.press('Backspace');
    await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/^4 vértices marcados/)).toBeVisible();

    // A mira volta ao primeiro vértice, e Enter nele fecha o polígono.
    await page.keyboard.press('ArrowUp');
    await esperarMapaParado(page);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Polígono fechado com 4 vértices.')).toBeVisible();
    // Fechado o polígono, o foco vai para o nome (4.3.2); Enter no campo salva.
    await expect(page.getByLabel('Nome da área')).toBeFocused();
    await page.keyboard.type('Área do teclado e2e');
    await page.keyboard.press('Enter');
    await expect(aviso(page, 'Área salva: “Área do teclado e2e”')).toBeVisible();

    const botaoDaArea = page.getByRole('button', { name: /^Área do teclado e2e/ });
    await expect(botaoDaArea).toBeFocused();
    const id = areaDaUrl(page);
    expect(id).not.toBeNull();
    try {
      // Redesenhar: o foco vai ao título; "Inserir depois" cria um vértice no meio da aresta.
      await tabAte(page, page.getByRole('button', { name: 'Redesenhar Área do teclado e2e' }), 5);
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('heading', { name: 'Redesenhar “Área do teclado e2e”' }),
      ).toBeFocused();
      await expect(page.getByText('Vértice 1 de 4')).toBeVisible();
      await tabAte(page, page.getByRole('button', { name: 'Inserir depois' }));
      await page.keyboard.press('Enter');
      await expect(page.getByText('Vértice 2 de 5')).toBeVisible();
      await tabAte(page, page.getByRole('button', { name: 'Salvar forma' }));
      await page.keyboard.press('Enter');
      await expect(aviso(page, /^Forma salva: “Área do teclado e2e”/)).toBeVisible();
      await expect(botaoDaArea).toBeFocused();

      // Excluir e desfazer: o foco vai para "Desfazer exclusão" e, depois, de volta à área.
      await tabAte(page, page.getByRole('button', { name: 'Excluir Área do teclado e2e' }), 5);
      await page.keyboard.press('Enter');
      const dialogo = page.getByRole('dialog', {
        name: 'Excluir a área “Área do teclado e2e”?',
      });
      await tabAte(page, dialogo.getByRole('button', { name: 'Excluir área' }), 10);
      await page.keyboard.press('Enter');
      const desfazer = page
        .getByRole('group', { name: '“Área do teclado e2e” foi excluída.' })
        .getByRole('button', { name: 'Desfazer exclusão' });
      await expect(desfazer).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(aviso(page, '“Área do teclado e2e” foi restaurada.')).toBeVisible();
      await expect(botaoDaArea).toBeFocused();
      // Restaurada com o mesmo id: os endereços que apontavam para ela continuam valendo.
      expect(areaDaUrl(page)).toBe(id);
    } finally {
      await page.request.delete(`/api/areas/${id}`);
    }
  },
);

test('recarregar no meio do desenho oferece o rascunho de volta', async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();
  await clicarNoMapa(page, 0.62, 0.55);
  await clicarNoMapa(page, 0.62, 0.55, 90, -10);
  await clicarNoMapa(page, 0.62, 0.55, 100, 70);
  await page.getByLabel('Nome da área').fill('Rascunho e2e');
  await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();

  await page.reload();
  const oferta = page.getByRole('group', {
    name: 'Você deixou um rascunho nesta tela: um desenho com 3 vértices, “Rascunho e2e”.',
  });
  await oferta.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('radio', { name: 'Nova área' })).toBeChecked();
  await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();
  await expect(page.getByLabel('Nome da área')).toHaveValue('Rascunho e2e');
  // O desenho volta também ao mapa.
  await expect(page.locator('path.vertice-desenho')).toHaveCount(3);
});

test('as alças do redesenho ficam fora da ordem do Tab', async ({ page }) => {
  await abrirMapa(page);
  // O Polo industrial da Via Dutra, com 81 vértices, é a maior área da semente.
  await page.getByRole('button', { name: /^Polo industrial da Via Dutra/ }).click();
  await page.getByRole('button', { name: 'Redesenhar Polo industrial da Via Dutra' }).click();
  // Uma alça por vértice e uma por ponto médio de aresta.
  await expect(page.locator('.marker-icon')).toHaveCount(162);
  await expect(page.locator('.marker-icon:not([tabindex="-1"])')).toHaveCount(0);
  await expect(page.locator('.marker-icon:not([aria-hidden="true"])')).toHaveCount(0);
  // O caminho do teclado é o navegador de vértices.
  await expect(page.getByText('Vértice 1 de 81')).toBeVisible();
});
