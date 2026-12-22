/// <mls fileReference="_102020_/l2/helpers/onboardingJourneys.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import { buildP2MenuHumanPrompt } from '/_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.js';
import { parseP2Grants } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { journeyForPlanning } from '/_102020_/l2/helpers/onboardingJourneys.js';
import { buildP2NeedsFile } from '/_102020_/l2/helpers/needs/build.js';
import type { PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';

const access = {
  actors: [{ actorId: 'clerk', title: 'Clerk', kind: 'person' }],
  grants: [{
    grantId: 'keepOrder',
    actorRef: 'clerk',
    title: 'Keep',
    description: 'maintains the order',
    entityRefs: ['Order'],
    dataScope: { mode: 'own' },
    disclosure: { mode: 'full' },
  }],
};
const ontologyIndex = { entities: [{ entityId: 'Order', kind: 'aggregate' }] };
const ontologyEntities = [{
  entityId: 'Order',
  title: 'Order',
  kind: 'aggregate',
  writer: 'crud',
  capabilities: { create: {}, read: {} },
}];

function journey(journeyId: string, steps: unknown[], actorRef = 'clerk'): unknown {
  return { journeyId, business: { actorRef, title: journeyId, goal: 'work', steps } };
}

const explain = { stepId: 'why', kind: 'explain', entity: 'Order', title: 'Why', description: 'because' };
const create = { stepId: 'make', kind: 'act', effect: 'create', entity: 'Order' };
const locate = { stepId: 'find', kind: 'locate', entity: 'Order' };

function load(journeys: unknown[]) {
  return parseP2L4Sources({
    moduleName: 'sample',
    userLanguage: 'en',
    journeyIndex: { moduleName: 'sample', journeys: journeys.map(item => ({ journeyId: (item as { journeyId: string }).journeyId })) },
    journeys,
    access,
    ontologyIndex,
    ontologyEntities,
  });
}

const menu = {
  schemaVersion: '2026-09-18-pool-menu-v1',
  moduleName: 'sample',
  device: 'web',
  tree: [{ id: 'orders', kind: 'page', label: 'Orders', organisms: [{ kind: 'form', text: 'order' }] }],
  authorities: { 'actor:clerk': ['orders'] },
  meta: { journeys: { openOrder: ['orders'] }, processes: {}, records: { Order: ['orders'] }, placements: [] },
} as unknown as PoolMenuFile;

test('aboutModule of explains is dropped; the same id with another shape stays', () => {
  const onboard = journey('aboutModule', [explain]);
  const business = journey('aboutModule', [explain, locate]);
  assert.equal(journeyForPlanning(onboard).drop, true);
  assert.equal(journeyForPlanning(business).drop, false);
  const sources = load([onboard, business, journey('openOrder', [locate])]);
  assert.deepEqual(sources.journeys.map(item => item.journeyId), ['aboutModule', 'openOrder']);
  assert.deepEqual(sources.journeys[0].steps.map(step => step.stepId), ['find']);
  assert.equal(sources.configuredBy, undefined);
});

test('gettingStarted of one entity is dropped, including its create; another shape stays', () => {
  const onboard = journey('gettingStartedOrder', [explain, create]);
  const business = journey('gettingStartedOrder', [locate, create]);
  assert.equal(journeyForPlanning(onboard).drop, true);
  const kept = journeyForPlanning(business);
  assert.equal(kept.drop, false);
  const sources = load([onboard]);
  assert.deepEqual(sources.journeys, []);
  assert.deepEqual(sources.configuredBy, { Order: 'clerk' });
  const stayed = load([business]);
  assert.deepEqual(stayed.journeys[0].steps.map(step => step.kind), ['locate', 'act']);
  assert.equal(stayed.configuredBy, undefined);
});

test('the menu prompt differs only by the setup section, and needs stay equal', () => {
  const plain = load([journey('openOrder', [locate])]);
  const withOnboarding = load([
    journey('openOrder', [locate]),
    journey('aboutModule', [explain]),
    journey('gettingStartedOrder', [explain, create], 'owner'),
  ]);
  const grants = parseP2Grants(access);
  const prompt = (sources: ReturnType<typeof load>) => buildP2MenuHumanPrompt({
    menuSources: { sources, grants, processes: [], externalSystems: [] },
  });
  const section = [
    '## Records to set up before the first use',
    'Each record below needs a page where the named actor keeps it. List that page in meta.records.',
    '- Order actor=owner',
    '',
  ].join('\n');
  const next = prompt(withOnboarding);
  assert.equal(next.split(section).length, 2);
  assert.equal(next.replace(section, ''), prompt(plain));
  assert.ok(next.indexOf('## Candidates') < next.indexOf(section));
  assert.ok(next.indexOf(section) < next.indexOf('## What this actor must see'));
  const needsOf = (sources: ReturnType<typeof load>) => buildP2NeedsFile({
    menu,
    sources,
    grants,
    processes: [],
    now: new Date(0),
  });
  assert.ok(needsOf(plain).pages.length > 0);
  assert.ok(needsOf(plain).pages[0].writes.length > 0);
  assert.deepEqual(needsOf(withOnboarding).pages, needsOf(plain).pages);
});

test('without an onboarding create the menu prompt has no setup section', () => {
  const sources = load([journey('openOrder', [locate]), journey('gettingStartedOrder', [explain])]);
  const human = buildP2MenuHumanPrompt({
    menuSources: { sources, grants: parseP2Grants(access), processes: [], externalSystems: [] },
  });
  assert.equal(sources.configuredBy, undefined);
  assert.doesNotMatch(human, /Records to set up/);
  assert.equal(human, buildP2MenuHumanPrompt({
    menuSources: { sources: load([journey('openOrder', [locate])]), grants: parseP2Grants(access), processes: [], externalSystems: [] },
  }));
});

test('a create of a record outside recordsKept gets no line', () => {
  const outside = journey('gettingStartedNote', [{ ...explain, entity: 'Note' }, { ...create, entity: 'Note' }]);
  const prompt = (journeys: unknown[]) => buildP2MenuHumanPrompt({
    menuSources: { sources: load(journeys), grants: parseP2Grants(access), processes: [], externalSystems: [] },
  });
  assert.deepEqual(load([outside]).configuredBy, { Note: 'clerk' });
  assert.doesNotMatch(prompt([outside]), /Records to set up/);
  const mixed = prompt([outside, journey('gettingStartedOrder', [explain, create])]);
  assert.match(mixed, /- Order actor=clerk/);
  assert.doesNotMatch(mixed, /- Note actor=/);
});
