/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_408.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { D2SelectedPage } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { beforePromptStep } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { ORGANISM_PLAN_FIELDS_HOW } from '/_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.js';

const page = {
  pageId: 'item',
  organisms: [{ kind: 'form', text: 'keep' }, { kind: 'actions', text: 'loose' }, { kind: 'list', text: 'open' }, { kind: 'list', text: 'quiet' }],
  plan: {
    pageId: 'item', label: '', icon: '', actors: [], explain: { short: '', more: '' }, contract: '', shows: [],
    does: [
      { actionId: 'save', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [{ field: null, what: 'A note', required: true }] },
      { actionId: 'close', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [] },
      { actionId: 'open', kind: 'see', steps: ['j.s'], from: ['Item.read'], informs: [{ field: null, what: 'A period', required: false }] },
    ],
  },
  blockActions: [['save', 'close'], ['close'], ['open'], []],
  reads: [],
  writes: [],
} as unknown as D2SelectedPage;

async function organisms(planned: D2SelectedPage, rules?: Record<string, string>): Promise<Array<Record<string, unknown>>> {
  const data = { page: planned, artifacts: { entities: {}, ...(rules ? { rules: { rules } } : {}) }, inventory: { groups: [] } };
  const [ready] = await beforePromptStep({} as never, { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'k' } } as never, { stepId: 1 } as never,
    { stepId: 2, prompt: JSON.stringify({ project: 102047, module: 'm', pageId: 'item', stage: 'groups', attempt: 1 }) } as never, 1,
    { reusable: async () => false, context: async () => data as never });
  assert.equal(ready.type, 'prompt_ready', JSON.stringify(ready));
  return (JSON.parse((ready as { humanPrompt: string }).humanPrompt) as { organisms: Array<Record<string, unknown>> }).organisms;
}

void test('d2_408: the group question does not carry what the server refuses', async () => {
  const [form, actions, list, quiet] = await organisms(page);
  assert.equal('refuses' in form, false);
  assert.equal(form.how, ORGANISM_PLAN_FIELDS_HOW);
  assert.deepEqual(Object.keys(form), ['id', 'kind', 'text', 'asks', 'how']);
  assert.deepEqual(Object.keys(actions), ['id', 'kind', 'text']);
  assert.equal('refuses' in list, false);
  assert.equal(list.how, ORGANISM_PLAN_FIELDS_HOW);
  assert.deepEqual(quiet, { id: 'organism4', kind: 'list', text: 'quiet' });
  assert.equal(JSON.stringify([form, actions, list, quiet]).includes('refuses'), false);
});

void test('d2_415 s4: the group question carries rules once, only for a page with a plan and only when there is a rule', async () => {
  const ask = async (planned: D2SelectedPage, rules?: Record<string, string>) => {
    const data = { page: planned, artifacts: { entities: {}, ...(rules ? { rules: { rules } } : {}) }, inventory: { groups: [] } };
    const [ready] = await beforePromptStep({} as never, { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'k' } } as never, { stepId: 1 } as never,
      { stepId: 2, prompt: JSON.stringify({ project: 102047, module: 'm', pageId: 'item', stage: 'groups', attempt: 1 }) } as never, 1,
      { reusable: async () => false, context: async () => data as never });
    return JSON.parse((ready as { humanPrompt: string }).humanPrompt) as { rules?: Record<string, string>; organisms: unknown[] };
  };
  const listed = { keepCode: 'The code stays.' };
  const withRules = await ask(page, listed);
  assert.deepEqual(withRules.rules, listed);
  assert.equal(JSON.stringify(withRules.organisms).includes('keepCode'), false);
  const bare = await ask(page);
  assert.equal(Object.hasOwn(bare, 'rules'), false);
  const unplanned = { pageId: 'item', organisms: page.organisms, reads: [], writes: [] } as unknown as D2SelectedPage;
  const withoutPlan = await ask(unplanned, listed);
  assert.equal(Object.hasOwn(withoutPlan, 'rules'), false);
});

void test('d2_408: a page without a plan keeps the organism text alone', async () => {
  const unplanned = { pageId: 'item', organisms: page.organisms } as unknown as D2SelectedPage;
  assert.deepEqual(await organisms(unplanned), [
    { id: 'organism1', kind: 'form', text: 'keep' },
    { id: 'organism2', kind: 'actions', text: 'loose' },
    { id: 'organism3', kind: 'list', text: 'open' },
    { id: 'organism4', kind: 'list', text: 'quiet' },
  ]);
});
