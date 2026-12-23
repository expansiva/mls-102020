/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_393.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { d2BffPromptHash } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { isD2DraftPage } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { readApprovedPage11 } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import type { PlanPage } from '/_102035_/l2/solution/plan/types.js';

const plan = {} as PlanPage;

void test('d2_393: with a plan the bff55 instruction hash carries the plan text; without one it is prompt.md alone', async () => {
  assert.equal(await d2BffPromptHash({ prompt: 'p' }), await sha256Text('p'));
  assert.notEqual(await d2BffPromptHash({ prompt: 'p', plan }), await sha256Text('p'));
});

void test('d2_393: only a page the plan still has to create is a draft; a change keeps the approved version', () => {
  assert.equal(isD2DraftPage({ plan, status: 'toCreate' }), true);
  assert.equal(isD2DraftPage({ plan, status: 'toUpdate' }), false);
  assert.equal(isD2DraftPage({ plan, status: 'done' }), false);
  assert.equal(isD2DraftPage({ status: 'toCreate' }), false);
});

void test('d2_393: a draft page has no approved page11 to start from, and the files are not even read', async () => {
  let reads = 0;
  const port = (draft: boolean) => ({
    isDraft: async () => draft,
    readSource: async () => { reads += 1; return ''; },
    readNeeds: async () => null,
  });
  const identity = { project: 1, module: 'toolClub' };
  assert.equal(await readApprovedPage11(identity, 'lend', port(true)), null);
  assert.equal(reads, 0);
  await readApprovedPage11(identity, 'lend', port(false));
  assert.equal(reads, 1);
});
