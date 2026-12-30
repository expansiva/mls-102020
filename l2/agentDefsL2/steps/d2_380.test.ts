/// <mls fileReference="_102020_/l2/agentDefsL2/steps/d2_380.test.ts" enhancement="_blank"/>

/**
 * d2_380 s1: the pages50 decision and the bff55 design ask for `notes` in the tool schema and carry the original
 * request in the question. Neither reaches a reuse key or an artifact.
 * Synthetic module, entities and fields.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { IMPROVE_NOTES_SCHEMA_PROPERTY } from '/_102020_/l2/helpers/improveNotes.js';
import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { afterPromptStep as afterPages, readPageSchema } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { buildD2PagesDecisionPrompt, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { afterPromptStep as afterBff } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { bffSchemaFor, bffUnitInputHash, buildD2BffPrompt, d2BffContextFrom, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { renderD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { lintToolSchema } from '/_102025_/l2/toolSchemaLint.js';

const REQUEST = 'a list of items; the owner registers an item';
const NOTES = [{ subject: 'item name', l4Names: ['Item'], l4Says: 'nothing', decided: 'kept the name', ifWrong: 'two names', l4ShouldSay: 'one name', importance: 'should' }];
const categories = (JSON.parse(readFileSync(new URL('../../../l4/collabux/templates/categoryList.json', import.meta.url), 'utf8')) as { categories: D2PagesContext['template']['categories'] }).categories;

const agent = { agentName: 'agent' } as Parameters<typeof afterPages>[0];
const execution = { message: { orderAt: 'message-1', threadId: 'thread-1' }, task: { PK: 'task-1' }, isTest: true } as mls.msg.ExecutionContext;
function stepOf(prompt: unknown, toolName: string, answer: unknown): mls.msg.AIAgentStep {
  return { type: 'agent', stepId: 2, stepTitle: 'step', status: 'waiting_human_input', nextSteps: [], agentName: 'agent', rags: [], prompt: JSON.stringify(prompt),
    interaction: { payload: [{ type: 'flexible', result: { toolName, arguments: answer } }] },
    planning: { planId: 'plan', dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' } } as unknown as mls.msg.AIAgentStep;
}
const nextArgs = (intents: mls.msg.AgentIntent[]): string => (intents.find(item => item.type === 'add-step') as { step?: { prompt?: string } } | undefined)?.step?.prompt ?? '';

function pagesContext(module: unknown): D2PagesContext {
  const organisms = [{ kind: 'list', text: 'Items.' }, { kind: 'actions', text: 'Register.' }];
  const writes = [{ entity: 'Item', operation: 'create' }];
  const menu = { tree: [{ id: 'items', kind: 'page', organisms }], authorities: { 'actor:owner': ['items'] } };
  const needs = { pages: [{ pageId: 'items', actors: ['owner'], reads: [], writes }] };
  const page = { pageId: 'items', label: 'items', actors: ['owner'], authorityRefs: [], ancestors: [], journeyRefs: [], organisms, reads: [], writes,
    endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const };
  return { identity: { project: 102047, module: 'mod' }, snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu, needs, entities: {}, access: { grants: [] }, journeys: {}, module } as unknown as D2PagesContext['artifacts'], page,
    template: { categories, catalog: '{}', catalogHash: 'sha256:catalog', templatePaths: new Set(['templates/inventoryControl/page21.md']),
      select: async () => ({ experience: 'splitViewOperations', reason: 'Derived.', reference: '_102020_/l4/collabux/templates/inventoryControl/page21.md', content: 'template', hash: 'sha256:template' }) },
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:inventory' },
    selectedGroups: { organism1: [], organism2: [] }, groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt' };
}

/** The decision answer in the tool form: organisms listed by id. */
function pagesAnswer(): Record<string, unknown> {
  const device = () => ({
    definition: { template: { category: 'inventoryControl' }, intent: 'Follow and register items.',
      sections: [{ id: 'main', priority: 'main', purpose: 'Items.', organisms: ['lista', 'acoes'] }],
      organisms: [{ id: 'lista', kind: 'list', text: 'Items.', intents: [] }, { id: 'acoes', kind: 'actions', text: 'Register.', intents: [{ id: 'register', kind: 'submit', to: '' }] }], molecules: [] },
    needs: { organisms: [{ id: 'lista', reads: [], edits: [], selects: '', submits: [] }, { id: 'acoes', reads: [], edits: [], selects: '', submits: [{ intentId: 'register', write: 'Item.create' }] }] },
  });
  return { desktop: device(), mobile: device(), categoryReason: 'Inventory operations.' };
}

