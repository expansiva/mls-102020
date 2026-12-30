/// <mls fileReference="_102020_/l2/agentEffortL2/helpers/effortList.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { displayPath } from '/_102035_/l2/solution/fs.js';
import { effortTestFile } from '/_102035_/l2/solution/plan/effortList.js';
import {
  FRONTEND_PLAN_SCHEMA_VERSION,
  PLAN_MENU_ITEM,
  TOBE_PLAN_SCHEMA_VERSION,
  planPageItem,
  planRegisterItem,
  type FrontendPlanFile,
  type PlanPage,
  type TobeFrontendFile,
} from '/_102035_/l2/solution/plan/types.js';
import { buildL2EffortList } from '/_102020_/l2/agentEffortL2/helpers/effortList.js';

const MODULE = 'sample';

function page(pageId: string, registers?: PlanPage['registers']): PlanPage {
  return {
    pageId,
    label: pageId,
    icon: 'dot',
    actors: ['actor'],
    explain: { short: pageId, more: pageId },
    shows: [],
    does: [],
    contract: `contract:${pageId}`,
    ...(registers ? { registers } : {}),
  };
}

function register(entity: string): NonNullable<PlanPage['registers']>[number] {
  return { entity, title: entity, singular: entity, explain: entity, confirm: entity };
}

function frontend(pages: PlanPage[]): FrontendPlanFile {
  return {
    schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION,
    moduleName: MODULE,
    frontend: 'web',
    pages,
    withoutScreen: [],
  };
}

function tobe(tasks: TobeFrontendFile['tasks']): TobeFrontendFile {
  return { schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName: MODULE, tasks, notes: [] };
}

function task(item: string, action: 'create' | 'change' | 'remove'): TobeFrontendFile['tasks'][number] {
  return { item, do: action, why: 'from the close' };
}

const home = page('home');
const settings = page('settings', [register('Person')]);
const added = page('added');
const plan = frontend([home, settings, added]);
const why = 'changed rule:limit; added field:note';

void test('every screen of the plan is change, settings included', () => {
  const list = buildL2EffortList({ moduleName: MODULE, frontend: plan, tobe: tobe([]), why });
  assert.equal(list.side, 'l2');
  assert.equal(list.all, true);
  assert.equal(list.testFile, undefined);
  assert.deepEqual(list.items.map(row => [row.item, row.do, row.why]), [
    [planPageItem('home'), 'change', why],
    [planPageItem('settings'), 'change', why],
    [planPageItem('added'), 'change', why],
  ]);
  assert.deepEqual(list.estimate, { usd: 1.4, minutes: 13 });
});

void test('a screen the close creates stays create', () => {
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: plan,
    tobe: tobe([task(planPageItem('added'), 'create')]),
    why,
  });
  assert.equal(list.items.find(row => row.item === planPageItem('added'))?.do, 'create');
  assert.equal(list.items.find(row => row.item === planPageItem('home'))?.do, 'change');
});

void test('a screen the close removes is remove, in the plan or only in the close', () => {
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: frontend([home, settings]),
    tobe: tobe([task(planPageItem('settings'), 'remove'), task(planPageItem('gone'), 'remove')]),
    why,
  });
  assert.deepEqual(list.items.map(row => [row.item, row.do]), [
    [planPageItem('home'), 'change'],
    [planPageItem('settings'), 'remove'],
    [planPageItem('gone'), 'remove'],
  ]);
});

void test('menu and register from the close keep their do', () => {
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: plan,
    tobe: tobe([
      task(PLAN_MENU_ITEM, 'change'),
      task(planRegisterItem('Person'), 'create'),
    ]),
    why,
  });
  assert.deepEqual(list.items.slice(-2).map(row => [row.item, row.do]), [
    [PLAN_MENU_ITEM, 'change'],
    [planRegisterItem('Person'), 'create'],
  ]);
});

void test('a test file keeps one screen and records what the close still has', () => {
  const tasks = [
    task(planPageItem('home'), 'change'),
    task(planPageItem('added'), 'create'),
    task(PLAN_MENU_ITEM, 'change'),
  ];
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: plan,
    tobe: tobe(tasks),
    why,
    testItems: [planPageItem('home')],
  });
  assert.equal(list.all, false);
  assert.deepEqual(list.items.map(row => row.item), [planPageItem('home')]);
  assert.deepEqual(list.testFile, {
    path: displayPath(effortTestFile(MODULE)),
    left: [planPageItem('added'), PLAN_MENU_ITEM],
  });
  assert.deepEqual(list.estimate, { usd: USD(1), minutes: 13 });
});

void test('an empty test file is a valid empty list', () => {
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: plan,
    tobe: tobe([task(planPageItem('home'), 'change')]),
    why,
    testItems: [],
  });
  assert.equal(list.all, false);
  assert.deepEqual(list.items, []);
  assert.deepEqual(list.testFile?.left, [planPageItem('home')]);
  assert.equal(list.estimate, undefined);
});

void test('a test file names the item it cannot keep', () => {
  assert.throws(
    () => buildL2EffortList({
      moduleName: MODULE,
      frontend: plan,
      tobe: tobe([]),
      why,
      testItems: ['page:missing'],
    }),
    /page:missing/,
  );
});

void test('menu and a shown register absent from the close are change', () => {
  const list = buildL2EffortList({
    moduleName: MODULE,
    frontend: plan,
    tobe: tobe([]),
    why,
    testItems: [PLAN_MENU_ITEM, planRegisterItem('Person')],
  });
  assert.deepEqual(list.items.map(row => [row.item, row.do]), [
    [PLAN_MENU_ITEM, 'change'],
    [planRegisterItem('Person'), 'change'],
  ]);
  assert.deepEqual(list.testFile?.left, []);
});

void test('the estimate skips settings and a screen that leaves, and is absent when only settings remains', () => {
  const leaving = buildL2EffortList({
    moduleName: MODULE,
    frontend: frontend([home, settings]),
    tobe: tobe([task(planPageItem('settings'), 'remove'), task(planPageItem('gone'), 'remove')]),
    why,
  });
  assert.deepEqual(leaving.estimate, { usd: USD(1), minutes: 13 });
  const onlySettings = buildL2EffortList({
    moduleName: MODULE,
    frontend: frontend([settings]),
    tobe: tobe([]),
    why,
  });
  assert.equal(onlySettings.items.length, 1);
  assert.equal(onlySettings.estimate, undefined);
});

function USD(screens: number): number {
  return (screens * 7) / 10;
}
