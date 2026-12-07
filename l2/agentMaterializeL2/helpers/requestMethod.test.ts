/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/requestMethod.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { m4RequestMethod } from '/_102020_/l2/agentMaterializeL2/helpers/requestMethod.js';

const state = { source: 'entry.params.item', description: '', organisms: [] as string[] };

test('a request id that is also a state id is served by f_<id>; any other id is the method', () => {
  const shared = { states: { item: state, other: state } };
  assert.equal(m4RequestMethod(shared, 'item'), 'f_item');
  assert.equal(m4RequestMethod(shared, 'load'), 'load');
  assert.equal(m4RequestMethod({ states: {} }, 'Item'), 'Item');
});
