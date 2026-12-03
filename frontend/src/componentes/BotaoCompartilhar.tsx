import { Link2, Share2 } from 'lucide-react';
import { useState } from 'react';
import { compartilharLink, usaFolhaDoSistema } from '../utilitarios/compartilhar';
import { useAvisar } from './avisos-contexto';
import { Botao } from './Botao';

export interface BotaoCompartilharProps {
  /** O título que a folha de compartilhar do celular mostra junto do link. */
  titulo: string;
  /** O endereço, montado na hora do clique: a URL muda a cada consulta. */
  endereco: () => string;
  /** O que o link abre, para o aviso: "Quem abrir o link verá este mesmo ponto." */
  oQueAbre: string;
  className?: string;
}

/** "Copiar link" no computador e "Compartilhar" no celular, com o resultado num aviso. */
export function BotaoCompartilhar({
  titulo,
  endereco,
  oQueAbre,
  className,
}: BotaoCompartilharProps) {
  const avisar = useAvisar();
  const [folha] = useState(usaFolhaDoSistema);
  const [ocupado, setOcupado] = useState(false);

  async function compartilhar() {
    setOcupado(true);
    const resultado = await compartilharLink(titulo, endereco());
    setOcupado(false);
    if (resultado === 'copiado') avisar(`Link copiado. ${oQueAbre}`);
    if (resultado === 'falhou') {
      avisar('O link não foi copiado. Copie o endereço na barra do navegador.', 'erro');
    }
  }

  return (
    <Botao
      variante="neutra"
      tamanho="pequeno"
      icone={folha ? Share2 : Link2}
      carregando={ocupado}
      onClick={() => void compartilhar()}
      className={className}
    >
      {folha ? 'Compartilhar' : 'Copiar link'}
    </Botao>
  );
}
