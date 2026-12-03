import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderizar } from '../testes/renderizar';
import { Layout } from './Layout';

describe('Layout', () => {
  it('oferece o atalho para o conteúdo e marca a tela atual na navegação', () => {
    renderizar(
      <Routes>
        <Route element={<Layout />}>
          <Route path="mapa" element={<p>conteúdo do mapa</p>} />
        </Route>
      </Routes>,
      { rota: '/mapa' },
    );
    expect(screen.getByRole('link', { name: 'Ir para o conteúdo' })).toHaveAttribute(
      'href',
      '#conteudo',
    );
    const navegacao = screen.getByRole('navigation', { name: 'Principal' });
    expect(navegacao).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mapa' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Teoria' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('conteúdo do mapa')).toBeInTheDocument();
  });

  it('leva o foco ao conteúdo ao trocar de tela, mas não ao abrir a primeira', async () => {
    renderizar(
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<p>conteúdo da teoria</p>} />
          <Route path="mapa" element={<p>conteúdo do mapa</p>} />
        </Route>
      </Routes>,
      { rota: '/' },
    );
    const principal = screen.getByRole('main');
    expect(principal).not.toHaveFocus();
    await userEvent.click(screen.getByRole('link', { name: 'Mapa' }));
    expect(screen.getByText('conteúdo do mapa')).toBeInTheDocument();
    expect(principal).toHaveFocus();
  });
});