async function runPages(answer: unknown): Promise<{ written: string; recorded: string; repair: string }> {
  const written: unknown[] = [];
  const recorded: unknown[] = [];
  const intents = await afterPages(agent, execution, stepOf({}, 'x', {}), stepOf({ project: 102047, module: 'mod', pageId: 'items', stage: 'decision', attempt: 1, selectedGroups: { organism1: [], organism2: [] } }, 'submitD2Pages', answer), 1,
    async () => pagesContext({}), {
      writer: { writeSource: async (info, source) => { written.push([info, source]); }, writeJson: async (info, value) => { written.push([info, value]); } },
      llmWriter: { writeJson: async (_info, value) => { recorded.push({ ...(value as object), receivedAt: '' }); } },
      approved: async () => null, origins: { catalog: async () => [], receipt: async () => null }, reusable: async () => false,
    });
  return { written: JSON.stringify(written), recorded: JSON.stringify(recorded), repair: nextArgs(intents) };
}

void test('d2_380: pages50 writes the same bytes with and without notes, and the record keeps them', async () => {
  const bare = await runPages(pagesAnswer());
  const noted = await runPages({ ...pagesAnswer(), notes: NOTES });
  assert.equal(JSON.parse(bare.written).length, 5);
  const undated = (packed: string) => JSON.stringify(JSON.parse(packed).map((item: unknown) => Array.isArray(item) && typeof item[1] === 'string' ? [item[0], withoutDefsCreatedAt(item[1])] : item));
  assert.equal(undated(noted.written), undated(bare.written));
  assert.match(noted.recorded, /"subject":"item name"/u);
  assert.match(noted.recorded, /"verdict":"accepted"/u);
});

/** The next step of a refused answer: the same as without notes, except that `previous` carries them. */
function assertRepairKeepsNotes(noted: string, bare: string): void {
  const expected = JSON.parse(bare) as { previous: Record<string, unknown> };
  assert.equal(Object.hasOwn(expected.previous, 'notes'), false);
  assert.deepEqual(JSON.parse(noted), { ...expected, previous: { ...expected.previous, notes: NOTES } });
}

void test('d2_380: the pages50 repair question carries the notes of the refused answer', async () => {
  const bare = await runPages({ ...pagesAnswer(), categoryReason: '' });
  const noted = await runPages({ ...pagesAnswer(), categoryReason: '', notes: NOTES });
  assert.match(bare.repair, /D2_PAGE11_CATEGORY_REASON/u);
  assertRepairKeepsNotes(noted.repair, bare.repair);
});

void test('d2_380: the pages50 question carries the request outside the page hash; a module without it has no key', async () => {
  const bare = pagesContext({});
  const asked = pagesContext({ sourcePrompt: REQUEST });
  const before = JSON.parse(buildD2PagesDecisionPrompt(bare).prompt) as Record<string, unknown>;
  const after = JSON.parse(buildD2PagesDecisionPrompt(asked).prompt) as Record<string, unknown>;
  assert.equal(Object.hasOwn(before, 'request'), false);
  assert.deepEqual(after, { ...before, request: REQUEST });
  assert.equal(await pageUnitInputHash(asked), await pageUnitInputHash(bare));
});

void test('d2_380: the pages50 question carries the rule texts that reach the page, outside the page hash', async () => {
  const withRules = (rules?: Record<string, string>): D2PagesContext => {
    const context = pagesContext({});
    const entities = { Item: { entityId: 'Item', rules: ['itemNamed'] }, Other: { entityId: 'Other', rules: ['otherOnly'] } };
    return { ...context, artifacts: { ...context.artifacts, entities, rules: rules && { schemaVersion: 'fixture', moduleName: 'mod', rules } } as unknown as D2PagesContext['artifacts'] };
  };
  const bare = withRules();
  const ruled = withRules({ itemNamed: 'An item has a name.', otherOnly: 'Of another entity.', anyScreen: 'No entity links it.' });
  const before = JSON.parse(buildD2PagesDecisionPrompt(bare).prompt) as Record<string, unknown>;
  const after = JSON.parse(buildD2PagesDecisionPrompt(ruled).prompt) as Record<string, unknown>;
  assert.equal(Object.hasOwn(before, 'rules'), false);
  assert.deepEqual(after, { ...before, rules: { anyScreen: 'No entity links it.', itemNamed: 'An item has a name.' } });
  assert.equal(await pageUnitInputHash(ruled), await pageUnitInputHash(bare));
});

function bffContext(module: unknown): D2BffContext {
  const page11 = renderD2Page11Definition({ project: 102047, module: 'mod', pageId: 'items', device: 'desktop' }, { template: { category: 'bespoke', experience: 'consultar' }, intent: 'i',
    sections: [{ id: 'main', priority: 'main', purpose: 'p', organisms: ['lista'] }], organisms: { lista: { kind: 'list', text: 't', intents: [] } }, molecules: {} });
  const parsed = d2BffContextFrom({
    pageId: 'items', page11Text: { desktop: page11, mobile: page11 }, drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
    need: { pageId: 'items', actors: [], reads: [], writes: [] }, menu: { tree: [], authorities: {} } as unknown as D2BffContext['menu'],
    module, entities: {}, access: { grants: [] }, rules: {}, journeys: {},
  });
  return { ...parsed, identity: { project: 102047, module: 'mod' }, inputHash: 'sha256:input', prompt: 'prompt', approved: null };
}

