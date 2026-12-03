import { Check, X } from 'lucide-react';
import { useProduto } from '../api/consultas';
import { BlocoRolavel } from '../componentes/BlocoRolavel';
import { EstadoErro, Esqueleto } from '../componentes/Estados';
import { formatarInteiro } from '../utilitarios/formatar';
import { Notacao } from '../teoria/Notacao';

/** E × A: todos os pares (local, área) e os que sobram com e ∈ a. */
export function ProdutoCartesiano() {
  const produto = useProduto();
  return (
    <section id="produto" aria-labelledby="titulo-produto" className="scroll-mt-4 space-y-3">
      <h2 id="titulo-produto" className="font-bold">
        Produto cartesiano <Notacao texto="E × A" />
      </h2>
      {produto.isError ? (
        <EstadoErro erro={produto.error} aoTentarDeNovo={() => void produto.refetch()} />
      ) : produto.isPending ? (
        <Esqueleto rotulo="Contando os pares" linhas={4} />
      ) : (
        <>
          <p className="prosa text-sm">
            São{' '}
            <Notacao
              leitura={`A cardinalidade de E vezes a de A: ${formatarInteiro(produto.data.estabelecimentos)} vezes ${formatarInteiro(produto.data.areas)}, que é igual a ${formatarInteiro(produto.data.pares)}.`}
            >
              |E| · |A| = {formatarInteiro(produto.data.estabelecimentos)} ·{' '}
              {formatarInteiro(produto.data.areas)} = {formatarInteiro(produto.data.pares)}
            </Notacao>{' '}
            pares (local, área). A junção espacial guarda só os{' '}
            <strong>{formatarInteiro(produto.data.pares_com_pertinencia)}</strong> pares com{' '}
            <Notacao texto="e ∈ a" />, e o índice espacial do GeoPandas descarta os outros sem
            testá-los um a um.
          </p>
          <BlocoRolavel rotulo="Tabela de pares do produto cartesiano">
            <table className="w-full min-w-[20rem] border-collapse text-sm">
              <caption className="mb-1 text-left text-xs text-tinta-suave">
                Os primeiros {produto.data.amostra.length} pares do produto
              </caption>
              <thead>
                <tr className="border-b-2 border-tinta text-left">
                  <th scope="col" className="py-1 pr-2 font-semibold">
                    Local (e)
                  </th>
                  <th scope="col" className="py-1 pr-2 font-semibold">
                    Área (a)
                  </th>
                  <th scope="col" className="py-1 font-semibold">
                    <Notacao texto="e ∈ a" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {produto.data.amostra.map((par) => (
                  <tr key={`${par.estabelecimento}-${par.area}`} className="border-b border-linha">
                    <td className="py-1 pr-2">{par.estabelecimento}</td>
                    <td className="py-1 pr-2">{par.area}</td>
                    <td className="py-1">
                      {par.pertence ? (
                        <span className="flex items-center gap-1 font-semibold text-sucesso">
                          <Check aria-hidden="true" className="size-4" /> sim
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-tinta-suave">
                          <X aria-hidden="true" className="size-4" /> não
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </BlocoRolavel>
        </>
      )}
    </section>
  );
}
