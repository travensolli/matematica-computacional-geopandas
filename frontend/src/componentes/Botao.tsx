import { ExternalLink, LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Link, type LinkProps } from 'react-router';
import { classesBotao, type TamanhoBotao, type VarianteBotao } from './estilos-botao';

interface Comuns {
  variante?: VarianteBotao;
  tamanho?: TamanhoBotao;
  icone?: LucideIcon;
  largo?: boolean;
}

export interface BotaoProps extends ComponentPropsWithRef<'button'>, Comuns {
  carregando?: boolean;
}

export function Botao({
  variante,
  tamanho,
  icone: Icone,
  largo,
  carregando = false,
  className,
  children,
  disabled,
  onClick,
  type = 'button',
  ...resto
}: BotaoProps) {
  /* Carregando, o botão fica com aria-disabled e não com disabled: o navegador tiraria o foco
     de um botão desabilitado, e quem usa teclado ou leitor de tela perderia o lugar no meio do
     envio. O clique é ignorado, inclusive o envio do formulário. */
  return (
    <button
      type={type}
      className={classesBotao({ variante, tamanho, largo, className })}
      disabled={disabled}
      aria-disabled={carregando || undefined}
      aria-busy={carregando || undefined}
      onClick={(evento) => {
        if (carregando) {
          evento.preventDefault();
          return;
        }
        onClick?.(evento);
      }}
      {...resto}
    >
      {carregando ? (
        <LoaderCircle aria-hidden="true" className="size-4.5 animate-spin" />
      ) : Icone ? (
        <Icone aria-hidden="true" className="size-4.5" />
      ) : null}
      <span>{children}</span>
    </button>
  );
}

export interface BotaoIconeProps extends Omit<ComponentPropsWithRef<'button'>, 'children'> {
  icone: LucideIcon;
  /** Nome acessível: obrigatório, já que não há texto visível. */
  rotulo: string;
  variante?: VarianteBotao;
}

export function BotaoIcone({
  icone: Icone,
  rotulo,
  variante = 'discreta',
  className,
  type = 'button',
  ...resto
}: BotaoIconeProps) {
  return (
    <button
      type={type}
      aria-label={rotulo}
      title={rotulo}
      className={classesBotao({ variante, apenasIcone: true, className })}
      {...resto}
    >
      <Icone aria-hidden="true" className="size-5" />
    </button>
  );
}

export interface BotaoLinkProps extends Omit<LinkProps, 'className' | 'target'>, Comuns {
  className?: string;
  /** Abre numa nova aba, avisando com o ícone e no nome acessível (WCAG, técnica G201). */
  novaAba?: boolean;
}

/** Link do React Router com aparência de botão. */
export function BotaoLink({
  variante,
  tamanho,
  icone: Icone,
  largo,
  className,
  children,
  novaAba = false,
  ...resto
}: BotaoLinkProps) {
  return (
    <Link
      className={classesBotao({
        variante,
        tamanho,
        largo,
        className: `no-underline ${className ?? ''}`,
      })}
      {...(novaAba ? { target: '_blank', rel: 'noopener' } : {})}
      {...resto}
    >
      {Icone ? <Icone aria-hidden="true" className="size-4.5" /> : null}
      <span>
        {children}
        {novaAba ? (
          <>
            {' '}
            <span className="sr-only">(abre em nova aba)</span>
          </>
        ) : null}
      </span>
      {novaAba ? <ExternalLink aria-hidden="true" className="size-4 shrink-0 opacity-80" /> : null}
    </Link>
  );
}
