import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { juntarClasses } from '../utilitarios/classes';

import { type Avisar, ContextoAvisos, type TipoAviso } from './avisos-contexto';

interface Aviso {
  id: number;
  mensagem: string;
  tipo: TipoAviso;
}

const DURACAO_MINIMA_MS = 4000;
const DURACAO_MAXIMA_MS = 15_000;
/* Uns 17 caracteres por segundo, ritmo de leitura confortável de um texto curto. */
const MS_POR_CARACTERE = 60;

/** Quanto um aviso de sucesso fica na tela: o tempo de lê-lo, com piso e teto. */
export function duracaoDoAviso(mensagem: string): number {
  return Math.min(DURACAO_MAXIMA_MS, DURACAO_MINIMA_MS + mensagem.length * MS_POR_CARACTERE);
}

function ItemAviso({ aviso, aoFechar }: { aviso: Aviso; aoFechar: (id: number) => void }) {
  const [sobOPonteiro, setSobOPonteiro] = useState(false);
  const [comFoco, setComFoco] = useState(false);
  const erro = aviso.tipo === 'erro';

  /* O erro espera alguém fechar. O sucesso some sozinho, mas não enquanto alguém o lê com o
     ponteiro em cima ou o foco no botão de fechar: o prazo recomeça quando a pessoa sai. */
  useEffect(() => {
    if (erro || sobOPonteiro || comFoco) return;
    const prazo = window.setTimeout(() => aoFechar(aviso.id), duracaoDoAviso(aviso.mensagem));
    return () => window.clearTimeout(prazo);
  }, [aviso, erro, sobOPonteiro, comFoco, aoFechar]);

  const Icone = erro ? CircleAlert : CircleCheck;
  return (
    <div
      role={erro ? 'alert' : 'status'}
      onPointerEnter={() => setSobOPonteiro(true)}
      onPointerLeave={() => setSobOPonteiro(false)}
      onFocus={() => setComFoco(true)}
      onBlur={() => setComFoco(false)}
      className={juntarClasses(
        'animar-surgir pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-painel border bg-superficie p-3 shadow-flutuante',
        erro ? 'border-erro' : 'border-linha-forte',
      )}
    >
      <Icone
        aria-hidden="true"
        className={juntarClasses('mt-0.5 size-5 shrink-0', erro ? 'text-erro' : 'text-sucesso')}
      />
      <p className="flex-1 text-sm">{aviso.mensagem}</p>
      <button
        type="button"
        onClick={() => aoFechar(aviso.id)}
        aria-label="Fechar aviso"
        className="-m-1 grid size-toque place-items-center rounded-controle text-tinta-suave hover:bg-superficie-suave"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const proximo = useRef(1);

  const fechar = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
  }, []);

  const avisar = useCallback<Avisar>((mensagem, tipo = 'sucesso') => {
    const id = proximo.current++;
    setAvisos((atuais) => [...atuais.slice(-2), { id, mensagem, tipo }]);
  }, []);

  return (
    <ContextoAvisos value={avisar}>
      {children}
      {/* Fora de #raiz, que o diálogo deixa inerte: um aviso que chega com o diálogo aberto
          continua visível e anunciado. A posição está em global.css (.regiao-avisos). */}
      {createPortal(
        <div
          aria-live="polite"
          className="regiao-avisos pointer-events-none fixed inset-x-0 bottom-4 z-[1500] flex flex-col items-center gap-2 px-4"
        >
          {avisos.map((aviso) => (
            <ItemAviso key={aviso.id} aviso={aviso} aoFechar={fechar} />
          ))}
        </div>,
        document.body,
      )}
    </ContextoAvisos>
  );
}
