import { expect, test } from './base';
import {
  abrirLegenda,
  abrirMapa,
  botaoDaLegenda,
  clicarNoMapa,
  escolherTipoDeMapa,
  ocultarLocais,
  recolherLegenda,
} from './auxiliares';

/* A cartografia do mapa (fase 3 do plano): legenda com as camadas, mapas base e falhas deles,
   elementos do mapa (escala, norte, coordenadas, gratícula), rótulos e a carta impressa. */

const FATEC = '/mapa?lat=-23.29521&lng=-45.96692';

test('a legenda desliga uma classe no mapa e na lista, e "Mostrar todas" volta', async ({
  page,
}) => {
  await abrirMapa(page);
  const distrito = page.locator('path.area-4');
  await expect(distrito).toHaveCount(1);
  const legenda = await abrirLegenda(page);
  const industrial = legenda.getByRole('checkbox', { name: /^Industrial/ });
  await industrial.uncheck();

  await expect(distrito).toHaveCount(0);
  const secao = page.getByRole('region', { name: 'Áreas cadastradas' });
  await expect(secao.getByRole('button', { name: /^Distrito industrial/ })).toHaveCount(0);
  await expect(secao.getByText(/^6 áreas à vista de 7: as outras classes/)).toBeVisible();

  await secao.getByRole('button', { name: 'Mostrar todas' }).click();
  await expect(distrito).toHaveCount(1);
  await expect(industrial).toBeChecked();
  await expect(secao.getByText('7 áreas', { exact: true })).toBeVisible();
});

test('o tipo de mapa fica à vista fora da legenda, mesmo com ela recolhida', async ({ page }) => {
  await abrirMapa(page);
  await recolherLegenda(page);
  const botao = page.getByRole('button', { name: 'Tipo de mapa: Carta' });
  await expect(botao).toBeVisible();
  await expect(botao).toBeInViewport();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  const opcoes = page.getByRole('group', { name: 'Tipo de mapa' });
  for (const nome of ['Carta', 'Topográfica', 'Satélite', 'Fundo neutro']) {
    await expect(opcoes.getByRole('radio', { name: nome })).toBeVisible();
  }
  await opcoes.getByRole('radio', { name: 'Satélite' }).click();
  // Escolhido com o ponteiro, o seletor fecha e mostra o tipo novo.
  await expect(opcoes).toBeHidden();
  await expect(page.getByRole('button', { name: 'Tipo de mapa: Satélite' })).toBeFocused();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo', 'satelite');
  // A legenda não repete o seletor.
  const legenda = await abrirLegenda(page);
  await expect(legenda.getByRole('radio')).toHaveCount(0);
});

test('o seletor de tipo de mapa fecha com o Esc e devolve o foco', async ({ page }) => {
  await abrirMapa(page);
  const botao = page.getByRole('button', { name: /^Tipo de mapa/ });
  await botao.click();
  const opcoes = page.getByRole('group', { name: 'Tipo de mapa' });
  await opcoes.getByRole('radio', { name: 'Carta' }).focus();
  // As setas trocam a opção sem fechar o seletor, como num grupo de rádios.
  await page.keyboard.press('ArrowDown');
  await expect(opcoes.getByRole('radio', { name: 'Topográfica' })).toBeChecked();
  await expect(opcoes).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opcoes).toBeHidden();
  await expect(botao).toBeFocused();
});

test('com o seletor aberto, o Tab vai do botão direto para as opções', async ({ page }) => {
  await abrirMapa(page);
  const botao = page.getByRole('button', { name: /^Tipo de mapa/ });
  await botao.focus();
  await page.keyboard.press('Enter');
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('group', { name: 'Tipo de mapa' }).getByRole('radio', { name: 'Carta' }),
  ).toBeFocused();
});

/** Duas caixas na tela se cruzam. */
function cruzam(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

test('o seletor de tipo de mapa, fechado ou aberto, não cobre as fontes do mapa', async ({
  page,
}) => {
  await abrirMapa(page);
  const seletor = page.locator('.tipo-de-mapa');
  const fontes = page.locator('.leaflet-control-attribution');
  await expect(fontes).toBeVisible();
  expect(cruzam((await seletor.boundingBox())!, (await fontes.boundingBox())!)).toBe(false);
  await page.getByRole('button', { name: /^Tipo de mapa/ }).click();
  await expect(page.getByRole('group', { name: 'Tipo de mapa' })).toBeVisible();
  expect(cruzam((await seletor.boundingBox())!, (await fontes.boundingBox())!)).toBe(false);
});

test('o mapa base troca pelo seletor e marca o tom do fundo no mapa', async ({ page }) => {
  await abrirMapa(page);
  const mapa = page.locator('.leaflet-container');
  await expect(mapa).toHaveAttribute('data-fundo', 'carta');
  await escolherTipoDeMapa(page, 'Fundo neutro');
  await expect(mapa).toHaveAttribute('data-fundo', 'neutro');
  await expect(page.locator('.leaflet-layer.fundo-neutro')).toHaveCount(1);
  // A escolha vale para Operações: o mesmo mapa base nas duas telas.
  await page.goto('/operacoes?a=3&b=4&op=uniao');
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo', 'neutro');
});

test('se a carta topográfica não responde, o mapa volta para a Carta e avisa', async ({ page }) => {
  await page.route(/opentopomap/, (rota) => rota.abort());
  await abrirMapa(page);
  await escolherTipoDeMapa(page, 'Topográfica');
  await expect(
    page.getByText('A carta topográfica não respondeu. O mapa voltou para a Carta.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tipo de mapa: Carta' })).toBeVisible();
  await expect(page.locator('.leaflet-layer.fundo-carta')).toHaveCount(1);
});

