import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dica } from './Dica';

function montar() {
  render(
    <>
      <Dica titulo="Como se lê" texto="p pertence a A.">
        p ∈ A
      </Dica>
      <button type="button">depois</button>
    </>,
  );
  return screen.getByText('p ∈ A');
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Dica', () => {
  it('a leitura é a descrição acessível do gatilho, mesmo fechada', () => {
    const gatilho = montar();
    expect(gatilho).toHaveAccessibleDescription('p pertence a A.');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('abre com o foco, mostra título e texto, e fecha ao sair', async () => {
    const usuario = userEvent.setup();
    const gatilho = montar();
    await usuario.tab();
    expect(gatilho).toHaveFocus();
    const dica = screen.getByRole('tooltip');
    expect(dica).toHaveTextContent('Como se lêp pertence a A.');
    await usuario.tab();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('fecha com o Esc sem tirar o foco do gatilho', async () => {
    const usuario = userEvent.setup();
    const gatilho = montar();
    await usuario.tab();
    await usuario.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(gatilho).toHaveFocus();
  });

  it('com o mouse, abre depois de uma espera curta e fecha ao sair', () => {
    vi.useFakeTimers();
    const gatilho = montar();
    fireEvent.pointerEnter(gatilho, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.pointerLeave(gatilho, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('o ponteiro pode passar para cima da dica sem que ela feche', () => {
    vi.useFakeTimers();
    const gatilho = montar();
    fireEvent.pointerEnter(gatilho, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(300));
    fireEvent.pointerLeave(gatilho, { pointerType: 'mouse' });
    fireEvent.pointerEnter(screen.getByRole('tooltip'), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('passar o mouse só de passagem não abre a dica', () => {
    vi.useFakeTimers();
    const gatilho = montar();
    fireEvent.pointerEnter(gatilho, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.pointerLeave(gatilho, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('Dica e o ponteiro', () => {
  it('perder o foco com o ponteiro sobre a dica não a fecha; sair com o ponteiro fecha', async () => {
    const usuario = userEvent.setup();
    const gatilho = montar();
    await usuario.tab();
    expect(gatilho).toHaveFocus();
    const dica = screen.getByRole('tooltip');
    fireEvent.pointerEnter(dica, { pointerType: 'mouse' });
    act(() => gatilho.blur());
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    vi.useFakeTimers();
    fireEvent.pointerLeave(dica, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('Dica na rolagem', () => {
  it('continua aberta quando a página rola, como faz o foco do teclado', async () => {
    const usuario = userEvent.setup();
    montar();
    await usuario.tab();
    fireEvent.scroll(window);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('se esconde quando o gatilho rola para baixo do cabeçalho fixo, e volta depois', async () => {
    const usuario = userEvent.setup();
    const cabecalho = document.createElement('header');
    cabecalho.style.position = 'sticky';
    cabecalho.getBoundingClientRect = () => new DOMRect(0, 0, 800, 64);
    document.body.prepend(cabecalho);
    try {
      const gatilho = montar();
      let topo = 200;
      gatilho.getBoundingClientRect = () => new DOMRect(100, topo, 60, 20);
      await usuario.tab();
      const dica = screen.getByRole('tooltip');
      expect(dica.style.visibility).toBe('visible');

      topo = 30; // por baixo do cabeçalho
      fireEvent.scroll(window);
      expect(dica.style.visibility).toBe('hidden');

      topo = 300;
      fireEvent.scroll(window);
      expect(dica.style.visibility).toBe('visible');
      expect(Number.parseFloat(dica.style.top)).toBeGreaterThanOrEqual(64);
    } finally {
      cabecalho.remove();
    }
  });
});
