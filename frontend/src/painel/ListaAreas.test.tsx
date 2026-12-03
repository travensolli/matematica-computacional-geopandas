import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ColecaoAreasSchema } from '../api/esquemas';
import { AREAS } from '../mocks/dados';
import { renderizar } from '../testes/renderizar';
import { ListaAreas } from './ListaAreas';

const areas = ColecaoAreasSchema.parse(AREAS).features;

describe('ListaAreas', () => {
  it('lista as áreas com classe, área e contagens em português', () => {
    renderizar(<ListaAreas areas={areas} selecionada={null} aoSelecionar={() => {}} />);
    const item = screen.getByRole('button', { name: /Jardim Santa Maria/ });
    expect(item).toHaveTextContent('escolar, 1,23 km²');
    expect(item).toHaveTextContent('2 escolas, 3 residências');
    expect(screen.getByRole('button', { name: /Parque sem cadastro/ })).toHaveTextContent(
      'nenhum local',
    );
  });

  it('segue as classes ligadas na legenda do mapa e oferece mostrar todas', async () => {
    const aoMostrarTodas = vi.fn();
    const soMisto = {
      escolar: false,
      industrial: false,
      residencial: false,
      misto: true,
      nenhuma: false,
    };
    renderizar(
      <ListaAreas
        areas={areas}
        selecionada={null}
        aoSelecionar={() => {}}
        aparencias={soMisto}
        aoMostrarTodas={aoMostrarTodas}
      />,
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    const lista = screen.getByRole('list');
    expect(within(lista).getAllByRole('button')).toHaveLength(1);
    expect(
      screen.getByText('1 área à vista de 5: as outras classes estão desligadas na legenda.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar todas' }));
    expect(aoMostrarTodas).toHaveBeenCalledOnce();
  });

  it('com todas as classes ligadas, só conta as áreas', () => {
    renderizar(<ListaAreas areas={areas} selecionada={null} aoSelecionar={() => {}} />);
    expect(screen.getByText('5 áreas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostrar todas' })).not.toBeInTheDocument();
  });

  it('escolhe uma área e marca a selecionada', async () => {
    const aoSelecionar = vi.fn();
    renderizar(<ListaAreas areas={areas} selecionada={2} aoSelecionar={aoSelecionar} />);
    expect(screen.getByRole('button', { name: /Distrito industrial/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: /Vila residencial/ }));
    expect(aoSelecionar).toHaveBeenCalledWith(
      expect.objectContaining({ properties: expect.objectContaining({ id: 4 }) }),
    );
  });

  it('mostra as ações só da área selecionada, logo abaixo dela', () => {
    renderizar(
      <ListaAreas
        areas={areas}
        selecionada={2}
        aoSelecionar={() => {}}
        acoes={(area) => <button type="button">Ação de {area.properties.nome}</button>}
      />,
    );
    const acoes = screen.getAllByRole('button', { name: /^Ação de/ });
    expect(acoes).toHaveLength(1);
    expect(acoes[0]).toHaveTextContent('Ação de Distrito industrial');
    const linha = screen.getByRole('button', { name: /^Distrito industrial/ }).closest('li');
    expect(linha).toContainElement(acoes[0]!);
  });

  it('sem área selecionada, nenhuma linha mostra ações', () => {
    renderizar(
      <ListaAreas
        areas={areas}
        selecionada={null}
        aoSelecionar={() => {}}
        acoes={() => <button type="button">Ação</button>}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Ação' })).not.toBeInTheDocument();
  });

  it('convida a desenhar a primeira área quando não há nenhuma, com o botão (5.9)', async () => {
    const aoNovaArea = vi.fn();
    renderizar(
      <ListaAreas areas={[]} selecionada={null} aoSelecionar={() => {}} aoNovaArea={aoNovaArea} />,
    );
    expect(screen.getByText('Nenhuma área cadastrada ainda.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desenhar a primeira área' }));
    expect(aoNovaArea).toHaveBeenCalledOnce();
  });
});
