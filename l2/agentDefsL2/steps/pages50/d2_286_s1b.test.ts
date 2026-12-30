/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_286_s1b.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { lintToolSchema } from '/_102025_/l2/toolSchemaLint.js';
import { parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { afterPromptStep, beforePromptStep, reusableD2Page, type D2PagesReusePort } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import type { D2MoleculeGroup } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';
import { approveD2PagesUnit, type D2PagesContext, type D2PagesReceipt, type D2PagesResponse, type D2PagesWriter } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

// d2_286 s1b: the origins stage of the pages50 worker. An invented module (Order, Owner) stands for the cases: nothing here is read
// from a real module, except the controleEstoque fixture that proves a page without an uncovered field is left exactly as it was.

const categories = (JSON.parse(readFileSync(new URL('../../../../l4/collabux/templates/categoryList.json', import.meta.url), 'utf8')) as { categories: D2PagesContext['template']['categories'] }).categories;
const template: D2PagesContext['template'] = { categories, catalog: JSON.stringify({ categories }), catalogHash: 'sha256:catalog', templatePaths: new Set(['templates/inventoryControl/page21.md']),
  select: async category => ({ experience: 'splitViewOperations', reason: 'Derived from page21.', reference: `_102020_/l4/collabux/templates/${category}/page21.md`, content: 'orientation', hash: 'sha256:template' }) };

const group = (groupId: string, tags: string[]): D2MoleculeGroup => ({ groupId, purpose: `Purpose of ${groupId}`, indexReference: `/${groupId}/index`, usageReference: `/${groupId}/usage`, tags,
  scenarios: [{ scenario: 'a scenario', recommended: tags.slice(0, 1) }], indexSource: '', indexText: 'index', usageSource: '', usageText: 'usage' });
const catalog = [group('groupa', ['groupa--ml-a']), group('groupb', ['groupb--ml-pick', 'groupb--ml-other'])];

const field = (extra: Record<string, unknown> = {}) => ({ type: 'record', required: true, to: ['Owner'], description: 'The owner the order belongs to.', ...extra });
const entities = (ownerField: Record<string, unknown> = field()) => ({
  Order: {
    schemaVersion: '2026-09-17-ns5-ontology-v3.1', entityId: 'Order',
    relationships: { owner: { to: 'Owner', via: 'Order.ownerId', required: true } },
    record: { fields: {
      id: { type: 'string', required: true, derived: true },
      title: { type: 'string', required: true, description: 'What the order is for.' },
      ownerId: ownerField,
      status: { type: 'enum', required: true, values: [{ value: 'open' }, { value: 'closed' }] },
    } },
    lifecycleStates: [{ state: 'open' }, { state: 'closed' }],
  },
  Owner: { schemaVersion: '2026-09-17-ns5-ontology-v3.1', entityId: 'Owner', displayField: 'name', record: { fields: { id: { type: 'string', required: true, derived: true }, name: { type: 'string', required: true } } } },
}) as unknown as D2PagesContext['artifacts']['entities'];

const identity = { project: 102047, module: 'orderDesk' };
const organisms = [{ kind: 'list', text: 'Owners.' }, { kind: 'form', text: 'New order.' }];

function orderContext(args: { selectedGroups?: Record<string, string[]>; groupAssessments?: D2PagesContext['groupAssessments'] } = {}, ownerField?: Record<string, unknown>, pageReadEntities: string[] = ['Owner']): D2PagesContext {
  const selectedGroups = args.selectedGroups ?? { organism1: [], organism2: ['groupa'] };
  const ids = new Set(Object.values(selectedGroups).flat());
  const writes = [{ entity: 'Order', operation: 'create', transitionRef: '', from: [] }];
  // The needs of the page in the L4 (`context.page.reads`): the entities it may read.
  const reads = pageReadEntities.map(entity => ({ entity }));
  const page = { pageId: 'orders', label: 'Orders', actors: ['clerk'], authorityRefs: [], ancestors: [], journeyRefs: [], organisms, reads, writes,
    endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const };
  const menu = { tree: [{ id: 'orders', kind: 'page', organisms }], authorities: { clerk: ['orders'] } };
  const needs = { pages: [{ pageId: 'orders', actors: ['clerk'], reads, writes }] };
  const access = { grants: [{ grantId: 'clerkGrant', actorRef: 'clerk', entityRefs: ['Order', 'Owner'], disclosure: { mode: 'fullRecord' } }] };
  return { identity, snapshot: { snapshotHash: 'sha256:fixture', selection: { writePageIds: ['orders'], pages: [page] } } as unknown as D2PagesContext['snapshot'],
    artifacts: { menu, needs, entities: entities(ownerField), access, journeys: {}, module: {} } as unknown as D2PagesContext['artifacts'], page, template,
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: catalog.map(item => ({ groupId: item.groupId, purpose: item.purpose, indexReference: item.indexReference, count: item.tags.length })), sourceHash: 'sha256:inventory' },
    selectedGroups, groupAssessments: args.groupAssessments ?? [{ organismId: 'organism1', groups: [] }, { organismId: 'organism2', groups: [{ groupId: 'groupa', relevant: true }] }],
    groups: catalog.filter(item => ids.has(item.groupId)), moleculeHashes: {}, skill: 'skill', prompt: 'prompt' };
}

