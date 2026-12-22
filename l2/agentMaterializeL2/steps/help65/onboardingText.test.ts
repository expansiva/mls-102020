/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/onboardingText.test.ts" enhancement="_blank"/>

// l2_d2_376 s3: the onboarding text of the L4 reaches help.json unchanged. The agent runs over in-memory ports, no model.

import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { createAgent } from '/_102020_/l2/agentMaterializeL2/steps/help65/agentM4Help.js';
import { HELP_TEXT_MAX, HELP_TITLE_MAX, gateHelp, helpFileFromAnswer } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

const project = 1;
const moduleName = 'sample';
const identity = { project, module: moduleName };
const LONG = `First line with "quotes" and a \\ backslash.\nSecond line.\n\n  An indented paragraph — açúcar, ${'long '.repeat(400)}end.`;
const LONG_TITLE = `Before the first order: ${'title '.repeat(40)}end`;

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Intent = { type: string; humanPrompt?: string; traceMsg?: string; step?: { prompt?: string }; tools?: Array<{ function: { parameters: unknown } }> };

const path = (info: Info) => `l${info.level}/${info.folder}/${info.shortName}${info.extension}`;
const explain = (stepId: string, entity: string, title: string, description: string) => ({ stepId, kind: 'explain', entity, title, description });
const journey = (journeyId: string, steps: unknown[]) => ({ journeyId, business: { actorRef: 'A', steps } });

const onboarding = [
  journey('aboutModule', [explain('why', '', 'About the sample', 'What the module is for.\nAnd for whom.')]),
  journey('gettingStartedOrder', [explain('why', 'Order', LONG_TITLE, LONG)]),
  journey('gettingStartedProduct', [explain('why', 'Product', 'Register a product', 'A product comes first.')]),
];
const business = journey('dailyWork', [
  explain('check', 'Order', 'Check the order', 'say how to check'),
  { stepId: 'save', kind: 'act', entity: 'Order', effect: 'update', title: 'Save', description: 'save' },
]);

const menu = {
  tree: [{ id: 'orders', kind: 'page', label: 'Orders' }, { id: 'products', kind: 'page', label: 'Products' }],
  authorities: { 'actor:A': ['orders', 'products'] },
  meta: { records: { Order: ['orders'], Product: ['products'] }, journeys: { dailyWork: ['orders'] } },
};

/** The module in memory, with every write of the agent in `files`. */
function studio(t: TestContext, journeys: Array<{ journeyId: string }>, languages: string[]) {
  const files = new Map<string, string>();
  const literal = (name: string, value: unknown) => `export const ${name} = ${JSON.stringify(value)} as const;\n`;
  for (const item of journeys) files.set(`l4/${moduleName}/journeys/${item.journeyId}.defs.ts`, literal('journey', item));
  const setLanguages = (list: string[]) => files.set(`l4/${moduleName}/module.defs.ts`, literal('moduleDefs', { title: 'Sample', userLanguage: languages[0], productLanguages: list }));
  setLanguages(languages);
  files.set(`l4/${moduleName}/pool/l2/web/menu.json`, JSON.stringify(menu));
  files.set('l2/agentMaterializeL2/steps/help65/prompt.md', 'prompt');
  files.set('l2/agentMaterializeL2/steps/help65/promptRepair.md', 'repair');
  files.set(`l2/${moduleName}/pipeline/agentMaterializeL2/pipeline.json`, JSON.stringify({ steps: {}, scope: {} }));

  const exists = (info: Info) => files.has(path(info));
  const read = async (info: Info) => files.get(path(info))!;
  const readJson = async (info: Info) => (exists(info) ? JSON.parse(await read(info)) : null);
  t.mock.method(studioInputPort, 'listDefs', (_project: number, folder: string, level = 2) => [...files.keys()]
    .filter(key => key.startsWith(`l${level}/${folder}/`) && key.endsWith('.defs.ts'))
    .map(key => key.slice(`l${level}/${folder}/`.length, -'.defs.ts'.length)));
  t.mock.method(studioInputPort, 'exists', exists);
  t.mock.method(studioInputPort, 'read', read);
  t.mock.method(studioInputPort, 'readJson', readJson);
  t.mock.method(studioPagePort, 'exists', exists);
  t.mock.method(studioPagePort, 'read', read);
  t.mock.method(studioPagePort, 'readJson', readJson);
  t.mock.method(studioPagePort, 'writeJson', async (info: Info, value: unknown) => { files.set(path(info), JSON.stringify(value)); });

  // markM4Step goes to the stor itself.
  const root = globalThis as unknown as { mls: Record<string, unknown> };
  const saved = root.mls;
  t.after(() => { root.mls = saved; });
  root.mls = {
    actualProject: project,
    stor: {
      getKeyToFile: path,
      files: new Proxy({}, { get: (_target, key: string) => (files.has(key) ? { status: 'changed', getValueInfo: async () => ({ content: files.get(key) }) } : undefined) }),
      localStor: { setContent: async () => { } },
    },
    editor: { models: {}, getKeyModel: () => '' },
  };

  const agent = createAgent();
  const context = { message: { orderAt: '1', threadId: 't' }, task: { PK: 'task' } } as mls.msg.ExecutionContext;
  const parent = { stepId: 1 } as mls.msg.AIAgentStep;
  const first = JSON.stringify({ ...identity, scope: {} });
  return {
    setLanguages,
    before: async (prompt = first) => await agent.beforePromptStep!({} as never, context, parent, { prompt, stepId: 2 } as mls.msg.AIAgentStep, 1) as unknown as Intent[],
    after: async (pages: unknown) => await agent.afterPromptStep!({} as never, context, parent, {
      prompt: first, stepId: 2, interaction: { payload: [{ type: 'flexible', result: { toolName: 'submitHelp', arguments: { pages } } }] },
    } as unknown as mls.msg.AIAgentStep, 1) as unknown as Intent[],
    help: () => JSON.parse(files.get(`l2/${moduleName}/web/help.json`) ?? 'null') as { pages: Record<string, Array<{ stepId: string; title: Record<string, string>; text: Record<string, string> }>> },
    receipt: () => JSON.parse(files.get(`l2/${moduleName}/pipeline/agentMaterializeL2/help65.json`) ?? 'null') as Record<string, unknown>,
  };
}

