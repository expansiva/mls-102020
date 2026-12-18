/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_366.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

void test('d2_366: a changed rule text is an input that changed', () => {
  const prompt = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');
  assert.match(prompt, /A rule text that changed is an input that changed: the routes that cite it follow the new text, in their output too\./u);
});
