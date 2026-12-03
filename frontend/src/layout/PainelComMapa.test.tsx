import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PainelComMapa } from './PainelComMapa';
import { formaDaTela, paradaMaisProxima, paradaVizinha, usePainelComMapa } from './painel-com-mapa';

describe('regras da forma e das paradas', () => {
  it.each([
    [true, false, 'lado'],
    [true, true, 'lado'],
    [false, false, 'folha'],
    [false, true, 'pilha'],
  ] as const)('cabe ao lado %s e tela baixa %s: %s', (lado, baixa, forma) => {
    expect(formaDaTela(lado, baixa)).toBe(forma);
  });

  it('a parada vizinha para nas pontas', () => {
    expect(paradaVizinha('meio', 1)).toBe('cheia');
    expect(paradaVizinha('cheia', 1)).toBe('cheia');
    expect(paradaVizinha('meio', -1)).toBe('espiar');
    expect(paradaVizinha('espiar', -1)).toBe('espiar');
  });

  it('o arraste solto fica na parada mais próxima', () => {
    const alturas = { espiar: 60, meio: 400, cheia: 800 };
    expect(paradaMaisProxima(100, alturas)).toBe('espiar');
    expect(paradaMaisProxima(300, alturas)).toBe('meio');
    expect(paradaMaisProxima(650, alturas)).toBe('cheia');
  });
});

/* O jsdom não mede a tela: o matchMedia de testes/configuracao.ts nunca casa, e a forma é a
   folha, a do celular em pé. */
function Tela({ resumo }: { resumo?: string }) {
  const controle = usePainelComMapa();
  return (
    <PainelComMapa
      controle={controle}
      rotulo="Painel do mapa"
      resumo={resumo}
      mapa={
        <div className="leaflet-container" tabIndex={0}>
          mapa
        </div>
      }
    >
      <label>
        Nome <input />
      </label>
      <button type="button" onClick={controle.mostrarMapa}>
        Mostrar no mapa
      </button>
    </PainelComMapa>
  );
}

const barra = () => screen.getByRole('button', { name: /^Painel do mapa/ });
const telaCheia = () => screen.getByRole('button', { name: 'Painel em tela cheia' });
const corpo = () =>
  screen.getByRole('button', { name: 'Mostrar no mapa', hidden: true }).parentElement!;

describe('a folha', () => {
  afterEach(() => vi.restoreAllMocks());

  it('começa na metade da tela e recolhe pela barra', async () => {
    const usuario = userEvent.setup();
    render(<Tela />);
    expect(barra()).toHaveAttribute('aria-expanded', 'true');
    expect(corpo()).toBeVisible();
    await usuario.click(barra());
    expect(barra()).toHaveAttribute('aria-expanded', 'false');
    expect(corpo()).not.toBeVisible();
  });

  it('as setas na barra sobem e descem uma parada por vez, e a mudança é anunciada', async () => {
    const usuario = userEvent.setup();
    render(<Tela />);
    barra().focus();
    await usuario.keyboard('{ArrowUp}');
    expect(telaCheia()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Painel em tela cheia.')).toBeInTheDocument();
    await usuario.keyboard('{ArrowDown}{ArrowDown}');
    expect(barra()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Painel recolhido.')).toBeInTheDocument();
  });

  it('recolher com o foco dentro do painel leva o foco à barra', () => {
    render(<Tela />);
    const campo = screen.getByRole('textbox', { name: 'Nome' });
    campo.focus();
    // Clique sem mover o foco, como o de um leitor de tela.
    act(() => barra().click());
    expect(corpo()).not.toBeVisible();
    expect(barra()).toHaveFocus();
  });

  it('um comando que mexe no mapa tira o painel da tela cheia', async () => {
    const usuario = userEvent.setup();
    render(<Tela />);
    await usuario.click(telaCheia());
    expect(telaCheia()).toHaveAttribute('aria-pressed', 'true');
    await usuario.click(screen.getByRole('button', { name: 'Mostrar no mapa' }));
    expect(telaCheia()).toHaveAttribute('aria-pressed', 'false');
    expect(barra()).toHaveAttribute('aria-expanded', 'true');
  });

  it('o resumo aparece na barra só com a folha recolhida', async () => {
    const usuario = userEvent.setup();
    render(<Tela resumo="Área escolar" />);
    expect(screen.queryByText('Área escolar')).not.toBeInTheDocument();
    await usuario.click(barra());
    expect(barra()).toHaveAccessibleName('Painel do mapa Área escolar');
  });

  it('os atalhos levam ao mapa e de volta ao painel, abrindo a folha recolhida', async () => {
    const usuario = userEvent.setup();
    render(<Tela />);
    await usuario.click(screen.getByRole('link', { name: 'Ir para o mapa' }));
    expect(screen.getByText('mapa')).toHaveFocus();
    await usuario.click(barra());
    await usuario.click(screen.getByRole('link', { name: 'Voltar ao painel' }));
    expect(barra()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('complementary', { name: 'Painel do mapa' })).toHaveFocus();
    expect(window.location.hash).toBe('');
  });

  it('no toque, um campo de texto em foco leva o painel à tela cheia', async () => {
    const original = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((consulta) => ({
      ...original(consulta),
      matches: consulta === '(pointer: coarse)',
    }));
    const usuario = userEvent.setup();
    render(<Tela />);
    await usuario.click(screen.getByRole('textbox', { name: 'Nome' }));
    expect(telaCheia()).toHaveAttribute('aria-pressed', 'true');
  });

  it('com mouse, o campo de texto não muda a parada', async () => {
    const usuario = userEvent.setup();
    render(<Tela />);
    await usuario.click(screen.getByRole('textbox', { name: 'Nome' }));
    expect(telaCheia()).toHaveAttribute('aria-pressed', 'false');
  });
});
