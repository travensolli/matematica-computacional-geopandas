import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderizar } from '../testes/renderizar';
import { useRolarAteAncora } from './ancora';

function Pagina({ conteudo }: { conteudo: number }) {
  useRolarAteAncora(conteudo);
  return <section id="interseccao">Intersecção</section>;
}

describe('useRolarAteAncora', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rola até a âncora do endereço e de novo quando o conteúdo acima muda', () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    const { rerender } = renderizar(<Pagina conteudo={1} />, { rota: '/#interseccao' });
    expect(rolar).toHaveBeenCalledTimes(1);
    expect(rolar.mock.contexts[0]).toHaveProperty('id', 'interseccao');
    rerender(<Pagina conteudo={2} />);
    expect(rolar).toHaveBeenCalledTimes(2);
  });

  it('sem âncora, não rola', () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    renderizar(<Pagina conteudo={1} />, { rota: '/' });
    expect(rolar).not.toHaveBeenCalled();
  });
});
