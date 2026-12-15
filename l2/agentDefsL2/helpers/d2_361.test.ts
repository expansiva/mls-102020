/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_361.test.ts" enhancement="_blank"/>

/**
 * A named list in a query whose item has only the record id and derived fields also brings the display field.
 * A list that already has another own field, a display field an actor cannot see, and a second pass stay as written.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf, type D2BffNormalizeFacts, type D2Grant } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'The list.' };
const NOTE = 'details.identification.name: each item also brings this field, which is how a person recognises the record.';

const item = {
  displayField: 'details.identification.name',
  record: {
    fields: {
      id: { type: 'uuid', required: true },
      details: {
        type: 'object',
        required: true,
        fields: {
          identification: { type: 'object', required: true, fields: { name: { type: 'string', required: true } } },
          asset: { type: 'object', fields: { plate: { type: 'string', required: true } } },
          module: { type: 'object', fields: { km: { type: 'number', derived: true } } },
        },
      },
    },
  },
} as unknown as Ns5OntologyAnyEntity;
const entities = { Item: item };
const open: D2Grant[] = [{ grantId: 'g', actorRef: 'reader', entityRefs: ['Item'], disclosure: { mode: 'fullRecord' } }];
const facts: D2BffNormalizeFacts = { actors: ['reader'], grants: open };

function leaf(name: string, path: string, type = 'string'): D2BffLeaf {
  return { name, type, origin: { kind: 'field', paths: [path] } };
}

function design(fields: D2BffLeaf[], typeName = 'Row'): D2BffDesign {
  return {
    types: [{ name: typeName, description: '', fields }],
    endpoints: [{ id: 'listar', kind: 'qry', when: 'onLoad', input: [], rules: [], output: [{ name: 'rows', type: `${typeName}[]` }], jsdoc: { ...jsdoc } }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
}

test('a list with only the id and a derived field gains the display field, and a second pass is the same', () => {
  const gained = normalizeD2BffDesign(design([leaf('id', 'Item.id'), leaf('km', 'Item.details.module.km', 'number')]), entities, '', facts);
  const row = gained.types.find(type => type.name === 'Row');
  const name = row?.fields.find(field => field.origin?.paths[0] === 'Item.details.identification.name');
  assert.ok(name);
  assert.equal(name.name, 'details.identification.name');
  assert.equal(name.type, 'string');
  assert.deepEqual(name.origin, { kind: 'field', paths: ['Item.details.identification.name'] });
  assert.equal(gained.endpoints[0].jsdoc.output.includes(NOTE), true);
  assert.equal(gained.endpoints[0].jsdoc.output.match(/each item also brings this field/gu)?.length, 1);
  const again = normalizeD2BffDesign(gained, entities, '', facts);
  assert.deepEqual(again, gained);
});

test('a list that already carries another own field does not change', () => {
  const raw = design([
    leaf('id', 'Item.id'),
    leaf('plate', 'Item.details.asset.plate'),
    leaf('km', 'Item.details.module.km', 'number'),
  ]);
  const out = normalizeD2BffDesign(raw, entities, '', facts);
  assert.equal(out.types[0].fields.some(field => field.origin?.paths.includes('Item.details.identification.name')), false);
  assert.equal(out.endpoints[0].jsdoc.output.includes('recognises'), false);
  assert.deepEqual(normalizeD2BffDesign(out, entities, '', facts), out);
});

test('a display field one actor cannot see is not added', () => {
  const hidden: D2BffNormalizeFacts = {
    actors: ['reader', 'other'],
    grants: [
      open[0],
      { grantId: 'h', actorRef: 'other', entityRefs: ['Item'], disclosure: { mode: 'fieldsOnly', allowedFields: ['Item.id', 'Item.details.module.km'] } },
    ],
  };
  const out = normalizeD2BffDesign(design([leaf('id', 'Item.id'), leaf('km', 'Item.details.module.km', 'number')]), entities, '', hidden);
  assert.equal(out.types[0].fields.some(field => field.origin?.paths.includes('Item.details.identification.name')), false);
});

test('a path split across a nested type receives the field on that type, once', () => {
  const raw: D2BffDesign = {
    types: [
      { name: 'Row', description: '', fields: [leaf('id', 'Item.id'), { name: 'details', type: 'RowDetails' }] },
      { name: 'RowDetails', description: '', fields: [leaf('km', 'Item.details.module.km', 'number')] },
    ],
    endpoints: [{ id: 'listar', kind: 'qry', when: 'onLoad', input: [], rules: [], output: [{ name: 'rows', type: 'Row[]' }], jsdoc: { ...jsdoc } }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const out = normalizeD2BffDesign(raw, entities, '', facts);
  const details = out.types.find(type => type.name === 'RowDetails');
  const name = details?.fields.find(field => field.origin?.paths[0] === 'Item.details.identification.name');
  assert.equal(name?.name, 'identification.name');
  assert.equal(out.types.find(type => type.name === 'Row')?.fields.some(field => field.name === 'identification.name' || field.name === 'details.identification.name'), false);
  assert.equal(out.endpoints[0].jsdoc.output.includes('identification.name: each item also brings this field'), true);
  assert.deepEqual(normalizeD2BffDesign(out, entities, '', facts), out);
});

test('a recorded list that already names an own field of the record stays equal', () => {
  const raw = design([
    leaf('id', 'Item.id'),
    leaf('plate', 'Item.details.asset.plate'),
    leaf('km', 'Item.details.module.km', 'number'),
  ]);
  const once = normalizeD2BffDesign(raw, entities, '', facts);
  const twice = normalizeD2BffDesign(JSON.parse(JSON.stringify(raw)) as D2BffDesign, entities, '', facts);
  assert.deepEqual(twice, once);
  assert.deepEqual(once.types[0].fields.map(field => field.origin?.paths[0]), [
    'Item.id',
    'Item.details.asset.plate',
    'Item.details.module.km',
  ]);
});
