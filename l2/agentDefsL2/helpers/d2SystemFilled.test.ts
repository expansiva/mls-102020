/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2SystemFilled.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { d2WriteRequiredInput, normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { systemFilledPath } from '/_102020_/l2/agentDefsL2/helpers/d2SystemFilled.js';
import { normalizeNeedsPaths, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

const jsdoc = { purpose: '', input: '', processing: '', output: '' };
const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };

const supplier = {
  capabilities: { 'link.contact': 'adds a channel' },
  record: { fields: { details: { owner: 'platform', fields: { base: { fields: { contacts: { filledBy: 'system' as const, type: 'object' }, name: { type: 'string' } } } } } } },
};
const plain = { record: { fields: { name: { type: 'string' } } } };

function entities(row: object): Record<string, Ns5OntologyAnyEntity> {
  return { E: row as Ns5OntologyAnyEntity };
}

function leaf(path: string): D2BffLeaf {
  return { name: path.split('.').pop() ?? path, type: 'string', origin: { kind: 'field', paths: [path] } };
}

function design(kind: 'cmd' | 'qry', writes: string | undefined, input: D2BffLeaf[], output: D2BffLeaf[] = []): D2BffDesign {
  return {
    types: [],
    endpoints: [{ id: 'op', kind, when: kind === 'qry' ? 'onLoad' : 'save', ...(writes ? { writes } : {}), input, output, rules: [], jsdoc }],
    bindings,
  };
}

test('systemFilledPath is true for the field and for a path under it', () => {
  const rows = entities(supplier);
  assert.equal(systemFilledPath(rows, 'E.details.base.contacts'), true);
  assert.equal(systemFilledPath(rows, 'E.details.base.contacts.mdmId'), true);
  assert.equal(systemFilledPath(rows, 'E.details.base.name'), false);
});

test('a system-filled edit is dropped and the read stays', () => {
  const page = { pageId: 'cadastro', actors: ['buyer'], reads: [{ entity: 'E' }], writes: [{ entity: 'E', operation: 'create' }] } as D2PagesContext['page'];
  const needs = { organisms: { form: { reads: ['E.details.base.contacts'], edits: ['E.details.base.contacts', 'E.details.base.name'], selects: '', submits: [] } } };
  const grants = [{ actorRef: 'buyer', entityRefs: ['E'], disclosure: { mode: 'fullRecord' } }];
  const out = normalizeNeedsPaths(needs, page, entities(supplier) as D2PagesContext['artifacts']['entities'], grants) as { organisms: { form: { reads: string[]; edits: string[] } } };
  assert.deepEqual(out.organisms.form.reads, ['E.details.base.contacts']);
  assert.deepEqual(out.organisms.form.edits, ['E.details.base.name']);
});

test('a create write does not ask for a system-filled edit', () => {
  const row = {
    capabilities: { 'link.contact': 'adds a channel' },
    record: { fields: { details: { owner: 'platform', fields: { base: { required: true, fields: {
      contacts: { filledBy: 'system' as const, type: 'object', required: true },
      name: { type: 'string', required: true },
    } } } } } },
  };
  const edits = ['E.details.base.contacts', 'E.details.base.name'];
  const asked = d2WriteRequiredInput({ entity: 'E', operation: 'create' }, entities(row), undefined, edits);
  assert.deepEqual(asked, ['E.details.base.name']);
});

test('create and update with link.contact gain contacts; a transition, a query and an entity without the key do not', () => {
  const summary = leaf('E.details.base.contacts');
  const name = leaf('E.details.base.name');
  const created = normalizeD2BffDesign(design('cmd', 'E.create', [summary, name], [summary]), entities(supplier));
  const input = created.endpoints[0].input;
  assert.deepEqual(input.map(item => item.name), ['details.base.name', 'contacts']);
  assert.equal(input[1].optional, true);
  assert.equal(input[1].type, 'ContactChannelInput[]');
  assert.deepEqual(input[1].origin, { kind: 'field', paths: ['E.details.base.contacts'] });
  const channel = created.types.find(type => type.name === 'ContactChannelInput');
  assert.ok(channel);
  assert.deepEqual(channel.fields.map(field => field.name), ['contactType', 'value']);
  assert.equal(channel.fields[0].type, "'Phone' | 'Email' | 'WhatsApp' | 'Instagram' | 'LinkedIn' | 'X' | 'Other'");
  assert.equal(channel.fields[1].type, 'string');
  assert.deepEqual(created.endpoints[0].output.map(item => item.name), ['contacts']);

  const updated = normalizeD2BffDesign(design('cmd', 'E.update', [name]), entities(supplier));
  assert.equal(updated.endpoints[0].input.some(item => item.name === 'contacts'), true);

  const transition = normalizeD2BffDesign(design('cmd', 'E.approve', [name]), entities(supplier));
  assert.equal(transition.endpoints[0].input.some(item => item.name === 'contacts'), false);
  assert.equal(transition.types.some(type => type.name === 'ContactChannelInput'), false);

  const query = normalizeD2BffDesign(design('qry', undefined, [name]), entities(supplier));
  assert.equal(query.endpoints[0].input.some(item => item.name === 'contacts'), false);

  const raw = design('cmd', 'E.create', [name]);
  const without = normalizeD2BffDesign(raw, entities(plain));
  assert.deepEqual(without.endpoints[0].input.map(item => item.name), ['details.base.name']);
  assert.equal(without.types.some(type => type.name === 'ContactChannelInput'), false);
});

const compras = JSON.parse(readFileSync(new URL('./fixtures/d2_309/compras_entities.json', import.meta.url), 'utf8')) as Record<string, Ns5OntologyAnyEntity>;

test('a derived field inside a platform group is system-filled; a derived filter is not', () => {
  assert.equal(systemFilledPath(compras, 'Fornecedor.details.base.contacts'), true);
  assert.equal(systemFilledPath(compras, 'Fornecedor.details.base.aliases'), false);
  assert.equal(systemFilledPath(compras, 'Fornecedor.details.company.legalName'), false);
  assert.equal(systemFilledPath(compras, 'PainelCompras.periodo'), false);
  assert.equal(systemFilledPath(compras, 'PainelCompras.fornecedorId'), false);
});

test('a real Fornecedor create asks for the channel, not the contact summary', () => {
  const created = normalizeD2BffDesign(
    design('cmd', 'Fornecedor.create', [leaf('Fornecedor.details.company.legalName'), leaf('Fornecedor.details.base.contacts')]),
    compras,
  );
  const input = created.endpoints[0].input;
  assert.deepEqual(input.map(item => item.name), ['details.company.legalName', 'contacts']);
  assert.equal(input[1].optional, true);
  assert.equal(input[1].type, 'ContactChannelInput[]');
  assert.equal(input.some(item => item.name === 'contacts' && item.origin?.kind === 'field' && item.origin.paths.includes('Fornecedor.details.base.contacts')), true);
});
