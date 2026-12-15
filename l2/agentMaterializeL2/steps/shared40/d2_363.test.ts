/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/shared40/d2_363.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const prompt = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');

test('shared40 prompt sends null on an update only when a loaded value was cleared', () => {
  const line = prompt.split('\n').find(row => row.startsWith('- **An optional input member**'));
  assert.ok(line, 'the optional-input rule is still the shared40 bullet');
  assert.match(line, /omitted when it has no value, never sent as `null`/);
  assert.match(line, /loaded record had a value there and the person cleared it/);
  assert.match(line, /draft `null` by itself is never sent as `null`/);
});
