/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/revision.test.ts" enhancement="_blank"/>

/**
 * No model is called. The L4 is the recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`, changed in memory
 * where a test needs a new one; the plan, what changed and the answers of the revision are written by hand.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  applyRevision,
  buildRevisionRequest,
  FRONTEND_REVISION_TOOL_NAME,
  revisionNewRules,
  type FrontendRevisionAnswer,
  type FrontendRevisionFiles,
  type FrontendRevisionResult,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/revision.js';
import type { FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { loadWholeL4, wholeL4Text, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { checkFrontendPlan, type L4PlanIssue } from '/_102035_/l2/solution/plan/check.js';
import { markFrontend } from '/_102035_/l2/solution/plan/marks.js';
import {
  FRONTEND_PLAN_SCHEMA_VERSION,
  type FrontendPlanDraft,
  type PlanAction,
  type PlanPageDraft,
} from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;
const PROXY = '../../../../../../collab-workspace/collab-llm/src/helpers';

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Edit = { relative: string; from: string; to: string };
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

async function l4With(edit?: Edit): Promise<WholeL4> {
  const files: Record<string, unknown> = {};
  for (const relative of fixtureFiles().filter(name => name.endsWith('.defs.ts'))) {
    let content = readFileSync(path.join(FIXTURE, relative), 'utf8');
    if (edit?.relative === relative) {
      assert.ok(content.includes(edit.from), `the fixture ${relative} changed`);
      content = content.replace(edit.from, edit.to);
    }
    const full = `${MODULE}/${relative}`;
    const slash = full.lastIndexOf('/');
    const info = { project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: full.slice(slash + 1, -'.defs.ts'.length), extension: '.defs.ts' };
    files[keyOf(info)] = { ...info, status: 'changed', versionRef: '1', getValueInfo: async () => ({ content }), getContent: async () => content };
  }
  (globalThis as unknown as Record<string, unknown>).mls = { actualProject: PROJECT, stor: { files, getKeyToFile: keyOf } };
  return loadWholeL4(MODULE);
}

const problemsOf = (plan: FrontendPlanDraft, l4: WholeL4): L4PlanIssue[] => checkFrontendPlan(plan, {
  access: l4.access.content,
  rules: l4.rules.content,
  journeys: l4.journeys.map(file => file.content),
  entities: l4.entities.map(file => file.content),
  workflows: l4.workflows.content,
  integration: l4.integration.content,
});

const readFile = (name: string): string => readFileSync(path.join(HERE, name), 'utf8');

const FILES: FrontendRevisionFiles = {
  revisePrompt: readFile('revise.md'),
  rules: readFile('rules.md'),
  frontendSchema: JSON.parse(readFile('frontend.schema.json')) as Record<string, unknown>,
  revisionSchema: JSON.parse(readFile('revision.schema.json')) as Record<string, unknown>,
};

const act = (actionId: string, kind: PlanAction['kind'], step: string, from: string): PlanAction => ({
  actionId,
  kind,
  steps: [step],
  from: [from],
  informs: [],
});

const page = (pageId: string, actor: string, entity: string, field: string, does: PlanAction[]): PlanPageDraft => ({
  pageId,
  label: pageId,
  icon: 'list',
  explain: { short: pageId, more: pageId },
  actors: [actor],
  shows: [{ entity, fields: [field] }],
  does,
});

const vehicles = page('vehicles', 'gestor', 'Veiculo', 'Veiculo.placa', [
  act('listVehicles', 'see', 'cadastrarPlanoPreventiva.localizarVeiculoPlano', 'Veiculo.locate.byColumn'),
  act('createVehicle', 'do', 'cadastrarVeiculo.criarVeiculo', 'Veiculo.create'),
]);

const registerFuelLog = act('registerFuelLog', 'do', 'registrarAbastecimento.lancarAbastecimento', 'Abastecimento.create');
const listFuelLogs = act('listFuelLogs', 'see', 'consultarMeusAbastecimentos.listarAbastecimentos', 'Abastecimento.locate.byColumn');
const fuelLogs = page('fuelLogs', 'motorista', 'Abastecimento', 'Abastecimento.data', [listFuelLogs, registerFuelLog]);

const workshops = page('workshops', 'gestor', 'Oficina', 'Oficina.details.identification.name', [
  { ...act('listWorkshops', 'see', 'cadastrarPlanoPreventiva.localizarVeiculoPlano', 'Oficina.locate.byName'),
    informs: [{ field: null, what: 'O nome da oficina', required: false }] },
  act('registerWorkshop', 'do', 'cadastrarVeiculo.criarVeiculo', 'Oficina.register.createOrAttach'),
]);

const PAGES = [vehicles, fuelLogs, workshops];
const nothing: FrontendRevisionAnswer = { pages: [], removePages: [], removeActs: [], withoutScreen: [], newRules: [] };

/** The three screens with a reason for everything else, so that the check of today's L4 finds nothing. */
async function basePlan(): Promise<{ l4: WholeL4; plan: FrontendPlanDraft }> {
  const l4 = await l4With();
  const rows = problemsOf({ pages: PAGES, withoutScreen: [] }, l4).map(issue => ({ from: issue.where, why: 'Sem tela neste plano.' }));
  const plan = { pages: PAGES, withoutScreen: rows };
  assert.deepEqual(problemsOf(plan, l4), []);
  return { l4, plan };
}

