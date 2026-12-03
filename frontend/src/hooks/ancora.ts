import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Leva à âncora do endereço (/#interseccao) quando a tela abre por um link de outra tela: o React
 * Router troca a tela sem rolar até ela. Quando `conteudo` muda, o conteúdo acima da âncora mudou
 * de altura (o código dos conceitos chegou, na Teoria), e a rolagem é refeita.
 */
export function useRolarAteAncora(conteudo?: unknown) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [hash, conteudo]);
}
