/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/plan.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { help65DataHash, help65FactsHash, help65SkipsCall, HELP_STEP_NO_PAGE, linkExplainSteps, type HelpJourney, type HelpModelInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { readJourneys } from '/_102020_/l2/agentMaterializeL2/steps/help65/input.js';
import { studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';

const step = (stepId: string, kind: string, entity: string) => ({ stepId, kind, entity, title: stepId, description: `intent ${stepId}` });

function menu(): unknown {
  return {
    tree: [
      { id: 'hub', kind: 'hub', children: [
        { id: 'pageA', kind: 'page', label: 'Page A' },
        { id: 'pageB', kind: 'page', label: 'Page B' },
      ] },
      { id: 'pageC', kind: 'page', label: 'Page C' },
    ],
    authorities: { 'actor:A': ['hub'], 'actor:C': ['pageC'] },
    meta: { journeys: { mixed: ['pageB', 'pageA'], onEntity: ['pageB'] } },
  };
}

const mixed: HelpJourney = {
  journeyId: 'mixed',
  actorRef: 'A',
  steps: [step('open', 'submit', 'Order'), step('why', 'explain', 'Order'), step('close', 'submit', 'Order')],
};

const only: HelpJourney = {
  journeyId: 'onlyExplain',
  actorRef: 'A',
  steps: [step('about', 'explain', 'Order')],
};

test('rule 1: an explain step inside a journey with other steps goes to the first page of that journey in tree order', () => {
  const plan = linkExplainSteps([mixed], menu());
  assert.deepEqual(plan.findings, []);
  assert.deepEqual(plan.pages.map(page => page.pageId), ['pageA']);
  assert.equal(plan.pages[0].steps[0].stepId, 'why');
  assert.equal(plan.pages[0].steps[0].order, 1);
});

test('rule 2: an explain-only journey of actor A and entity E goes to the first page of A that a journey of A uses for E', () => {
  const work: HelpJourney = { journeyId: 'onEntity', actorRef: 'A', steps: [step('save', 'submit', 'Order')] };
  const plan = linkExplainSteps([work, only], menu());
  assert.deepEqual(plan.pages.map(page => page.pageId), ['pageB']);
  assert.deepEqual(plan.pages[0].steps.map(item => item.stepId), ['about']);
});

test('rule 2 by count: an entity shared by two pages goes to the page that more journeys of the actor use it in', () => {
  const m = menu() as { meta: { journeys: Record<string, string[]> } };
  m.meta.journeys = { multi: ['pageA', 'pageB'], o1: ['pageB'], o2: ['pageB'], x: ['pageA'] };
  const work = [
    { journeyId: 'multi', actorRef: 'A', steps: [step('s1', 'submit', 'Order'), step('s2', 'submit', 'Other')] },
    { journeyId: 'o1', actorRef: 'A', steps: [step('s3', 'submit', 'Order')] },
    { journeyId: 'o2', actorRef: 'A', steps: [step('s4', 'submit', 'Order')] },
    { journeyId: 'x', actorRef: 'A', steps: [step('s5', 'submit', 'Other')] },
  ] satisfies HelpJourney[];
  const aboutOrder: HelpJourney = { journeyId: 'aboutOrder', actorRef: 'A', steps: [step('whyOrder', 'explain', 'Order')] };
  const aboutOther: HelpJourney = { journeyId: 'aboutOther', actorRef: 'A', steps: [step('whyOther', 'explain', 'Other')] };
  // Order: pageA 1 (multi), pageB 3 (multi, o1, o2). Other: pageA 2 (multi, x), pageB 1 (multi). The first page in tree order is not always the winner.
  const plan = linkExplainSteps([...work, aboutOrder, aboutOther], m);
  assert.deepEqual(plan.findings, []);
  assert.deepEqual(plan.pages.map(page => [page.pageId, page.steps.map(item => item.stepId)]), [['pageA', ['whyOther']], ['pageB', ['whyOrder']]]);
});

test('rule 2 by count: a tie goes to the first page in tree order, and no point at all is HELP_STEP_NO_PAGE', () => {
  const m = menu() as { meta: { journeys: Record<string, string[]> } };
  m.meta.journeys = { t1: ['pageB'], t2: ['pageA'] };
  const work = [
    { journeyId: 't1', actorRef: 'A', steps: [step('s1', 'submit', 'Order')] },
    { journeyId: 't2', actorRef: 'A', steps: [step('s2', 'submit', 'Order')] },
  ] satisfies HelpJourney[];
  const tied = linkExplainSteps([...work, only], m);
  assert.deepEqual(tied.pages.map(page => page.pageId), ['pageA']);
  const none = linkExplainSteps([{ journeyId: 't1', actorRef: 'A', steps: [step('s1', 'submit', 'Order')] }, { ...only, journeyId: 'noOne', steps: [step('lost', 'explain', 'Nothing')] }], m);
  assert.deepEqual(none.pages, []);
  assert.deepEqual(none.findings, [{ code: HELP_STEP_NO_PAGE, journeyId: 'noOne', stepId: 'lost' }]);
});

test('rule 3: a step with no page stays out and records HELP_STEP_NO_PAGE', () => {
  const orphan: HelpJourney = { journeyId: 'orphan', actorRef: 'A', steps: [step('lost', 'explain', 'Missing')] };
  const plan = linkExplainSteps([orphan], menu());
  assert.deepEqual(plan.pages, []);
  assert.deepEqual(plan.findings, [{ code: HELP_STEP_NO_PAGE, journeyId: 'orphan', stepId: 'lost' }]);
});

test('a module without explain plans nothing', () => {
  const plain: HelpJourney = { journeyId: 'work', actorRef: 'A', steps: [step('open', 'submit', 'Order')] };
  assert.deepEqual(linkExplainSteps([plain], menu()), { pages: [], findings: [] });
  assert.deepEqual(linkExplainSteps([], menu()), { pages: [], findings: [] });
});

test('the dataHash is stable and changes when the model input changes', async () => {
  const plan = linkExplainSteps([mixed], menu());
  const input: HelpModelInput = {
    moduleTitle: 'Orders',
    languages: ['en', 'pt'],
    pages: [{ pageId: 'pageA', label: 'Page A', intent: '', sections: [], organisms: [], actions: [], fields: [] }],
    steps: plan.pages[0].steps,
    promptText: 'prompt v1',
  };
  const first = await help65DataHash(input);
  const second = await help65DataHash({ ...input, pages: input.pages.map(page => ({ ...page })) });
  assert.equal(first, second);
  assert.notEqual(first, await help65DataHash({ ...input, promptText: 'prompt v2' }));
  assert.equal(help65SkipsCall(first, first), true);
  assert.equal(help65SkipsCall(undefined, first), false);
  assert.equal(help65SkipsCall(first, `${first}x`), false);
});

test('a language-only change reuses help when the file already has the languages; a changed fact or an old receipt does not', async () => {
  const plan = linkExplainSteps([mixed], menu());
  const input: HelpModelInput = {
    moduleTitle: 'Orders',
    languages: ['en'],
    pages: [{ pageId: 'pageA', label: 'Page A', intent: '', sections: [], organisms: [], actions: [], fields: [] }],
    steps: plan.pages[0].steps,
    promptText: 'prompt v1',
  };
  const withEs: HelpModelInput = { ...input, languages: ['en', 'es'] };
  const facts = await help65FactsHash(input);
  assert.equal(facts, await help65FactsHash(withEs));
  assert.notEqual(await help65DataHash(input), await help65DataHash(withEs));
  const reuse = { receiptFactsHash: facts, factsHash: facts, helpHasLanguages: true };
  assert.equal(help65SkipsCall(await help65DataHash(input), await help65DataHash(withEs), reuse), true);
  const changed = { ...input, pages: input.pages.map(page => ({ ...page, intent: 'edited' })) };
  assert.equal(help65SkipsCall('old', await help65DataHash(changed), { receiptFactsHash: facts, factsHash: await help65FactsHash(changed), helpHasLanguages: true }), false);
  assert.equal(help65SkipsCall(await help65DataHash(input), await help65DataHash(withEs)), false);
  assert.equal(help65SkipsCall(await help65DataHash(input), await help65DataHash(withEs), { ...reuse, helpHasLanguages: false }), false);
  assert.equal(help65SkipsCall(await help65DataHash(input), await help65DataHash(input), { receiptFactsHash: 'other', factsHash: 'nope', helpHasLanguages: false }), true);
});

const create = (stepId: string, entity: string) => ({ ...step(stepId, 'act', entity), effect: 'create' });

/** `gettingStartedOrder` of actor A: two explanations and the create at the end. */
const starting: HelpJourney = {
  journeyId: 'gettingStartedOrder',
  actorRef: 'A',
  steps: [step('first', 'explain', 'Order'), step('second', 'explain', 'Order'), create('add', 'Order')],
};

/** A business journey of another actor that creates Order, on pageB; a business journey of A that changes it, on pageA. */
const creating: HelpJourney = { journeyId: 'creating', actorRef: 'B', steps: [create('new', 'Order')] };
const changing: HelpJourney = { journeyId: 'changing', actorRef: 'A', steps: [step('save', 'submit', 'Order')] };

function onboardingMenu(records: Record<string, string[]>, journeys: Record<string, string[]> = { creating: ['pageB'], changing: ['pageA'] }): unknown {
  return { ...(menu() as Record<string, unknown>), meta: { journeys, records } };
}

const links = (plan: ReturnType<typeof linkExplainSteps>) => plan.pages.map(page => [page.pageId, page.steps.map(item => item.stepId)]);

test('gettingStarted: the page of meta.records wins, and every explain goes there in step order', () => {
  // pageA would win by the other two rules if pageB were not the record page.
  const plan = linkExplainSteps([changing, { ...creating, journeyId: 'onA' }, starting], onboardingMenu({ Order: ['pageB'] }, { onA: ['pageA'], changing: ['pageA'] }));
  assert.deepEqual(plan.findings, []);
  assert.deepEqual(links(plan), [['pageB', ['first', 'second']]]);
});

test('gettingStarted: with no record page, the page of a business journey that creates the entity', () => {
  const plan = linkExplainSteps([changing, creating, starting], onboardingMenu({}));
  assert.deepEqual(links(plan), [['pageB', ['first', 'second']]]);
});

test('gettingStarted: with no record page and no creating journey, the explain-only rule, also without the act', () => {
  const expected = [['pageA', ['first', 'second']]];
  assert.deepEqual(links(linkExplainSteps([changing, starting], onboardingMenu({}))), expected);
  const noAct = { ...starting, steps: starting.steps.slice(0, 2) };
  assert.deepEqual(links(linkExplainSteps([changing, noAct], onboardingMenu({}))), expected);
});

test('gettingStarted: a record or creating page the actor does not see is passed over', () => {
  const creatingAway = { creating: ['pageC'], changing: ['pageA'] };
  const plan = linkExplainSteps([changing, creating, starting], onboardingMenu({ Order: ['pageC'] }, creatingAway));
  assert.deepEqual(links(plan), [['pageA', ['first', 'second']]]);
});

test('gettingStarted: no page is HELP_STEP_NO_PAGE for each step', () => {
  const plan = linkExplainSteps([starting], onboardingMenu({ Order: ['pageC'] }, {}));
  assert.deepEqual(plan.pages, []);
  assert.deepEqual(plan.findings.map(item => [item.code, item.stepId]), [[HELP_STEP_NO_PAGE, 'first'], [HELP_STEP_NO_PAGE, 'second']]);
});

test('aboutModule goes to the about entry, after the menu pages, whoever the actor is', () => {
  const about: HelpJourney = { journeyId: 'aboutModule', actorRef: 'Nobody', steps: [step('what', 'explain', 'Order'), step('who', 'explain', '')] };
  const plan = linkExplainSteps([about, mixed], menu());
  assert.deepEqual(plan.findings, []);
  assert.deepEqual(links(plan), [['pageA', ['why']], ['about', ['what', 'who']]]);
});

test('a business journey with an onboarding id and another shape keeps its own rule', () => {
  const meta = onboardingMenu({ Order: ['pageA'] }, { gettingStartedOrder: ['pageB'], aboutModule: ['pageB'] });
  const business = [
    { ...starting, steps: [step('why', 'explain', 'Order'), step('send', 'submit', 'Order')] },
    { journeyId: 'aboutModule', actorRef: 'A', steps: [step('how', 'explain', 'Order'), step('go', 'submit', 'Order')] },
  ] satisfies HelpJourney[];
  assert.deepEqual(links(linkExplainSteps(business, meta)), [['pageB', ['why', 'how']]]);
});

test('readJourneys keeps the effect of a step: the link needs it to recognize the onboarding shape', async (t) => {
  const row = { journeyId: 'gettingStartedOrder', business: { actorRef: 'A', steps: starting.steps } };
  t.mock.method(studioInputPort, 'listDefs', () => ['index', 'gettingStartedOrder']);
  t.mock.method(studioInputPort, 'exists', () => true);
  t.mock.method(studioInputPort, 'read', async () => `export const journey = ${JSON.stringify(row)} as const;\n`);
  const journeys = await readJourneys({ project: 1, module: 'sample' });
  assert.deepEqual(links(linkExplainSteps(journeys, onboardingMenu({ Order: ['pageB'] }))), [['pageB', ['first', 'second']]]);
});

test('readJourneys: onboarding journeys follow the index among their own positions; business ones do not move', async (t) => {
  const explain = [step('why', 'explain', 'Order')];
  const names = ['gettingStartedAlpha', 'gettingStartedMiddle', 'gettingStartedZulu'];
  const files: Record<string, unknown> = Object.fromEntries(names.map(journeyId => [journeyId, { journeyId, business: { actorRef: 'A', steps: journeyId === 'gettingStartedMiddle' ? changing.steps : explain } }]));
  files.index = { journeys: [{ journeyId: 'gettingStartedZulu' }, { journeyId: 'gettingStartedAlpha' }, { journeyId: 'gettingStartedMiddle' }] };
  t.mock.method(studioInputPort, 'listDefs', () => Object.keys(files));
  t.mock.method(studioInputPort, 'exists', () => true);
  t.mock.method(studioInputPort, 'read', async (info: { shortName: string }) => `export const journey = ${JSON.stringify(files[info.shortName])} as const;\n`);
  const order = async () => (await readJourneys({ project: 1, module: 'sample' })).map(item => item.journeyId);
  assert.deepEqual(await order(), ['gettingStartedZulu', 'gettingStartedMiddle', 'gettingStartedAlpha']);
  files.index = null;
  assert.deepEqual(await order(), names);
});
