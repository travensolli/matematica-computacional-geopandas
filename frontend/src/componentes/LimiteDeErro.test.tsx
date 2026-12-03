import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lazy, Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LimiteDeErro } from './LimiteDeErro';

function Quebra(): never {
  throw new Error('Cannot read properties of undefined');
}

describe('LimiteDeErro', () => {
  beforeEach(() => {
    // O React registra no console o erro capturado; o teste não precisa do ruído.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('troca a tela quebrada por um aviso com o caminho de volta', async () => {
    const aoRecarregar = vi.fn();
    render(
      <LimiteDeErro aoRecarregar={aoRecarregar}>
        <Quebra />
      </LimiteDeErro>,
    );
    expect(screen.getByRole('heading', { name: 'Esta parte da tela não abriu.' })).toBeVisible();
    expect(screen.queryByText(/Cannot read/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Recarregar a página' }));
    expect(aoRecarregar).toHaveBeenCalledOnce();
  });

  it('cobre a falha ao baixar o código de uma tela', async () => {
    const TelaQueNaoBaixa = lazy(() =>
      Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
    );
    render(
      <LimiteDeErro titulo="O mapa não abriu.">
        <Suspense fallback={<p>Carregando</p>}>
          <TelaQueNaoBaixa />
        </Suspense>
      </LimiteDeErro>,
    );
    expect(await screen.findByRole('heading', { name: 'O mapa não abriu.' })).toBeVisible();
  });
});