test('se o mapa base falha, uma faixa avisa e oferece tentar de novo', async ({ page }) => {
  let falhar = true;
  await page.route(/tile\.openstreetmap\.org/, (rota) => (falhar ? rota.abort() : rota.fallback()));
  await abrirMapa(page);
  const faixa = page
    .getByRole('status')
    .filter({ hasText: 'O mapa base (Carta) não carregou. As áreas e os locais continuam' });
  await expect(faixa).toBeVisible();
  // As áreas continuam no mapa.
  await expect(page.locator('path.area')).toHaveCount(7);

  falhar = false;
  await faixa.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(faixa).toHaveCount(0);
});

test('com a faixa de falha à vista, as opções do tipo de mapa continuam clicáveis', async ({
  page,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (rota) => rota.abort());
  await abrirMapa(page);
  await expect(page.getByText(/O mapa base \(Carta\) não carregou/)).toBeVisible();
  await page.getByRole('button', { name: /^Tipo de mapa/ }).click();
  // Um clique interceptado pela faixa falharia aqui: o Playwright confere o alvo do clique.
  await page
    .getByRole('group', { name: 'Tipo de mapa' })
    .getByRole('radio', { name: 'Fundo neutro' })
    .click();
  await expect(page.locator('.leaflet-container')).toHaveAttribute('data-fundo', 'neutro');
});

test('o mapa tem escala gráfica, norte e coordenadas em SIRGAS 2000', async ({
  page,
  isMobile,
}) => {
  await abrirMapa(page);
  await expect(page.locator('.leaflet-control-scale-line')).toHaveText(/^\d+ k?m$/);
  await expect(page.getByRole('img', { name: 'Norte para cima' })).toBeVisible();

  const coordenadas = page.locator('.coordenadas-valor');
  // Com mouse, a leitura segue o cursor; no toque, mostra o centro do mapa.
  if (!isMobile) {
    const caixa = (await page.locator('.leaflet-container').boundingBox())!;
    await page.mouse.move(caixa.x + caixa.width * 0.3, caixa.y + caixa.height * 0.5);
  }
  await expect(coordenadas).toHaveText(/^-23,\d{5}; -45,\d{5}$/);
  const gms = page.getByRole('button', { name: 'GMS (graus, minutos e segundos)' });
  await gms.click();
  await expect(gms).toHaveAttribute('aria-pressed', 'true');
  await expect(coordenadas).toHaveText(/^23°\d{2}′\d{2},\d″ S; 45°\d{2}′\d{2},\d″ O$/);
});

test('a gratícula liga pela legenda, com os valores na borda', async ({ page }) => {
  await abrirMapa(page);
  const valores = page.locator('.icone-graticula');
  await expect(valores).toHaveCount(0);
  const legenda = await abrirLegenda(page);
  await legenda.getByRole('checkbox', { name: 'Meridianos e paralelos' }).check();
  await expect(valores.first()).toContainText('°');
  await legenda.getByRole('checkbox', { name: 'Meridianos e paralelos' }).uncheck();
  await expect(valores).toHaveCount(0);
});

test('os nomes das áreas aninhadas aparecem sem se sobrepor', async ({ page }) => {
  // Na Fatec, no zoom de bairro: Raio de 1 km, Entorno da Fatec e Parque da Cidade, uma dentro
  // da outra, cada uma com o nome no ponto mais afastado das bordas da parte visível.
  await abrirMapa(page, FATEC);
  const caixas = () =>
    page.locator('.icone-rotulo .rotulo-area').evaluateAll((rotulos) =>
      rotulos
        .filter((r) => getComputedStyle(r).visibility !== 'hidden')
        .map((r) => {
          const { left, top, right, bottom } = r.getBoundingClientRect();
          return { left, top, right, bottom };
        }),
    );
  // Dois rótulos à vista, ao menos, e nenhum par deles se cruzando.
  const sobrepostos = async () => {
    const lista = await caixas();
    let pares = 0;
    for (const [i, a] of lista.entries()) {
      for (const b of lista.slice(i + 1)) {
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          pares += 1;
        }
      }
    }
    return lista.length >= 2 && pares === 0;
  };
  await expect.poll(sobrepostos).toBe(true);
});

