/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_262_s5b.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { d2BffL4Slice, d2CoverageObligation, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { renderD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

// d2_262 s5b (h13): a required field with `filledBy: 'system'` is marked in the L4 slice, read-only in the output, still read.
const entities = JSON.parse(JSON.stringify({
  Item: { title: 'Item', record: { fields: {
    id: { type: 'string', required: true },
    name: { type: 'string', required: true },
    stamp: { type: 'string', required: true, filledBy: 'system' },
  } } },
})) as Record<string, Ns5OntologyAnyEntity>;
const drafts: D2Page11Needs[] = [{ organisms: { view: { reads: ['Item.name', 'Item.stamp'], edits: [], selects: '', submits: [] } } }];

void test('d2_262 s5b: filledBy system is marked in the slice and stays in the read coverage', () => {
  const slice = d2BffL4Slice(entities, {}, { pageId: 'items', actors: ['clerk'], reads: [{ entity: 'Item', derived: [], from: '' }], writes: [] }, drafts);
  const fields = (slice.entities.Item as { fields: Array<Record<string, unknown>> }).fields;
  assert.deepEqual(fields.find(item => item.path === 'Item.stamp'), { path: 'Item.stamp', type: 'string', required: true, filledBy: 'system' });
  assert.equal(fields.find(item => item.path === 'Item.name')?.filledBy, undefined);
  assert.deepEqual(d2CoverageObligation(drafts, entities).map(row => row.path), ['Item.name', 'Item.stamp']);
});

void test('d2_262 s5b: filledBy system is readonly in the contract output', () => {
  const leaf = (name: string): D2BffLeaf => ({ name, type: 'string', origin: { kind: 'field', paths: [`Item.${name}`] } });
  const design: D2BffDesign = {
    types: [],
    endpoints: [{ id: 'load', kind: 'qry', when: 'onLoad', input: [], output: [leaf('name'), leaf('stamp')], rules: [], jsdoc: { purpose: 'open', input: 'none', processing: 'all', output: 'row' } }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const contract = buildD2ContractFromBff({ module: 'alpha', pageId: 'items', design, access: { actors: ['clerk'], grants: ['manage'], scope: 'organization' }, entities, userLanguage: 'en' });
  assert.equal(contract.routes[0].output, '{ name: string; readonly stamp: string }');
  const source = renderD2ContractV2({ project: 1, module: 'alpha', pageId: 'items' }, contract);
  assert.match(source, /readonly stamp: string/u);
});
