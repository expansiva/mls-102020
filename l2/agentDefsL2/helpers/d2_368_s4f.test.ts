/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_368_s4f.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const field = (required = false, filledBy?: 'system') => ({ type: 'string', ...(required ? { required: true } : {}), ...(filledBy ? { filledBy } : {}) });
const entities = {
  Item: { record: { fields: { id: field(true, 'system'), version: field(true, 'system'), name: field(true), price: field(), note: field() } } } as unknown as Ns5OntologyAnyEntity,
};

function organism(id: string): D2Page11Definition['organisms'][string] {
  return { kind: 'form', text: id, intents: [{ id, kind: 'submit' }] };
}

function page(organisms: D2Page11Definition['organisms']): D2Page11Definition {
  return { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} };
}

function leaf(path: string): D2BffLeaf {
  return { name: path.split('.').pop() ?? path, type: 'string', origin: { kind: 'field', paths: [path] } };
}

function design(commands: Array<{ id: string; when: string; writes: string; input: string[] }>): D2BffDesign {
  return {
    types: [],
    endpoints: commands.map(command => ({ id: command.id, kind: 'cmd' as const, when: command.when, writes: command.writes, input: command.input.map(leaf), output: [], rules: [], jsdoc })),
    bindings: { organisms: [], commands: commands.map(command => ({ endpoint: command.id, refreshes: [] })), selections: [], journeys: [], updates: [] },
  };
}

function context(drafts: D2Page11Needs['organisms'], organisms: D2Page11Definition['organisms']): D2BffCheckContext {
  return {
    menu: { tree: [], authorities: {} },
    entities,
    grants: [],
    rules: {},
    page11: { desktop: page(organisms), mobile: page({}) },
    drafts: { desktop: { organisms: drafts }, mobile: { organisms: {} } },
    need: { pageId: 'sheet', actors: [], reads: [], writes: [{ entity: 'Item', operation: 'create' }, { entity: 'Item', operation: 'update' }] },
  };
}

function codes(built: D2BffDesign, ctx: D2BffCheckContext, code: string): string[] {
  return checkD2Bff(built, ctx).filter(item => item.code === code).map(item => item.message);
}

const both = {
  formulario: {
    reads: [],
    edits: ['Item.name', 'Item.price'],
    selects: '',
    submits: [
      { intentId: 'cadastrar', write: 'Item.create' },
      { intentId: 'vincular', write: 'Item.update' },
    ],
  },
};

test('a form whose create and update each carry their own fields passes', () => {
  const ctx = context(both, { formulario: organism('cadastrar') });
  ctx.page11.desktop.organisms.formulario.intents.push({ id: 'vincular', kind: 'submit' });
  const built = design([
    { id: 'criar', when: 'cadastrar', writes: 'Item.create', input: ['Item.name'] },
    { id: 'ligar', when: 'vincular', writes: 'Item.update', input: ['Item.id', 'Item.version', 'Item.price'] },
  ]);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_COMMAND_INPUT'), []);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT'), []);
});

test('a form field that neither command carries is refused on the form', () => {
  const drafts = { formulario: { ...both.formulario, edits: ['Item.name', 'Item.price', 'Item.note'] } };
  const ctx = context(drafts, { formulario: organism('cadastrar') });
  ctx.page11.desktop.organisms.formulario.intents.push({ id: 'vincular', kind: 'submit' });
  const built = design([
    { id: 'criar', when: 'cadastrar', writes: 'Item.create', input: ['Item.name'] },
    { id: 'ligar', when: 'vincular', writes: 'Item.update', input: ['Item.id', 'Item.version', 'Item.price'] },
  ]);
  const found = codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT');
  assert.equal(found.length, 1);
  assert.match(found[0], /organism formulario edits Item\.note, and no command of its submits \(criar, ligar\) carries it/);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_COMMAND_INPUT'), []);
});

test('an update that leaves out a field its form edits is refused on the form', () => {
  const ctx = context({
    sozinho: { reads: [], edits: ['Item.note'], selects: '', submits: [{ intentId: 'gravar', write: 'Item.update' }] },
  }, { sozinho: organism('gravar') });
  const built = design([{ id: 'gravarNota', when: 'gravar', writes: 'Item.update', input: ['Item.id', 'Item.version'] }]);
  const found = codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT');
  assert.equal(found.length, 1);
  assert.match(found[0], /Item\.note/);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_COMMAND_INPUT'), []);
});

test('a create that omits a required field its form edits is refused on the command', () => {
  const ctx = context({
    abrir: { reads: [], edits: ['Item.name'], selects: '', submits: [{ intentId: 'abrir', write: 'Item.create' }] },
  }, { abrir: organism('abrir') });
  const built = design([{ id: 'criar', when: 'abrir', writes: 'Item.create', input: [] }]);
  const found = codes(built, ctx, 'D2_BFF_COMMAND_INPUT');
  assert.equal(found.length, 1);
  assert.match(found[0], /Item\.name/);
  const unsent = codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT');
  assert.equal(unsent.length, 1);
  assert.match(unsent[0], /Item\.name/);
});

test('an update that sends only id and version passes, and the other form is charged for its own field', () => {
  const ctx = context({
    atualizar: { reads: [], edits: [], selects: '', submits: [{ intentId: 'atualizar', write: 'Item.update' }] },
    outro: { reads: [], edits: ['Item.price'], selects: '', submits: [{ intentId: 'outro', write: 'Item.update' }] },
  }, { atualizar: organism('atualizar'), outro: organism('outro') });
  const built = design([
    { id: 'salvar', when: 'atualizar', writes: 'Item.update', input: ['Item.id', 'Item.version'] },
    { id: 'precos', when: 'outro', writes: 'Item.update', input: ['Item.id', 'Item.version'] },
  ]);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_COMMAND_INPUT'), []);
  const found = codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT');
  assert.equal(found.length, 1);
  assert.match(found[0], /organism outro edits Item\.price/);
  assert.equal(found.some(message => message.includes('organism atualizar')), false);
});

test('a create whose form does not edit a required field of the entity passes', () => {
  const ctx = context({
    abrir: { reads: [], edits: ['Item.price'], selects: '', submits: [{ intentId: 'abrir', write: 'Item.create' }] },
  }, { abrir: organism('abrir') });
  const built = design([{ id: 'criar', when: 'abrir', writes: 'Item.create', input: ['Item.price'] }]);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_COMMAND_INPUT'), []);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT'), []);
});

test('a create that omits a required field its form edits is refused even when the update button carries it', () => {
  const ctx = context(both, { formulario: organism('cadastrar') });
  ctx.page11.desktop.organisms.formulario.intents.push({ id: 'vincular', kind: 'submit' });
  const built = design([
    { id: 'criar', when: 'cadastrar', writes: 'Item.create', input: ['Item.price'] },
    { id: 'ligar', when: 'vincular', writes: 'Item.update', input: ['Item.id', 'Item.version', 'Item.name'] },
  ]);
  const found = codes(built, ctx, 'D2_BFF_COMMAND_INPUT');
  assert.equal(found.length, 1);
  assert.match(found[0], /Item\.name/);
  assert.deepEqual(codes(built, ctx, 'D2_BFF_FORM_FIELD_UNSENT'), []);
});
