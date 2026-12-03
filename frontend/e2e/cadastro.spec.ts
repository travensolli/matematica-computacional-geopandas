import { ALTERA_CADASTRO, expect, test } from './base';
import {
  abrirMapa,
  acaoDaArea,
  aviso,
  clicarNoMapa,
  clicarNoPoligono,
  esperarParado,
  ocultarLocais,
} from './auxiliares';

/* Limites do Residencial Fogaça na semente (OpenStreetMap, way/769926686). */
const FOGACA = { oeste: -45.9905, sul: -23.3211, leste: -45.9825, norte: -23.3168 };

test('desenha uma área, salva e exclui com confirmação', ALTERA_CADASTRO, async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();

  const vertices = [
    [0, 0],
    [90, -10],
    [100, 70],
    [5, 80],
  ] as const;
  for (const [dx, dy] of vertices) await clicarNoMapa(page, 0.62, 0.78, dx, dy);
  await expect(
    page.getByText('4 vértices marcados. Clique no primeiro vértice para fechar.'),
  ).toBeVisible();
  await clicarNoMapa(page, 0.62, 0.78);
  await expect(page.getByText('Polígono fechado com 4 vértices.')).toBeVisible();
  // A medida acompanha o desenho, na unidade da lista de áreas.
  await expect(page.locator('dt', { hasText: /^Área$/ })).toBeVisible();

  await page.getByLabel('Nome da área').fill('Área do teste e2e');
  await page.getByRole('button', { name: 'Salvar área' }).click();
  await expect(aviso(page, 'Área salva: “Área do teste e2e”')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Área do teste e2e/ })).toBeVisible();

  await (await acaoDaArea(page, 'Excluir', 'Área do teste e2e')).click();
  const dialogo = page.getByRole('dialog', { name: 'Excluir a área “Área do teste e2e”?' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText('“Desfazer exclusão” a traz de volta');
  await dialogo.getByRole('button', { name: 'Excluir área' }).click();
  // Sem aviso que some sozinho: uma faixa sem prazo, com o foco em "Desfazer exclusão".
  const faixa = page.getByRole('group', { name: '“Área do teste e2e” foi excluída.' });
  await expect(faixa.getByRole('button', { name: 'Desfazer exclusão' })).toBeFocused();
  await expect(page.getByRole('button', { name: /^Área do teste e2e/ })).toHaveCount(0);
  await faixa.getByRole('button', { name: 'Dispensar' }).click();
  await expect(faixa).toHaveCount(0);
});

test('Esc só pede para recomeçar o desenho com o foco no mapa', async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();
  // Acima do meio: no celular, a parte de baixo do mapa é da atribuição do mapa base.
  await clicarNoMapa(page, 0.62, 0.55);
  await clicarNoMapa(page, 0.62, 0.55, 90, -10);
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();

  // Com o foco no painel, o Esc não é com o mapa: o terceiro vértice soma aos dois.
  await page.getByRole('radio', { name: 'Nova área' }).focus();
  await page.keyboard.press('Escape');
  await clicarNoMapa(page, 0.62, 0.55, 100, 70);
  await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();

  /* Com o foco no mapa, que o clique de cada vértice já dá, o Esc recomeça. Com três vértices,
     ele pergunta antes: o desenho não se perde com uma tecla. */
  await page.keyboard.press('Escape');
  const dialogo = page.getByRole('dialog', { name: 'Recomeçar o desenho?' });
  await dialogo.getByRole('button', { name: 'Continuar desenhando' }).click();
  await expect(page.getByText(/^3 vértices marcados/)).toBeVisible();
  // O diálogo devolve o foco ao mapa, e o Esc de novo confirma.
  await page.keyboard.press('Escape');
  await dialogo.getByRole('button', { name: 'Recomeçar desenho' }).click();
  await expect(page.getByText('Nenhum vértice marcado.')).toBeVisible();
});

test('trocar de modo no meio do desenho não o apaga', async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();
  await clicarNoMapa(page, 0.62, 0.55);
  await clicarNoMapa(page, 0.62, 0.55, 90, -10);
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();
  // Pelas setas do grupo de rádios, como quem usa o teclado.
  await page.getByRole('radio', { name: 'Nova área' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Novo local' })).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();
});

test('a falha ao excluir aparece dentro do diálogo', async ({ page }) => {
  const mensagem = 'Erro interno no servidor. Tente de novo em instantes.';
  await abrirMapa(page);
  await page.route('**/api/areas/*', (rota) =>
    rota.request().method() === 'DELETE'
      ? rota.fulfill({ status: 500, json: { erro: mensagem, campo: null, detalhes: [] } })
      : rota.fallback(),
  );
  await (await acaoDaArea(page, 'Excluir', 'Residencial Fogaça')).click();
  const dialogo = page.getByRole('dialog', { name: 'Excluir a área “Residencial Fogaça”?' });
  await dialogo.getByRole('button', { name: 'Excluir área' }).click();
  await expect(dialogo.getByRole('alert')).toHaveText(mensagem);
  await expect(dialogo).toBeVisible();
});

test(
  'as sobreposições acompanham a geometria nova, mesmo chegando depois das áreas',
  ALTERA_CADASTRO,
  async ({ page }) => {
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
      await (await acaoDaArea(page, 'Renomear', 'Parque da Cidade')).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Salvar nome' }).click();
      await expect.poll(formas, { timeout: 10_000 }).not.toBe(antes);
    } finally {
      await page.request.patch(`/api/areas/${PARQUE}`, { data: { geometry: original } });
    }
  },
);

