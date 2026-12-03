import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AREAS } from '../mocks/dados';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import PaginaOperacoes from './Operacoes';

vi.mock('../operacoes/MapaOperacao', () => ({ MapaOperacao: () => null }));

function Endereco() {
  const { pathname, search, state } = useLocation();
  return (
    <output aria-label="Endereço">
      {pathname}
      {search} {JSON.stringify(state)}
    </output>
  );
}

describe('PaginaOperacoes: estados vazios com o próximo passo (5.9)', () => {
  it('com uma área só, leva a desenhar outra no mapa', async () => {
    servidorMock.use(
      http.get('/api/areas', () =>
        HttpResponse.json({ ...AREAS, features: AREAS.features.slice(0, 1) }),
      ),
    );
    renderizar(
      <>
        <PaginaOperacoes />
        <Endereco />
      </>,
      { rota: '/operacoes' },
    );
    expect(await screen.findByText('São precisas duas áreas.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Desenhar uma área no mapa' }));
    expect(screen.getByRole('status', { name: 'Endereço' })).toHaveTextContent(
      '/mapa {"modo":"area"}',
    );
  });

  it('com áreas que não existem no endereço, oferece as duas primeiras', async () => {
    renderizar(
      <>
        <PaginaOperacoes />
        <Endereco />
      </>,
      { rota: '/operacoes?a=98&b=99&op=uniao' },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Usar as duas primeiras áreas' }),
    );
    const [a, b] = AREAS.features.map((area) => area.properties.id);
    expect(screen.getByRole('status', { name: 'Endereço' })).toHaveTextContent(
      `/operacoes?a=${a}&b=${b}&op=uniao`,
    );
  });
});
