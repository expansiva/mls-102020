/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/rounds.test.ts" enhancement="_blank"/>

/**
 * No model is called. The L4 is the recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`; the plan, the
 * answers of the backend and the answers of the round are written by hand.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  applyRound,
  buildRoundRequest,
  FRONTEND_ROUND_TOOL_NAME,
  type FrontendRoundAnswer,
  type FrontendRoundFiles,
  type FrontendRoundResult,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/rounds.js';
import type { FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { loadWholeL4, wholeL4Text } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { planBroughtEntities } from '/_102035_/l2/solution/plan/check.js';
import type {
  FrontendPlanDraft,
  PlanAction,
  PlanAnswer,
  PlanOpenFile,
  PlanPageDraft,
} from '/_102035_/l2/solution/plan/types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;
const PROXY = '../../../../../../collab-workspace/collab-llm/src/helpers';

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Check = { valid: boolean; errors: string[] };
type ValidationModule = {
  validateToolCallArguments: (envelope: Record<string, unknown>, tools: mls.msg.LLMTool[]) => Check;
};
type StrictModule = { strictIncompatibilityReason: (schema: Record<string, unknown>) => string | null };

function keyOf(info: Info): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function fixtureFiles(sub = ''): string[] {
  return readdirSync(path.join(FIXTURE, sub)).flatMap(name => {
    const relative = sub ? `${sub}/${name}` : name;
    return statSync(path.join(FIXTURE, relative)).isDirectory() ? fixtureFiles(relative) : [relative];
  });
}

function installFixture(): void {
  const files: Record<string, unknown> = {};
  for (const relative of fixtureFiles().filter(name => name.endsWith('.defs.ts'))) {
    const content = readFileSync(path.join(FIXTURE, relative), 'utf8');
    const full = `${MODULE}/${relative}`;
    const slash = full.lastIndexOf('/');
    const info = { project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: full.slice(slash + 1, -'.defs.ts'.length), extension: '.defs.ts' };
    files[keyOf(info)] = { ...info, status: 'changed', versionRef: '1', getValueInfo: async () => ({ content }), getContent: async () => content };
  }
  (globalThis as unknown as Record<string, unknown>).mls = { actualProject: PROJECT, stor: { files, getKeyToFile: keyOf } };
}

const readJsonFile = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(path.join(HERE, name), 'utf8')) as Record<string, unknown>;

const FILES: FrontendRoundFiles = {
  systemPrompt: readFileSync(path.join(HERE, 'rounds.md'), 'utf8'),
  frontendSchema: readJsonFile('frontend.schema.json'),
  roundsSchema: readJsonFile('rounds.schema.json'),
};

const act = (change: Partial<PlanAction> & Pick<PlanAction, 'actionId' | 'kind' | 'steps' | 'from'>): PlanAction => ({
  informs: [],
  ...change,
});

const listFuelLogs = act({ actionId: 'listFuelLogs', kind: 'see', steps: ['consultarMeusAbastecimentos.listarAbastecimentos'], from: ['Abastecimento.locate.byColumn'] });
const listVehicles = act({ actionId: 'listVehicles', kind: 'see', steps: ['registrarAbastecimento.localizarVeiculo'], from: ['Veiculo.locate.byColumn'] });
const registerFuelLog = act({
  actionId: 'registerFuelLog',
  kind: 'do',
  steps: ['registrarAbastecimento.conferirVeiculo'],
  from: ['Abastecimento.create'],
  informs: [{ field: 'Abastecimento.details.litros', required: true }],
});

const fuelLogs: PlanPageDraft = {
  pageId: 'fuelLogs',
  label: 'Abastecimentos',
  icon: 'fuel',
  explain: { short: 'Os abastecimentos.', more: 'O motorista confere e lança abastecimentos.' },
  actors: ['motorista'],
  shows: [
    { entity: 'Abastecimento', fields: ['Abastecimento.data', 'Abastecimento.details.valor'] },
    { entity: 'Veiculo', fields: ['Veiculo.placa'] },
  ],
  does: [listFuelLogs, listVehicles, registerFuelLog],
};

const orders: PlanPageDraft = {
  pageId: 'orders',
  label: 'Ordens',
  icon: 'wrench',
  explain: { short: 'As ordens.', more: 'O gestor conclui as ordens.' },
  actors: ['gestor'],
  shows: [{ entity: 'OrdemManutencao', fields: ['OrdemManutencao.id'] }],
  does: [
    act({ actionId: 'listOrders', kind: 'see', steps: ['concluirOrdem.localizarOrdem'], from: ['OrdemManutencao.locate.byColumn'] }),
    act({ actionId: 'concludeOrder', kind: 'do', steps: ['concluirOrdem.registrarConclusao'], from: ['OrdemManutencao.concluir'] }),
  ],
};

const plan: FrontendPlanDraft = {
  pages: [fuelLogs, orders],
  withoutScreen: [{ from: 'Abastecimento.delete', why: 'Quem remove é o gestor.' }],
};

const answerBase = { basis: [], does: 'x', refuses: [], reads: [], writes: [] };

const cannotRegister: PlanAnswer = {
  ...answerBase,
  answerId: 'web.fuelLogs.registerFuelLog',
  kind: 'do',
  answer: 'cannot',
  missing: { what: 'Os litros', where: 'l4', nearest: 'Abastecimento.create', whyNot: 'O L4 não diz onde guardar.' },
};

const concludeCan: PlanAnswer = { ...answerBase, answerId: 'web.orders.concludeOrder', kind: 'do', answer: 'can' };
const concludeCannot: PlanAnswer = {
  ...answerBase,
  answerId: 'web.orders.concludeOrder',
  kind: 'do',
  answer: 'cannot',
  missing: { what: 'O custo', where: 'l4', nearest: 'OrdemManutencao.concluir', whyNot: 'Falta o custo.' },
};

const offer = {
  answerId: 'web.fuelLogs.listFuelLogs',
  text: 'Filtro por período, com a lista em páginas.',
  basis: ['ontology.Abastecimento.capabilities.locate.byColumn'],
};

const open: PlanOpenFile = { round: 2, items: [cannotRegister], offers: [offer] };
const offersOnly: PlanOpenFile = { round: 2, items: [], offers: [offer] };

const reply = { answerId: cannotRegister.answerId, reply: 'Os litros estão em ontology.Abastecimento.' };
const nothing: FrontendRoundAnswer = { pages: [], removePages: [], withoutScreen: [], replies: [] };

/** The page as the strict tool returns it: every field, empty when there is none. */
const answered = (page: PlanPageDraft): FrontendAnswerPage => ({
  ...page,
  does: page.does.map(action => ({
    ...action,
    order: action.order ?? [],
    detail: action.detail ?? '',
    informs: action.informs.map(row => ({ ...row, what: row.what ?? '' })),
  })),
});