/** The page as the strict tool returns it: every field, empty when there is none. */
const answered = (draft: PlanPageDraft): FrontendAnswerPage => ({
  ...draft,
  does: draft.does.map(action => ({
    ...action,
    order: action.order ?? [],
    detail: action.detail ?? '',
    informs: action.informs.map(row => ({ ...row, what: row.what ?? '' })),
  })),
});

const ownEntity = (from: string): string[] => [from.split('.')[0]];

function applied(result: FrontendRevisionResult): Extract<FrontendRevisionResult, { ok: true }> {
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.issues));
  return result;
}

function codes(result: FrontendRevisionResult): string[] {
  assert.equal(result.ok, false);
  return result.ok ? [] : result.issues.map(issue => issue.code);
}

function section(prompt: string, title: string): string {
  const start = prompt.indexOf(`\n# ${title}\n`);
  assert.ok(start >= 0, title);
  const end = prompt.indexOf('\n# ', start + 1);
  return prompt.slice(start, end < 0 ? undefined : end);
}

const ruleChange: L4DiffItem = {
  changeId: 'c1',
  kind: 'rule',
  op: 'changed',
  entity: 'Abastecimento',
  source: 'rules.defs.ts',
  before: { ruleId: 'r', description: 'O km é opcional.' },
  after: { ruleId: 'r', description: 'O km é obrigatório.' },
};

test('the page of a revision carries explain, required', async () => {
  const { l4, plan } = await basePlan();
  const request = buildRevisionRequest(l4, plan, [ruleChange], [], FILES);
  assert.ok(request);
  const { $defs } = request.tool.function.parameters as unknown as { $defs: { page: { required: string[] } } };
  assert.ok($defs.page.required.includes('explain'));
});

test('a rule changed and one act changed: only it is in changed and the other pages are byte for byte', async () => {
  const { l4, plan } = await basePlan();
  const request = buildRevisionRequest(l4, plan, [ruleChange], problemsOf(plan, l4), FILES);
  assert.ok(request);
  assert.equal(request.systemPrompt, `${FILES.revisePrompt.trimEnd()}\n\n${FILES.rules}`);
  assert.ok(request.humanPrompt.includes(wholeL4Text(l4)));
  assert.ok(request.humanPrompt.includes(JSON.stringify(plan)));
  assert.ok(section(request.humanPrompt, 'What changed in the L4').includes(JSON.stringify(ruleChange)));
  assert.ok(section(request.humanPrompt, 'What in your plan no longer holds').includes('None.'));

  const before = JSON.stringify(plan);
  const changedPage: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs, { ...registerFuelLog, detail: 'O km fica gravado.' }] };
  const result = applied(applyRevision(plan, { ...nothing, pages: [changedPage] }, [], 'web', ownEntity));
  assert.deepEqual(result.changed, ['web.fuelLogs.registerFuelLog']);
  assert.deepEqual(result.plan.pages.map(row => row.pageId), ['vehicles', 'fuelLogs', 'workshops']);
  for (const at of [0, 2]) assert.equal(JSON.stringify(result.plan.pages[at]), JSON.stringify(plan.pages[at]));
  assert.deepEqual(result.plan.withoutScreen, plan.withoutScreen);
  assert.equal(JSON.stringify(plan), before);
});

