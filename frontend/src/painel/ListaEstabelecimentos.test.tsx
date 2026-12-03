import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ColecaoEstabelecimentosSchema } from '../api/esquemas';
import { ESTABELECIMENTOS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { ListaEstabelecimentos } from './ListaEstabelecimentos';

const lista = ColecaoEstabelecimentosSchema.parse(ESTABELECIMENTOS).features;

describe('ListaEstabelecimentos', () => {
  it('mostra o erro da exclusão dentro do diálogo e o limpa ao fechar', async () => {
    servidorMock.use(
      http.delete('/api/estabelecimentos/1', () =>
        HttpResponse.json(
          { erro: 'Registro 1 não encontrado.', campo: null, detalhes: [] },
          { status: 404 },
        ),
      ),
    );
    renderizar(
      <ListaEstabelecimentos
        estabelecimentos={lista}
        destacado={null}
        aoMostrar={() => {}}
        aoEditar={() => {}}
      />,
    );
    await userEvent.type(screen.getByLabelText('Buscar pelo nome'), 'fatec');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Fatec Jacareí' }));
    const dialogo = screen.getByRole('dialog', { name: 'Excluir “Fatec Jacareí”?' });
    await userEvent.click(within(dialogo).getByRole('button', { name: /^Excluir/ }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'Registro 1 não encontrado.',
    );

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir Fatec Jacareí' }));
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  });
});
