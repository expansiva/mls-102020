/// <mls fileReference="_102020_/l2/helpers/needs/d2_354.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import { MENU_SCHEMA_VERSION, type PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';
import type { P2GrantView } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/helpers/needs/build.js';

const PAGE = 'sheet';
const ENTITY = 'Ledger';
const ACTOR = 'clerk';

function sources(write: boolean): P2L4Sources {
  return {
    moduleName: 'sample',
    userLanguage: 'en',
    actors: [{ actorId: ACTOR, title: 'Clerk', kind: 'role' }],
    entities: [{
      entityId: ENTITY,
      kind: 'record',
      capabilities: ['create', 'update'],
      transitions: [],
    }],
    ontologyEntities: [],
    journeys: [{
      journeyId: write ? 'saveLedger' : 'lookLedger',
      actorRef: ACTOR,
      title: 'Ledger',
      steps: write
        ? [{ stepId: 'save', kind: 'act', entity: ENTITY, effect: 'create' }]
        : [{ stepId: 'look', kind: 'locate', entity: ENTITY }],
    }],
  };
}

function grant(): P2GrantView {
  return {
    grantId: 'seeLedger',
    actorRef: ACTOR,
    title: 'See ledger',
    description: '',
    entityRefs: [ENTITY],
    dataScope: { mode: 'organization', anchorEntity: '', description: '' },
    disclosure: { mode: 'fullRecord', description: '' },
  };
}

function menu(record: boolean, write: boolean): PoolMenuFile {
  const journeyId = write ? 'saveLedger' : 'lookLedger';
  return {
    schemaVersion: MENU_SCHEMA_VERSION,
    moduleName: 'sample',
    userLanguage: 'en',
    device: 'web',
    tree: [{
      id: PAGE,
      kind: 'page',
      label: 'Sheet',
      action: 'keep',
      organisms: [{ kind: 'form', text: 'Ledger' }],
    }],
    authorities: { [`actor:${ACTOR}`]: [PAGE] },
    meta: {
      journeys: { [journeyId]: [PAGE] },
      processes: {},
      records: record ? { [ENTITY]: [PAGE] } : {},
      removed: [],
    },
  };
}

function input(record: boolean, write: boolean): P2BuildNeedsInput {
  return { menu: menu(record, write), sources: sources(write), grants: [grant()], processes: [], now: new Date(0) };
}

function writesOf(record: boolean, write: boolean) {
  const page = buildP2NeedsFile(input(record, write)).pages.find(item => item.pageId === PAGE);
  assert.ok(page);
  return page.writes;
}

void test('a form page with a read-only journey keeps the menu record create and update', () => {
  const writes = writesOf(true, false);
  const create = writes.find(item => item.entity === ENTITY && item.operation === 'create');
  const update = writes.find(item => item.entity === ENTITY && item.operation === 'update');
  assert.ok(create);
  assert.ok(update);
  assert.deepEqual(create.from, ['organism:form']);
  assert.deepEqual(update.from, ['organism:form']);
  assert.deepEqual((create as { actors?: string[] }).actors, [ACTOR]);
  assert.deepEqual((update as { actors?: string[] }).actors, [ACTOR]);
});

void test('a journey create of the same record joins the form origin into one write', () => {
  const writes = writesOf(true, true);
  const creates = writes.filter(item => item.entity === ENTITY && item.operation === 'create');
  assert.equal(creates.length, 1);
  assert.deepEqual(creates[0].from, ['journey:saveLedger/save', 'organism:form']);
});

void test('a form page with a journey and no menu record adds no write', () => {
  assert.deepEqual(writesOf(false, false), []);
});
