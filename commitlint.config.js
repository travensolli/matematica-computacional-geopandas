// Regras de commit do projeto: Conventional Commits com escopos fixos,
// cabeçalho de até 72 colunas e rodapés restritos a BREAKING CHANGE e Refs.

const ESCOPOS = ['geo', 'api', 'dados', 'web', 'docs', 'infra', 'repo'];
const RODAPES_PERMITIDOS = new Set(['breaking change', 'breaking-change', 'refs']);
const TOKEN_RODAPE = /^([A-Za-z][A-Za-z0-9-]*(?: [A-Za-z][A-Za-z0-9-]*)*):(?:\s|$)/;

function paragrafos(raw) {
  const linhas = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((linha) => !linha.startsWith('#'));
  return linhas
    .join('\n')
    .trim()
    .split(/\n[ \t]*\n+/)
    .filter((bloco) => bloco.trim().length > 0);
}

/**
 * Commits do Dependabot (.github/dependabot.yml): o título de uma atualização agrupada passa de 72
 * colunas, o corpo pode trazer linhas longas e a mensagem termina com a assinatura dele, que a regra
 * de rodapé recusaria. A folga vale só para a mensagem com cabeçalho de atualização
 * ("tipo(escopo): bump ...") cujo último parágrafo é exatamente a assinatura, e só nessas três
 * regras: tipo, escopo, caixa do assunto e ponto final continuam conferidos. Quem forjar a
 * assinatura num commit comum ganha no máximo um cabeçalho de até 100 colunas.
 */
const ASSINATURA_DO_DEPENDABOT = 'Signed-off-by: dependabot[bot] <support@github.com>';
const CABECALHO_DE_ATUALIZACAO = /^[a-z]+\([a-z]+\): bump \S/;
const CABECALHO_MAXIMO_DO_DEPENDABOT = 100;

function doDependabot(raw) {
  const blocos = paragrafos(raw ?? '');
  return (
    blocos.length >= 2 &&
    CABECALHO_DE_ATUALIZACAO.test(blocos[0]) &&
    blocos[blocos.length - 1].trim() === ASSINATURA_DO_DEPENDABOT
  );
}

// Linha com endereço não conta, como no body-max-line-length do commitlint.
const COM_ENDERECO = /\bhttps?:\/\/\S+/;

const pluginLocal = {
  rules: {
    'tamanho-do-cabecalho': (parsed, _quando, maximo) => {
      const limite = doDependabot(parsed.raw) ? CABECALHO_MAXIMO_DO_DEPENDABOT : maximo;
      const tamanho = [...(parsed.header ?? '')].length;
      return [tamanho <= limite, `o cabeçalho tem ${tamanho} colunas; o máximo é ${limite}`];
    },
    'tamanho-das-linhas-do-corpo': (parsed, _quando, maximo) => {
      if (!parsed.body || doDependabot(parsed.raw)) return [true];
      const longas = parsed.body
        .split(/\r?\n/)
        .filter((linha) => [...linha].length > maximo && !COM_ENDERECO.test(linha));
      return [
        longas.length === 0,
        `linhas do corpo com mais de ${maximo} colunas: ${longas.length}`,
      ];
    },
    'rodape-permitido': (parsed) => {
      const blocos = paragrafos(parsed.raw ?? '');
      if (doDependabot(parsed.raw)) blocos.pop();
      if (blocos.length < 2) return [true];
      const ultimo = blocos[blocos.length - 1].split('\n');
      const tokens = ultimo.map((linha) => TOKEN_RODAPE.exec(linha)?.[1]).filter(Boolean);
      const ehBlocoDeRodape =
        tokens.length > 0 &&
        ultimo.every((linha) => TOKEN_RODAPE.test(linha) || /^\s+\S/.test(linha));
      if (!ehBlocoDeRodape) return [true];
      const invalidos = tokens.filter((token) => !RODAPES_PERMITIDOS.has(token.toLowerCase()));
      return [
        invalidos.length === 0,
        `rodapé não permitido: ${invalidos.join(', ')}. Só "BREAKING CHANGE" e "Refs" são aceitos`,
      ];
    },
    'assunto-minusculo': (parsed) => {
      const assunto = parsed.subject ?? '';
      if (assunto.length === 0) return [true];
      const primeira = assunto.charAt(0);
      return [
        primeira === primeira.toLowerCase() && primeira !== primeira.toUpperCase(),
        'a descrição deve começar com letra minúscula',
      ];
    },
  },
};

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [pluginLocal],
  rules: {
    'scope-empty': [2, 'never'],
    'scope-enum': [2, 'always', ESCOPOS],
    // As duas do config-conventional dão lugar às locais, que têm a folga do Dependabot.
    'header-max-length': [0],
    'body-max-line-length': [0],
    'tamanho-do-cabecalho': [2, 'always', 72],
    'tamanho-das-linhas-do-corpo': [2, 'always', 72],
    'footer-max-line-length': [2, 'always', 100],
    'subject-full-stop': [2, 'never', '.'],
    'rodape-permitido': [2, 'always'],
    'assunto-minusculo': [2, 'always'],
  },
};
