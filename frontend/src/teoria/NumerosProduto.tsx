import { useProduto } from '../api/consultas';
import { EstadoErro, Esqueleto } from '../componentes/Estados';
import { formatarInteiro } from '../utilitarios/formatar';
import { Notacao } from './Notacao';

function foraDeTodas(quantidade: number): string {
  if (quantidade === 0) return 'Todo local está em ao menos uma área.';
  if (quantidade === 1) return 'Um local fica fora de todas as áreas.';
  return `${formatarInteiro(quantidade)} locais ficam fora de todas as áreas.`;
}

/** Os números do produto cartesiano com o cadastro atual. */
export function NumerosProduto() {
  const produto = useProduto();
  if (produto.isError) {
    return (
      <EstadoErro
        titulo="Os números do cadastro atual não chegaram."
        erro={produto.error}
        aoTentarDeNovo={() => void produto.refetch()}
      />
    );
  }
  if (produto.isPending) return <Esqueleto rotulo="Contando os pares" linhas={2} />;
  const p = produto.data;
  return (
    <p className="prosa rounded-painel bg-superficie-suave p-3 text-sm">
      Com o cadastro de agora:{' '}
      <Notacao
        leitura={`A cardinalidade de E é ${formatarInteiro(p.estabelecimentos)}, a de A é ${formatarInteiro(p.areas)} e a de E cartesiano A é ${formatarInteiro(p.pares)}.`}
      >
        |E| = {formatarInteiro(p.estabelecimentos)}, |A| = {formatarInteiro(p.areas)}, |E × A| ={' '}
        {formatarInteiro(p.pares)}
      </Notacao>{' '}
      pares, dos quais {formatarInteiro(p.pares_com_pertinencia)} têm <Notacao texto="e ∈ a" />.{' '}
      {foraDeTodas(p.fora_de_todas.length)}
    </p>
  );
}