test('o Esc na legenda recolhe a legenda e não apaga o desenho', async ({ page }) => {
  await abrirMapa(page);
  await ocultarLocais(page);
  await page.getByRole('radio', { name: 'Nova área' }).click();
  await clicarNoMapa(page, 0.62, 0.55);
  await clicarNoMapa(page, 0.62, 0.55, 90, -10);
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();

  const legenda = await abrirLegenda(page);
  await legenda.getByRole('checkbox', { name: 'Locais', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(botaoDaLegenda(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(botaoDaLegenda(page)).toBeFocused();
  await expect(page.getByText(/^2 vértices marcados/)).toBeVisible();
});

test('"Sobre o mapa" mostra a fonte de cada camada e o referencial', async ({ page }) => {
  await abrirMapa(page);
  const legenda = await abrirLegenda(page);
  const botao = legenda.getByRole('button', { name: 'Sobre o mapa' });
  await botao.click();
  const dialogo = page.getByRole('dialog', { name: 'Sobre o mapa' });
  await expect(dialogo.getByRole('region', { name: 'Limite do município' })).toContainText('IBGE');
  await expect(dialogo.getByRole('region', { name: 'Referencial' })).toContainText('SIRGAS 2000');
  await expect(dialogo.getByRole('region', { name: 'Mapa base' })).toContainText('Carta');
  await dialogo.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialogo).toHaveCount(0);
  await expect(botao).toBeFocused();
});

test('"Imprimir carta" abre a carta com a vista do mapa e chama a impressão', async ({ page }) => {
  await page.addInitScript(() => {
    const janela = window as Window & { impressoes?: number };
    janela.impressoes = 0;
    window.print = () => {
      janela.impressoes = (janela.impressoes ?? 0) + 1;
    };
  });
  await abrirMapa(page);
  const legenda = await abrirLegenda(page);
  await legenda.getByRole('button', { name: 'Imprimir carta' }).click();

  await expect(page).toHaveURL(
    /\/carta\?limites=-4[56](\.\d+)?%2C-23\.\d+%2C-4[56](\.\d+)?%2C-23\.\d+&imprimir=1$/,
  );
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Zoneamento escolar, industrial e residencial de Jacareí (SP)',
    }),
  ).toBeVisible();
  // Uma vez só, depois que os blocos e os dados chegam.
  await expect
    .poll(() => page.evaluate(() => (window as Window & { impressoes?: number }).impressoes))
    .toBe(1);
});

test('a carta tem mapa, legenda, situação, notas, escala e norte', async ({ page }) => {
  await page.goto('/carta');
  const folha = page.getByRole('article', { name: /^Zoneamento escolar/ });
  await expect(folha.locator('.carta-moldura path.area')).toHaveCount(7);
  const coluna = folha.getByRole('complementary', { name: 'Legenda e informações da carta' });
  for (const titulo of ['Legenda', 'Situação', 'Notas']) {
    await expect(coluna.getByRole('heading', { name: titulo })).toBeVisible();
  }
  await expect(coluna).toContainText('Escolar e industrial');
  await expect(coluna).toContainText('IBGE');
  await expect(coluna).toContainText('SIRGAS 2000');
  await expect(folha.locator('.leaflet-control-scale-line').first()).toHaveText(/^\d+ k?m$/);
  await expect(folha.getByRole('img', { name: 'Norte para cima' })).toBeVisible();
  // A barra de cima é da tela, não do papel.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('link', { name: 'Voltar ao mapa' })).toBeHidden();
});

test('as residências do Overture Maps abrem desligadas e ligam pela legenda', async ({ page }) => {
  await abrirMapa(page, FATEC);
  const pontos = page.locator('.leaflet-overlay-pane canvas');
  // Escolas e indústrias, 75 + 32, ligadas ao abrir.
  const marcadores = page.locator('.leaflet-marker-pane .marcador-local');
  await expect(marcadores).toHaveCount(107);
  // Desligadas: nenhum ponto de residência e nenhum marcador de residência.
  await expect(page.locator('.leaflet-marker-pane .marcador-residencia')).toHaveCount(0);
  await expect(pontos).toHaveCount(0);
  const legenda = await abrirLegenda(page);
  const residencias = legenda.getByRole('checkbox', { name: /^Residência/ });
  await expect(residencias).not.toBeChecked();
  await expect(legenda.getByText('construções do Overture Maps')).toBeVisible();
  // O losango da residência tem o lado do círculo da escola e do quadrado da indústria.
  const lado = (tipo: string) =>
    legenda
      .locator(`.simbolo-local .marcador-${tipo}`)
      .evaluate((simbolo) => getComputedStyle(simbolo).width);
  expect(await lado('residencia')).toBe(await lado('escola'));
  expect(await lado('residencia')).toBe(await lado('industria'));

  await residencias.check();
  // Milhares de residências viram pontos no canvas, não marcadores HTML.
  await expect(pontos.first()).toBeAttached();
  await expect(marcadores).toHaveCount(107);
  await expect(page.locator('.leaflet-marker-pane .marcador-residencia')).toHaveCount(0);
});
