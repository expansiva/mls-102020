/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/plan.test.ts" enhancement="_blank"/>

/** No model is called. The names are invented. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { assignSettingsPages, notesSection, planFromAnswer, settingsLast, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import type { ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';
import { planSettingsPages } from '/_102035_/l2/solution/plan/actors.js';
import type { PlanPageDraft } from '/_102035_/l2/solution/plan/types.js';
import { NS5_JOURNEY_SCHEMA_VERSION, type Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';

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
  const ids = (pageIds: string[], settingsPageIds?: readonly string[]): string[] =>
    settingsLast(pageIds.map(pageId => ({ pageId })), settingsPageIds).map(row => row.pageId);
  assert.deepEqual(ids(['tools', 'settings', 'loans']), ['tools', 'loans', 'settings']);
  assert.deepEqual(ids(['tools', 'loans']), ['tools', 'loans']);
  assert.deepEqual(ids(['settings', 'tools'], []), ['tools', 'settings']);
  assert.deepEqual(ids(['settings', 'work', 'settingsDesk'], ['settingsDesk', 'settings']), ['work', 'settingsDesk', 'settings']);
});

function settingsJourney(actorRef: string, entity: string): Ns5JourneyArtifact {
  return {
    schemaVersion: NS5_JOURNEY_SCHEMA_VERSION,
    journeyId: `settings${actorRef.charAt(0).toUpperCase()}${actorRef.slice(1)}`,
    group: 'settings',
    tables: [{ entity, maintenance: 'CRUD' }],
    business: {
      actorRef,
      title: actorRef,
      goal: actorRef,
      entry: { mode: 'coldStart' },
      steps: [{ stepId: 'keep', kind: 'inspect', entity, title: 'keep', description: 'keep' }],
      outcome: { statement: actorRef, evidence: [] },
    },
  };
}

function settingsScreen(pageId: string, actorRef: string, entity: string, journeys: readonly Ns5JourneyArtifact[]): FrontendAnswerPage {
  const journey = journeys.find(item => item.business.actorRef === actorRef);
  assert.ok(journey);
  return page([{
    actionId: 'list', kind: 'see', steps: [`${journey.journeyId}.keep`], from: [], informs: [], order: [], detail: '',
  }]);
  function page(does: FrontendAnswerPage['does']): FrontendAnswerPage {
    return {
      pageId, label: 'Settings', icon: '', actors: [actorRef],
      explain: { short: 'Settings.', more: 'Keep the records.' },
      shows: [{ entity, fields: [`${entity}.name`] }],
      does,
    };
  }
}

test('one actor keeps the id settings and the label; two actors take settings and the actor id', () => {
  const keeper = settingsJourney('keeper', 'Tool');
  const one = assignSettingsPages(
    [settingsScreen('records', 'keeper', 'Tool', [keeper])],
    [keeper],
    [{ actorId: 'keeper', title: 'Keeper' }],
  );
  assert.equal(one[0].pageId, 'settings');
  assert.equal(one[0].label, 'Settings');

  const journeys = [keeper, settingsJourney('desk', 'Tool')];
  const actors = [{ actorId: 'desk', title: 'Desk' }, { actorId: 'keeper', title: 'Keeper' }];
  const before = [
    settingsScreen('mid', 'keeper', 'Tool', journeys),
    settingsScreen('settings', 'desk', 'Tool', journeys),
  ];
  const frozen = JSON.stringify(before);
  const pages = assignSettingsPages(before, journeys, actors);
  assert.equal(JSON.stringify(before), frozen);
  assert.deepEqual(pages.map(item => item.pageId), ['settingsKeeper', 'settingsDesk']);
  assert.deepEqual(pages.map(item => item.label), ['Settings · Keeper', 'Settings · Desk']);
  assert.deepEqual(pages.map(item => item.shows[0].entity), ['Tool', 'Tool']);
  const twice = assignSettingsPages(pages, journeys, actors);
  assert.deepEqual(twice.map(item => [item.pageId, item.label]), pages.map(item => [item.pageId, item.label]));
  const ordered = settingsLast(
    [{ pageId: 'work' } as PlanPageDraft, ...pages],
    planSettingsPages(journeys, actors).map(row => row.pageId),
  );
  assert.deepEqual(ordered.map(item => item.pageId), ['work', 'settingsDesk', 'settingsKeeper']);
});

test('a screen already in the plan keeps settings; the one the model also calls settings takes the other id', () => {
  const journeys = [settingsJourney('keeper', 'Tool'), settingsJourney('desk', 'Tool')];
  const actors = [{ actorId: 'desk', title: '' }, { actorId: 'keeper', title: 'Keeper' }];
  const ready = [settingsScreen('settings', 'keeper', 'Tool', journeys)];
  const [arriving] = assignSettingsPages([settingsScreen('settings', 'desk', 'Tool', journeys)], journeys, actors, ready);
  assert.equal(arriving.pageId, 'settingsDesk');
  assert.equal(arriving.label, 'Settings · desk');
  const [again] = assignSettingsPages([arriving], journeys, actors, ready);
  assert.equal(again.label, 'Settings · desk');
  assert.equal(ready[0].pageId, 'settings');
});

test('a screen with steps of two actors stays as it came', () => {
  const journeys = [settingsJourney('keeper', 'Tool'), settingsJourney('desk', 'Borrower')];
  const mixed = settingsScreen('settings', 'keeper', 'Tool', journeys);
  mixed.does.push(settingsScreen('settings', 'desk', 'Borrower', journeys).does[0]);
  const [kept] = assignSettingsPages([mixed], journeys, [{ actorId: 'desk', title: 'Desk' }, { actorId: 'keeper', title: 'Keeper' }]);
  assert.equal(kept.pageId, 'settings');
  assert.equal(kept.label, 'Settings');
});
