/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/plan.test.ts" enhancement="_blank"/>

/** No model is called. The names are invented. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { notesSection, planFromAnswer, settingsLast, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import type { ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';

type Action = FrontendAnswerPage['does'][number];

const action = (change: Partial<Action> = {}): Action => ({
  actionId: 'listTools',
  kind: 'see',
  steps: ['keepTools.seeTools'],
  from: ['Tool.locate.byText'],
  informs: [{ what: 'The name of the tool', field: null, required: false }],
  order: [],
  detail: '',
  ...change,
});

const page = (does: Action[]): FrontendAnswerPage => ({
  pageId: 'tools',
  label: 'Tools',
  icon: 'wrench',
  actors: ['keeper'],
  explain: { short: 'The tools.', more: 'Keep each tool here.' },
  shows: [{ entity: 'Tool', fields: ['Tool.name'] }],
  does,
});

test('empty detail and order leave the plan; written ones stay', () => {
  const written = action({ actionId: 'all', order: ['Tool.name'], detail: 'Also the ones out of use.' });
  const { pages: [result], warnings } = planFromAnswer([page([action(), written])]);
  assert.deepEqual(Object.keys(result.does[0]).sort(), ['actionId', 'from', 'informs', 'kind', 'steps']);
  assert.deepEqual(result.does[1], written);
  assert.deepEqual({ ...result, does: [] }, page([]));
  assert.deepEqual(warnings, []);
});

test('what stays only beside a null field; beside a field it leaves with a warning', () => {
  const informs = [
    { what: '', field: 'Tool.name', required: true },
    { what: 'The name', field: 'Tool.name', required: true },
    { what: 'The period', field: null, required: false },
    { what: '', field: null, required: false },
  ];
  const { pages: [result], warnings } = planFromAnswer([page([action({ informs })])]);
  assert.deepEqual(result.does[0].informs, [
    { field: 'Tool.name', required: true },
    { field: 'Tool.name', required: true },
    { field: null, what: 'The period', required: false },
    { field: null, required: false },
  ]);
  assert.deepEqual(warnings.map(warning => [warning.code, warning.where]), [['P2_FRONTEND_WHAT', 'pages[tools].does[listTools]']]);
});

test('the answer is not changed', () => {
  const pages = [page([action({ informs: [{ what: 'x', field: 'Tool.name', required: true }] })])];
  const before = JSON.stringify(pages);
  planFromAnswer(pages);
  assert.equal(JSON.stringify(pages), before);
});

test('with no note there is no section; with notes, the sentence and each note', () => {
  assert.equal(notesSection([]), '');
  const note: ImproveNoteDraft = {
    subject: 'loan term', l4Names: ['Loan'], l4Says: 'Nothing.', decided: 'No term.',
    ifWrong: 'A tool stays out.', l4ShouldSay: 'The term.', importance: 'should',
  };
  const other = { ...note, subject: 'late fee' };
  assert.equal(
    notesSection([note, other]),
    `# Notes already left\n\nWrite only what these do not say.\n\n${JSON.stringify(note)}\n${JSON.stringify(other)}`,
  );
});

test('settings goes last and the others keep their order; without it nothing changes', () => {
  const ids = (pageIds: string[]): string[] => settingsLast(pageIds.map(pageId => ({ pageId }))).map(row => row.pageId);
  assert.deepEqual(ids(['tools', 'settings', 'loans']), ['tools', 'loans', 'settings']);
  assert.deepEqual(ids(['tools', 'loans']), ['tools', 'loans']);
});