const ownEntity = (from: string): string[] => [from.split('.')[0]];

function applied(result: FrontendRoundResult): Extract<FrontendRoundResult, { ok: true }> {
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.issues));
  return result;
}

function codes(result: FrontendRoundResult): string[] {
  assert.equal(result.ok, false);
  return result.ok ? [] : result.issues.map(issue => issue.code);
}

function section(prompt: string, title: string): string {
  const start = prompt.indexOf(`\n# ${title}\n`);
  if (start < 0) return '';
  const end = prompt.indexOf('\n# ', start + 1);
  return prompt.slice(start, end < 0 ? undefined : end);
}

async function requestOf(openFile: PlanOpenFile) {
  installFixture();
  const l4 = await loadWholeL4(MODULE);
  return { l4, request: buildRoundRequest({ l4, frontend: 'web', plan, open: openFile }, FILES) };
}

test('a missing, empty, unknown or repeated reply is a reply issue: the plan is applied with the replies that count', () => {
  const unknown = { answerId: 'web.x.y', reply: 'a' };
  const page: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, listVehicles] };
  const cases: [FrontendRoundAnswer['replies'], string[], FrontendRoundAnswer['replies']][] = [
    [[], ['P2_ROUND_NO_REPLY'], []],
    [[{ ...reply, reply: '  ' }], ['P2_ROUND_NO_REPLY'], []],
    [[reply, unknown], ['P2_ROUND_UNKNOWN_REPLY'], [reply]],
    [[reply, { ...reply, reply: 'outra' }], ['P2_ROUND_DUPLICATE'], [reply]],
  ];
  for (const [replies, expected, kept] of cases) {
    const result = applied(applyRound(plan, { ...nothing, pages: [page], replies }, open, 'web', ownEntity));
    assert.deepEqual(result.replyIssues.map(issue => issue.code), expected);
    assert.deepEqual(result.replies, kept);
    assert.deepEqual(result.plan.pages[0], page);
  }
  assert.deepEqual(applied(applyRound(plan, { ...nothing, replies: [reply] }, open, 'web', ownEntity)).replyIssues, []);
});