test(
  'uma escola dentro do Residencial Fogaça o torna escolar',
  ALTERA_CADASTRO,
  async ({ page }) => {
    await abrirMapa(page);
    await ocultarLocais(page);
    await page.getByRole('button', { name: /^Residencial Fogaça/ }).click();
    await page.getByRole('radio', { name: 'Novo local' }).click();

    const fogaca = page.locator('path.area-5');
    await clicarNoPoligono(page, fogaca, FOGACA, { lat: -23.3189, lng: -45.9861 });
    await expect(page.getByLabel('Latitude')).toHaveValue(/^-23,31/);
    await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Escola do teste e2e');
    await page.getByRole('button', { name: 'Salvar local' }).click();
    await expect(
      aviso(
        page,
        'Escola salva: “Escola do teste e2e”. Residencial Fogaça passou de residencial para escolar.',
      ),
    ).toBeVisible();

    // Desfaz pelo caminho do teclado: a busca de locais.
    await page.getByLabel('Buscar pelo nome').fill('escola do teste');
    await page.getByRole('button', { name: 'Excluir Escola do teste e2e' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir local' }).click();
    // A faixa de "Desfazer exclusão" diz também quem mudou de classe.
    await expect(
      page.getByRole('group', {
        name: '“Escola do teste e2e” foi excluído. Residencial Fogaça passou de escolar para residencial.',
      }),
    ).toBeVisible();
  },
);

/* Áreas e locais da semente que os testes abaixo alteram e depois devolvem como estavam. */
const VIVEIRO = 6;
const ADATEX = 77;

test('renomeia uma área pelo diálogo', ALTERA_CADASTRO, async ({ page }) => {
  await abrirMapa(page);
  try {
    await (await acaoDaArea(page, 'Renomear', 'Viveiro Municipal')).click();
    const dialogo = page.getByRole('dialog', { name: 'Renomear “Viveiro Municipal”' });
    await dialogo.getByLabel('Novo nome').fill('Viveiro do teste e2e');
    await dialogo.getByRole('button', { name: 'Salvar nome' }).click();
    await expect(aviso(page, 'Área renomeada para “Viveiro do teste e2e”.')).toBeVisible();
    await expect(dialogo).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Viveiro do teste e2e/ })).toBeVisible();
  } finally {
    await page.request.patch(`/api/areas/${VIVEIRO}`, { data: { nome: 'Viveiro Municipal' } });
  }
});

test('redesenha uma área arrastando um vértice', ALTERA_CADASTRO, async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  const areas = (await (await page.request.get('/api/areas')).json()) as {
    features: Array<{ properties: { id: number }; geometry: unknown }>;
  };
  const original = areas.features.find((a) => a.properties.id === VIVEIRO)!.geometry;
  try {
    await (await acaoDaArea(page, 'Redesenhar', 'Viveiro Municipal')).click();
    await expect(
      page.getByRole('heading', { name: 'Redesenhar “Viveiro Municipal”' }),
    ).toBeVisible();
    await expect(page.getByText('Nenhuma alteração ainda.')).toBeVisible();

    // O vértice mais a leste, puxado mais para leste: a forma muda sem cruzar a si mesma.
    const vertices = page.locator('.marker-icon:not(.marker-icon-middle)');
    await esperarParado(vertices.first());
    const centros = await vertices.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }),
    );
    const leste = centros.reduce((a, b) => (b.x > a.x ? b : a));
    await page.mouse.move(leste.x, leste.y);
    await page.mouse.down();
    await page.mouse.move(leste.x + 30, leste.y, { steps: 6 });
    await page.mouse.up();

    await expect(page.getByText('Forma alterada, ainda não salva.')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar forma' }).click();
    await expect(aviso(page, /^Forma salva: “Viveiro Municipal”/)).toBeVisible();
    const salva = (await (await page.request.get('/api/areas')).json()) as typeof areas;
    expect(salva.features.find((a) => a.properties.id === VIVEIRO)!.geometry).not.toEqual(original);
  } finally {
    await page.request.patch(`/api/areas/${VIVEIRO}`, { data: { geometry: original } });
  }
});

test('edita o nome de um local achado pela busca', ALTERA_CADASTRO, async ({ page }) => {
  await abrirMapa(page);
  try {
    await page.getByLabel('Buscar pelo nome').fill('adatex');
    await page.getByRole('button', { name: 'Editar Adatex', exact: true }).click();
    // A edição não é um cadastro novo: o seletor de modo some e um título diz o que muda.
    await expect(page.getByRole('heading', { name: 'Editar “Adatex”' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Novo local' })).toHaveCount(0);
    const nome = page.getByRole('textbox', { name: 'Nome', exact: true });
    await expect(nome).toHaveValue('Adatex');
    await nome.fill('Adatex do teste e2e');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(aviso(page, /^Indústria salva: “Adatex do teste e2e”/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Editar Adatex do teste e2e', exact: true }),
    ).toBeVisible();
    // Concluída a edição, o painel volta ao modo em que estava.
    await expect(page.getByRole('radio', { name: 'Consultar' })).toBeChecked();
  } finally {
    await page.request.patch(`/api/estabelecimentos/${ADATEX}`, { data: { nome: 'Adatex' } });
  }
});
