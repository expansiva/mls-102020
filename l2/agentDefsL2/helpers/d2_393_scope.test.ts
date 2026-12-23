/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_393_scope.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { d2BffAccess, type D2BffDesign, type D2BffEndpoint, type D2BffType, type D2Grant, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';

const jsdoc = { purpose: 'open', input: 'none', processing: 'all', output: 'row' };
const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };
const leaf = (name: string, path: string) => ({ name, type: 'string', origin: { kind: 'field' as const, paths: [path] } });

// Invented module: a club lends tools. The member sees only their own loans; the shelf list is of the whole club.
const types: D2BffType[] = [
  // The shelf row is composed with a value read from a loan: the loan does not count.
  { name: 'Shelf', description: '', fields: [leaf('id', 'Shelf.id'), leaf('busy', 'Loan.status')] },
  { name: 'Loan', description: '', fields: [leaf('id', 'Loan.id'), leaf('shelf.label', 'Shelf.label')] },
  // A wrapper without a record of its own.
  { name: 'Board', description: '', fields: [{ name: 'shelves', type: 'Shelf[]' }, { name: 'loans', type: 'Loan[]' }] },
];
const grants: D2Grant[] = [
  { grantId: 'seeShelves', actorRef: 'member', entityRefs: ['Shelf'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' } },
  { grantId: 'seeOwnLoans', actorRef: 'member', entityRefs: ['Loan'], dataScope: { mode: 'own' }, disclosure: { mode: 'fullRecord' } },
];
const need: D2NeedPage = {
  pageId: 'loans',
  actors: ['member'],
  reads: [{ entity: 'Shelf', derived: [], from: ['page'], scope: 'organization' }],
  writes: [{ entity: 'Loan', operation: 'create', actors: ['member'] }],
};
const query = (id: string, type: string): D2BffEndpoint => ({ id, kind: 'qry', when: 'onLoad', input: [], output: [{ name: 'rows', type }], rules: [], jsdoc });
const design: D2BffDesign = {
  types,
  bindings,
  endpoints: [
    query('shelves', 'Shelf[]'),
    query('loans', 'Loan[]'),
    query('board', 'Board'),
    { id: 'lend', kind: 'cmd', when: 'lend', writes: 'Loan.create', input: [], output: [{ name: 'shelf', type: 'Shelf' }], rules: [], jsdoc },
  ],
};

function scopes(pageGrants: readonly D2Grant[]): Record<string, unknown> {
  const access = d2BffAccess(design, need, pageGrants);
  const contract = buildD2ContractFromBff({ module: 'toolClub', pageId: 'loans', design, access, entities: {}, userLanguage: 'en' });
  return Object.fromEntries(contract.routes.map(route => [route.route.split('.')[2], route.access]));
}

void test('d2_393: the scope of a route is the one of the record it returns or writes', () => {
  const both = { actors: ['member'], grants: ['seeShelves', 'seeOwnLoans'] };
  assert.deepEqual(scopes(grants), {
    shelves: { ...both, scope: 'organization' },
    loans: { ...both, scope: 'own' },
    board: { ...both, scope: 'own' },
    lend: { actors: ['member'], grants: ['seeOwnLoans'], scope: 'own' },
  });
});

void test('d2_393: a page with one access stays as before', () => {
  const one: D2Grant[] = [{ grantId: 'all', actorRef: 'member', entityRefs: ['Shelf', 'Loan'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' } }];
  const same = { actors: ['member'], grants: ['all'], scope: 'organization' };
  assert.deepEqual(scopes(one), { shelves: same, loans: same, board: same, lend: same });
});

void test('d2_393: the scope the route already had is kept when it is among the modes found', () => {
  const grant = (grantId: string, entity: string, mode: string): D2Grant => ({ grantId, actorRef: 'member', entityRefs: [entity], dataScope: { mode }, disclosure: { mode: 'fullRecord' } });
  // The first grant gives the page `custom`; on the loan, `own` comes before `custom`.
  const got = scopes([grant('seeShelves', 'Shelf', 'custom'), grant('seeOwnLoans', 'Loan', 'own'), grant('seeCustomLoans', 'Loan', 'custom')]);
  assert.equal((got.loans as { scope: string }).scope, 'custom');
});
