/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2WriteInput.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { d2CreateRequiredInput } from '/_102020_/l2/agentDefsL2/helpers/d2WriteInput.js';

void test('d2_262 s5a: the create does not ask for a required field the system fills', () => {
  const entity = { record: { fields: {
    title: { type: 'string', required: true },
    code: { type: 'string', required: true, filledBy: 'system' },
    total: { type: 'number', required: true, derived: true },
  } } } as unknown as Ns5OntologyAnyEntity;
  assert.deepEqual(d2CreateRequiredInput(entity, 'Item'), ['Item.title']);
});
