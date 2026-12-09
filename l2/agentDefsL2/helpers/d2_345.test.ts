/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_345.test.ts" enhancement="_blank"/>

/**
 * A command input the code adds carries where it came from, and the input jsdoc says what the new entry is.
 * The two recorded answers are the designs the normalizer receives. A command that gains nothing stays as written.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { buildD2BffDesign, checkD2Bff, normalizeD2BffDesign, type D2BffCheckContext, type D2BffDesign, type D2ModuleRegistration } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, '../../../../mls-102047');
const CONTACT_NOTE = /contacts \(optional\): the (\w+)'s contact channels as ContactChannelInput \(contactType, value\), stored by the platform; not the ContactSummary of a read/u;
const IDENTIFICATION_NOTE = /(\w+) is given by its identification \(name, docType, docId, countryCode\), not by its id; the server creates or links the person/u;

interface PageWrite { entity?: string; operation?: string }

function parseDef(file: string): unknown {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('= {');
  if (start < 0) return undefined;
  return JSON.parse(text.slice(start + 2, text.lastIndexOf('}') + 1));
}

function loadModule(moduleName: string): { entities: Record<string, Ns5OntologyAnyEntity>; registration: D2ModuleRegistration } {
  const dir = path.join(APP, 'l4', moduleName);
  const entities: Record<string, Ns5OntologyAnyEntity> = {};
  for (const name of readdirSync(path.join(dir, 'ontology'))) {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
    const row = parseDef(path.join(dir, 'ontology', name)) as { entityId?: string } | undefined;
    if (row?.entityId) entities[row.entityId] = row as Ns5OntologyAnyEntity;
  }
  const journeys: unknown[] = [];
  const journeyDir = path.join(dir, 'journeys');
  if (statSync(journeyDir, { throwIfNoEntry: false })?.isDirectory()) {
    for (const name of readdirSync(journeyDir)) {
      if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
      const row = parseDef(path.join(journeyDir, name));
      if (row) journeys.push(row);
    }
  }
  const needsFile = path.join(dir, 'pool/l2/needs30-draft.json');
  const pages = ((JSON.parse(readFileSync(needsFile, 'utf8')) as { needs?: { pages?: { pageId: string; writes?: PageWrite[] }[] } }).needs?.pages ?? []);
  return { entities, registration: { journeys, pages, pageId: '' } };
}

function recordedAnswer(moduleName: string, pageId: string): unknown {
  const file = path.join(APP, 'l2', moduleName, 'pipeline/agentDefsL2/bff55/responses', `${pageId}-1.json`);
  const found = dig(JSON.parse(readFileSync(file, 'utf8')));
  assert.ok(found, file);
  return found;
}

function dig(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = dig(item);
      if (found) return found;
    }
    return undefined;
  }
  const row = value as Record<string, unknown>;
  if (Array.isArray(row.endpoints) && Array.isArray(row.types)) return row;
  for (const item of Object.values(row)) {
    const found = dig(item);
    if (found) return found;
  }
  return undefined;
}

function normalize(moduleName: string, pageId: string): D2BffDesign {
  const loaded = loadModule(moduleName);
  return normalizeD2BffDesign(buildD2BffDesign(recordedAnswer(moduleName, pageId)), loaded.entities, '', {
    registration: { ...loaded.registration, pageId },
  });
}

const organism = (id: string, intentId: string): D2Page11Definition['organisms'][string] => ({ kind: 'form', text: id, intents: [{ id: intentId, kind: 'submit' }] });
const page = (organisms: D2Page11Definition['organisms']): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} });
const needs = (organisms: D2Page11Needs['organisms']): D2Page11Needs => ({ organisms });

test('d2_345: the recorded fornecedores create gains contacts with its origin and the jsdoc line', () => {
  const loaded = loadModule('compras');
  const design = normalize('compras', 'fornecedores');
  const command = design.endpoints.find(endpoint => endpoint.writes === 'Fornecedor.create');
  assert.ok(command);
  const contacts = command.input.find(leaf => leaf.name === 'contacts');
  assert.ok(contacts);
  assert.equal(contacts.optional, true);
  assert.equal(contacts.type, 'ContactChannelInput[]');
  assert.deepEqual(contacts.origin, { kind: 'field', paths: ['Fornecedor.details.base.contacts'] });
  assert.equal(command.input.filter(leaf => leaf.origin?.paths.includes('Fornecedor.details.base.contacts')).length, 1);
  assert.match(command.jsdoc.input, CONTACT_NOTE);
  assert.match(command.jsdoc.input, /details\.identification\.docId: CNPJ do fornecedor/u);
  const again = normalizeD2BffDesign(design, loaded.entities, '', { registration: { ...loaded.registration, pageId: 'fornecedores' } });
  const againCommand = again.endpoints.find(endpoint => endpoint.writes === 'Fornecedor.create');
  assert.equal(againCommand?.jsdoc.input.match(/contacts \(optional\):/gu)?.length, 1);
  assert.deepEqual(againCommand?.input.find(leaf => leaf.name === 'contacts')?.origin, contacts.origin);
  const context: D2BffCheckContext = {
    menu: { tree: [], authorities: {} },
    entities: loaded.entities,
    grants: [{ grantId: 'g', actorRef: 'comprador', entityRefs: ['Fornecedor'], disclosure: { mode: 'fullRecord' } }],
    rules: {},
    page11: { desktop: page({ form: organism('form', 'cadastrarFornecedor') }), mobile: page({}) },
    drafts: {
      desktop: needs({ form: { reads: ['Fornecedor.details.base.contacts'], edits: [], selects: '', submits: [{ intentId: 'cadastrarFornecedor', write: 'Fornecedor.create' }] } }),
      mobile: needs({}),
    },
    need: { pageId: 'fornecedores', actors: ['comprador'], reads: [], writes: [{ entity: 'Fornecedor', operation: 'create' }] },
    registration: { ...loaded.registration, pageId: 'fornecedores' },
  };
  const checked = checkD2Bff(design, context);
  const origin = [...checked, ...checked.warnings].filter(item => item.code.startsWith('D2_BFF_ORIGIN') && item.path.endsWith('.contacts'));
  const coverage = checked.filter(item => item.code === 'D2_BFF_COVERAGE' && item.message.includes('details.base.contacts'));
  assert.deepEqual(origin, []);
  assert.deepEqual(coverage, []);
});

test('d2_345: the recorded ordenes create says the person is identified, in place of cliente.id', () => {
  const design = normalize('ordenServicio', 'ordenes_del_cliente');
  const command = design.endpoints.find(endpoint => endpoint.writes === 'OrdenServicio.create');
  assert.ok(command);
  assert.equal(command.input.some(leaf => leaf.name === 'cliente.id' || leaf.origin?.paths.includes('Cliente.id')), false);
  assert.match(command.jsdoc.input, IDENTIFICATION_NOTE);
  assert.match(command.jsdoc.input, /cliente\.id es el identificador del cliente localizado/u);
  const contacts = command.input.find(leaf => leaf.name === 'contacts');
  assert.ok(contacts);
  assert.deepEqual(contacts.origin, { kind: 'field', paths: ['Cliente.details.base.contacts'] });
  const loaded = loadModule('ordenServicio');
  const again = normalizeD2BffDesign(design, loaded.entities, '', { registration: { ...loaded.registration, pageId: 'ordenes_del_cliente' } });
  const againCommand = again.endpoints.find(endpoint => endpoint.writes === 'OrdenServicio.create');
  assert.equal(againCommand?.jsdoc.input.match(/is given by its identification/gu)?.length, 1);
  assert.deepEqual(againCommand?.input.find(leaf => leaf.name === 'contacts')?.origin, contacts.origin);
  assert.equal(againCommand?.input.some(leaf => leaf.origin?.paths.includes('Cliente.id')), false);
  const doc = command.jsdoc.input;
  const lines = [...doc.matchAll(/(?:\S+ is given by its identification \([^)]*\), not by its id; the server creates or links the person|contacts \(optional\): the \S+'s contact channels as ContactChannelInput \(contactType, value\), stored by the platform; not the ContactSummary of a read)\./gu)].map(match => match[0]);
  assert.equal(lines.length, 2);
  assert.equal(lines.filter(line => line.startsWith('contacts (optional):')).length, 1);
  assert.equal(lines.filter(line => line.includes(' is given by its identification ')).length, 1);
  assert.ok(doc.includes(`${lines[0]} ${lines[1]}`));
  const before = doc.slice(0, doc.indexOf(lines[0]));
  if (before.trim()) assert.match(before, /[.!?]\s*$/u);
  assert.equal(againCommand?.jsdoc.input, doc);
});

test('d2_345: a command without link.contact and without a registered person stays the same', () => {
  const entity = { entityId: 'Note', record: { fields: { title: { type: 'string', required: true } } } } as unknown as Ns5OntologyAnyEntity;
  const jsdoc = { purpose: 'p', input: 'title stays', processing: 'c', output: 'o' };
  const raw = {
    types: [],
    endpoints: [{
      id: 'save', kind: 'cmd', when: 'save', writes: 'Note.create', rules: [], jsdoc,
      input: [{ name: 'title', type: 'string', origin: { kind: 'field', paths: ['Note.title'] } }],
      output: [],
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const out = normalizeD2BffDesign(buildD2BffDesign(raw), { Note: entity });
  assert.deepEqual(out.endpoints[0].input.map(leaf => ({ name: leaf.name, origin: leaf.origin })), [{ name: 'title', origin: { kind: 'field', paths: ['Note.title'] } }]);
  assert.equal(out.endpoints[0].jsdoc.input, 'title stays');
  const again = normalizeD2BffDesign(out, { Note: entity });
  assert.equal(again.endpoints[0].jsdoc.input, 'title stays');
});
