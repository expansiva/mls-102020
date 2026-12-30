/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/l4Changes.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePageL4Changes, readPageL4Changes } from '/_102020_/l2/agentDefsL2/helpers/l4Changes.js';
import { effortWhy } from '/_102035_/l2/solution/plan/effortList.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';

const added = {
  changeId: 'field:note', kind: 'field', op: 'added', entity: 'Item',
  before: { fieldId: 'stale' },
  after: { fieldId: 'note', title: 'Note' },
};
const removed = {
  changeId: 'rule:keep', kind: 'rule', op: 'removed',
  before: { text: 'keep the old sentence' },
  after: { text: 'gone' },
};
const changed = {
  changeId: 'rule:limit', kind: 'rule', op: 'changed',
  before: { text: 'ten' },
  after: { text: 'twenty' },
};

function diff(items: unknown[]): string {
  return JSON.stringify({ items });
}

const why = 'added field:note; mudou no plano; removed rule:keep';

void test('a page to update names the cited items and drops a why part that is not one', () => {
  assert.deepEqual(parsePageL4Changes(diff([changed, added, removed]), 'sample', { status: 'toUpdate', why }), [
    { change: 'field:note', after: { fieldId: 'note', title: 'Note' } },
    { change: 'rule:keep', before: { text: 'keep the old sentence' } },
  ]);
});

void test('a changed item keeps before and after', () => {
  assert.deepEqual(
    parsePageL4Changes(diff([changed]), 'sample', { status: 'toUpdate', why: 'changed rule:limit' }),
    [{ change: 'rule:limit', before: { text: 'ten' }, after: { text: 'twenty' } }],
  );
});

void test('a new page names nothing', () => {
  const raw = diff([added, removed, changed]);
  assert.deepEqual(parsePageL4Changes(raw, 'sample', { status: 'toCreate', why }), []);
});

void test('the why of a screen names every change of the diff', () => {
  const items: L4DiffItem[] = [
    { changeId: 'rule:limit', op: 'changed', kind: 'rule', entity: 'Item', source: 'rules', before: { text: 'ten' }, after: { text: 'twenty' } },
    { changeId: 'field:note', op: 'added', kind: 'field', entity: 'Item', source: 'fields', after: { fieldId: 'note' } },
  ];
  const why = effortWhy(items);
  assert.deepEqual(parsePageL4Changes(diff(items), 'sample', { status: 'toUpdate', why }), [
    { change: 'rule:limit', before: { text: 'ten' }, after: { text: 'twenty' } },
    { change: 'field:note', after: { fieldId: 'note' } },
  ]);
});

void test('an unreadable diff names the file', () => {
  assert.throws(() => parsePageL4Changes('{', 'sample', { status: 'toUpdate', why }), /l4\/sample\/pool\/l2\/web\/l4diff.json/);
  assert.deepEqual(parsePageL4Changes(diff([]), 'sample', { status: 'toUpdate', why: 'mudou no plano' }), []);
});

void test('readPageL4Changes reads the diff of the project it is given and a missing file adds nothing', async () => {
  const previousFiles = mls.stor.files;
  const previousKey = mls.stor.getKeyToFile;
  const seen: number[] = [];
  const project = 102099;
  const page = { status: 'toUpdate', why: 'added field:note' };
  mls.stor.getKeyToFile = info => {
    seen.push(info.project);
    return `${info.project}|${info.level}|${info.folder}|${info.shortName}${info.extension}`;
  };
  const key = `${project}|4|sample/pool/l2/web|l4diff.json`;
  try {
    mls.stor.files = {} as typeof mls.stor.files;
    assert.deepEqual(await readPageL4Changes(project, 'sample', page), []);
    mls.stor.files = {
      [key]: { status: 'active', getContent: async () => diff([added]) },
    } as unknown as typeof mls.stor.files;
    assert.deepEqual(await readPageL4Changes(project, 'sample', page), [
      { change: 'field:note', after: { fieldId: 'note', title: 'Note' } },
    ]);
    assert.deepEqual(await readPageL4Changes(project, 'sample', { status: 'toCreate', why: page.why }), []);
    assert.deepEqual(seen, [project, project]);
  } finally {
    mls.stor.files = previousFiles;
    mls.stor.getKeyToFile = previousKey;
  }
});
