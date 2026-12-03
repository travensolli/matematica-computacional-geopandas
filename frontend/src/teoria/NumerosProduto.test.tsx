import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { NumerosProduto } from './NumerosProduto';

describe('NumerosProduto', () => {
  it('mostra os números do cadastro atual', async () => {
    renderizar(<NumerosProduto />);
    expect(await screen.findByText(/Com o cadastro de agora/)).toBeInTheDocument();
  });

  it('avisa quando os números não chegam, em vez de sumir', async () => {
    servidorMock.use(
      http.get('/api/conjuntos/produto', () =>
        HttpResponse.json(
          {
            erro: 'Erro interno no servidor. Tente de novo em instantes.',
            campo: null,
            detalhes: [],
          },
          { status: 500 },
        ),
      ),
    );
    renderizar(<NumerosProduto />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno no servidor.');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });
});
