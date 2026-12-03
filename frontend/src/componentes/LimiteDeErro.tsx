import { CircleAlert, RotateCw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';

export interface LimiteDeErroProps {
  children: ReactNode;
  /** O que deixou de abrir: "Esta parte da tela", "O mapa". */
  titulo?: string;
  /** Recarrega a página; os testes passam outra função, já que o jsdom não recarrega. */
  aoRecarregar?: () => void;
  className?: string;
}

interface Estado {
  falhou: boolean;
}

/**
 * Um erro de renderização derruba só o pedaço que ele envolve, e não a tela inteira. Pega também
 * a falha ao baixar o código de uma tela carregada sob demanda, com a conexão caída ou depois de
 * uma versão nova publicada.
 */
export class LimiteDeErro extends Component<LimiteDeErroProps, Estado> {
  override state: Estado = { falhou: false };

  static getDerivedStateFromError(): Estado {
    return { falhou: true };
  }

  override componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error(erro, info.componentStack);
  }

  override render() {
    const {
      children,
      titulo = 'Esta parte da tela não abriu.',
      aoRecarregar = () => window.location.reload(),
      className,
    } = this.props;
    if (!this.state.falhou) return children;
    return (
      <section
        role="alert"
        className={juntarClasses(
          'm-4 flex flex-col items-start gap-3 rounded-painel border border-erro bg-erro-suave p-4',
          className,
        )}
      >
        <h2 className="flex items-start gap-2 font-bold">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-erro" />
          {titulo}
        </h2>
        <p className="prosa text-sm">
          Recarregue a página para tentar de novo. O cadastro fica guardado no servidor e não se
          perde.
        </p>
        <Botao variante="neutra" tamanho="pequeno" icone={RotateCw} onClick={aoRecarregar}>
          Recarregar a página
        </Botao>
      </section>
    );
  }
}
