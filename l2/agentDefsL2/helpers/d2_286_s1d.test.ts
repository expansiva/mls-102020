/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_286_s1d.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { findUncoveredCreateFields, type D2FindUncoveredInput } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';

// d2_286 s1d: an invented module (Order, Owner, Region) stands for the cases; nothing here is read from a real module.
const entities = {
  Order: {
    record: { fields: {
      id: { type: 'string', required: true },
      title: { type: 'string', required: true },
      ownerId: { type: 'record', required: true, to: ['Owner'] },
      // owned by the platform but optional: its children are covered by an ancestor that is not required
      optionalOwned: { required: false, owner: 'platform', fields: { name: { type: 'string', required: true } } },
      // a required group: its children are asked for
      requiredOwned: { required: true, owner: 'platform', fields: { code: { type: 'string', required: true } } },
      requiredPlain: { required: true, fields: { label: { type: 'string', required: true } } },
    } },
  },
  Owner: { record: { fields: { name: { type: 'string', required: true } } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

type Org = { reads?: string[]; selects?: string };
const definition = (ids: string[]): D2Page11Definition => ({
  template: { category: 'c', experience: 'e' }, intent: 'i',
  sections: [{ id: 's', priority: 'primary', purpose: 'p', organisms: ids }],
  organisms: Object.fromEntries(ids.map(id => [id, { kind: id === 'orderForm' ? 'form' : 'list', text: 't', intents: id === 'orderForm' ? [{ id: 'createOrder', kind: 'submit' as const }] : [] }])),
  molecules: {},
});
const needs = (organisms: Record<string, Org>): D2Page11Needs => ({ organisms: {
  orderForm: { reads: ['Order.title'], edits: ['Order.title'], selects: '', submits: [{ intentId: 'createOrder', write: 'Order.create' }] },
  ...Object.fromEntries(Object.entries(organisms).map(([id, org]) => [id, { reads: org.reads ?? [], edits: [], selects: org.selects ?? '', submits: [] }])),
} });
const input = (organisms: Record<string, Org>, mobile: Record<string, Org> = organisms): D2FindUncoveredInput => ({
  pageId: 'orders',
  definitions: { desktop: definition(['orderForm', ...Object.keys(organisms)]), mobile: definition(['orderForm', ...Object.keys(mobile)]) },
  needs: { desktop: needs(organisms), mobile: needs(mobile) },
  entities, grants: [], ancestors: [], actors: ['clerk'],
});
const paths = (state: D2FindUncoveredInput): string[] => findUncoveredCreateFields(state).map(item => item.path);

void test('d2_286 s1d (i): the children of an optional group are not found even when the group has an owner; those of a required group are', () => {
  const found = paths(input({}));
  assert.ok(!found.includes('Order.optionalOwned.name'));
  assert.ok(found.includes('Order.requiredOwned.code'));
  assert.ok(found.includes('Order.requiredPlain.label'));
  assert.ok(found.includes('Order.ownerId'));
});

void test('d2_286 s1d (ii): a relation to a record that an organism reading T.id selects into the form is covered, directly or in a chain', () => {
  const direct = paths(input({ ownerList: { reads: ['Owner.id', 'Owner.name'], selects: 'orderForm' } }));
  assert.ok(!direct.includes('Order.ownerId'));
  const chain = paths(input({ ownerList: { reads: ['Owner.id'], selects: 'ownerDetail' }, ownerDetail: { reads: ['Owner.name'], selects: 'orderForm' } }));
  assert.ok(!chain.includes('Order.ownerId'));
  // the reader of T.id counts at any hop of the chain
  const middle = paths(input({ ownerList: { reads: ['Order.title'], selects: 'ownerDetail' }, ownerDetail: { reads: ['Owner.id'], selects: 'orderForm' } }));
  assert.ok(!middle.includes('Order.ownerId'));
  // a device is enough
  const oneDevice = paths(input({ ownerList: { reads: ['Order.title'] } }, { ownerList: { reads: ['Owner.id'], selects: 'orderForm' } }));
  assert.ok(!oneDevice.includes('Order.ownerId'));
});

void test('d2_286 s1d (ii): a cycle of selects does not hang and does not cover', () => {
  const found = paths(input({ listA: { reads: ['Owner.id'], selects: 'listB' }, listB: { reads: ['Owner.name'], selects: 'listA' } }));
  assert.ok(found.includes('Order.ownerId'));
});

void test('d2_286 s1d (iv): a relation to a record nobody selects into the form stays uncovered', () => {
  // reads T but not T.id, or selects another organism, or the form reads T itself: none is the selection of T into the form
  assert.ok(paths(input({ ownerList: { reads: ['Owner.name'], selects: 'orderForm' } })).includes('Order.ownerId'));
  assert.ok(paths(input({ ownerList: { reads: ['Owner.id'], selects: 'ownerDetail' }, ownerDetail: { reads: ['Owner.name'] } })).includes('Order.ownerId'));
  assert.ok(paths(input({ ownerList: { reads: ['Owner.id'] } })).includes('Order.ownerId'));
  const formReads = input({});
  for (const device of ['desktop', 'mobile'] as const) formReads.needs[device].organisms.orderForm.reads.push('Owner.id');
  assert.ok(paths(formReads).includes('Order.ownerId'));
});