/** The decision of the model: the form edits the title and nothing else; the owner is left out. */
function orderDecision(readsOwner = true): D2PagesResponse {
  const definition = { template: { category: 'inventoryControl' }, intent: 'Take orders.', sections: [{ id: 'main', priority: 'main', purpose: 'Take orders.', organisms: ['ownerList', 'orderForm'] }],
    organisms: { ownerList: { kind: 'list', text: 'Owners.', intents: [] }, orderForm: { kind: 'form', text: 'New order.', intents: [{ id: 'createOrder', kind: 'submit', to: '' }] } },
    molecules: { orderForm: [{ role: 'title', preferred: 'groupa--ml-a' }] } };
  const draft = { organisms: { ownerList: { reads: readsOwner ? ['Owner.name'] : [], edits: [], selects: '', submits: [] },
    orderForm: { reads: ['Order.title'], edits: ['Order.title'], selects: '', submits: [{ intentId: 'createOrder', write: 'Order.create' }] } } };
  return { desktop: { definition, needs: draft }, mobile: { definition: structuredClone(definition), needs: structuredClone(draft) }, categoryReason: 'Orders.' };
}

type Args = Record<string, unknown>;
const key = (info: { folder: string; shortName: string; extension: string }) => `${info.folder}/${info.shortName}${info.extension}`;

