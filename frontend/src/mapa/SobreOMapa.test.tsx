import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { servidorMock } from '../mocks/servidor';
import { renderizar } from '../testes/renderizar';
import { SobreOMapa } from './SobreOMapa';

describe('Sobre o mapa', () => {
  it('mostra a fonte, a escala e o aviso de cada camada, o referencial e o mapa base', async () => {
    const usuario = userEvent.setup();
    renderizar(<SobreOMapa />);
    await usuario.click(screen.getByRole('button', { name: 'Sobre o mapa' }));

    const dialogo = screen.getByRole('dialog', { name: 'Sobre o mapa' });
    const limite = await within(dialogo).findByRole('region', { name: 'Limite do município' });
    expect(limite).toHaveTextContent('IBGE, Malha Municipal 2022');
    expect(limite).toHaveTextContent('escala 1:250.000');
    expect(limite).toHaveTextContent('de perto, o traço é aproximado');
    expect(within(dialogo).getByRole('region', { name: 'Referencial' })).toHaveTextContent(
      'Web Mercator (EPSG:3857)',
    );
    expect(within(dialogo).getByRole('region', { name: 'Mapa base' })).toHaveTextContent(
      'Carta: Carta © colaboradores do OpenStreetMap',
    );
    expect(dialogo).toHaveTextContent('Dados de exemplo montados em 24 de novembro de 2026.');

    await usuario.click(within(dialogo).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sobre o mapa' })).toHaveFocus();
  });

  it('diz quando as informações não carregaram', async () => {
    servidorMock.use(
      http.get('/api/metadados', () => HttpResponse.json({ erro: 'falhou' }, { status: 500 })),
    );
    const usuario = userEvent.setup();
    renderizar(<SobreOMapa />);
    await usuario.click(screen.getByRole('button', { name: 'Sobre o mapa' }));
    expect(await screen.findByText('As informações do mapa não carregaram.')).toBeInTheDocument();
  });
});
