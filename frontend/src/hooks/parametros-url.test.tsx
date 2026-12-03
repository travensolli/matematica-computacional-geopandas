import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import { describe, expect, it } from 'vitest';
import { lerId, type MudancaParametros, useParametrosUrl } from './parametros-url';

function Sonda({ mudancas }: { mudancas: MudancaParametros }) {
  const [, mudar] = useParametrosUrl();
  const { search, hash, state } = useLocation();
  return (
    <>
      <p>busca: {search}</p>
      <p>âncora: {hash}</p>
      <p>estado: {JSON.stringify(state)}</p>
      <p>navegação: {useNavigationType()}</p>
      <button type="button" onClick={() => mudar(mudancas)}>
        Mudar
      </button>
    </>
  );
}

function renderizarSonda(
  rota: string | { pathname: string; hash?: string; state?: unknown },
  mudancas: MudancaParametros,
) {
  render(
    <MemoryRouter initialEntries={[rota]}>
      <Sonda mudancas={mudancas} />
    </MemoryRouter>,
  );
}

describe('lerId', () => {
  it('aceita só inteiros positivos', () => {
    expect(lerId('3')).toBe(3);
    for (const valor of [null, '', ' ', '0', '-1', '2.5', 'abc']) expect(lerId(valor)).toBeNull();
  });
});

describe('useParametrosUrl', () => {
  it('mescla com os parâmetros que já existem e apaga os nulos', async () => {
    renderizarSonda('/operacoes?a=1&b=2&op=uniao', { op: 'diferenca', b: null });
    await userEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByText(/^busca:/)).toHaveTextContent('busca: ?a=1&op=diferenca');
  });

  it('ignora os indefinidos', async () => {
    renderizarSonda('/mapa?lat=1&lng=2', { lat: 3, lng: undefined });
    await userEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByText(/^busca:/)).toHaveTextContent('busca: ?lat=3&lng=2');
  });

  it('substitui a entrada do histórico em vez de criar outra', async () => {
    renderizarSonda('/mapa', { lat: -23.3, lng: -45.9 });
    await userEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByText(/^navegação:/)).toHaveTextContent('navegação: REPLACE');
  });

  it('preserva a âncora e o estado da navegação (/operacoes#produto)', async () => {
    renderizarSonda(
      { pathname: '/operacoes', hash: '#produto', state: { modo: 'area' } },
      { fundo: 'satelite' },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByText(/^busca:/)).toHaveTextContent('busca: ?fundo=satelite');
    expect(screen.getByText(/^âncora:/)).toHaveTextContent('âncora: #produto');
    expect(screen.getByText(/^estado:/)).toHaveTextContent('estado: {"modo":"area"}');
  });
});
