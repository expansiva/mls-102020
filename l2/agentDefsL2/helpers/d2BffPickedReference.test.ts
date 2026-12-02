/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2BffPickedReference.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

// d2_254: a record the page picks from a list of another entity is sent as the id of the picked entity.
// The gate accepts `field Agente.id`; the stored key (`Pedido.agenteRef`, hidden from the actor) and `context` are refused.
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };

const entities = {
  Pedido: {
    entityId: 'Pedido', schemaVersion: '2026-09-17-ns5-ontology-v3.1',
    record: { fields: { id: { type: 'string' }, version: { type: 'number' }, titulo: { type: 'string' }, agenteRef: { type: 'record', required: true, to: ['Agente'] } } },
    relationships: { agente: { relationshipId: 'pedidoAgente', to: 'Agente', via: 'Pedido.agenteRef', required: true } },
  },
  Agente: { entityId: 'Agente', schemaVersion: '2026-09-17-ns5-ontology-v3.1', record: { fields: { id: { type: 'string' }, nome: { type: 'string' } } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

// the actor sees the title and the agent name, not the stored key
const grants = [{ grantId: 'g', actorRef: 'admin', entityRefs: ['Pedido', 'Agente'], disclosure: { mode: 'fieldsOnly', allowedFields: ['Pedido.titulo', 'Agente.nome'] } }];

const organism = (intents: string[]): D2Page11Definition['organisms'][string] => ({ kind: 'form', text: 'o', intents: intents.map(id => ({ id, kind: 'submit' as const })) });
const pageOf = (intents: string[]): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: { form: organism(intents) }, molecules: {} });
const draftOf = (submits: Array<{ intentId: string; write: string }>, edits: string[]): D2Page11Needs => ({ organisms: { form: { reads: [], edits, selects: '', submits } } });

const field = (name: string, path: string): D2BffLeaf => ({ name, type: 'string', origin: { kind: 'field', paths: [path] } });
const picked = (origin: D2BffLeaf['origin']): D2BffLeaf => ({ name: 'agenteEscolhido', type: 'string', origin });

function contextOf(submits: Array<{ intentId: string; write: string }>, edits: string[]): D2BffCheckContext {
  const draft = draftOf(submits, edits);
  return {
    page11: { desktop: pageOf(submits.map(item => item.intentId)), mobile: pageOf(submits.map(item => item.intentId)) },
    drafts: { desktop: draft, mobile: draft },
    need: { pageId: 'p', actors: ['admin'], reads: [], writes: submits.map(item => ({ entity: 'Pedido', operation: item.write.split('.')[1] })) },
    menu: { tree: [], authorities: {} }, entities, grants, rules: {},
  } as unknown as D2BffCheckContext;
}

function designOf(commands: Array<{ id: string; writes: string; input: D2BffLeaf[] }>): D2BffDesign {
  return {
    types: [],
    endpoints: [
      { id: 'listar', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
      ...commands.map(command => ({ id: command.id, kind: 'cmd' as const, when: command.id, writes: command.writes, input: command.input, output: [], rules: [], jsdoc })),
    ],
    bindings: { organisms: [], commands: commands.map(command => ({ endpoint: command.id, refreshes: ['listar'] })), selections: [], journeys: [], updates: [] },
  };
}

// only what concerns the input of the commands
const found = (context: D2BffCheckContext, built: D2BffDesign): string[] => checkD2Bff(built, context)
  .filter(item => item.path.startsWith('endpoints.gravar') || item.path.startsWith('endpoints.trocar'))
  .filter(item => ['D2_BFF_COMMAND_INPUT', 'D2_BFF_ORIGIN_GRANT', 'D2_BFF_ORIGIN_UNKNOWN'].includes(item.code))
  .map(item => item.code);

const createContext = contextOf([{ intentId: 'gravar', write: 'Pedido.create' }], ['Pedido.titulo']);
const createWith = (reference: D2BffLeaf): D2BffDesign => designOf([{ id: 'gravar', writes: 'Pedido.create', input: [field('titulo', 'Pedido.titulo'), reference] }]);

void test('a create takes the picked agent as the id of the picked entity', () => {
  assert.deepEqual(found(createContext, createWith(picked({ kind: 'field', paths: ['Agente.id'] }))), []);
});

void test('a create refuses the stored key (hidden from the actor) and the context value', () => {
  assert.ok(found(createContext, createWith(picked({ kind: 'field', paths: ['Pedido.agenteRef'] }))).includes('D2_BFF_ORIGIN_GRANT'));
  assert.ok(found(createContext, createWith(picked({ kind: 'context', paths: [] }))).includes('D2_BFF_COMMAND_INPUT'));
});

// two updates of the same record in one organism: the agent is not one of the edits of the organism
const updateContext = contextOf([{ intentId: 'gravar', write: 'Pedido.update' }, { intentId: 'trocar', write: 'Pedido.update' }], ['Pedido.titulo']);
const updateWith = (reference: D2BffLeaf): D2BffDesign => designOf([
  { id: 'gravar', writes: 'Pedido.update', input: [field('id', 'Pedido.id'), field('version', 'Pedido.version'), field('titulo', 'Pedido.titulo')] },
  { id: 'trocar', writes: 'Pedido.update', input: [field('id', 'Pedido.id'), field('version', 'Pedido.version'), reference] },
]);

void test('an update takes the picked agent as the id of the picked entity', () => {
  assert.deepEqual(found(updateContext, updateWith(picked({ kind: 'field', paths: ['Agente.id'] }))), []);
});

void test('an update refuses the stored key; a context value is not covered by the gate, only by the prompt', () => {
  const stored = found(updateContext, updateWith(picked({ kind: 'field', paths: ['Pedido.agenteRef'] })));
  assert.ok(stored.includes('D2_BFF_ORIGIN_GRANT'));
  assert.ok(stored.includes('D2_BFF_COMMAND_INPUT'));
  // measured: an update asks for the id and the version of its own record, so the gate does not refuse a context leaf there
  assert.deepEqual(found(updateContext, updateWith(picked({ kind: 'context', paths: [] }))), []);
});