const said = (intents: Intent[]) => intents.map(intent => intent.traceMsg ?? '').join(' ');
const answered = (languages: string[], text = (language: string) => `model ${language}`) => ({
  title: Object.fromEntries(languages.map(language => [language, text(language)])),
  text: Object.fromEntries(languages.map(language => [language, text(language)])),
});

test('one language and only onboarding: no call, help.json holds the L4 text character by character', async (t) => {
  assert.ok(LONG.length > HELP_TEXT_MAX && LONG_TITLE.length > HELP_TITLE_MAX);
  const app = studio(t, onboarding, ['pt-BR']);
  const intents = await app.before();
  assert.equal(intents.some(intent => intent.type === 'prompt_ready'), false);
  assert.match(said(intents), /from the L4 text\. No call\./u);
  const help = app.help();
  assert.deepEqual(Object.keys(help.pages), ['orders', 'products', 'about']);
  assert.deepEqual(help.pages.orders, [{ stepId: 'why', title: { 'pt-BR': LONG_TITLE }, text: { 'pt-BR': LONG } }]);
  assert.deepEqual(help.pages.products, [{ stepId: 'why', title: { 'pt-BR': 'Register a product' }, text: { 'pt-BR': 'A product comes first.' } }]);
  assert.deepEqual(help.pages.about, [{ stepId: 'why', title: { 'pt-BR': 'About the sample' }, text: { 'pt-BR': 'What the module is for.\nAnd for whom.' } }]);
  assert.equal(app.receipt().cost, 0);
  assert.equal(typeof app.receipt().dataHashWithoutLanguages, 'string');
  assert.match(said(await app.before()), /Help reused/u);
  // a second language with no translation on file: the model is called
  app.setLanguages(['pt-BR', 'en']);
  assert.equal((await app.before())[0].type, 'prompt_ready');
});