function harness(options: { receipt?: () => D2PagesReceipt | null; build?: (args: Args) => D2PagesContext } = {}) {
  const writes = new Map<string, unknown>();
  const raws = new Map<string, unknown>();
  const writer: D2PagesWriter = { writeSource: async (info, source) => { writes.set(key(info), source); }, writeJson: async (info, value) => { writes.set(key(info), value); } };
  const build = options.build ?? ((args: Args) => orderContext(args as Parameters<typeof orderContext>[0]));
  const ports = { writer, llmWriter: { writeJson: async (info: Parameters<typeof key>[0], value: unknown) => { raws.set(key(info), value); } }, approved: async () => null, reusable: async () => false, refusal: async () => null,
    origins: { catalog: async () => catalog, receipt: async () => options.receipt?.() ?? null } };
  const execution = { message: { orderAt: 'message-1', threadId: 'thread-1' }, task: { PK: 'task-1' }, isTest: true } as mls.msg.ExecutionContext;
  const agent = { agentName: 'agentDefsL2PagesPage' } as Parameters<typeof beforePromptStep>[0];
  const parent = { type: 'agent', stepId: 1, interaction: null, stepTitle: 'parent', status: 'waiting_human_input', nextSteps: [], agentName: 'agentDefsL2PagesPage', prompt: '', rags: [], planning: { planId: 'parent', dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' } } as mls.msg.AIAgentStep;
  const stepOf = (args: Args, answer?: unknown): mls.msg.AIAgentStep => ({ ...parent, stepId: 2, prompt: JSON.stringify(args), interaction: answer === undefined ? null : { payload: [{ arguments: answer }] } } as unknown as mls.msg.AIAgentStep);
  return {
    writes, raws, ports,
    after: (args: Args, answer: unknown) => afterPromptStep(agent, execution, parent, stepOf(args, answer), 1, async loaded => build(loaded as unknown as Args), ports as never),
    before: (args: Args) => beforePromptStep(agent, execution, parent, stepOf(args), 1, { reusable: async () => false, refusal: async () => null, context: async loaded => build(loaded as unknown as Args), approved: ports.approved, origins: ports.origins }),
  };
}
const decisionArgs = { ...identity, pageId: 'orders', stage: 'decision', attempt: 1, selectedGroups: { organism1: [], organism2: ['groupa'] },
  groupAssessments: [{ organismId: 'organism1', groups: [] }, { organismId: 'organism2', groups: [{ groupId: 'groupa', relevant: true }] }] };

const added = (intents: mls.msg.AgentIntent[]): Args | undefined => {
  const step = (intents.find(item => item.type === 'add-step') as { step?: { prompt?: string } } | undefined)?.step;
  return step?.prompt ? JSON.parse(step.prompt) as Args : undefined;
};
const status = (intents: mls.msg.AgentIntent[]): string => JSON.stringify(intents.filter(item => item.type !== 'add-step'));
const ownerAnswer = (extra: Record<string, unknown>) => ({ answers: [{ field: 'Order.ownerId', origin: 'form', reason: 'The clerk picks the owner.', groupId: 'groupb', tag: 'groupb--ml-pick', ...extra }] });
const receiptOf = (writes: Map<string, unknown>): D2PagesReceipt => writes.get('orderDesk/pipeline/agentDefsL2/pages50/orders.json') as D2PagesReceipt;
const neededOf = (writes: Map<string, unknown>, device: 'Desktop' | 'Mobile') => writes.get(`orderDesk/pipeline/agentDefsL2/page11Needs/orders${device}.json`) as { organisms: Record<string, { reads: string[]; edits: string[] }> };

/** The origins stage, driven the way the host does: the decision, then the question, then the answer. */
async function throughOrigins(h: ReturnType<typeof harness>, answer: unknown, decision: D2PagesResponse = orderDecision()) {
  const scheduled = await h.after(decisionArgs, decision);
  const originsArgs = added(scheduled);
  assert.ok(originsArgs, status(scheduled));
  return { scheduled, originsArgs, finished: await h.after(originsArgs, answer) };
}

void test('d2_286 s1b (i): a create form that leaves a required relation out gets it, a molecule of the chosen group and the group in the receipt', async () => {
  const h = harness();
  const scheduled = await h.after(decisionArgs, orderDecision());
  // The decision is not written yet: the origins stage is scheduled with it, once.
  assert.equal(h.writes.size, 0);
  const originsArgs = added(scheduled);
  assert.equal(originsArgs?.stage, 'origins', JSON.stringify(scheduled));
  assert.equal(originsArgs?.attempt, 1);
  assert.deepEqual((originsArgs?.decision as D2PagesResponse).desktop.needs, orderDecision().desktop.needs);

  // The question: closed, one entry per field, groups and tags from the catalog.
  const [ready] = await h.before(originsArgs!) as mls.msg.AgentIntentPromptReady[];
  assert.equal(ready.type, 'prompt_ready');
  assert.match(ready.systemPrompt ?? '', /^<!-- modelType: reasoning -->/u);
  assert.equal(ready.tools?.[0]?.function.name, 'submitD2FieldOrigins');
  const schema = ready.tools?.[0]?.function.parameters as { properties: { answers: { items: { required: string[]; properties: Record<string, { enum?: string[] }> } } } };
  assert.equal(lintToolSchema(JSON.stringify(schema)), null);
  assert.deepEqual(schema.properties.answers.items.properties.field.enum, ['Order.ownerId']);
  assert.deepEqual(schema.properties.answers.items.properties.origin.enum, ['form', 'context', 'session', 'system']);
  assert.deepEqual(schema.properties.answers.items.properties.groupId.enum, ['', 'groupa', 'groupb']);
  assert.deepEqual(schema.properties.answers.items.properties.tag.enum, ['', 'groupa--ml-a', 'groupb--ml-pick', 'groupb--ml-other']);
  const question = JSON.parse(ready.humanPrompt ?? '{}') as { questions: Array<Record<string, unknown>>; groups: Array<{ groupId: string }> };
  assert.equal(question.questions.length, 1);
  assert.equal(question.questions[0].description, 'The owner the order belongs to.');
  assert.equal(question.questions[0].command, 'Order.create');
  assert.deepEqual(question.groups.map(item => item.groupId), ['groupa', 'groupb']);

  const finished = await h.after(originsArgs!, ownerAnswer({}));
  assert.match(status(finished), /Page11 orders approved/u);
  assert.equal(h.raws.has('orderDesk/pipeline/agentDefsL2/pages50/responses/orders-origins-1.json'), true);
  const receipt = receiptOf(h.writes);
  for (const device of ['Desktop', 'Mobile'] as const) {
    const unit = neededOf(h.writes, device).organisms.orderForm;
    assert.deepEqual(unit.edits, ['Order.title', 'Order.ownerId']);
    // The relation brings the id and the displayField of its target, which the page needs read in the L4.
    assert.deepEqual(unit.reads, ['Order.title', 'Order.ownerId', 'Owner.id', 'Owner.name']);
  }
  for (const device of ['desktop', 'mobile']) {
    const definition = parseD2Page11Definition(h.writes.get(`orderDesk/web/${device}/page11/orders.defs.ts`) as string).definition;
    assert.deepEqual(definition.molecules.orderForm.map(item => item.preferred), ['groupa--ml-a', 'groupb--ml-pick']);
  }
  assert.deepEqual(receipt.moleculeGroupAssessments?.find(item => item.organismId === 'organism2')?.groups.map(item => item.groupId), ['groupa', 'groupb']);
  assert.equal(receipt.fieldOrigins?.length, 1);
  assert.equal(receipt.fieldOrigins?.[0].pageField, 'Order.ownerId');
  assert.equal(receipt.fieldOrigins?.[0].origin, 'form');
  assert.match(receipt.fieldOrigins?.[0].inputHash ?? '', /^sha256:/u);

  // The completed page is a reusable one: the group of the receipt covers the tag the form now uses.
  const port: D2PagesReusePort = { readReceipt: async () => receipt, context: async (_identity, _pageId, selectedGroups) => orderContext({ selectedGroups, groupAssessments: receipt.moleculeGroupAssessments }),
    readSource: async info => h.writes.get(key(info)) as string, readNeeds: async info => h.writes.get(key(info)) };
  assert.equal(await reusableD2Page(identity, 'orders', port), true);
});

void test('d2_286 s1b (ii): the answer session leaves the form as it is today and records the answer', async () => {
  const h = harness();
  const { finished } = await throughOrigins(h, ownerAnswer({ origin: 'session', reason: 'The signed-in actor owns the order.', groupId: '', tag: '' }));
  assert.match(status(finished), /Page11 orders approved/u);
  const before = new Map<string, unknown>();
  await approveD2PagesUnit(orderContext(), orderDecision(), receiptOf(h.writes).promptChars, 0, { writeSource: async (info, source) => { before.set(key(info), source); }, writeJson: async (info, value) => { before.set(key(info), value); } });
  for (const name of [...before.keys()].filter(item => !item.includes('/pages50/'))) {
    const left = h.writes.get(name);
    const right = before.get(name);
    if (typeof left === 'string' && typeof right === 'string') assert.equal(withoutDefsCreatedAt(left), withoutDefsCreatedAt(right), name);
    else assert.deepEqual(left, right, name);
  }
  const receipt = receiptOf(h.writes);
  assert.deepEqual(receipt.fieldOrigins?.map(item => [item.pageField, item.origin]), [['Order.ownerId', 'session']]);
  assert.equal(Object.hasOwn(receipt.fieldOrigins![0], 'groupId'), false);
  assert.deepEqual(receipt.moleculeGroupAssessments, orderContext().groupAssessments);
  const { fieldOrigins: _kept, ...rest } = receipt;
  assert.deepEqual(rest, before.get('orderDesk/pipeline/agentDefsL2/pages50/orders.json'));
});

const baselineKey = 'controleEstoque/pipeline/agentDefsL2/pages50/produtos.json';
function undatedWrites(writes: Map<string, unknown>): Record<string, unknown> {
  return Object.fromEntries([...writes].map(([name, value]) => [name, typeof value === 'string' ? withoutDefsCreatedAt(value) : value]));
}
function stockContext(): D2PagesContext {
  const fixture = <T>(name: string): T => JSON.parse(readFileSync(new URL(`../../helpers/fixtures/controleEstoque/${name}.json`, import.meta.url), 'utf8')) as T;
  const menu = fixture<{ tree: Array<{ id: string; organisms?: Array<{ kind: string; text: string }>; children?: Array<{ id: string; organisms?: Array<{ kind: string; text: string }> }> }> }>('menu');
  const needs = fixture<{ pages: Array<{ pageId: string; actors: string[]; writes: unknown[]; reads: unknown[] }> }>('needs');
  const found = menu.tree.find(item => item.id === 'produtos') ?? menu.tree.flatMap(item => item.children ?? []).find(item => item.id === 'produtos');
  const need = needs.pages.find(item => item.pageId === 'produtos');
  assert.ok(found?.organisms && need);
  const page = { pageId: 'produtos', label: 'produtos', actors: need.actors, authorityRefs: [], ancestors: [], journeyRefs: [], organisms: found.organisms, reads: need.reads, writes: need.writes,
    endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const };
  return { identity: { project: 102047, module: 'controleEstoque' }, snapshot: { snapshotHash: 'sha256:fixture', selection: { writePageIds: ['produtos'], pages: [page] } } as unknown as D2PagesContext['snapshot'],
    artifacts: { menu, needs, entities: {}, access: { grants: [] }, journeys: {}, module: {} } as unknown as D2PagesContext['artifacts'], page,
    template: { ...template, templatePaths: new Set(['templates/inventoryControl/page21.md', 'templates/financialTransactions/page21.md']) },
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:inventory' },
    selectedGroups: Object.fromEntries(found.organisms.map((_, index) => [`organism${index + 1}`, []])), groupAssessments: found.organisms.map((_, index) => ({ organismId: `organism${index + 1}`, groups: [] })),
    groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt' };
}
function stockDecision(): D2PagesResponse {
  const organisms = {
    resumo: { kind: 'summary', text: 'Saldos atuais.', intents: [] }, alertas: { kind: 'highlights', text: 'Abaixo do mínimo.', intents: [] },
    lista: { kind: 'list', text: 'Produtos.', intents: [] }, detalhe: { kind: 'detail', text: 'Produto selecionado.', intents: [{ id: 'registrarMovimentacao', kind: 'navigate', to: 'movimentacoes' }] },
    formProduto: { kind: 'form', text: 'Novo produto.', intents: [] }, acoesCadastro: { kind: 'actions', text: 'Cadastrar.', intents: [{ id: 'cadastrarProduto', kind: 'submit', to: '' }] },
  };
  const definition = { template: { category: 'inventoryControl' }, intent: 'Acompanhar e cadastrar produtos.', sections: [{ id: 'principal', priority: 'main', purpose: 'Acompanhar estoque.', organisms: Object.keys(organisms) }], organisms, molecules: {} };
  const draft = { organisms: Object.fromEntries(Object.keys(organisms).map(id => [id, { reads: [], edits: [], selects: '', submits: id === 'acoesCadastro' ? [{ intentId: 'cadastrarProduto', write: 'Produto.create' }] : [] }])) };
  return { desktop: { definition, needs: draft }, mobile: { definition: structuredClone(definition), needs: structuredClone(draft) }, categoryReason: 'Inventory operations.' };
}

void test('d2_286 s1b (iii): a page with no uncovered field is written byte for byte as before the step, with no origins stage', async () => {
  // The baseline was written by the code of c623e584 (before d2_286) from this very decision and context.
  const baseline = JSON.parse(readFileSync(new URL('../../helpers/fixtures/d2_286/produtos_pages50_baseline.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  const h = harness({ build: () => stockContext() });
  const finished = await h.after({ ...identity, module: 'controleEstoque', pageId: 'produtos', stage: 'decision', attempt: 1, selectedGroups: stockContext().selectedGroups, groupAssessments: stockContext().groupAssessments }, stockDecision());
  assert.equal(added(finished), undefined, 'no origins stage');
  assert.match(status(finished), /Page11 produtos approved/u);
  // The worker sizes the prompt it really sent (promptChars); the baseline holds the size its generator was given. Everything else is equal.
  const sized = { ...baseline, [baselineKey]: { ...(baseline[baselineKey] as object), promptChars: (h.writes.get(baselineKey) as D2PagesReceipt).promptChars } };
  assert.deepEqual(undatedWrites(h.writes), sized);
  assert.equal(JSON.stringify(h.writes.get(baselineKey)).includes('fieldOrigins'), false);
  // approveD2PagesUnit alone, without the stage, is the same too.
  const direct = new Map<string, unknown>();
  await approveD2PagesUnit(stockContext(), stockDecision(), 1400, 0, { writeSource: async (info, source) => { direct.set(key(info), source); }, writeJson: async (info, value) => { direct.set(key(info), value); } });
  assert.deepEqual(undatedWrites(direct), baseline);
});

void test('d2_286 s1b (iv): an answer outside the closed lists is repaired once, then stops with D2_PAGES_REPAIR_LIMIT', async () => {
  const h = harness();
  const scheduled = added(await h.after(decisionArgs, orderDecision()))!;
  for (const answer of [ownerAnswer({ origin: 'banana' }), { answers: [] }, { answers: [{ ...ownerAnswer({}).answers[0], field: 'Order.title' }] }, ownerAnswer({ reason: '' }), ownerAnswer({ groupId: 'groupz' })]) {
    const repaired = await h.after(scheduled, answer);
    const repair = added(repaired);
    assert.equal(repair?.attempt, 2, JSON.stringify(answer));
    assert.equal(repair?.stage, 'origins');
    assert.match(String(repair?.diagnostic), /^D2_FIELD_ORIGIN_/u);
    const [ready] = await h.before(repair!) as mls.msg.AgentIntentPromptReady[];
    assert.match(ready.humanPrompt ?? '', /"repair":\{"diagnostic":"D2_FIELD_ORIGIN_/u);
    const stopped = await h.after(repair!, answer);
    assert.equal(added(stopped), undefined);
    assert.match(status(stopped), /D2_PAGES_REPAIR_LIMIT: D2_FIELD_ORIGIN_/u);
  }
  assert.equal(h.writes.size, 0);
});

void test('d2_286 s1b (v): a tag that is not of the chosen group is repaired, and nothing is written', async () => {
  const h = harness();
  const scheduled = added(await h.after(decisionArgs, orderDecision()))!;
  const repaired = await h.after(scheduled, ownerAnswer({ groupId: 'groupa', tag: 'groupb--ml-pick' }));
  assert.equal(added(repaired)?.attempt, 2);
  assert.match(String(added(repaired)?.diagnostic), /^D2_FIELD_ORIGIN_TAG: Order\.ownerId tag "groupb--ml-pick" is not a tag of group groupa/u);
  assert.equal(h.writes.size, 0);
  // The repair answered with a tag of the group is accepted.
  const fixed = await h.after(added(repaired)!, ownerAnswer({ groupId: 'groupa', tag: 'groupa--ml-a' }));
  assert.match(status(fixed), /Page11 orders approved/u);
  assert.equal(receiptOf(h.writes).fieldOrigins?.[0].tag, 'groupa--ml-a');
});

void test('d2_286 s1b (vi): a receipt that holds the answer for the same question is not asked again, and a changed question is', async () => {
  const first = harness();
  await throughOrigins(first, ownerAnswer({}));
  const receipt = receiptOf(first.writes);

  // Same input: the decision goes straight to the page, completed with the stored answer, and nothing is asked.
  const again = harness({ receipt: () => receipt });
  const finished = await again.after(decisionArgs, orderDecision());
  assert.equal(added(finished), undefined, 'not asked again');
  assert.match(status(finished), /Page11 orders approved/u);
  assert.deepEqual(undatedWrites(again.writes), undatedWrites(first.writes));

  // Another description of the field is another question: asked again.
  const changed = harness({ receipt: () => receipt, build: args => orderContext(args as Parameters<typeof orderContext>[0], field({ description: 'Who owns the order, said another way.' })) });
  assert.equal(added(await changed.after(decisionArgs, orderDecision()))?.stage, 'origins');

  // An answer form whose tag left the catalog is asked again as well.
  const stale = { ...receipt, fieldOrigins: receipt.fieldOrigins!.map(item => ({ ...item, tag: 'groupb--gone' })) };
  const gone = harness({ receipt: () => stale });
  assert.equal(added(await gone.after(decisionArgs, orderDecision()))?.stage, 'origins');
});

void test('d2_286 s1b (vii): a relation whose target is not in the needs of the page stops the page with the cause and is not repaired', async () => {
  const h = harness({ build: args => orderContext(args as Parameters<typeof orderContext>[0], undefined, []) });
  const scheduled = added(await h.after(decisionArgs, orderDecision(false)))!;
  const stopped = await h.after(scheduled, ownerAnswer({}));
  assert.equal(added(stopped), undefined);
  assert.match(status(stopped), /D2_PAGES_REPAIR_LIMIT: D2_FIELD_ORIGIN_TARGET_NOT_READ: orders\/Order\.ownerId points to Owner/u);
  assert.equal(h.writes.size, 0);
});
