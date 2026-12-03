import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { ControlePainel } from '../layout/painel-com-mapa';
import type { Posicao } from '../mapa/anel';
import type { ControleMapa } from '../mapa/controle';
import { useEstadoDoMapa } from '../mapa/estado-do-mapa';
import { CHAVE_RASCUNHO } from '../mapa/rascunho-guardado';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { PainelMapa } from './PainelMapa';

/*
 * O painel inteiro no jsdom, com o cadastro simulado pelo msw e o estado de verdade da página. O
 * mapa não existe aqui: o controle é de mentira, e o centro do mapa vem de uma fila de pontos.
 */

const PAINEL: ControlePainel = {
  forma: 'lado',
  parada: 'meio',
  irPara: () => {},
  mostrarMapa: () => {},
};

function controleFalso(centros: Posicao[] = []): ControleMapa & { centros: Posicao[] } {
  const fila = [...centros];
  return {
    centros: fila,
    enquadrar: vi.fn(),
    irPara: vi.fn(),
    mostrar: vi.fn(),
    centro: vi.fn(() => fila.shift() ?? { lat: -23.3, lng: -45.96 }),
    focar: vi.fn(),
  };
}

/** A URL muda numa transição do roteador: as conferências dela esperam. */
const conferirEndereco = (conferir: (endereco: HTMLElement) => void) =>
  waitFor(() => conferir(screen.getByRole('status', { name: 'Endereço' })));

function Endereco() {
  const { search } = useLocation();
  return <output aria-label="Endereço">{search}</output>;
}

function Banca({ controle }: { controle: ControleMapa }) {
  const [estado, despachar] = useEstadoDoMapa();
  return (
    <>
      <PainelMapa estado={estado} despachar={despachar} controle={controle} painel={PAINEL} />
      <Endereco />
    </>
  );
}

const p = (lng: number, lat: number): Posicao => ({ lat, lng });
/* Um quadrado pequeno perto de Jacareí, longe das áreas simuladas. */
const VERTICES = [p(-45.9, -23.2), p(-45.89, -23.2), p(-45.89, -23.19), p(-45.9, -23.19)];

const radio = (nome: string) => screen.getByRole('radio', { name: nome });

async function marcarNoCentro(vezes: number) {
  const botao = screen.getByRole('button', { name: 'Marcar vértice no centro' });
  for (let i = 0; i < vezes; i++) await userEvent.click(botao);
}

