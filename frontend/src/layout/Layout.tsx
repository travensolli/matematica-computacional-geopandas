import { BookOpen, Blend, Map as IconeMapa, type LucideIcon } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { SeletorTema } from '../componentes/SeletorTema';
import { juntarClasses } from '../utilitarios/classes';
import { Marca } from './Marca';

interface Item {
  para: string;
  rotulo: string;
  icone: LucideIcon;
}

const ITENS: Item[] = [
  { para: '/', rotulo: 'Teoria', icone: BookOpen },
  { para: '/mapa', rotulo: 'Mapa', icone: IconeMapa },
  { para: '/operacoes', rotulo: 'Operações', icone: Blend },
];

/* Ao trocar de tela, o foco vai para o conteúdo novo: quem usa teclado ou leitor de tela começa
   pelo título da tela, e não pelo link que acabou de sumir. Na primeira tela o foco fica onde o
   navegador o põe, para o primeiro Tab chegar ao atalho "Ir para o conteúdo". A comparação com o
   caminho anterior, e não uma marca de "primeira vez", resiste ao StrictMode, que roda o efeito
   duas vezes ao montar. */
function useFocoAoTrocarDeTela(principal: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  const anterior = useRef(pathname);
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    principal.current?.focus({ preventScroll: true });
  }, [pathname, principal]);
}

export function Layout() {
  const principal = useRef<HTMLElement>(null);
  useFocoAoTrocarDeTela(principal);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="so-na-tela sr-only z-(--z-atalho) rounded-controle bg-superficie px-3 py-2 font-semibold shadow-flutuante focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Ir para o conteúdo
      </a>
      <header className="so-na-tela sticky top-0 z-(--z-cabecalho) h-(--altura-cabecalho) border-b border-linha bg-superficie pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-full max-w-[90rem] items-center gap-2 sm:gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <Link
            to="/"
            className="flex min-h-toque items-center gap-2 rounded-controle font-bold text-tinta no-underline"
          >
            <Marca />
            <span className="sr-only sm:not-sr-only">Conjuntos no mapa</span>
          </Link>
          <nav aria-label="Principal" className="ml-auto">
            <ul className="flex items-center gap-0.5 sm:gap-1">
              {ITENS.map(({ para, rotulo, icone: Icone }) => (
                <li key={para}>
                  <NavLink
                    to={para}
                    end={para === '/'}
                    className={({ isActive }) =>
                      juntarClasses(
                        'relative flex min-h-toque items-center gap-1.5 rounded-controle px-2 text-sm sm:px-2.5 no-underline transition-colors duration-(--duracao-curta) ease-suave',
                        isActive
                          ? 'font-bold text-tinta after:absolute after:inset-x-2 after:-bottom-[0.7rem] after:h-[3px] after:rounded-full after:bg-tinta forced-colors:after:bg-[CanvasText]'
                          : 'text-tinta-suave hover:bg-superficie-suave hover:text-tinta active:bg-linha',
                      )
                    }
                  >
                    {/* Abaixo de 24rem, só o texto: os três itens e o tema cabem em 320 px. */}
                    <Icone aria-hidden="true" className="size-4.5 max-[24rem]:hidden" />
                    {rotulo}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <SeletorTema />
        </div>
      </header>
      <main
        ref={principal}
        id="conteudo"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col outline-none"
      >
        <Outlet />
      </main>
    </div>
  );
}
