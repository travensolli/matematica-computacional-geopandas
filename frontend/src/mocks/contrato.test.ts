import Ajv2020 from 'ajv/dist/2020';
import { describe, expect, it } from 'vitest';
import openapi from '../../../backend/openapi.json?raw';
import * as dados from './dados';

/*
 * Os dados simulados (msw e testes) seguem o contrato do backend: cada um é validado contra o
 * esquema da resposta da rota que ele imita, lido do openapi.json que o backend gera
 * (`flask --app zoneamento openapi`). Se a API mudar e os dados simulados não, este teste falha,
 * em vez de os testes do frontend passarem contra um formato que o servidor não manda mais.
 */

interface Documento {
  paths: Record<string, Record<string, { responses: Record<string, ConteudoJson> }>>;
}
interface ConteudoJson {
  content?: { 'application/json'?: { schema: object } };
}

const DOCUMENTO = JSON.parse(openapi) as Documento;
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
ajv.addSchema(DOCUMENTO, 'openapi.json');

/** A rota que cada dado simulado imita: [método, caminho no openapi.json, status]. */
const ROTAS: Record<keyof typeof dados, [string, string, string]> = {
  AREAS: ['get', '/api/areas', '200'],
  ESTABELECIMENTOS: ['get', '/api/estabelecimentos', '200'],
  SOBREPOSICOES: ['get', '/api/sobreposicoes', '200'],
  MUNICIPIO: ['get', '/api/municipio', '200'],
  CONSULTA_SOBREPOSICAO: ['get', '/api/consulta', '200'],
  PARTES: ['get', '/api/conjuntos/partes', '200'],
  PRODUTO: ['get', '/api/conjuntos/produto', '200'],
  TRECHOS: ['get', '/api/teoria/trechos', '200'],
  OPERACAO_INTERSECCAO: ['get', '/api/conjuntos/operacao', '200'],
  RELACOES: ['get', '/api/conjuntos/relacoes', '200'],
  METADADOS: ['get', '/api/metadados', '200'],
};

function validador(metodo: string, caminho: string, status: string) {
  const esquema =
    DOCUMENTO.paths[caminho]?.[metodo]?.responses[status]?.content?.['application/json']?.schema;
  if (!esquema) throw new Error(`O openapi.json não descreve ${metodo} ${caminho} ${status}.`);
  /* As referências do documento (#/components/...) passam a valer a partir dele. */
  const ref = JSON.stringify(esquema).replaceAll('"#/', '"openapi.json#/');
  return ajv.compile(JSON.parse(ref) as object);
}

describe('dados simulados contra o openapi.json', () => {
  it.each(Object.entries(ROTAS))('%s segue o contrato da sua rota', (nome, rota) => {
    const valida = validador(...rota);
    const valor = dados[nome as keyof typeof dados];
    expect(valida(valor), ajv.errorsText(valida.errors)).toBe(true);
  });

  it('toda exportação de dados.ts tem a sua rota', () => {
    expect(Object.keys(dados).sort()).toEqual(Object.keys(ROTAS).sort());
  });

  it('recusa um dado fora do contrato', () => {
    const valida = validador('get', '/api/areas', '200');
    const [primeira] = dados.AREAS.features;
    const semRotulo = {
      ...dados.AREAS,
      features: [{ ...primeira, properties: { ...primeira?.properties, ponto_do_rotulo: null } }],
    };
    expect(valida(semRotulo)).toBe(false);
  });
});
