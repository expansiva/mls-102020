/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_301_s1.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { D2UncoveredCreateField } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';
import { d2FieldOriginInputHash, parseD2FieldOrigins, partitionD2FieldOrigins, type D2FieldOriginGroup, type D2FieldOriginRecord } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';

// d2_301 s1: `context` is the record the page works on, so it only fits a relation. The fixture names nothing from a real module.

const CONTEXT_MESSAGE = 'context is the record the page works on, so it only fits a field that points to a record. A value the person types for this new record is form; a value the system fills is system.';
const groups: D2FieldOriginGroup[] = [{ groupId: 'groupa', tags: ['groupa--ml-a'] }];

function field(path: string, relationTargets: string[]): D2UncoveredCreateField {
  return { pageId: 'desk', organismId: 'form1', intentId: 'createItem', write: 'Item.create', entityId: 'Item', path,
    fieldType: relationTargets.length ? 'record' : 'string', relationTargets, description: 'A required field the form does not edit.', actors: ['clerk'], grants: [] };
}

function answer(path: string, origin: string, extra: Record<string, string> = {}) {
  return { answers: [{ field: path, origin, reason: 'where the value comes from', groupId: '', tag: '', ...extra }] };
}

test('d2_301 s1: context on a relation is accepted', () => {
  const owner = field('Item.ownerId', ['Owner']);
  const parsed = parseD2FieldOrigins(answer(owner.path, 'context'), [owner], groups);
  assert.deepEqual(parsed[owner.path], { origin: 'context', reason: 'where the value comes from' });
});

test('d2_301 s1: context on a scalar is refused', () => {
  const title = field('Item.title', []);
  assert.throws(
    () => parseD2FieldOrigins(answer(title.path, 'context'), [title], groups),
    { message: `D2_FIELD_ORIGIN_CONTEXT_NOT_RELATION: ${title.path}: ${CONTEXT_MESSAGE}` },
  );
});

test('d2_301 s1: form, session and system on a scalar stay valid', () => {
  const title = field('Item.title', []);
  assert.equal(parseD2FieldOrigins(answer(title.path, 'session'), [title], groups)[title.path].origin, 'session');
  assert.equal(parseD2FieldOrigins(answer(title.path, 'system'), [title], groups)[title.path].origin, 'system');
  assert.deepEqual(parseD2FieldOrigins(answer(title.path, 'form', { groupId: 'groupa', tag: 'groupa--ml-a' }), [title], groups)[title.path],
    { origin: 'form', reason: 'where the value comes from', groupId: 'groupa', tag: 'groupa--ml-a' });
});

test('d2_301 s1: a receipt with context on a scalar is asked again, and one on a relation is kept', async () => {
  const title = field('Item.title', []);
  const owner = field('Item.ownerId', ['Owner']);
  const receipt = async (item: D2UncoveredCreateField, origin: 'context'): Promise<D2FieldOriginRecord> =>
    ({ pageField: item.path, origin, reason: 'the record the page works on', inputHash: await d2FieldOriginInputHash(item) });
  const scalar = await partitionD2FieldOrigins([title], [await receipt(title, 'context')], groups);
  assert.deepEqual(scalar.asked.map(item => item.path), [title.path]);
  assert.deepEqual(scalar.known, {});
  const relation = await partitionD2FieldOrigins([owner], [await receipt(owner, 'context')], groups);
  assert.deepEqual(relation.asked, []);
  assert.equal(relation.known[owner.path].origin, 'context');
});
