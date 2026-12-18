/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_367.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf, type D2Grant } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const blankPage = (): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} });
const emptyDraft = (): D2Page11Needs => ({ organisms: {} });

const entity = {
  entityId: 'Ledger', schemaVersion: '2026-09-17-ns5-ontology-v3.1',
  record: { fields: { id: { type: 'string' }, version: { type: 'number' }, details: { type: 'record', fields: { total: { type: 'number' }, line: { type: 'string' } } } } },
} as unknown as Ns5OntologyAnyEntity;

const grant = (actorRef: string, mode: string): D2Grant => ({
  grantId: `${actorRef}-${mode}`, actorRef, entityRefs: ['Ledger'], disclosure: { mode },
});

function contextOf(actors: string[], grants: D2Grant[]): D2BffCheckContext {
  return {
    page11: { desktop: blankPage(), mobile: blankPage() },
    drafts: { desktop: emptyDraft(), mobile: emptyDraft() },
    need: { pageId: 'totais', actors, reads: [], writes: [] },
    menu: { tree: [], authorities: {} },
    entities: { Ledger: entity },
    grants,
    rules: {},
  };
}

function designOf(kind: 'aggregate' | 'field', path: string): D2BffDesign {
  const leaf: D2BffLeaf = { name: 'valor', type: 'string', origin: { kind, paths: [path] } };
  return {
    types: [],
    endpoints: [{ id: 'ler', kind: 'qry', when: 'onLoad', input: [], output: [leaf], rules: [], jsdoc }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
}

function grantIssues(design: D2BffDesign, context: D2BffCheckContext): string[] {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return [...checkD2Bff(design, context)].filter(item => item.code === 'D2_BFF_ORIGIN_GRANT').map(item => item.message);
  } finally {
    console.warn = warn;
  }
}

void test('d2_367: an aggregateOnly actor sees an aggregate origin on that entity', () => {
  const issues = grantIssues(designOf('aggregate', 'Ledger.details.total'), contextOf(['clerk'], [grant('clerk', 'aggregateOnly')]));
  assert.deepEqual(issues, []);
});

void test('d2_367: the same actor is refused a field origin on that entity', () => {
  const issues = grantIssues(designOf('field', 'Ledger.details.line'), contextOf(['clerk'], [grant('clerk', 'aggregateOnly')]));
  assert.equal(issues.length, 1);
  assert.match(issues[0], /origin Ledger\.details\.line is not visible to clerk by its grants/);
});

void test('d2_367: an actor with no grant on the entity is refused an aggregate origin', () => {
  const issues = grantIssues(designOf('aggregate', 'Ledger.details.total'), contextOf(['clerk'], [grant('other', 'aggregateOnly')]));
  assert.equal(issues.length, 1);
  assert.match(issues[0], /origin Ledger\.details\.total is not visible to clerk by its grants/);
});
