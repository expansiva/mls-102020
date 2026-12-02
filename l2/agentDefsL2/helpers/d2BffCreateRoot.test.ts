/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2BffCreateRoot.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffEndpoint, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

// d2_252: the input of a command has the entity it writes as root; the `Entity.id` leaf of another entity is a join.
const entities = {
  Pedido: { record: { fields: { titulo: { type: 'string' }, id: { type: 'string' }, version: { type: 'number' } } } },
  Agente: { record: { fields: { id: { type: 'string' } } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };
const leaf = (name: string, path: string, type = 'string'): D2BffLeaf => ({ name, type, origin: { kind: 'field', paths: [path] } });
const command = (writes: string, input: D2BffLeaf[]): D2BffEndpoint => ({
  id: 'gravar', kind: 'cmd', when: 'gravar', writes, input, output: [], rules: [],
  jsdoc: { purpose: 'p', input: '', processing: '', output: '' },
});
const names = (row: D2BffEndpoint): string[] => normalizeD2BffDesign({ types: [], endpoints: [row], bindings }, entities).endpoints[0].input.map(item => item.name);

void test('a create keeps the other entity id under that entity name', () => {
  assert.deepEqual(names(command('Pedido.create', [leaf('titulo', 'Pedido.titulo'), leaf('agenteId', 'Agente.id')])), ['titulo', 'agente.id']);
});

void test('an update keeps the id of its own record and the other entity under its name', () => {
  assert.deepEqual(names(command('Pedido.update', [leaf('pedidoId', 'Pedido.id'), leaf('version', 'Pedido.version', 'number'), leaf('agenteId', 'Agente.id')])), ['id', 'version', 'agente.id']);
});