test('a new capability enters as an act of a page that exists, and the old ids stay', async () => {
  const { plan } = await basePlan();
  const l4 = await l4With({
    relative: 'ontology/Veiculo.defs.ts',
    from: '"create": "O gestor cadastra o veículo',
    to: '"comment": "O gestor anota o que viu no veículo.",\n    "create": "O gestor cadastra o veículo',
  });
  const problems = problemsOf(plan, l4);
  assert.deepEqual(problems.map(issue => [issue.code, issue.where]), [['L4PLAN_NO_PLACE', 'Veiculo.comment']]);
  const added: L4DiffItem = { changeId: 'c2', kind: 'entity', op: 'changed', entity: 'Veiculo', source: 'ontology/Veiculo.defs.ts' };
  const request = buildRevisionRequest(l4, plan, [added], problems, FILES);
  assert.ok(request && section(request.humanPrompt, 'What in your plan no longer holds').includes('Veiculo.comment'));

  const withComment: PlanPageDraft = { ...vehicles, does: [...vehicles.does, act('commentVehicle', 'do', 'cadastrarVeiculo.atribuirMotorista', 'Veiculo.comment')] };
  const result = applied(applyRevision(plan, { ...nothing, pages: [withComment] }, problems, 'web', ownEntity));
  assert.deepEqual(result.changed, ['web.vehicles.commentVehicle']);
  assert.deepEqual(
    result.plan.pages.flatMap(row => row.does.map(action => `${row.pageId}.${action.actionId}`)),
    ['vehicles.listVehicles', 'vehicles.createVehicle', 'vehicles.commentVehicle', 'fuelLogs.listFuelLogs',
      'fuelLogs.registerFuelLog', 'workshops.listWorkshops', 'workshops.registerWorkshop'],
  );
  assert.deepEqual(problemsOf(result.plan, l4), []);
});

test('an entity taken out of the L4: the request says what no longer holds, the page leaves and so do its rows', async () => {
  const { plan } = await basePlan();
  const l4 = await l4With({
    relative: 'ontology/index.defs.ts',
    from: '{\n      "entityId": "Oficina",\n      "kind": "role",\n      "subtype": "Company"\n    },\n    ',
    to: '',
  });
  const problems = problemsOf(plan, l4);
  const dead = plan.withoutScreen.filter(row => row.from.startsWith('Oficina.'));
  assert.ok(dead.length, 'the plan has a withoutScreen row of the entity');
  const removedEntity: L4DiffItem = { changeId: 'c3', kind: 'entity', op: 'removed', entity: 'Oficina', source: 'ontology/Oficina.defs.ts' };
  const request = buildRevisionRequest(l4, plan, [removedEntity], problems, FILES);
  assert.ok(request);
  const broken = section(request.humanPrompt, 'What in your plan no longer holds');
  assert.ok(broken.includes("entity 'Oficina', which the L4 does not have"));
  assert.ok(broken.includes("from 'Oficina.locate.byName' is not a capability"));
  assert.ok(broken.includes(`withoutScreen[${dead[0].from}]`));

  const removePages = [{ pageId: 'workshops', why: 'A oficina saiu do L4.' }];
  // A new reason for a dead address leaves too.
  const result = applied(applyRevision(plan, { ...nothing, removePages, withoutScreen: [{ from: dead[0].from, why: 'x' }] }, problems, 'web', ownEntity));
  assert.deepEqual(result.plan.pages, [vehicles, fuelLogs]);
  assert.deepEqual(result.plan.withoutScreen, plan.withoutScreen.filter(row => !row.from.startsWith('Oficina.')));
  assert.deepEqual(result.changed, []);
  assert.deepEqual(problemsOf(result.plan, l4), []);

  assert.deepEqual(codes(applyRevision(plan, { ...nothing, removePages: [{ pageId: 'workshops', why: ' ' }] }, problems, 'web', ownEntity)), ['P2_ROUND_NO_WHY']);
});

