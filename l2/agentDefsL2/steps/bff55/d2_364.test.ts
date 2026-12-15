/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_364.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

void test('d2_364: the caller comes in the execBFF context and is never an input', () => {
  const prompt = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');
  assert.match(prompt, /The caller comes in the execBFF context \(the signed-in person, their organization and their login\): an input never asks for them, in a query, a create or an update\. A person that the caller chooses \(an assignee, a responsible, someone picked from a list\) is still an input\./u);
});
