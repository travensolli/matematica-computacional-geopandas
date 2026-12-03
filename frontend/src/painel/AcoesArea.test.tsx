import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ColecaoAreasSchema } from '../api/esquemas';
import { AREAS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { AcoesArea } from './AcoesArea';

const area = ColecaoAreasSchema.parse(AREAS).features[0]!;

describe('AcoesArea', () => {
  it('diz cada ação por escrito, e o nome acessível inclui a área', () => {
    renderizar(<AcoesArea area={area} aoRedesenhar={() => {}} />);
    for (const acao of ['Renomear', 'Redesenhar', 'Excluir']) {
      expect(screen.getByRole('button', { name: `${acao} Jardim Santa Maria` })).toHaveTextContent(
        acao,
      );
    }
  });

  it('exclui depois de confirmar no diálogo, que diz que dá para desfazer', async () => {
    const excluir = vi.fn(() => new HttpResponse(null, { status: 204 }));
    servidorMock.use(http.delete('/api/areas/1', excluir));
    const aoExcluida = vi.fn();
    renderizar(<AcoesArea area={area} aoRedesenhar={() => {}} aoExcluida={aoExcluida} />);
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Jardim Santa Maria' }));
    const dialogo = screen.getByRole('dialog', { name: 'Excluir a área “Jardim Santa Maria”?' });
    expect(dialogo).toHaveAccessibleDescription(/“Desfazer exclusão” a traz de volta/);
    expect(dialogo).not.toHaveTextContent('não pode ser desfeita');
    expect(excluir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir área' }));
    await waitFor(() => expect(aoExcluida).toHaveBeenCalledWith(area));
    expect(excluir).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('não oferece redesenho a um multipolígono', () => {
    const multi = {
      ...area,
      geometry: { type: 'MultiPolygon' as const, coordinates: [area.geometry.coordinates] },
    } as typeof area;
    renderizar(<AcoesArea area={multi} aoRedesenhar={() => {}} />);
    expect(screen.queryByRole('button', { name: /^Redesenhar/ })).not.toBeInTheDocument();
  });

  it('mostra o erro da exclusão dentro do diálogo, que continua aberto', async () => {
    servidorMock.use(
      http.delete('/api/areas/1', () =>
        HttpResponse.json(
          { erro: 'Registro 1 não encontrado.', campo: null, detalhes: [] },
          { status: 404 },
        ),
      ),
    );
    renderizar(<AcoesArea area={area} aoRedesenhar={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Jardim Santa Maria' }));
    const dialogo = screen.getByRole('dialog', { name: 'Excluir a área “Jardim Santa Maria”?' });
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir área' }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'Registro 1 não encontrado.',
    );
    expect(dialogo).toBeInTheDocument();
  });

  it('renomeia pelo diálogo', async () => {
    servidorMock.use(
      http.patch('/api/areas/1', async ({ request }) => {
        const corpo = (await request.json()) as { nome: string };
        return HttpResponse.json({ ...area, properties: { ...area.properties, nome: corpo.nome } });
      }),
    );
    renderizar(<AcoesArea area={area} aoRedesenhar={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Renomear Jardim Santa Maria' }));
    const campo = screen.getByLabelText('Novo nome');
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Santa Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar nome' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Área renomeada para “Santa Maria”.',
    );
  });

  it('pede o redesenho da área', async () => {
    const aoRedesenhar = vi.fn();
    renderizar(<AcoesArea area={area} aoRedesenhar={aoRedesenhar} />);
    await userEvent.click(screen.getByRole('button', { name: 'Redesenhar Jardim Santa Maria' }));
    expect(aoRedesenhar).toHaveBeenCalledWith(area);
  });
});
