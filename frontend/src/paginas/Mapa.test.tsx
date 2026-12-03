import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderizar } from '../testes/renderizar';
import PaginaMapa from './Mapa';

/*
 * O Leaflet não desenha no jsdom. O mapa vira um botão que faz o papel de um clique no mapa, e o
 * marcador do local novo vira um texto com a posição. O resto da página é o de verdade.
 */
vi.mock('../mapa/MapaZoneamento', () => ({
  MapaZoneamento: ({
    aoClicar,
    children,
  }: {
    aoClicar?: (lat: number, lng: number) => void;
    children?: ReactNode;
  }) => (
    <div>
      <button type="button" onClick={() => aoClicar?.(-23.3, -45.95)}>
        Clique no mapa
      </button>
      {children}
    </div>
  ),
}));
/* No desenho, um botão faz o papel de uma tecla ou de um clique no mapa, marcando os vértices de
   um triângulo e, no quarto, o primeiro de novo, que fecha o polígono. */
vi.mock('../mapa/Desenho', () => {
  const pontos = [
    { lat: -23.3, lng: -45.95 },
    { lat: -23.3, lng: -45.94 },
    { lat: -23.29, lng: -45.94 },
    { lat: -23.3, lng: -45.95 },
  ];
  type Marcar = (ponto: (typeof pontos)[number], origem: 'clique' | 'teclado') => void;
  return {
    DesenhoArea: ({ vertices, aoMarcar }: { vertices: unknown[]; aoMarcar: Marcar }) => (
      <>
        <button type="button" onClick={() => aoMarcar(pontos[vertices.length]!, 'teclado')}>
          Enter no mapa
        </button>
        <button type="button" onClick={() => aoMarcar(pontos[vertices.length]!, 'clique')}>
          Clique no desenho
        </button>
      </>
    ),
    EdicaoPoligono: () => null,
    VerticeAtual: () => null,
    MiraDoCentro: () => null,
    MarcadorNovo: ({ posicao }: { posicao: { lat: number; lng: number } }) => (
      <p>
        Marcador em {posicao.lat}; {posicao.lng}
      </p>
    ),
  };
});

async function editarAFatec() {
  await userEvent.type(await screen.findByLabelText('Buscar pelo nome'), 'fatec');
  await userEvent.click(screen.getByRole('button', { name: 'Editar Fatec Jacareí' }));
  expect(screen.getByRole('heading', { name: 'Editar “Fatec Jacareí”' })).toBeInTheDocument();
}

describe('PaginaMapa, na edição de um local', () => {
  it('esconde o seletor de modo e volta ao modo em que estava', async () => {
    renderizar(<PaginaMapa />, { rota: '/mapa' });
    const seletor = screen.getByRole('radiogroup', { name: 'O que fazer no mapa' });
    await userEvent.click(within(seletor).getByRole('radio', { name: 'Novo local' }));

    await editarAFatec();
    // Com "Novo local" à vista, a edição pareceria um cadastro novo.
    expect(screen.queryByRole('radiogroup', { name: 'O que fazer no mapa' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar edição' }));
    expect(screen.getByRole('radio', { name: 'Novo local' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.queryByRole('heading', { name: /^Editar/ })).toBeNull();
  });

  it('o clique no mapa move o local em vez de consultar, mesmo a partir de Consultar', async () => {
    renderizar(<PaginaMapa />, { rota: '/mapa' });
    expect(screen.getByRole('radio', { name: 'Consultar' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await editarAFatec();
    expect(screen.getByLabelText('Latitude')).toHaveValue('-23,29521');
    await userEvent.click(screen.getByRole('button', { name: 'Clique no mapa' }));
    expect(screen.getByLabelText('Latitude')).toHaveValue('-23,30000');
    expect(screen.getByLabelText('Longitude')).toHaveValue('-45,95000');
    expect(screen.getByText('Marcador em -23.3; -45.95')).toBeInTheDocument();

    // Cancelada a edição, o painel volta a Consultar sem ter consultado o ponto clicado.
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar edição' }));
    expect(screen.getByRole('radio', { name: 'Consultar' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Consulte um ponto' })).toBeInTheDocument();
  });
});

describe('PaginaMapa, desenho pelo teclado (4.3.2)', () => {
  it('fechado com Enter no mapa, o foco vai para o nome da área', async () => {
    renderizar(<PaginaMapa />, { rota: { pathname: '/mapa', state: { modo: 'area' } } });
    const enter = await screen.findByRole('button', { name: 'Enter no mapa' });
    for (let i = 0; i < 3; i++) await userEvent.click(enter);
    expect(screen.getByLabelText('Nome da área')).not.toHaveFocus();
    await userEvent.click(enter);
    expect(screen.getByText('Polígono fechado com 3 vértices.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da área')).toHaveFocus();
  });

  it('fechado com o clique no mapa, o foco fica onde estava', async () => {
    renderizar(<PaginaMapa />, { rota: { pathname: '/mapa', state: { modo: 'area' } } });
    const clique = await screen.findByRole('button', { name: 'Clique no desenho' });
    for (let i = 0; i < 4; i++) await userEvent.click(clique);
    expect(screen.getByText('Polígono fechado com 3 vértices.')).toBeInTheDocument();
    expect(clique).toHaveFocus();
  });
});

describe('PaginaMapa, aberta por um estado vazio (5.9)', () => {
  it('abre na ferramenta pedida pela navegação', async () => {
    renderizar(<PaginaMapa />, { rota: { pathname: '/mapa', state: { modo: 'area' } } });
    const seletor = screen.getByRole('radiogroup', { name: 'O que fazer no mapa' });
    expect(within(seletor).getByRole('radio', { name: 'Nova área' })).toBeChecked();
    expect(await screen.findByLabelText('Nome da área')).toBeInTheDocument();
  });
});