test('a screen issue refuses the answer with every issue, the replies included', () => {
  const lost: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, registerFuelLog] };
  assert.deepEqual(codes(applyRound(plan, { ...nothing, pages: [lost] }, open, 'web', ownEntity)), ['P2_ROUND_NO_REPLY', 'P2_ROUND_CLOSED_ACT_REMOVED']);
});

test('a page out of the answer stays the same, and changed has only the changed and the new acts', () => {
  const before = JSON.stringify(plan);
  const changedPage: PlanPageDraft = {
    ...fuelLogs,
    does: [listFuelLogs, listVehicles, { ...registerFuelLog, detail: 'O abastecimento aparece.' }],
  };
  const extra: PlanPageDraft = { ...orders, pageId: 'plans', does: [act({ actionId: 'listPlans', kind: 'see', steps: ['acompanharPreventivasVencidas.listarVencidos'], from: ['PlanoManutencao.locate.byColumn'] })] };
  const result = applied(applyRound(plan, { ...nothing, pages: [extra, changedPage], replies: [reply] }, open, 'web', ownEntity));
  assert.deepEqual(result.changed, ['web.fuelLogs.registerFuelLog', 'web.plans.listPlans']);
  assert.deepEqual(result.plan.pages.map(page => page.pageId), ['fuelLogs', 'orders', 'plans']);
  assert.equal(JSON.stringify(result.plan.pages[1]), JSON.stringify(orders));
  assert.deepEqual(result.replies, [reply]);
  assert.equal(JSON.stringify(plan), before);
});

test('keys in another order are not a change, and a taken out act is not listed', () => {
  const { from, ...rest } = listFuelLogs;
  const page: PlanPageDraft = { ...fuelLogs, does: [{ ...rest, from }, listVehicles] };
  const row = { from: 'Abastecimento.create', why: 'O L4 não diz onde guardar os litros.' };
  const result = applied(applyRound(plan, { ...nothing, pages: [page], withoutScreen: [row], replies: [reply] }, open, 'web', ownEntity));
  assert.deepEqual(result.changed, []);
  assert.deepEqual(result.plan.withoutScreen, [...plan.withoutScreen, row]);
});

test('only the explain of a page changing lists no act', () => {
  const explain = { short: 'Outra.', more: 'Outra explicação.' };
  const page: PlanPageDraft = { ...fuelLogs, explain };
  const result = applied(applyRound(plan, { ...nothing, pages: [page], replies: [reply] }, open, 'web', ownEntity));
  assert.deepEqual(result.changed, []);
  assert.deepEqual(result.plan.pages[0].explain, explain);
});

test('the page of a round carries explain, required', async () => {
  const { request } = await requestOf(open);
  const { $defs } = request.tool.function.parameters as unknown as { $defs: { page: { required: string[] } } };
  assert.ok($defs.page.required.includes('explain'));
});

test('only the shows of an entity changing lists the see acts of that entity, and no other', () => {
  const [logs, vehicles] = fuelLogs.shows;
  const page: PlanPageDraft = { ...fuelLogs, shows: [{ ...logs, fields: ['Abastecimento.data'] }, vehicles] };
  const result = applied(applyRound(plan, { ...nothing, pages: [page], replies: [reply] }, open, 'web', ownEntity));
  assert.deepEqual(result.changed, ['web.fuelLogs.listFuelLogs']);
});

test('the shows of an entity a read record points to changing lists that see act', async () => {
  installFixture();
  const l4 = await loadWholeL4(MODULE);
  const entitiesOf = planBroughtEntities({
    access: l4.access.content,
    rules: l4.rules.content,
    journeys: l4.journeys.map(file => file.content),
    entities: l4.entities.map(file => file.content),
    workflows: l4.workflows.content,
    integration: l4.integration.content,
  });
  const logs: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, registerFuelLog] };
  const [own, pointed] = logs.shows;
  const page: PlanPageDraft = { ...logs, shows: [own, { ...pointed, fields: ['Veiculo.modelo'] }] };
  const result = applied(applyRound({ ...plan, pages: [logs, orders] }, { ...nothing, pages: [page], replies: [reply] }, open, 'web', entitiesOf));
  assert.deepEqual(result.changed, ['web.fuelLogs.listFuelLogs']);
});