test('two languages: the model translates, and what it sends in the userLanguage is dropped', async (t) => {
  const app = studio(t, onboarding, ['pt-BR', 'en']);
  const [ready] = await app.before();
  assert.equal(ready.type, 'prompt_ready');
  assert.match(ready.humanPrompt!, /# Onboarding steps\nThe Title and Intent of the steps below are already the final title and text in pt-BR\./u);
  assert.match(ready.humanPrompt!, /\n- 2\. why of page orders\n- 3\. why of page products\n- 1\. why of page about$/u);
  const translation = `translated\n\n${'x'.repeat(HELP_TEXT_MAX)}`;
  const one = (name: string) => ({ why: { title: { 'pt-BR': 'rewritten', en: `${name} title` }, text: { 'pt-BR': '', en: name === 'orders' ? translation : `${name} text` } } });
  const intents = await app.after({ orders: one('orders'), products: one('products'), about: one('about') });
  assert.match(said(intents), /Wrote help\.json for 3 page/u);
  const help = app.help();
  assert.deepEqual(help.pages.orders, [{ stepId: 'why', title: { 'pt-BR': LONG_TITLE, en: 'orders title' }, text: { 'pt-BR': LONG, en: translation } }]);
  assert.deepEqual(help.pages.products[0].text, { 'pt-BR': 'A product comes first.', en: 'products text' });
  assert.deepEqual(help.pages.about[0].title, { 'pt-BR': 'About the sample', en: 'about title' });
  // removing the language reuses the file; no call
  app.setLanguages(['pt-BR']);
  assert.match(said(await app.before()), /Help reused/u);
});

test('a missing translation is repaired once, and the repair repeats the instruction', async (t) => {
  const app = studio(t, onboarding, ['pt-BR', 'en']);
  const page = { why: answered(['pt-BR', 'en']) };
  const refused = await app.after({ orders: { why: answered(['pt-BR']) }, products: page, about: page });
  assert.match(said(refused), /Repair scheduled: HELP_LANG: why on orders is missing en\./u);
  const [ready] = await app.before(refused[0].step!.prompt);
  assert.equal(ready.type, 'prompt_ready');
  assert.match(ready.humanPrompt!, /# Onboarding steps[\s\S]*# Gate\nHELP_LANG/u);
});

test('mixed with a business explain in one language: the business step keeps the model text, onboarding the L4 one', async (t) => {
  const app = studio(t, [...onboarding, business], ['pt-BR']);
  const [ready] = await app.before();
  assert.equal(ready.type, 'prompt_ready');
  assert.doesNotMatch(ready.humanPrompt!, /# Onboarding steps/u);
  const onPage = { why: answered(['pt-BR']) };
  await app.after({ orders: { check: answered(['pt-BR']), ...onPage }, products: onPage, about: onPage });
  const help = app.help();
  assert.deepEqual(help.pages.orders.map(step => [step.stepId, step.text['pt-BR']]), [['check', 'model pt-BR'], ['why', LONG]]);
});

test('without onboarding the request has no instruction and one language still calls', async (t) => {
  const app = studio(t, [business], ['pt-BR', 'en']);
  const [ready] = await app.before();
  assert.equal(ready.type, 'prompt_ready');
  assert.doesNotMatch(ready.humanPrompt!, /Onboarding/u);
});

test('an onboarding step without a description is a common step: the model writes it, under the ceiling, and is warned', async (t) => {
  const warn = t.mock.method(console, 'warn', () => { });
  const app = studio(t, [journey('gettingStartedOrder', [explain('why', 'Order', 'Title', '')]), onboarding[2]], ['pt-BR']);
  const [ready] = await app.before();
  assert.equal(ready.type, 'prompt_ready');
  assert.match(String(warn.mock.calls[0].arguments[0]), /gettingStartedOrder\/why has no title or no description/u);
  const long = answered(['pt-BR'], () => 'x'.repeat(HELP_TEXT_MAX + 1));
  assert.match(said(await app.after({ orders: { why: long }, products: { why: long } })), /Repair scheduled: HELP_TEXT_LIMIT: why on orders/u);
  const page = { why: answered(['pt-BR']) };
  await app.after({ orders: page, products: page });
  assert.equal(app.help().pages.orders[0].text['pt-BR'], 'model pt-BR');
  assert.equal(app.help().pages.products[0].text['pt-BR'], 'A product comes first.');
});

test('a userLanguage outside productLanguages: every onboarding step is a common step, and the language is warned', async (t) => {
  const warn = t.mock.method(console, 'warn', () => { });
  const app = studio(t, onboarding, ['pt-BR']);
  app.setLanguages(['en']);
  const [ready] = await app.before();
  assert.equal(ready.type, 'prompt_ready');
  assert.doesNotMatch(ready.humanPrompt!, /# Onboarding steps/u);
  assert.match(String(warn.mock.calls[0].arguments[0]), /userLanguage pt-BR is not in productLanguages/u);
  const page = { why: answered(['en']) };
  await app.after({ orders: page, products: page, about: page });
  assert.deepEqual(app.help().pages.orders[0].text, { en: 'model en' });
});

const linkedStep = (journeyId: string, over: Record<string, unknown> = {}) => ({
  journeyId, stepId: 'why', title: `${journeyId} title`, intent: `${journeyId} text`, entity: 'E', actorRef: 'A', order: 1, ...over,
});

test('the same stepId on two pages: each page keeps its own text', () => {
  const linked = [{ pageId: 'orders', steps: [linkedStep('one')] }, { pageId: 'products', steps: [linkedStep('two')] }];
  const step = (name: string) => ({ stepId: 'why', title: { en: `${name} title` }, text: { en: `${name} text` } });
  const answer = { pages: [{ pageId: 'orders', steps: [step('orders')] }, { pageId: 'products', steps: [step('products')] }] };
  assert.deepEqual(gateHelp(linked, ['en'], answer), []);
  const file = helpFileFromAnswer(linked, answer);
  assert.equal(file.pages.orders[0].text.en, 'orders text');
  assert.equal(file.pages.products[0].text.en, 'products text');
  assert.deepEqual(gateHelp(linked, ['en'], { pages: [answer.pages[0]] }), ['HELP_STEP_TEXT: why on products has no text.']);
});