test('over ready screens, one the revision takes out is marked remove with the reason of removePages', async () => {
  const { plan } = await basePlan();
  const why = 'A oficina saiu do L4.';
  const result = applied(applyRevision(plan, { ...nothing, removePages: [{ pageId: 'workshops', why }] }, [], 'web', ownEntity));
  const ready = {
    schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, frontend: 'web',
    pages: plan.pages.map(row => ({ ...row, contract: `l2/${MODULE}/web/contracts/${row.pageId}.defs.ts` })),
    withoutScreen: plan.withoutScreen,
  };
  assert.deepEqual(markFrontend(MODULE, 'web', result.plan, ready, { workshops: why }).pages, [{ pageId: 'workshops', mark: 'remove', why }]);
});

test('an act that disappears with no removeActs row goes back to the model', async () => {
  const { plan } = await basePlan();
  const lost: PlanPageDraft = { ...fuelLogs, does: [listFuelLogs] };
  const refused = applyRevision(plan, { ...nothing, pages: [lost] }, [], 'web', ownEntity);
  assert.deepEqual(codes(refused), ['P2_REVISION_ACT_LOST']);
  assert.match(refused.ok ? '' : refused.issues[0].message, /page 'fuelLogs' .*: registerFuelLog\./u);

  const row = { pageId: 'fuelLogs', actionId: 'registerFuelLog', why: 'O lançamento passou a vir de fora.' };
  const result = applied(applyRevision(plan, { ...nothing, pages: [lost], removeActs: [row] }, [], 'web', ownEntity));
  assert.deepEqual(result.plan.pages, [vehicles, lost, workshops]);
  assert.deepEqual(result.changed, []);

  const bad = (removeActs: FrontendRevisionAnswer['removeActs'], pages: PlanPageDraft[] = [lost]): string[] =>
    codes(applyRevision(plan, { ...nothing, pages, removeActs }, [], 'web', ownEntity));
  assert.deepEqual(bad([{ ...row, why: ' ' }]), ['P2_ROUND_NO_WHY']);
  assert.deepEqual(bad([row, { ...row, actionId: 'ghost' }]), ['P2_REVISION_UNKNOWN_ACT']);
  assert.deepEqual(bad([row, row]), ['P2_ROUND_DUPLICATE']);
  assert.deepEqual(bad([row], [fuelLogs]), ['P2_REVISION_ACT_STILL_THERE']);
  assert.deepEqual(bad([row], []), ['P2_REVISION_ACT_STILL_THERE']);
});

test('an empty list of changes and a plan with no error: there is no request, and the plan is the same', async () => {
  const { l4, plan } = await basePlan();
  assert.equal(buildRevisionRequest(l4, plan, [], problemsOf(plan, l4), FILES), null);
  assert.equal(JSON.stringify(applied(applyRevision(plan, nothing, [], 'web', ownEntity)).plan), JSON.stringify(plan));

  // What has no place is a warning an accepted plan may carry: alone it asks for nothing.
  const unplaced = { ...plan, withoutScreen: [] };
  const warnings = problemsOf(unplaced, l4);
  assert.ok(warnings.length);
  assert.equal(buildRevisionRequest(l4, unplaced, [], warnings, FILES), null);

  const wrong = { ...plan, pages: [{ ...vehicles, actors: ['mecanico'] }, fuelLogs, workshops] };
  assert.ok(buildRevisionRequest(l4, wrong, [], problemsOf(wrong, l4), FILES));
});

