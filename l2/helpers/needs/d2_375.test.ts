/// <mls fileReference="_102020_/l2/helpers/needs/d2_375.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import { MENU_SCHEMA_VERSION, type MenuStampedPageNode, type PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';
import type { P2GrantView } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { P2JourneyView, P2L4Sources, P2OntologyEntityView } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/helpers/needs/build.js';

const ENTITY = 'Ledger';
const ACTOR = 'clerk';

function entity(writer: P2OntologyEntityView['writer'], capabilities: string[]): P2OntologyEntityView {
  return { entityId: ENTITY, kind: 'record', writer, capabilities, transitions: [] };
}

function journey(effect: 'create' | 'update' | 'both'): P2JourneyView {
  const steps = effect === 'update'
    ? [{ stepId: 'save', kind: 'act', entity: ENTITY, effect: 'update' }]
    : [{ stepId: 'open', kind: 'act', entity: ENTITY, effect: 'create' }];
  if (effect === 'both') steps.push({ stepId: 'save', kind: 'act', entity: ENTITY, effect: 'update' });
  return { journeyId: 'keepLedger', actorRef: ACTOR, title: 'Ledger', steps };
}

function sources(row: P2OntologyEntityView, steps: P2JourneyView): P2L4Sources {
  return {
    moduleName: 'sample',
    userLanguage: 'en',
    actors: [{ actorId: ACTOR, title: 'Clerk', kind: 'role' }],
    entities: [row],
    ontologyEntities: [],
    journeys: [steps],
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

function page(id: string, form: boolean): MenuStampedPageNode {
  return {
    id,
    kind: 'page',
    label: id,
    action: 'keep',
    organisms: form ? [{ kind: 'form', text: 'Ledger' }] : [{ kind: 'list', text: 'Ledger' }],
  };
}

function menu(pages: MenuStampedPageNode[], record: boolean, pageIds: string[]): PoolMenuFile {
  return {
    schemaVersion: MENU_SCHEMA_VERSION,
    moduleName: 'sample',
    userLanguage: 'en',
    device: 'web',
    tree: pages,
    authorities: { [`actor:${ACTOR}`]: pages.map(item => item.id) },
    meta: {
      journeys: { keepLedger: pageIds },
      processes: {},
      records: record ? { [ENTITY]: [pages[0].id] } : {},
      removed: [],
    },
  };
}

function writes(options: {
  writer?: P2OntologyEntityView['writer'];
  capabilities?: string[];
  effect?: 'create' | 'update' | 'both';
  record?: boolean;
  form?: boolean;
  pages?: MenuStampedPageNode[];
  linked?: string[];
}) {
  const pages = options.pages || [page('sheet', options.form !== false)];
  const linked = options.linked || pages.map(item => item.id);
  const input: P2BuildNeedsInput = {
    menu: menu(pages, options.record === true, linked),
    sources: sources(
      entity(options.writer === undefined ? 'crud' : options.writer, options.capabilities || ['create', 'update']),
      journey(options.effect || 'create'),
    ),
    grants: [grant()],
    processes: [],
    now: new Date(0),
  };
  return buildP2NeedsFile(input).pages;
}

function of(pages: ReturnType<typeof writes>, pageId: string, operation: string) {
  const pageRow = pages.find(item => item.pageId === pageId);
  assert.ok(pageRow);
  return pageRow.writes.filter(item => item.entity === ENTITY && item.operation === operation);
}

void test('a create-only journey with no menu record adds only the form update', () => {
  const pages = writes({});
  const update = of(pages, 'sheet', 'update');
  assert.equal(update.length, 1);
  assert.deepEqual(update[0].from, ['organism:form']);
  assert.deepEqual(update[0].actors, [ACTOR]);
  const create = of(pages, 'sheet', 'create');
  assert.equal(create.length, 1);
  assert.deepEqual(create[0].from, ['journey:keepLedger/open']);
});

void test('a journey that already updates the record adds no form update', () => {
  const pages = writes({ effect: 'both' });
  const update = of(pages, 'sheet', 'update');
  assert.equal(update.length, 1);
  assert.deepEqual(update[0].from, ['journey:keepLedger/save']);
});

void test('a record listed in the menu records keeps the form writes it already had', () => {
  const pages = writes({ record: true });
  const update = of(pages, 'sheet', 'update');
  assert.equal(update.length, 1);
  assert.deepEqual(update[0].from, ['organism:form']);
  const create = of(pages, 'sheet', 'create');
  assert.equal(create.length, 1);
  assert.deepEqual(create[0].from, ['journey:keepLedger/open', 'organism:form']);
});

void test('a record without the update capability gains no form update', () => {
  const pages = writes({ capabilities: ['create'] });
  assert.equal(of(pages, 'sheet', 'update').length, 0);
  assert.equal(of(pages, 'sheet', 'create').length, 1);
});

void test('a record whose writer is not crud gains no form update', () => {
  const pages = writes({ writer: 'journey' });
  assert.equal(of(pages, 'sheet', 'update').length, 0);
  assert.deepEqual(of(pages, 'sheet', 'create')[0].from, ['journey:keepLedger/open']);
});

void test('a create journey linked to two form pages adds the update only on the first', () => {
  const pages = writes({
    pages: [page('sheet', true), page('later', true)],
    linked: ['later', 'sheet'],
  });
  assert.deepEqual(of(pages, 'sheet', 'update')[0].from, ['organism:form']);
  assert.equal(of(pages, 'later', 'update').length, 0);
  assert.equal(of(pages, 'sheet', 'create').length, 1);
  assert.equal(of(pages, 'later', 'create').length, 1);
});

void test('a create journey on a page without a form adds no update', () => {
  const pages = writes({ form: false });
  assert.equal(of(pages, 'sheet', 'update').length, 0);
  assert.equal(of(pages, 'sheet', 'create').length, 1);
});

void test('an update journey on another page blocks the form update', () => {
  const createJourney = journey('create');
  const updateJourney: P2JourneyView = {
    journeyId: 'changeLedger',
    actorRef: ACTOR,
    title: 'Change',
    steps: [{ stepId: 'save', kind: 'act', entity: ENTITY, effect: 'update' }],
  };
  const sheet = page('sheet', true);
  const other = page('other', false);
  const base = menu([sheet, other], false, ['sheet']);
  const built = buildP2NeedsFile({
    menu: { ...base, meta: { ...base.meta, journeys: { keepLedger: ['sheet'], changeLedger: ['other'] } } },
    sources: { ...sources(entity('crud', ['create', 'update']), createJourney), journeys: [createJourney, updateJourney] },
    grants: [grant()],
    processes: [],
    now: new Date(0),
  }).pages;
  assert.equal(of(built, 'sheet', 'update').length, 0);
  assert.equal(of(built, 'sheet', 'create').length, 1);
  assert.deepEqual(of(built, 'other', 'update')[0].from, ['journey:changeLedger/save']);
});
