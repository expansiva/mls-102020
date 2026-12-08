/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_327.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { reembolsoDespesasEntityDespesa } from '/_102047_/l4/reembolsoDespesas/ontology/Despesa.defs.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { parseD2ContractV2, renderD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';

const despesa = reembolsoDespesasEntityDespesa as unknown as Ns5OntologyAnyEntity;

void test('d2_327: a money field and an aggregate of it are Money, with a type alias and no interface', () => {
  const field = (name: string, type: string, path: string): D2BffLeaf => ({ name, type, origin: { kind: 'field', paths: [path] } });
  const aggregate = (name: string, type: string, path: string): D2BffLeaf => ({ name, type, origin: { kind: 'aggregate', paths: [path] } });
  const design: D2BffDesign = {
    types: [{ name: 'DespesaDetails', description: '', fields: [
      field('valor', 'number', 'Despesa.details.valor'),
      aggregate('total', 'number', 'Despesa.details.valor'),
    ] }],
    endpoints: [{
      id: 'save', kind: 'cmd', when: 'interaction', rules: [],
      input: [field('valor', 'string', 'Despesa.details.valor')],
      output: [],
      jsdoc: { purpose: 'save', input: 'valor', processing: '', output: '' },
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const normalized = normalizeD2BffDesign(design, { Despesa: despesa });
  const types = Object.fromEntries(normalized.types[0].fields.map(item => [item.name, item.type]));
  assert.equal(types['details.valor'], 'Money');
  assert.equal(types.total, 'Money');
  assert.equal(normalized.endpoints[0].input[0].type, 'Money');
  const source = renderD2ContractV2(
    { project: 102047, module: 'reembolsoDespesas', pageId: 'despesa_form' },
    buildD2ContractFromBff({
      module: 'reembolsoDespesas', pageId: 'despesa_form', design: normalized,
      access: { actors: ['clerk'], grants: ['manage'], scope: 'organization' },
      entities: { Despesa: despesa }, userLanguage: 'en',
    }),
  );
  assert.match(source, /export type Money = string;\n/u);
  assert.match(source, /valor: Money;/u);
  assert.match(source, /readonly total: Money;/u);
  assert.doesNotMatch(source, /export interface Money/u);
  const parsed = parseD2ContractV2(source);
  assert.deepEqual(parsed.projections.map(item => item.name), ['DespesaDetails']);
  assert.match(parsed.routes[0].input, /valor: Money/u);
});