test('the tool reuses the page of the first round, can be strict and judges an answer', async () => {
  const { l4, plan } = await basePlan();
  const request = buildRevisionRequest(l4, plan, [ruleChange], [], FILES);
  assert.ok(request);
  assert.equal(request.tool.function.name, FRONTEND_REVISION_TOOL_NAME);
  const strict = await import(new URL(`${PROXY}/strictToolSchema.ts`, import.meta.url).href) as StrictModule;
  assert.equal(strict.strictIncompatibilityReason(request.tool.function.parameters as Record<string, unknown>), null);

  const proxy = await import(new URL(`${PROXY}/toolArgsValidation.ts`, import.meta.url).href) as ValidationModule;
  const check = (result: unknown): Check => proxy.validateToolCallArguments(
    { choices: [{ message: { tool_calls: [{ function: { name: FRONTEND_REVISION_TOOL_NAME, arguments: JSON.stringify({ type: 'flexible', result }) } }] } }] },
    [request.tool],
  );
  const row = { pageId: 'fuelLogs', actionId: 'registerFuelLog', why: 'x' };
  const good = { pages: [answered(fuelLogs)], removePages: [{ pageId: 'workshops', why: 'x' }], removeActs: [row], withoutScreen: [], newRules: [], notes: [] };
  assert.deepEqual(check(good), { valid: true, errors: [] });
  assert.match(check({ ...good, pages: [{ ...answered(fuelLogs), actors: ['mecanico'] }] }).errors.join('\n'), /pages\/0\/actors\/0 must be equal to one of the allowed values/u);
  assert.match(check({ ...good, removeActs: [{ pageId: 'fuelLogs', actionId: 'x' }] }).errors.join('\n'), /required property 'why'/u);
  const { removeActs: _removeActs, ...noRemoveActs } = good;
  assert.match(check(noRemoveActs).errors.join('\n'), /required property 'removeActs'/u);
  const { newRules: _newRules, ...noNewRules } = good;
  assert.match(check(noNewRules).errors.join('\n'), /required property 'newRules'/u);
});

const addedRule = (ruleId: string): L4DiffItem => ({
  changeId: `rule:${ruleId}`, kind: 'rule', op: 'added', entity: '', source: 'rules.defs.ts',
});

test('a new rule with two acts keeps the row and both answer ids', async () => {
  const { plan } = await basePlan();
  const whyList = 'A busca não traz o lançamento sem km.';
  const whySave = 'O lançamento grava o km.';
  const got = revisionNewRules([addedRule('km')], [{
    ruleId: 'km',
    acts: [
      { pageId: 'fuelLogs', actionId: 'listFuelLogs', why: whyList },
      { pageId: 'fuelLogs', actionId: 'registerFuelLog', why: whySave },
    ],
  }], plan, 'web');
  assert.deepEqual(got.dropped, []);
  assert.deepEqual(got.newRules, [{
    ruleId: 'km',
    reaches: [
      { answerId: 'web.fuelLogs.listFuelLogs', why: whyList },
      { answerId: 'web.fuelLogs.registerFuelLog', why: whySave },
    ],
  }]);
  assert.deepEqual(got.reachIds, ['web.fuelLogs.listFuelLogs', 'web.fuelLogs.registerFuelLog']);
});

test('an unknown act, a rule that is not new and a forgotten new rule are warnings and add no row', async () => {
  const { plan } = await basePlan();
  const got = revisionNewRules(
    [addedRule('km'), addedRule('toll'), ruleChange],
    [
      { ruleId: 'r', acts: [{ pageId: 'fuelLogs', actionId: 'registerFuelLog', why: 'já estava' }] },
      { ruleId: 'km', acts: [{ pageId: 'fuelLogs', actionId: 'ghost', why: 'não há' }] },
    ],
    plan,
    'web',
  );
  assert.deepEqual(got.newRules, []);
  assert.deepEqual(got.reachIds, []);
  assert.deepEqual(got.dropped.map(row => [row.code, row.where, row.message.includes('toll')]), [
    ['P2_REVISION_NEW_RULE', 'newRules[0]', false],
    ['P2_REVISION_NEW_RULE', 'newRules[1].acts[fuelLogs.ghost]', false],
    ['P2_REVISION_NEW_RULE', 'newRules', true],
  ]);
});

test('an empty acts list stays as reaches empty, and a version with no new rule omits the key', async () => {
  const { plan } = await basePlan();
  const empty = revisionNewRules([addedRule('km')], [{ ruleId: 'km', acts: [] }], plan, 'web');
  assert.deepEqual(empty.newRules, [{ ruleId: 'km', reaches: [] }]);
  assert.deepEqual(empty.dropped, []);

  const none = revisionNewRules([ruleChange], [], plan, 'web');
  assert.equal(none.newRules, undefined);
  assert.deepEqual(none.dropped, []);
});
