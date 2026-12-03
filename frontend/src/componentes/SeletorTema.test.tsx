import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAVE_TEMA } from '../hooks/tema';
import { SeletorTema } from './SeletorTema';

function sistemaEscuro(escuro: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (consulta: string) =>
      ({
        media: consulta,
        matches: escuro && consulta === '(prefers-color-scheme: dark)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

const raiz = document.documentElement;

describe('SeletorTema (5.8)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    raiz.classList.remove('tema-escuro');
  });

  it('escolhe claro, escuro ou automático, e o automático volta a seguir o sistema', async () => {
    sistemaEscuro(true);
    render(<SeletorTema />);
    const botao = screen.getByRole('button', { name: 'Tema: automático' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(botao);
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: 'Tema' })).toBeVisible();
    expect(screen.getByRole('radio', { name: /^Automático/ })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'Claro' }));
    expect(raiz).not.toHaveClass('tema-escuro');
    expect(localStorage.getItem(CHAVE_TEMA)).toBe('claro');
    expect(screen.getByRole('button', { name: 'Tema: claro' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: /^Automático/ }));
    expect(localStorage.getItem(CHAVE_TEMA)).toBeNull();
    expect(raiz).toHaveClass('tema-escuro');
    expect(screen.getByRole('button', { name: 'Tema: automático' })).toBeInTheDocument();
  });

  it('as setas percorrem as opções, e o Esc fecha e devolve o foco ao botão', async () => {
    sistemaEscuro(false);
    render(<SeletorTema />);
    const botao = screen.getByRole('button', { name: 'Tema: automático' });
    await userEvent.click(botao);
    await userEvent.click(screen.getByRole('radio', { name: 'Claro' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked();
    expect(raiz).toHaveClass('tema-escuro');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Tema' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tema: escuro' })).toHaveFocus();
  });

  it('fecha com o clique fora', async () => {
    sistemaEscuro(false);
    render(
      <>
        <SeletorTema />
        <p>Fora</p>
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Tema: automático' }));
    await userEvent.click(screen.getByText('Fora'));
    expect(screen.queryByRole('group', { name: 'Tema' })).toBeNull();
  });

  it('o foco que sai sem destino não fecha; o Tab para fora fecha', () => {
    sistemaEscuro(false);
    render(
      <>
        <SeletorTema />
        <button type="button">Depois</button>
      </>,
    );
    const botao = screen.getByRole('button', { name: 'Tema: automático' });
    fireEvent.click(botao);
    /* No Chrome, o mousedown no texto da opção, que não recebe foco, tira o foco do botão sem
       destino (relatedTarget nulo), antes de o clique chegar ao rótulo. */
    fireEvent.blur(botao, { relatedTarget: null });
    expect(screen.getByRole('group', { name: 'Tema' })).toBeVisible();
    fireEvent.blur(botao, { relatedTarget: screen.getByRole('button', { name: 'Depois' }) });
    expect(screen.queryByRole('group', { name: 'Tema' })).toBeNull();
  });
});
