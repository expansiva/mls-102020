/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_266_s1.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { d2BffApproved, d2BffContextFrom, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

// d2_266 s1: a command input token that is an ontology object node is covered by the leaves the command carries under it.
const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_266');
const json = <T>(name: string): T => JSON.parse(readFileSync(path.join(FIXTURE, name), 'utf8')) as T;
const cases = json<{ command: string; leaf: string; token: string }>('s1Cases.json');
const context = d2BffContextFrom(json('s1ContextInput.json')) as D2BffContext;

type Raw = { endpoints: Array<{ id: string; input: Array<{ name: string }> }> };
function verdict(raw: Raw): string {
  const warn = console.warn;
  console.warn = () => {};
  try { d2BffApproved(context, raw); return 'ACCEPTED'; } catch (error) { return (error as Error).message; } finally { console.warn = warn; }
}

void test('d2_266 s1: the recorded answer carries leaves under the object node and is accepted', () => {
  const result = verdict(json<Raw>('s1Answer.json'));
  assert.doesNotMatch(result, /D2_BFF_COMMAND_INPUT/u);
  assert.equal(result, 'ACCEPTED');
});

void test('d2_266 s1: without any leaf under the object node the command input is still refused', () => {
  const raw = json<Raw>('s1Answer.json');
  const command = raw.endpoints.find(endpoint => endpoint.id === cases.command);
  assert.ok(command, 'fixture command');
  command.input = command.input.filter(leaf => leaf.name !== cases.leaf);
  const result = verdict(raw);
  assert.match(result, /D2_BFF_COMMAND_INPUT/u);
  assert.ok(result.includes(cases.token), result);
});
