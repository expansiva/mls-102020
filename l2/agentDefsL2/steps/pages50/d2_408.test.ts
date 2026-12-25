/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_408.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { D2PlanAnswer, D2SelectedPage } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { beforePromptStep } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { ORGANISM_PLAN_FIELDS_HOW } from '/_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.js';

const SENTENCE = 'refuses is what the server refuses, and what it says to the person.';
const full = { when: 'The item is closed.', says: 'This item is closed.' };
const twice = { when: 'The value is empty.', says: 'Fill in the value.' };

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
} as unknown as D2SelectedPage;

const answers: D2PlanAnswer[] = [
  { actionId: 'save', does: 'Saves it.', refuses: [twice] },
  { actionId: 'close', does: 'Closes it.', refuses: [{ ...twice }, full] },
  { actionId: 'open', does: 'Lists them.', refuses: [] },
];

async function organisms(planned: D2SelectedPage, byPage: Record<string, D2PlanAnswer[]> | undefined): Promise<Array<Record<string, unknown>>> {
  const data = { page: planned, artifacts: { entities: {}, answers: byPage }, inventory: { groups: [] } };
  const [ready] = await beforePromptStep({} as never, { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'k' } } as never, { stepId: 1 } as never,
    { stepId: 2, prompt: JSON.stringify({ project: 102047, module: 'm', pageId: 'item', stage: 'groups', attempt: 1 }) } as never, 1,
    { reusable: async () => false, context: async () => data as never });
  assert.equal(ready.type, 'prompt_ready', JSON.stringify(ready));
  return (JSON.parse((ready as { humanPrompt: string }).humanPrompt) as { organisms: Array<Record<string, unknown>> }).organisms;
}

void test('d2_408: the group question carries, per block, what the server refuses for its acts', async () => {
  const [form, actions, list, quiet] = await organisms(page, { item: answers });
  assert.deepEqual(form.refuses, [twice, full]);
  assert.equal(form.how, `${ORGANISM_PLAN_FIELDS_HOW} ${SENTENCE}`);
  assert.deepEqual(Object.keys(form), ['id', 'kind', 'text', 'asks', 'how', 'refuses']);
  assert.deepEqual(actions.refuses, [twice, full]);
  assert.equal(actions.how, SENTENCE);
  assert.deepEqual(Object.keys(actions), ['id', 'kind', 'text', 'refuses', 'how']);
  assert.equal('refuses' in list, false);
  assert.equal(list.how, ORGANISM_PLAN_FIELDS_HOW);
  assert.deepEqual(quiet, { id: 'organism4', kind: 'list', text: 'quiet' });
});

void test('d2_408: without answers, or on a page without a plan, the question is the one of before', async () => {
  const before = await organisms(page, undefined);
  assert.equal(JSON.stringify(before).includes('refuses'), false);
  assert.deepEqual(await organisms(page, { other: answers }), before);
  const unplanned = { pageId: 'item', organisms: page.organisms } as unknown as D2SelectedPage;
  assert.deepEqual(await organisms(unplanned, { item: answers }), await organisms(unplanned, undefined));
});
