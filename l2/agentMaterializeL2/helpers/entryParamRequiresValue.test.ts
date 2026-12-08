/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { entryParamRequiresValue } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';

test('a required entry param with url is required; the name and the effect do not decide', () => {
  assert.equal(entryParamRequiresValue({ required: true, sources: ['url'] }), true, 'agentId select');
  assert.equal(entryParamRequiresValue({ required: true, sources: ['url', 'localStorage'] }), true, 'id filter');
  assert.equal(entryParamRequiresValue({ required: true, sources: ['localStorage'] }), false);
  assert.equal(entryParamRequiresValue({ required: false, sources: ['url'] }), false, 'ordenServicioId select');
  assert.equal(entryParamRequiresValue({ required: true, sources: ['url'] }), true, 'periodo filter');
});