async function escolherArea(nome: string) {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${nome}`) }));
}

describe('PainelMapa: o rascunho não se perde', () => {
  it('trocar de modo e voltar mantém o desenho (4.2.1)', async () => {
    renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await userEvent.click(radio('Nova área'));
    await marcarNoCentro(2);
    await userEvent.type(screen.getByLabelText('Nome da área'), 'Vila nova');
    await userEvent.click(radio('Novo local'));
    await userEvent.click(radio('Consultar'));
    await userEvent.click(radio('Nova área'));
    expect(screen.getByText(/^2 vértices marcados/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da área')).toHaveValue('Vila nova');
  });

  it('o rascunho volta depois de sair da tela, com Continuar ou Descartar (4.2.2)', async () => {
    const primeira = renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await userEvent.click(radio('Nova área'));
    await marcarNoCentro(3);
    await waitFor(() => expect(sessionStorage.getItem(CHAVE_RASCUNHO)).not.toBeNull());
    primeira.unmount();

    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    const oferta = await screen.findByRole('group', {
      name: 'Você deixou um rascunho nesta tela: um desenho com 3 vértices.',
    });
    // Enquanto a oferta espera, o que foi guardado não é apagado.
    expect(sessionStorage.getItem(CHAVE_RASCUNHO)).not.toBeNull();
    await userEvent.click(within(oferta).getByRole('button', { name: 'Continuar' }));
    expect(radio('Nova área')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/^3 vértices marcados/)).toBeInTheDocument();
    await waitFor(() => expect(radio('Nova área')).toHaveFocus());
  });

  it('descartar a oferta apaga o rascunho guardado', async () => {
    const primeira = renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await userEvent.click(radio('Nova área'));
    await marcarNoCentro(1);
    await waitFor(() => expect(sessionStorage.getItem(CHAVE_RASCUNHO)).not.toBeNull());
    primeira.unmount();

    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
    expect(screen.queryByRole('group', { name: /rascunho/ })).not.toBeInTheDocument();
    await waitFor(() => expect(sessionStorage.getItem(CHAVE_RASCUNHO)).toBeNull());
    expect(radio('Consultar')).toHaveAttribute('aria-checked', 'true');
  });

  it('o trabalho feito com a oferta aberta também é guardado (4.2.2)', async () => {
    const primeira = renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await userEvent.click(radio('Novo local'));
    await userEvent.type(screen.getByLabelText('Nome'), 'Padaria');
    await waitFor(() => expect(sessionStorage.getItem(CHAVE_RASCUNHO)).not.toBeNull());
    primeira.unmount();

    // A oferta fica sem resposta, e um desenho novo começa.
    const segunda = renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await screen.findByRole('group', { name: /^Você deixou um rascunho/ });
    await userEvent.click(radio('Nova área'));
    await marcarNoCentro(3);
    await waitFor(() => expect(sessionStorage.getItem(CHAVE_RASCUNHO)).toContain('"vertices":[{'));
    segunda.unmount();

    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await screen.findByRole('group', {
      name: 'Você deixou um rascunho nesta tela: um desenho com 3 vértices e escola “Padaria”.',
    });
  });

  it('a edição de um local com mudanças volta depois de sair da tela (4.2.2)', async () => {
    const primeira = renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Fatec Jacareí' }));
    const nome = screen.getByLabelText('Nome');
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Fatec Jacareí II');
    await waitFor(() =>
      expect(sessionStorage.getItem(CHAVE_RASCUNHO)).toContain('Fatec Jacareí II'),
    );
    primeira.unmount();

    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    const oferta = await screen.findByRole('group', {
      name: 'Você deixou um rascunho nesta tela: a edição de “Fatec Jacareí”.',
    });
    await userEvent.click(within(oferta).getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('heading', { name: 'Editar “Fatec Jacareí”' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveValue('Fatec Jacareí II');
  });

  it('recomeçar com três vértices pede confirmação (4.2.3)', async () => {
    renderizar(<Banca controle={controleFalso(VERTICES)} />, { rota: '/mapa' });
    await userEvent.click(radio('Nova área'));
    await marcarNoCentro(3);
    await userEvent.click(screen.getByRole('button', { name: 'Recomeçar desenho' }));
    const dialogo = screen.getByRole('dialog', { name: 'Recomeçar o desenho?' });
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Continuar desenhando' }));
    expect(screen.getByText(/^3 vértices marcados/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Recomeçar desenho' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Recomeçar desenho' }),
    );
    expect(screen.getByText('Nenhum vértice marcado.')).toBeInTheDocument();
    // O diálogo devolve o foco a quem o abriu.
    expect(screen.getByRole('button', { name: 'Recomeçar desenho' })).toHaveFocus();
  });

  it('em Novo local, o tipo do local e o filtro da lista têm nomes diferentes', async () => {
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await userEvent.click(radio('Novo local'));
    await screen.findByRole('list', { name: 'Locais cadastrados' });
    expect(screen.getAllByRole('radiogroup', { name: 'Tipo de local' })).toHaveLength(1);
    expect(screen.getByRole('radiogroup', { name: 'Filtrar locais por tipo' })).toBeInTheDocument();
  });
});

describe('PainelMapa: seleção na URL e comandos ao mapa', () => {
  it('"Desenhar com o teclado no mapa" põe o foco no mapa (4.1.3, 4.3.2)', async () => {
    const controle = controleFalso();
    renderizar(<Banca controle={controle} />, { rota: '/mapa' });
    await userEvent.click(radio('Nova área'));
    await userEvent.click(screen.getByRole('button', { name: 'Desenhar com o teclado no mapa' }));
    expect(controle.focar).toHaveBeenCalledOnce();
  });

  it('a área escolhida vai para a URL e o mapa a enquadra (4.1.2, 4.1.3)', async () => {
    const controle = controleFalso();
    renderizar(<Banca controle={controle} />, { rota: '/mapa' });
    await escolherArea('Distrito industrial');
    await conferirEndereco((e) => expect(e).toHaveTextContent('area=2'));
    expect(controle.enquadrar).toHaveBeenCalledOnce();
    const [limites, opcoes] = vi.mocked(controle.enquadrar).mock.calls[0]!;
    const [[sul, oeste], [norte, leste]] = limites!;
    expect([sul, oeste, norte, leste].map((v) => v.toFixed(2))).toEqual([
      '-23.31',
      '-45.95',
      '-23.30',
      '-45.94',
    ]);
    expect(opcoes).toEqual({ margem: 40, maxZoom: 17 });
  });

  it('abre com a área da URL escolhida', async () => {
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa?area=3' });
    expect(await screen.findByRole('button', { name: /^Corredor misto/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Redesenhar Corredor misto' })).toBeInTheDocument();
  });

  it('consultar pelo formulário leva o foco ao título do resultado (4.2.5)', async () => {
    const controle = controleFalso();
    renderizar(<Banca controle={controle} />, { rota: '/mapa?area=1' });
    await userEvent.click(screen.getByText('Consultar por coordenadas'));
    await userEvent.type(screen.getByLabelText('Latitude'), '-23,305');
    await userEvent.type(screen.getByLabelText('Longitude'), '-45,962');
    await userEvent.click(screen.getByRole('button', { name: 'Consultar ponto' }));
    const titulo = await screen.findByRole('heading', { name: 'Área escolar e industrial' });
    await waitFor(() => expect(titulo).toHaveFocus());
    expect(controle.irPara).toHaveBeenCalledWith({ lat: -23.305, lng: -45.962 });
    // Consultar desfaz a escolha da área.
    await conferirEndereco((e) => expect(e).not.toHaveTextContent('area='));
  });
});

describe('PainelMapa: desfazer exclusão (4.2.4)', () => {
  async function excluirOJardim() {
    await escolherArea('Jardim Santa Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Jardim Santa Maria' }));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir área' }));
  }

  it('mostra a faixa com o foco em "Desfazer exclusão" e restaura com o mesmo id', async () => {
    const restaurar = vi.fn();
    servidorMock.events.on('request:start', ({ request }) => {
      if (request.method === 'POST') restaurar(new URL(request.url).pathname);
    });
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await excluirOJardim();

    const faixa = await screen.findByRole('group', { name: '“Jardim Santa Maria” foi excluída.' });
    const desfazer = within(faixa).getByRole('button', { name: 'Desfazer exclusão' });
    await waitFor(() => expect(desfazer).toHaveFocus());
    // A seleção sai da URL com a área.
    await conferirEndereco((e) => expect(e).not.toHaveTextContent('area='));

    await userEvent.click(desfazer);
    expect(await screen.findByText('“Jardim Santa Maria” foi restaurada.')).toBeInTheDocument();
    expect(restaurar).toHaveBeenCalledWith('/api/areas/1/restaurar');
    expect(screen.queryByRole('group', { name: /foi excluída/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Jardim Santa Maria/ })).toHaveFocus(),
    );
    await conferirEndereco((e) => expect(e).toHaveTextContent('area=1'));
    servidorMock.events.removeAllListeners();
  });

  it('a falha ao restaurar aparece na faixa, que continua', async () => {
    servidorMock.use(
      http.post('/api/areas/:id/restaurar', () =>
        HttpResponse.json(
          { erro: 'Área 1 não está na lixeira.', campo: null, detalhes: [] },
          { status: 404 },
        ),
      ),
    );
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await excluirOJardim();
    const faixa = await screen.findByRole('group', { name: /foi excluída/ });
    await userEvent.click(within(faixa).getByRole('button', { name: 'Desfazer exclusão' }));
    expect(await within(faixa).findByRole('alert')).toHaveTextContent(
      'Área 1 não está na lixeira.',
    );
  });

  it('"Dispensar" tira a faixa e leva o foco ao título da lista', async () => {
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await excluirOJardim();
    const faixa = await screen.findByRole('group', { name: /foi excluída/ });
    await userEvent.click(within(faixa).getByRole('button', { name: 'Dispensar' }));
    expect(faixa).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Áreas cadastradas' })).toHaveFocus(),
    );
  });

  it('também desfaz a exclusão de um local', async () => {
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await userEvent.type(await screen.findByLabelText('Buscar pelo nome'), 'fatec');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Fatec Jacareí' }));
    const dialogo = screen.getByRole('dialog');
    expect(dialogo).not.toHaveTextContent('não pode ser desfeita');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir local' }));
    const faixa = await screen.findByRole('group', { name: '“Fatec Jacareí” foi excluído.' });
    await userEvent.click(within(faixa).getByRole('button', { name: 'Desfazer exclusão' }));
    expect(await screen.findByText('“Fatec Jacareí” foi restaurado.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mostrar Fatec Jacareí no mapa' })).toHaveFocus(),
    );
  });
});

describe('PainelMapa: redesenho sem mouse (4.3.4)', () => {
  it('navega, move para o centro e confirma antes de descartar', async () => {
    const controle = controleFalso([p(-45.965, -23.312)]);
    renderizar(<Banca controle={controle} />, { rota: '/mapa' });
    await escolherArea('Jardim Santa Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Redesenhar Jardim Santa Maria' }));

    const titulo = screen.getByRole('heading', { name: 'Redesenhar “Jardim Santa Maria”' });
    expect(titulo).toHaveFocus();
    expect(screen.getByText('Vértice 1 de 4')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByText('Vértice 2 de 4')).toBeInTheDocument();
    expect(controle.mostrar).toHaveBeenCalledWith({ lat: -23.31, lng: -45.96 });

    await userEvent.click(screen.getByRole('button', { name: 'Mover para o centro' }));
    expect(screen.getByText('Forma alterada, ainda não salva.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Inserir depois' }));
    expect(screen.getByText('Vértice 3 de 5')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    const dialogo = screen.getByRole('dialog', {
      name: 'Descartar a nova forma de “Jardim Santa Maria”?',
    });
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Descartar forma' }));
    expect(screen.queryByRole('heading', { name: /^Redesenhar/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Jardim Santa Maria/ })).toHaveFocus(),
    );
  });

  it('salva a forma nova e devolve o foco à área', async () => {
    let corpo: unknown = null;
    servidorMock.use(
      http.patch('/api/areas/1', async ({ request }) => {
        corpo = await request.json();
        const { AREAS } = await import('../mocks/dados');
        return HttpResponse.json(AREAS.features[0]);
      }),
    );
    renderizar(<Banca controle={controleFalso([p(-45.975, -23.315)])} />, { rota: '/mapa' });
    await escolherArea('Jardim Santa Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Redesenhar Jardim Santa Maria' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mover para o centro' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar forma' }));
    expect(await screen.findByText(/^Forma salva: “Jardim Santa Maria”/)).toBeInTheDocument();
    // O primeiro vértice foi para o centro, e o contorno continua fechado nele.
    const anel = (corpo as { geometry: { coordinates: number[][][] } }).geometry.coordinates[0]!;
    expect(anel[0]).toEqual([-45.975, -23.315]);
    expect(anel.at(-1)).toEqual([-45.975, -23.315]);
    expect(anel).toHaveLength(5);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Jardim Santa Maria/ })).toHaveFocus(),
    );
  });

  it('o próximo passo de uma lista vazia confirma antes de descartar a forma (4.2.3)', async () => {
    servidorMock.use(
      http.get('/api/estabelecimentos', () =>
        HttpResponse.json({ type: 'FeatureCollection', features: [] }),
      ),
    );
    renderizar(<Banca controle={controleFalso([p(-45.965, -23.312)])} />, { rota: '/mapa' });
    await escolherArea('Jardim Santa Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Redesenhar Jardim Santa Maria' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mover para o centro' }));
    const primeiro = await screen.findByRole('button', { name: 'Marcar o primeiro local' });

    await userEvent.click(primeiro);
    const dialogo = screen.getByRole('dialog', {
      name: 'Descartar as mudanças em “Jardim Santa Maria”?',
    });
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Continuar editando' }));
    expect(screen.getByText('Forma alterada, ainda não salva.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Marcar o primeiro local' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Descartar mudanças' }),
    );
    expect(screen.queryByRole('heading', { name: /^Redesenhar/ })).not.toBeInTheDocument();
    await waitFor(() => expect(radio('Novo local')).toHaveFocus());
    expect(radio('Novo local')).toBeChecked();
  });
});

describe('PainelMapa: sobreposições em texto (5.2)', () => {
  it('lista A ∩ B com a área e leva ao mapa, ligando a camada', async () => {
    const controle = controleFalso();
    renderizar(<Banca controle={controle} />, { rota: '/mapa' });
    const lista = await screen.findByRole('list', { name: 'Sobreposições entre áreas' });
    const item = within(lista).getByRole('listitem');
    expect(item).toHaveTextContent('Jardim Santa Maria ∩ Corredor misto');
    expect(item).toHaveTextContent('5.400 m²');
    await userEvent.click(
      within(item).getByRole('button', {
        name: 'Mostrar a sobreposição de Jardim Santa Maria e Corredor misto no mapa',
      }),
    );
    const [limites, opcoes] = vi.mocked(controle.enquadrar).mock.calls[0]!;
    expect(opcoes).toEqual({ margem: 40, maxZoom: 18 });
    expect(limites?.flat().map((grau) => Math.round(grau * 1000) / 1000)).toEqual([
      -23.31, -45.965, -23.305, -45.96,
    ]);
  });

  it('diz quando nenhuma área se sobrepõe', async () => {
    servidorMock.use(
      http.get('/api/sobreposicoes', () =>
        HttpResponse.json({ type: 'FeatureCollection', features: [] }),
      ),
    );
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    expect(await screen.findByText('Nenhuma área se sobrepõe a outra.')).toBeInTheDocument();
  });
});

describe('PainelMapa: busca única (5.5)', () => {
  it('acha uma área ou um local pelo nome e leva ao mapa', async () => {
    const controle = controleFalso();
    renderizar(<Banca controle={controle} />, { rota: '/mapa' });
    const campo = await screen.findByLabelText('Buscar área ou local');
    await userEvent.type(campo, 'fatec');
    const resultados = screen.getByRole('list', { name: 'Resultados da busca' });
    expect(screen.getByText('1 resultado')).toBeInTheDocument();
    await userEvent.click(within(resultados).getByRole('button', { name: /^Fatec Jacareí/ }));
    expect(controle.irPara).toHaveBeenCalledWith({ lat: -23.29521, lng: -45.96692 }, 17);

    await userEvent.clear(campo);
    await userEvent.type(campo, 'jardim');
    await userEvent.click(screen.getByRole('button', { name: /^Jardim Santa Maria Área/ }));
    expect(controle.enquadrar).toHaveBeenCalled();
    await conferirEndereco((endereco) => expect(endereco).toHaveTextContent('area=1'));
  });

  it('diz quando nada tem o nome', async () => {
    renderizar(<Banca controle={controleFalso()} />, { rota: '/mapa' });
    await userEvent.type(await screen.findByLabelText('Buscar área ou local'), 'zzz');
    expect(screen.getByText('Nenhuma área nem local com esse nome.')).toBeInTheDocument();
  });
});
