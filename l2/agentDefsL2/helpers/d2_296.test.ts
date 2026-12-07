/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_296.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { d2ToolPayload } from '/_102020_/l2/agentDefsL2/helpers/d2PageSettle.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2BffApproved, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { d2WriteKey, type D2Write } from '/_102020_/l2/helpers/defsInput/writeKey.js';

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_296');
const fixture = (name: string): unknown => JSON.parse(readFileSync(path.join(FIXTURES, name), 'utf8'));
const taskContext = (): D2BffContext => fixture('task.context.json') as D2BffContext;
const answer = (name: string): D2BffDesign => d2ToolPayload((fixture(name) as { raw: unknown }).raw, 'submitD2Bff', 'D2_BFF') as D2BffDesign;

function clearPayload(entity: Ns5OntologyAnyEntity, transitionId: string): string[] {
  const transitions = (entity as { transitions?: Array<{ transitionId?: string; payload?: string[] }> }).transitions ?? [];
  const found = transitions.find(item => item.transitionId === transitionId);
  if (!found?.payload?.length) throw new Error(`missing payload of ${transitionId}`);
  const previous = found.payload;
  found.payload = [];
  return previous;
}

test('d2_296: the recorded task answers are accepted when the return reason is the devolver payload', () => {
  for (const name of ['task-1.json', 'task-2.json']) d2BffApproved(taskContext(), answer(name));
});

test('d2_296: the same edit stays required when it is not the transition payload', () => {
  const context = taskContext();
  assert.deepEqual(clearPayload(context.entities.Tarefa, 'devolver'), ['details.motivoDevolucao']);
  assert.throws(
    () => d2BffApproved(context, answer('task-1.json')),
    /D2_BFF_COMMAND_INPUT: endpoints\.reassignResponsible\.input:.*Tarefa\.details\.motivoDevolucao/u,
  );
});

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const organism = (id: string): D2Page11Definition['organisms'][string] => ({ kind: 'form', text: id, intents: [{ id, kind: 'submit' }] });
const page = (organisms: D2Page11Definition['organisms']): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} });
const needs = (organisms: D2Page11Needs['organisms']): D2Page11Needs => ({ organisms });
const leaf = (token: string): D2BffLeaf => ({ name: token.split('.').pop() ?? token, type: 'string', origin: { kind: 'field', paths: [token] } });

function groupDesign(pauseCarriesReason: boolean): D2BffDesign {
  const pauseInput = ['Item.id', 'Item.version', ...(pauseCarriesReason ? ['Item.details.reason'] : [])];
  const commands = [
    { id: 'touchTitle', when: 'touchTitle', writes: 'Item.update', input: ['Item.id', 'Item.version', 'Item.title'] },
    { id: 'touchNote', when: 'touchNote', writes: 'Item.update', input: ['Item.id', 'Item.version'] },
    { id: 'pauseItem', when: 'pauseItem', writes: 'Item.transition:pause', input: pauseInput },
  ];
  return {
    types: [],
    endpoints: [
      { id: 'listar', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
      ...commands.map(command => ({ id: command.id, kind: 'cmd' as const, when: command.when, writes: command.writes, input: command.input.map(leaf), output: [], rules: [], jsdoc })),
    ],
    bindings: { organisms: [], commands: commands.map(command => ({ endpoint: command.id, refreshes: ['listar'] })), selections: [], journeys: [], updates: [] },
  };
}

test('d2_296: an update group still requires every edit, including a transition payload', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const pause: D2Write = { entity: 'Item', operation: 'transition', transitionRef: 'pause' };
  const submits = [
    { intentId: 'touchTitle', write: 'Item.update' },
    { intentId: 'touchNote', write: 'Item.update' },
    { intentId: 'pauseItem', write: d2WriteKey(pause) },
  ];
  const context: D2BffCheckContext = {
    menu: { tree: [], authorities: {} },
    entities: { Item: { transitions: [{ transitionId: 'pause', payload: ['details.reason'] }] } as unknown as Ns5OntologyAnyEntity },
    grants: [],
    rules: {},
    page11: { desktop: page(Object.fromEntries(submits.map(item => [item.intentId, organism(item.intentId)]))), mobile: page({}) },
    drafts: { desktop: needs({ itemActions: { reads: [], edits: ['Item.title', 'Item.details.reason'], selects: '', submits } }), mobile: needs({}) },
    need: { pageId: 'items', actors: [], reads: [], writes: [{ entity: 'Item', operation: 'update' }, pause] },
  };
  const issues = (design: D2BffDesign) => checkD2Bff(design, context).filter(item => item.code === 'D2_BFF_COMMAND_INPUT').map(item => item.message);
  assert.deepEqual(issues(groupDesign(true)), []);
  assert.deepEqual(issues(groupDesign(false)), []);
  const warned = warn.mock.calls.map(call => String(call.arguments[0]));
  assert.equal(warned.length, 1);
  assert.match(warned[0], /D2_BFF_COMMAND_INPUT \(warning\).*Item\.details\.reason/u);
});
