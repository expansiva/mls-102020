/// <mls fileReference="_102020_/l2/aura/molecules/agentNewMolecule2/helpers/nmEntry.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNmEntry } from '/_102020_/l2/aura/molecules/agentNewMolecule2/helpers/nmEntry.js';

const GROUPS = [{ name: 'groupViewMetric' }, { name: 'groupViewTable' }];

// A stand-in for mls.common.safeParseArgs: JSON-ish object literals only, and it THROWS on anything
// else — exactly the behaviour lesson A2 is about.
const parseArgs = (raw: string): Record<string, unknown> | undefined => {
  const json = raw.replace(/([{,]\s*)([a-zA-Z_]+)\s*:/g, '$1"$2":').replace(/'/g, '"');
  return JSON.parse(json) as Record<string, unknown>;
};

test('prose stays prose and never reaches the parser', () => {
  const throwing = () => { throw new Error('must not be called'); };
  assert.deepEqual(parseNmEntry('a KPI card with a big value', throwing, GROUPS), { prompt: 'a KPI card with a big value' });
});

test('a bare mention of another agent carries no description', () => {
  assert.deepEqual(parseNmEntry('@@agentX', parseArgs, GROUPS), { prompt: '' });
});

test('the object form fixes the group, with the registry spelling', () => {
  assert.deepEqual(
    parseNmEntry("{ group: 'groupviewmetric', prompt: 'card de KPI com variação' }", parseArgs, GROUPS),
    { prompt: 'card de KPI com variação', group: 'groupViewMetric' },
  );
});

test('the object form without a group leaves the choice to the classifier', () => {
  assert.deepEqual(parseNmEntry("{ prompt: 'uma tabela' }", parseArgs, GROUPS), { prompt: 'uma tabela' });
});

test('an unknown group is an error, not a guess', () => {
  const entry = parseNmEntry("{ group: 'groupNope', prompt: 'x y z' }", parseArgs, GROUPS);
  assert.equal(entry.group, undefined);
  assert.match(entry.error ?? '', /groupNope/);
});

test('text that opens with { but does not parse is treated as prose', () => {
  assert.deepEqual(parseNmEntry('{ not an object', parseArgs, GROUPS), { prompt: '{ not an object' });
});
