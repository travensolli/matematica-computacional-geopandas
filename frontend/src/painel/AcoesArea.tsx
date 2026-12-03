import { Pencil, Spline, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useEditarArea, useExcluirArea } from '../api/consultas';
import type { FeatureArea } from '../api/esquemas';
import { useAvisar } from '../componentes/avisos-contexto';
import { Botao } from '../componentes/Botao';
import { CampoTexto } from '../componentes/CampoTexto';
import { Dialogo, DialogoConfirmacao } from '../componentes/Dialogo';
import { erroDoCampo, erroGeral } from './erros';

export interface AcoesAreaProps {
  area: FeatureArea;
  aoRedesenhar: (area: FeatureArea) => void;
  /** Depois da exclusão: a página mostra a faixa de "Desfazer exclusão". */
  aoExcluida?: (area: FeatureArea) => void;
}

/**
 * Renomear, redesenhar e excluir uma área, com confirmação antes de excluir. Cada botão diz a ação
 * por escrito; o nome acessível inclui a área, para quem navega pela lista de botões.
 */
export function AcoesArea({ area, aoRedesenhar, aoExcluida }: AcoesAreaProps) {
  const { id, nome } = area.properties;
  const [dialogo, setDialogo] = useState<'renomear' | 'excluir' | null>(null);
  const [novoNome, setNovoNome] = useState(nome);
  const editar = useEditarArea();
  const excluir = useExcluirArea();
  const avisar = useAvisar();

  function fechar() {
    setDialogo(null);
    editar.reset();
    excluir.reset();
  }

  async function renomear(evento: FormEvent) {
    evento.preventDefault();
    try {
      const atualizada = await editar.mutateAsync({ id, dados: { nome: novoNome } });
      avisar(`Área renomeada para “${atualizada.properties.nome}”.`);
      fechar();
    } catch {
      /* erro no campo */
    }
  }

  async function confirmarExclusao() {
    try {
      await excluir.mutateAsync(id);
      fechar();
      aoExcluida?.(area);
    } catch {
      /* o erro aparece dentro do diálogo */
    }
  }

  return (
    <>
      <Botao
        variante="neutra"
        tamanho="pequeno"
        icone={Pencil}
        aria-label={`Renomear ${nome}`}
        onClick={() => {
          setNovoNome(nome);
          setDialogo('renomear');
        }}
      >
        Renomear
      </Botao>
      {/* O redesenho trabalha com um contorno só; um multipolígono, que só chega por arquivo, não
          tem como ser redesenhado pela interface. */}
      {area.geometry.type === 'Polygon' ? (
        <Botao
          variante="neutra"
          tamanho="pequeno"
          icone={Spline}
          aria-label={`Redesenhar ${nome}`}
          onClick={() => aoRedesenhar(area)}
        >
          Redesenhar
        </Botao>
      ) : null}
      <Botao
        variante="neutra"
        tamanho="pequeno"
        icone={Trash2}
        aria-label={`Excluir ${nome}`}
        onClick={() => setDialogo('excluir')}
      >
        Excluir
      </Botao>

      <Dialogo aberto={dialogo === 'renomear'} aoFechar={fechar} titulo={`Renomear “${nome}”`}>
        <form onSubmit={renomear} noValidate className="space-y-4">
          <CampoTexto
            rotulo="Novo nome"
            maxLength={120}
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            erro={erroDoCampo(editar.error, 'nome') ?? erroGeral(editar.error, ['nome'])}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Botao variante="neutra" onClick={fechar}>
              Cancelar
            </Botao>
            <Botao type="submit" disabled={!novoNome.trim()} carregando={editar.isPending}>
              Salvar nome
            </Botao>
          </div>
        </form>
      </Dialogo>

      <DialogoConfirmacao
        aberto={dialogo === 'excluir'}
        aoFechar={fechar}
        aoConfirmar={() => void confirmarExclusao()}
        titulo={`Excluir a área “${nome}”?`}
        descricao="Os locais dentro dela continuam cadastrados. Logo depois, “Desfazer exclusão” a traz de volta."
        rotuloConfirmar="Excluir área"
        varianteConfirmar="perigo"
        carregando={excluir.isPending}
        erro={erroGeral(excluir.error, [])}
      />
    </>
  );
}
