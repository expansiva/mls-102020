/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_314.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { d2BffAccess, type D2BffDesign, type D2Grant, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';

const jsdoc = { purpose: 'open', input: 'none', processing: 'all', output: 'row' };
const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };

const grants: D2Grant[] = [
  { grantId: 'manageItem', actorRef: 'clerk', entityRefs: ['Item'], dataScope: { mode: 'own' }, disclosure: { mode: 'fullRecord' } },
  { grantId: 'seeItem', actorRef: 'viewer', entityRefs: ['Item'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fieldsOnly' } },
  { grantId: 'itemTotals', actorRef: 'viewer', entityRefs: ['Item'], dataScope: { mode: 'organization' }, disclosure: { mode: 'aggregateOnly' } },
];

const need: D2NeedPage = {
  pageId: 'rows',
  actors: ['clerk', 'viewer'],
  reads: [{ entity: 'Item', derived: [], from: ['page'], scope: 'organization' }],
  writes: [{ entity: 'Item', operation: 'create', actors: ['clerk'] }],
};

const design: D2BffDesign = {
  types: [],
  bindings,
  endpoints: [
    { id: 'load', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
    { id: 'save', kind: 'cmd', when: 'save', writes: 'Item.create', input: [], output: [], rules: [], jsdoc },
  ],
};

void test('d2_314 a write route keeps the action role and a read route keeps the page', () => {
  const page = d2BffAccess(design, need, grants);
  const contract = buildD2ContractFromBff({
    module: 'alpha', pageId: 'rows', design, access: page, entities: {}, userLanguage: 'en',
  });
  const load = contract.routes.find(route => route.route.endsWith('.load'));
  const save = contract.routes.find(route => route.route.endsWith('.save'));
  assert.deepEqual(load?.access.actors, ['clerk', 'viewer']);
  assert.deepEqual(load?.access.grants, ['manageItem', 'seeItem', 'itemTotals']);
  assert.equal(load?.access.scope, 'own');
  assert.deepEqual(save?.access.actors, ['clerk']);
  assert.deepEqual(save?.access.grants, ['manageItem']);
  assert.equal(save?.access.scope, 'own');
});