test('removing a page with a closed act goes back; with every act open it leaves', () => {
  const removal = { ...nothing, removePages: [{ pageId: 'fuelLogs', why: 'Não dá.' }], replies: [reply] };
  const refused = applyRound(plan, removal, open, 'web', ownEntity);
  assert.deepEqual(codes(refused), ['P2_ROUND_CLOSED_ACT_REMOVED']);
  assert.match(refused.ok ? '' : refused.issues[0].message, /listFuelLogs, listVehicles/u);

  const onlyOpen: FrontendPlanDraft = { ...plan, pages: [{ ...fuelLogs, does: [registerFuelLog] }, orders] };
  const result = applied(applyRound(onlyOpen, removal, open, 'web', ownEntity));
  assert.deepEqual(result.plan.pages, [orders]);
  assert.deepEqual(result.changed, []);

  const bad = { ...removal, removePages: [{ pageId: 'fuelLogs', why: ' ' }, { pageId: 'ghost', why: 'x' }], pages: [fuelLogs] };
  assert.deepEqual(codes(applyRound(onlyOpen, bad, open, 'web', ownEntity)), ['P2_ROUND_PAGE_AND_REMOVAL', 'P2_ROUND_NO_WHY', 'P2_ROUND_UNKNOWN_PAGE']);
});

test('a returned page without a closed act goes back; without an open one it passes', () => {
  const lost: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, registerFuelLog] };
  const refused = applyRound(plan, { ...nothing, pages: [lost], replies: [reply] }, open, 'web', ownEntity);
  assert.deepEqual(codes(refused), ['P2_ROUND_CLOSED_ACT_REMOVED']);
  assert.equal(
    refused.ok ? '' : refused.issues[0].message,
    "page 'fuelLogs' holds acts the backend already accepted: listVehicles. Keep the page and change only the open acts.",
  );
  const openGone: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, listVehicles] };
  applied(applyRound(plan, { ...nothing, pages: [openGone], replies: [reply] }, open, 'web', ownEntity));
  // A closed act changed with no offer stays valid: the backend answers it again.
  const rewritten: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, { ...listVehicles, detail: 'Outra.' }, registerFuelLog] };
  assert.deepEqual(applied(applyRound(plan, { ...nothing, pages: [rewritten], replies: [reply] }, open, 'web', ownEntity)).changed, ['web.fuelLogs.listVehicles']);
});

test('a withoutScreen row that an act now cites, in from or steps, leaves the plan', () => {
  const start: FrontendPlanDraft = {
    ...plan,
    withoutScreen: [
      ...plan.withoutScreen,
      { from: 'registrarAbastecimento.lancarAbastecimento', why: 'x' },
      { from: 'Veiculo.create', why: 'x' },
    ],
  };
  const page: PlanPageDraft = {
    ...fuelLogs,
    does: [listFuelLogs, listVehicles, { ...registerFuelLog, steps: ['registrarAbastecimento.lancarAbastecimento'] },
      act({ actionId: 'removeFuelLog', kind: 'do', steps: ['registrarAbastecimento.lancarAbastecimento'], from: ['Abastecimento.delete'] })],
  };
  const added = { from: 'Abastecimento.create', why: 'Contradiz a ação que fica.' };
  const result = applied(applyRound(start, { ...nothing, pages: [page], withoutScreen: [added], replies: [reply] }, open, 'web', ownEntity));
  assert.deepEqual(result.plan.withoutScreen, [{ from: 'Veiculo.create', why: 'x' }]);
});