const bffAnswer = () => ({ types: [], endpoints: [], bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] } });

/** The three files the bff55 step writes, held in memory. */
async function runBff(answer: unknown, args: Record<string, unknown> = { attempt: 1 }): Promise<{ design: string; receipt: string; recorded: string; repair: string }> {
  const stor = mls.stor as unknown as Record<string, unknown>;
  const previous = { ...stor };
  const file = () => ({ status: 'changed', content: '' });
  const record = `mod/pipeline/agentDefsL2/bff55/responses/items-${String(args.attempt)}`;
  const files = { 'mod/pipeline/agentDefsL2/bff/items': file(), 'mod/pipeline/agentDefsL2/bff55/items': file(), [record]: file() };
  stor.files = files;
  stor.getKeyToFile = (info: { folder: string; shortName: string }) => `${info.folder}/${info.shortName}`;
  stor.localStor = { setContent: async (target: { content: string }, value: { content: string }) => { target.content = value.content; } };
  try {
    const intents = await afterBff(agent, execution, stepOf({}, 'x', {}), stepOf({ project: 102047, module: 'mod', pageId: 'items', ...args }, 'submitD2Bff', answer), 1, async () => bffContext({}));
    return { design: files['mod/pipeline/agentDefsL2/bff/items'].content, receipt: files['mod/pipeline/agentDefsL2/bff55/items'].content,
      recorded: files[record].content, repair: nextArgs(intents) };
  } finally {
    for (const key of Object.keys(stor)) delete stor[key];
    Object.assign(stor, previous);
  }
}

void test('d2_380: bff55 writes the same design and receipt with and without notes, and the record keeps them', async () => {
  const bare = await runBff(bffAnswer());
  const noted = await runBff({ ...bffAnswer(), notes: NOTES });
  assert.ok(bare.design && bare.receipt);
  assert.equal(noted.design, bare.design);
  assert.equal(noted.receipt, bare.receipt);
  assert.match(noted.recorded, /"subject": "item name"/u);
  assert.match(noted.recorded, /"verdict": "accepted"/u);
});

void test('d2_380: the bff55 repair question carries the notes of the refused answer', async () => {
  const refused = () => ({ ...bffAnswer(), endpoints: [{ id: 'save', kind: 'cmd', when: 'interaction', writes: '', input: [], output: [], rules: [], jsdoc: { purpose: 'p', input: 'i', processing: 'c', output: 'o' } }] });
  const bare = await runBff(refused());
  const noted = await runBff({ ...refused(), notes: NOTES });
  assert.match(bare.repair, /D2_BFF_/u);
  assertRepairKeepsNotes(noted.repair, bare.repair);
  // The record and the receipt of the repair measure the same question, the size that picks the answer on reapproval.
  const repaired = await runBff(bffAnswer(), JSON.parse(noted.repair) as Record<string, unknown>);
  assert.equal((JSON.parse(repaired.recorded) as { promptChars: number }).promptChars, (JSON.parse(repaired.receipt) as { promptChars: number }).promptChars);
});

void test('d2_380: the bff55 question carries the request outside the unit input; a module without it has no key', async () => {
  const bare = bffContext({});
  const asked = bffContext({ sourcePrompt: REQUEST });
  const before = JSON.parse(buildD2BffPrompt(bare).humanPrompt) as Record<string, unknown>;
  const after = JSON.parse(buildD2BffPrompt(asked).humanPrompt) as Record<string, unknown>;
  assert.equal(Object.hasOwn(before, 'request'), false);
  assert.deepEqual(after, { ...before, request: REQUEST });
  assert.equal(await bffUnitInputHash(asked), await bffUnitInputHash(bare));
});

void test('d2_380: both tool schemas require notes', async () => {
  const stor = mls.stor as unknown as Record<string, unknown>;
  const previous = { ...stor };
  const schemaFile = (name: string) => ({ status: 'active', getContent: async () => readFileSync(new URL(`../schemas/${name}.json`, import.meta.url), 'utf8') });
  stor.getKeyToFile = (info: { shortName: string }) => info.shortName;
  stor.files = { page11V2: schemaFile('page11V2'), page11NeedsV1: schemaFile('page11NeedsV1') };
  let pages: Record<string, unknown>;
  try { pages = await readPageSchema(); }
  finally { for (const key of Object.keys(stor)) delete stor[key]; Object.assign(stor, previous); }
  for (const schema of [pages, bffSchemaFor(bffContext({}))]) {
    const { properties, required } = schema as { properties: Record<string, unknown>; required: string[] };
    assert.equal(properties.notes, IMPROVE_NOTES_SCHEMA_PROPERTY);
    assert.equal(required.includes('notes'), true);
    assert.equal(lintToolSchema(JSON.stringify(schema)), null);
  }
});
