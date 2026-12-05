/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_286_s1a.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { addGroupAssessment, completeFormField, findUncoveredCreateFields, type D2FindUncoveredInput } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';

// d2_286 s1a: an invented module (Order, Owner, Region) stands for the cases; nothing here is read from a real module.
const entities = {
  Order: {
    record: { fields: {
      id: { type: 'string', required: true },
      title: { type: 'string', required: true, description: 'What the order is for.' },
      ownerId: { type: 'record', required: true, to: ['Owner'], description: 'The owner the order belongs to.' },
      regionId: { type: 'record', required: true, to: ['Region'] },
      status: { type: 'enum', required: true, values: [{ value: 'open' }, { value: 'closed' }] },
      note: { type: 'string', required: false },
      extra: { required: false, fields: { reference: { type: 'string', required: true } } },
      lines: { required: true, collection: true, fields: { sku: { type: 'string', required: true } } },
    } },
    lifecycleStates: [{ state: 'open' }, { state: 'closed' }],
  },
  Owner: { record: { fields: { name: { type: 'string', required: true } } } },
  Region: { record: { fields: { name: { type: 'string', required: true } } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const definition = (): D2Page11Definition => ({
  template: { category: 'c', experience: 'e' }, intent: 'i',
  sections: [{ id: 's', priority: 'primary', purpose: 'p', organisms: ['orderForm', 'ownerList'] }],
  organisms: {
    orderForm: { kind: 'form', text: 't', intents: [{ id: 'createOrder', kind: 'submit' }] },
    ownerList: { kind: 'list', text: 't', intents: [] },
  },
  molecules: { orderForm: [{ role: 'title', preferred: 'groupa--ml-a' }] },
});
const needs = (reads: string[] = ['Owner.name']): D2Page11Needs => ({ organisms: {
  orderForm: { reads: ['Order.title'], edits: ['Order.title'], selects: '', submits: [{ intentId: 'createOrder', write: 'Order.create' }] },
  ownerList: { reads, edits: [], selects: '', submits: [] },
} });
const input = (extra: Partial<D2FindUncoveredInput> = {}): D2FindUncoveredInput => ({
  pageId: 'orders', definitions: { desktop: definition(), mobile: definition() }, needs: { desktop: needs(), mobile: needs() },
  entities, grants: [], ancestors: [], actors: ['clerk'], ...extra,
});
const groups = [{ groupId: 'groupa', tags: ['groupa--ml-a', 'groupa--ml-b'] }];
// What the page needs read in the L4 (`context.page.reads`): the owner and the region.
const page = { readEntities: ['Owner', 'Region'], entities };

void test('d2_286 s1a (i): a required relation outside the edits, with no hub or grant covering it, is found', () => {
  const found = findUncoveredCreateFields(input());
  assert.deepEqual(found.map(item => item.path), ['Order.ownerId', 'Order.regionId']);
  const owner = found[0];
  assert.equal(owner.organismId, 'orderForm');
  assert.equal(owner.intentId, 'createOrder');
  assert.equal(owner.write, 'Order.create');
  assert.equal(owner.relationTarget, 'Owner');
  assert.equal(owner.description, 'The owner the order belongs to.');
  assert.deepEqual(owner.actors, ['clerk']);
});

void test('d2_286 s1a (ii): a relation to the context of a hub ancestor is covered', () => {
  const found = findUncoveredCreateFields(input({ ancestors: [{ kind: 'group', context: 'Owner' }, { kind: 'hub', context: 'Owner' }] }));
  assert.deepEqual(found.map(item => item.path), ['Order.regionId']);
  // a group is not a selection
  assert.equal(findUncoveredCreateFields(input({ ancestors: [{ kind: 'group', context: 'Owner' }] })).length, 2);
});

void test('d2_286 s1a (iii): a relation to the anchorEntity of a grant of a page actor is covered', () => {
  const grant = (actorRef: string, anchorEntity: string) => ({ grantId: `${actorRef}Grant`, actorRef, entityRefs: ['Order'], dataScope: { mode: 'assigned', anchorEntity } });
  const found = findUncoveredCreateFields(input({ grants: [grant('clerk', 'Region'), grant('someoneElse', 'Owner')] }));
  assert.deepEqual(found.map(item => item.path), ['Order.ownerId']);
  assert.deepEqual(found[0].grants.map(item => item.grantId), ['clerkGrant']);
});

void test('d2_286 s1a (iv): the status of a lifecycle is covered', () => {
  const found = findUncoveredCreateFields(input());
  assert.ok(!found.some(item => item.path === 'Order.status'));
});

void test('d2_286 s1a (v): fields of an optional group or of a collection are not found', () => {
  const found = findUncoveredCreateFields(input());
  assert.ok(!found.some(item => item.path.startsWith('Order.extra') || item.path.startsWith('Order.lines')));
});

void test('d2_286 s1a (vi): the answer form puts the field in the edits and reads of both devices, with a role of the chosen tag', () => {
  const state = input();
  const field = findUncoveredCreateFields(state)[0];
  const done = completeFormField(state.definitions, state.needs, field, { origin: 'form', groupId: 'groupa', tag: 'groupa--ml-b' }, groups, page);
  for (const device of ['desktop', 'mobile'] as const) {
    assert.deepEqual(done.needs[device].organisms.orderForm.edits, ['Order.title', 'Order.ownerId']);
    assert.deepEqual(done.needs[device].organisms.orderForm.reads, ['Order.title', 'Order.ownerId', 'Owner.id']);
    assert.deepEqual(done.definitions[device].molecules.orderForm, [{ role: 'title', preferred: 'groupa--ml-a' }, { role: 'The owner the order belongs to.', preferred: 'groupa--ml-b' }]);
  }
  // the inputs are not mutated, and the field is not found again
  assert.deepEqual(state.needs.desktop, needs());
  assert.deepEqual(findUncoveredCreateFields({ ...state, definitions: done.definitions, needs: done.needs }).map(item => item.path), ['Order.regionId']);
  // a tag outside the chosen group is refused
  assert.throws(() => completeFormField(state.definitions, state.needs, field, { origin: 'form', groupId: 'groupa', tag: 'groupb--ml-x' }, groups, page), /D2_FIELD_ORIGIN_TAG/u);
  // the groups of the assessments gain the chosen one once
  const once = addGroupAssessment([{ organismId: 'organism1', groups: [{ groupId: 'groupz', relevant: true }] }], 'organism1', 'groupa');
  assert.deepEqual(once, [{ organismId: 'organism1', groups: [{ groupId: 'groupz', relevant: true }, { groupId: 'groupa', relevant: true }] }]);
  assert.deepEqual(addGroupAssessment(once, 'organism1', 'groupa'), once);
  assert.deepEqual(addGroupAssessment(undefined, 'organism2', 'groupa'), [{ organismId: 'organism2', groups: [{ groupId: 'groupa', relevant: true }] }]);
});

void test('d2_286 s1a (vii): the answers context, session and system leave the form byte for byte', () => {
  const state = input();
  const field = findUncoveredCreateFields(state)[0];
  const before = JSON.stringify([state.definitions, state.needs]);
  for (const origin of ['context', 'session', 'system'] as const) {
    const done = completeFormField(state.definitions, state.needs, field, { origin, reason: 'filled elsewhere' }, groups, page);
    assert.equal(JSON.stringify([done.definitions, done.needs]), before);
  }
});

void test('d2_286 s1a (viii): a relation whose target is not in the needs of the page (page.reads) stops the page with the cause', () => {
  const state = input();
  const field = findUncoveredCreateFields(state)[0];
  assert.throws(() => completeFormField(state.definitions, state.needs, field, { origin: 'form', groupId: 'groupa', tag: 'groupa--ml-a' }, groups, { ...page, readEntities: ['Region'] }),
    /D2_FIELD_ORIGIN_TARGET_NOT_READ: orders\/Order\.ownerId/u);
});

void test('d2_286 s1a (ix): a page with no uncovered field returns an empty list', () => {
  const covered = input({ ancestors: [{ kind: 'hub', context: 'Owner' }], grants: [{ grantId: 'g', actorRef: 'clerk', entityRefs: ['Order'], dataScope: { mode: 'assigned', anchorEntity: 'Region' } }] });
  assert.deepEqual(findUncoveredCreateFields(covered), []);
  // an answered field is not found again, and a non-create submit is not looked at
  assert.deepEqual(findUncoveredCreateFields(input({ answered: ['Order.ownerId', 'Order.regionId'] })), []);
  const update = input();
  for (const device of ['desktop', 'mobile'] as const) update.needs[device].organisms.orderForm.submits[0].write = 'Order.close';
  assert.deepEqual(findUncoveredCreateFields(update), []);
});
