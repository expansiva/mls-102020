/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_351.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildD2BffDesign, paginateD2BffDesign, type D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };
const origin = { kind: 'field' as const, paths: ['Thing.title'] };
const pageInput = [
  { name: 'page', type: 'number', origin: { kind: 'context', paths: [] } },
  { name: 'pageSize', type: 'number', origin: { kind: 'context', paths: [] } },
];

function answer(type: string, outputName = 'items'): unknown {
  return {
    types: [{ name: 'Item', description: 'One item.', fields: [{ name: 'title', type: 'string', origin }] }],
    endpoints: [{
      id: 'listItems', kind: 'qry', when: 'onLoad', input: pageInput,
      output: [{ name: outputName, type, paginated: true }],
      rules: [],
      jsdoc: { purpose: 'Lists items.', input: 'The page.', processing: 'Reads items.', output: 'A page of items.' },
    }],
    bindings,
  };
}

function designOf(type: string): D2BffDesign {
  return paginateD2BffDesign(buildD2BffDesign(answer(type)));
}

void test('d2_351: a named type marked paginated becomes a paged list and keeps the page inputs', () => {
  const design = designOf('Item');
  assert.deepEqual(design.endpoints[0].output, [{ name: 'items', type: 'Item[]', paginated: true }]);
  assert.deepEqual(design.endpoints[0].input.map(leaf => leaf.name), ['page', 'pageSize']);
});

void test('d2_351: a list already marked paginated stays a paged list', () => {
  const design = designOf('Item[]');
  assert.deepEqual(design.endpoints[0].output, [{ name: 'items', type: 'Item[]', paginated: true }]);
  assert.deepEqual(design.endpoints[0].input.map(leaf => leaf.name), ['page', 'pageSize']);
});

void test('d2_351: a value leaf marked paginated stays a value and loses the page inputs', () => {
  const raw = answer('string', 'title') as { types: unknown[]; endpoints: Array<{ output: Array<Record<string, unknown>> }> };
  raw.types = [];
  raw.endpoints[0].output[0].origin = origin;
  const design = paginateD2BffDesign(buildD2BffDesign(raw));
  assert.deepEqual(design.endpoints[0].output, [{ name: 'title', type: 'string', origin }]);
  assert.deepEqual(design.endpoints[0].input, []);
});
