import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderizar } from '../testes/renderizar';
import { escolherFundo } from './fundos';
import { MenuTipoDeMapa } from './MenuTipoDeMapa';

describe('MenuTipoDeMapa', () => {
  beforeEach(() => {
    escolherFundo('carta', { guardar: false });
  });

  it('diz o tipo atual e, aberto, lista os quatro mapas base', async () => {
    const usuario = userEvent.setup();
    renderizar(<MenuTipoDeMapa />);
    const botao = screen.getByRole('button', { name: 'Tipo de mapa: Carta' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Tipo de mapa' })).not.toBeInTheDocument();

    await usuario.click(botao);
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    const opcoes = screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent);
    expect(opcoes).toEqual(['Carta', 'Topográfica', 'Satélite', 'Fundo neutro']);
    expect(screen.getByRole('radio', { name: 'Carta' })).toBeChecked();
  });

  it('escolher com o ponteiro troca o mapa base, fecha e devolve o foco ao botão', async () => {
    const usuario = userEvent.setup();
    renderizar(<MenuTipoDeMapa />);
    await usuario.click(screen.getByRole('button', { name: 'Tipo de mapa: Carta' }));
    await usuario.click(screen.getByRole('radio', { name: 'Satélite' }));

    const botao = screen.getByRole('button', { name: 'Tipo de mapa: Satélite' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(botao).toHaveFocus();
    expect(screen.queryByRole('group', { name: 'Tipo de mapa' })).not.toBeInTheDocument();
  });

  it('fecha com o Esc, sem trocar o mapa base, e devolve o foco', async () => {
    const usuario = userEvent.setup();
    renderizar(<MenuTipoDeMapa />);
    const botao = screen.getByRole('button', { name: 'Tipo de mapa: Carta' });
    await usuario.click(botao);
    screen.getByRole('radio', { name: 'Carta' }).focus();
    await usuario.keyboard('{Escape}');
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(botao).toHaveFocus();
  });

  it('fecha com um clique fora dele', async () => {
    const usuario = userEvent.setup();
    renderizar(
      <>
        <MenuTipoDeMapa />
        <p>fora</p>
      </>,
    );
    const botao = screen.getByRole('button', { name: 'Tipo de mapa: Carta' });
    await usuario.click(botao);
    await usuario.click(screen.getByText('fora'));
    expect(botao).toHaveAttribute('aria-expanded', 'false');
  });
});