test('the request of the second round carries the L4, the plan and only the open items as open', async () => {
  const doubt = { answerId: concludeCan.answerId, first: concludeCan, second: concludeCannot };
  const { l4, request } = await requestOf({ ...open, items: [cannotRegister, doubt] });
  assert.equal(request.systemPrompt, FILES.systemPrompt);
  assert.ok(request.humanPrompt.includes(wholeL4Text(l4)));
  assert.ok(request.humanPrompt.includes(JSON.stringify(plan)));
  const acts = section(request.humanPrompt, 'Open acts');
  assert.deepEqual(acts.split('\n').filter(line => line.startsWith('## ')), ['## web.fuelLogs.registerFuelLog', '## web.orders.concludeOrder']);
  assert.ok(acts.includes('why it is open: cannot: O L4 não diz onde guardar.'));
  assert.ok(acts.includes(`act: page fuelLogs, ${JSON.stringify(registerFuelLog)}`));
  assert.ok(acts.includes(`answer: ${JSON.stringify(cannotRegister)}`));
  assert.ok(acts.includes(`first answer: ${JSON.stringify(concludeCan)}\nsecond answer: ${JSON.stringify(concludeCannot)}`));
  for (const closed of ['listFuelLogs', 'listVehicles', 'listOrders']) assert.ok(!acts.includes(closed), closed);
});

test('an offer on a closed act is in its own section; with no offer there is no section', async () => {
  const { request } = await requestOf(open);
  assert.ok(section(request.humanPrompt, 'Offers').includes(JSON.stringify(offer)));
  assert.ok(!section(request.humanPrompt, 'Open acts').includes('listFuelLogs'));
  const without = await requestOf({ ...open, offers: [] });
  assert.ok(!without.request.humanPrompt.includes('# Offers'));
  const onlyOffers = await requestOf(offersOnly);
  assert.ok(section(onlyOffers.request.humanPrompt, 'Open acts').includes('None.'));
});

test('the request of the second round says that search and filter go in informs', async () => {
  const { request } = await requestOf(offersOnly);
  assert.ok(request.systemPrompt.includes("what the person types or chooses to search or filter becomes a row of the act's `informs`"));
  assert.ok(!request.systemPrompt.includes('informs or expects'));
});

test('a used offer lists the closed act; an ignored one needs no reply and changes nothing', () => {
  const used: PlanPageDraft = {
    ...fuelLogs,
    does: [{ ...listFuelLogs, informs: [{ field: null, what: 'O período', required: false }] }, listVehicles, registerFuelLog],
  };
  assert.deepEqual(applied(applyRound(plan, { ...nothing, pages: [used] }, offersOnly, 'web', ownEntity)).changed, ['web.fuelLogs.listFuelLogs']);

  const ignored = applied(applyRound(plan, nothing, offersOnly, 'web', ownEntity));
  assert.deepEqual(ignored.changed, []);
  assert.deepEqual(ignored.replies, []);
  assert.equal(JSON.stringify(ignored.plan), JSON.stringify(plan));
});

test('the tool reuses the page of the first round, can be strict and judges an answer', async () => {
  const { request } = await requestOf(open);
  assert.equal(request.tool.function.name, FRONTEND_ROUND_TOOL_NAME);
  const strict = await import(new URL(`${PROXY}/strictToolSchema.ts`, import.meta.url).href) as StrictModule;
  assert.equal(strict.strictIncompatibilityReason(request.tool.function.parameters as Record<string, unknown>), null);

  const proxy = await import(new URL(`${PROXY}/toolArgsValidation.ts`, import.meta.url).href) as ValidationModule;
  const check = (result: unknown): Check => proxy.validateToolCallArguments(
    { choices: [{ message: { tool_calls: [{ function: { name: FRONTEND_ROUND_TOOL_NAME, arguments: JSON.stringify({ type: 'flexible', result }) } }] } }] },
    [request.tool],
  );
  const good = { ...nothing, pages: [answered(fuelLogs)], removePages: [{ pageId: 'orders', why: 'x' }], replies: [reply], notes: [] };
  assert.deepEqual(check(good), { valid: true, errors: [] });
  assert.match(check({ ...good, pages: [{ ...answered(fuelLogs), actors: ['mecanico'] }] }).errors.join('\n'), /pages\/0\/actors\/0 must be equal to one of the allowed values/u);
  assert.match(check({ ...good, pages: [{ ...answered(fuelLogs), contract: 'x' }] }).errors.join('\n'), /additional properties/u);
  const { replies: _replies, ...noReplies } = good;
  assert.match(check(noReplies).errors.join('\n'), /required property 'replies'/u);
});
