/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/agentP2Frontend.test.ts" enhancement="_blank"/>

/**
 * No model is called. Every step runs through the dispatch of the agent with answers written here. The L4 is the
 * recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { createAgent } from '/_102020_/l2/agentPlannerL2/agentPlannerL2.js';
import { hooksFor } from '/_102020_/l2/agentPlannerL2/helpers/p2Dispatch.js';
import { loadWholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { moduleFolder, setModuleRoot } from '/_102035_/l2/solution/fs.js';
import { checkFrontendPlan } from '/_102035_/l2/solution/plan/check.js';
import type {
  FrontendPlanDraft,
  PlanAction,
  PlanAnswer,
  PlanFrontendRound,
  PlanOpenFile,
  PlanPageDraft,
} from '/_102035_/l2/solution/plan/types.js';
import {
  BACKEND_PLAN_SCHEMA_VERSION,
  FRONTEND_PLAN_FILE,
  TOBE_FRONTEND_PLAN_FILE,
  TOBE_PLAN_SCHEMA_VERSION,
  planTableItem,
} from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;
/** The four plan files of the module: this step never writes one. */
const PLAN_FILES = [`${FRONTEND_PLAN_FILE}.json`, 'backend.json', `${TOBE_FRONTEND_PLAN_FILE}.json`, 'tobe_backend.json'] as const;
const ROUND = (n: number): string => `4:${MODULE}/pool/l2/frontend20/round-${n}.json`;
const RESPONSE = (attempt: string): string => `4:${MODULE}/pool/l2/responses/frontend20/frontend-${attempt}.json`;
/** The root of a version, as the L4 planner sends it in `candidate`. */
const VERSION = 'pipeline/changes/c1/revisions/r1/l4';
const CANDIDATE = `${MODULE}/${VERSION}`;

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Stored = Info & {
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};
/** `writes` is every content write, in order, as `<level>:<path>`. */
type Host = { files: Record<string, Stored>; writes: string[] };

function keyOf(info: Info): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function fixtureFiles(sub = ''): string[] {
  return readdirSync(path.join(FIXTURE, sub)).flatMap(name => {
    const relative = sub ? `${sub}/${name}` : name;
    return statSync(path.join(FIXTURE, relative)).isDirectory() ? fixtureFiles(relative) : [relative];
  });
}

function seed(host: Host, info: Info, content: string): Stored {
  const file: Stored = {
    ...info,
    status: 'changed',
    versionRef: '1',
    content,
    getValueInfo: async () => ({ content: file.content }),
    getContent: async () => file.content,
  };
  host.files[keyOf(info)] = file;
  return file;
}

function l4Info(relative: string): Info {
  const full = `${MODULE}/${relative}`;
  const slash = full.lastIndexOf('/');
  const name = full.slice(slash + 1);
  const at = name.endsWith('.defs.ts') ? name.length - '.defs.ts'.length : name.lastIndexOf('.');
  return { project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: name.slice(0, at), extension: name.slice(at) };
}

function installHost(): Host {
  const host: Host = { files: {}, writes: [] };
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
    stor: {
      files: host.files,
      getKeyToFile: keyOf,
      addOrUpdateFile: (info: Info & { source?: string }) => seed(host, {
        project: info.project, level: info.level, folder: info.folder, shortName: info.shortName, extension: info.extension,
      }, info.source || ''),
      localStor: {
        setContent: async (file: Stored, value: { content: string }) => {
          file.content = value.content;
          host.writes.push(`${file.level}:${file.folder}/${file.shortName}${file.extension}`);
        },
        listFolder: () => [],
      },
    },
  };
  for (const relative of fixtureFiles()) seed(host, l4Info(relative), readFileSync(path.join(FIXTURE, relative), 'utf8'));
  for (const name of ['prompt.md', 'rules.md', 'rounds.md', 'revise.md', 'frontend.schema.json', 'rounds.schema.json', 'revision.schema.json']) {
    const at = name.lastIndexOf('.');
    seed(host, {
      project: 102020, level: 2, folder: 'agentPlannerL2/steps/frontend20', shortName: name.slice(0, at), extension: name.slice(at),
    }, readFileSync(path.join(HERE, name), 'utf8'));
  }
  return host;
}

function read<T>(host: Host, relative: string): T {
  const file = host.files[keyOf(l4Info(relative))];
  assert.ok(file, `${relative} was not written`);
  return JSON.parse(file.content) as T;
}

/** Files a step wrote, in order, besides the raw answer and its verdict. Creating a file writes its content twice. */
function outputs(host: Host): string[] {
  return host.writes.filter((item, index) => !item.includes('/responses/') && !item.endsWith('/log_l2.json') && item !== host.writes[index - 1]);
}

const act = (change: Partial<PlanAction> & Pick<PlanAction, 'actionId' | 'kind' | 'from'>): PlanAction => ({
  steps: [],
  informs: [],
  ...change,
});

const vehicles: PlanPageDraft = {
  pageId: 'vehicles',
  label: 'Veículos',
  icon: 'truck',
  explain: { short: 'Os veículos da frota.', more: 'Usada no dia a dia.' },
  actors: ['gestor'],
  shows: [{ entity: 'Veiculo', fields: ['Veiculo.placa'] }],
  does: [
    act({ actionId: 'listVehicles', kind: 'see', from: ['Veiculo.locate.byColumn'], steps: ['cadastrarPlanoPreventiva.localizarVeiculoPlano'] }),
    act({ actionId: 'createVehicle', kind: 'do', from: ['Veiculo.create'], steps: ['cadastrarVeiculo.criarVeiculo'] }),
  ],
};

const fuelLogs: PlanPageDraft = {
  pageId: 'fuelLogs',
  label: 'Abastecimentos',
  icon: 'fuel',
  explain: { short: 'Os abastecimentos que o motorista lançou.', more: 'Usada no dia a dia.' },
  actors: ['motorista'],
  shows: [{ entity: 'Abastecimento', fields: ['Abastecimento.data'] }],
  does: [
    act({ actionId: 'listFuelLogs', kind: 'see', from: ['Abastecimento.locate.byColumn'], steps: ['consultarMeusAbastecimentos.listarAbastecimentos'] }),
    act({ actionId: 'registerFuelLog', kind: 'do', from: ['Abastecimento.create'], steps: ['registrarAbastecimento.lancarAbastecimento'] }),
  ],
};

/** Every place the pages leave empty gets a reason, so the check of the plan has nothing to say. */
async function complete(pages: PlanPageDraft[]): Promise<FrontendPlanDraft> {
  const l4 = await loadWholeL4(MODULE);
  const issues = checkFrontendPlan({ pages, withoutScreen: [] }, {
    access: l4.access.content,
    rules: l4.rules.content,
    journeys: l4.journeys.map(file => file.content),
    entities: l4.entities.map(file => file.content),
    workflows: l4.workflows.content,
    integration: l4.integration.content,
  });
  assert.deepEqual(issues.filter(issue => issue.code !== 'L4PLAN_NO_PLACE'), []);
  return { pages, withoutScreen: issues.map(issue => ({ from: issue.where, why: 'Fora desta versão.' })) };
}

/** A plan as the strict tool returns it: `detail`, `order` and `what` always there, empty when there is none. */
function strict(result: object): object {
  const { pages } = result as { pages?: unknown };
  if (!Array.isArray(pages)) return result;
  return {
    ...result,
    pages: (pages as PlanPageDraft[]).map(page => (!Array.isArray(page.does) ? page : {
      ...page,
      does: page.does.map(action => ({
        ...action,
        order: action.order ?? [],
        detail: action.detail ?? '',
        informs: action.informs.map(inform => ({ ...inform, what: inform.what ?? '' })),
      })),
    })),
  };
}

const flexible = (result: object): object => ({ type: 'flexible', result: typeof result === 'string' ? result : strict(result) });

const agent = createAgent();

function agentMeta(): IAgentMeta {
  return { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2', agentDescription: 'test', visibility: 'public' };
}

function agentStep(stepId: number, planId: string, prompt: string, agentName = 'agentPlannerL2'): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId, interaction: null, stepTitle: planId, status: 'waiting_human_input', nextSteps: [], agentName, prompt, rags: [],
    planning: { planId, dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  };
}

/** The task is of the L4 planner: the root and one sibling of this step are its own. */
function contextWith(step: mls.msg.AIAgentStep): { context: mls.msg.ExecutionContext; root: mls.msg.AIAgentStep } {
  const root = agentStep(1, 'root', '', 'agentPlannerL4');
  root.nextSteps = [agentStep(2, 'l4-wait', '', 'agentPlannerL4'), step];
  const context = {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: {} } },
  } as unknown as mls.msg.ExecutionContext;
  return { context, root };
}

function frontendStep(planId: string, prompt: object): mls.msg.AIAgentStep {
  return agentStep(20, planId, JSON.stringify(prompt));
}

const first = { moduleName: MODULE, l4Files: true, round: 1 };
const later = (round: number) => ({ moduleName: MODULE, l4Files: true, round, file: `l2/frontend20/open-${round}.json` });

async function ask(step: mls.msg.AIAgentStep): Promise<mls.msg.AgentIntent[]> {
  const { context, root } = contextWith(step);
  assert.ok(hooksFor(step.planning?.planId || ''), 'the dispatch knows the planId');
  return agent.beforePromptStep!(agentMeta(), context, root, step, 1);
}

async function answerWith(step: mls.msg.AIAgentStep, payload: unknown): Promise<mls.msg.AgentIntent[]> {
  const answered = { ...step, interaction: { payload: [payload] } as unknown as mls.msg.AIInteraction };
  const { context, root } = contextWith(answered);
  assert.ok(hooksFor(step.planning?.planId || ''), 'the dispatch knows the planId');
  return agent.afterPromptStep!(agentMeta(), context, root, answered, 1);
}

function statusOf(intents: mls.msg.AgentIntent[]): { status: string; trace: string; stepId: number } {
  const found = intents.filter((intent): intent is mls.msg.AgentIntentUpdateStatus => intent.type === 'update-status');
  assert.equal(found.length, 1, 'one status, of this step only');
  return { status: found[0].status, trace: found[0].traceMsg || '', stepId: found[0].stepId };
}

function promptOf(intents: mls.msg.AgentIntent[]): mls.msg.AgentIntentPromptReady {
  assert.equal(intents.length, 1, JSON.stringify(intents));
  assert.equal(intents[0].type, 'prompt_ready', JSON.stringify(intents[0]));
  return intents[0] as mls.msg.AgentIntentPromptReady;
}

function addedStep(intents: mls.msg.AgentIntent[]): mls.msg.AIAgentStep {
  const added = intents.find((intent): intent is mls.msg.AgentIntentAddStep => intent.type === 'add-step');
  assert.ok(added, JSON.stringify(intents));
  // The host numbers a new step; here it takes the number of the step it replaces.
  return { ...added.step as mls.msg.AIAgentStep, stepId: 20 };
}

/** A first round that was accepted, then the open file of the next one. */
async function afterFirstRound(host: Host): Promise<FrontendPlanDraft> {
  const plan = await complete([vehicles, fuelLogs]);
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  host.writes.length = 0;
  return plan;
}

function changesFile(host: Host, items: L4DiffItem[]): void {
  seed(host, l4Info('pool/l2/frontend20/changes-1.json'), JSON.stringify({ round: 1, items }));
}

/** `frontend_web.json` with these screens. */
function seedDefinition(host: Host, pages: PlanPageDraft[], withoutScreen: FrontendPlanDraft['withoutScreen'], root = ''): void {
  seed(host, l4Info(`${root}${FRONTEND_PLAN_FILE}.json`), JSON.stringify({
    schemaVersion: '2026-12-23-frontend-v2', moduleName: MODULE, frontend: 'web',
    pages: pages.map(page => ({ ...page, contract: `l2/${MODULE}/web/contracts/${page.pageId}.defs.ts` })),
    withoutScreen,
  }));
}

/** `tobe_frontend_web.json`: these tasks and notes. */
function seedTobe(host: Host, pageIds: string[], notes: object[] = [], root = ''): void {
  seed(host, l4Info(`${root}${TOBE_FRONTEND_PLAN_FILE}.json`), JSON.stringify({
    schemaVersion: '2026-12-23-tobe-v1', moduleName: MODULE,
    tasks: pageIds.map(pageId => ({ item: `page:${pageId}`, do: 'create', why: 'new in the plan' })),
    notes,
  }));
}

/** A definition with nothing ready: what a revision may start from. */
function seedPlanBefore(host: Host, plan: FrontendPlanDraft, notes: object[] = [], root = ''): void {
  seedDefinition(host, plan.pages, plan.withoutScreen, root);
  seedTobe(host, plan.pages.map(page => page.pageId), notes, root);
}

const roundOf = (host: Host, round: number, root = ''): PlanFrontendRound =>
  read<PlanFrontendRound>(host, `${root}pool/l2/frontend20/round-${round}.json`);

const planFiles = (host: Host): (string | undefined)[] =>
  PLAN_FILES.map(name => host.files[keyOf(l4Info(name))]?.content);

function assertNoPlanFileWritten(host: Host): void {
  assert.ok(host.writes.every(item => !PLAN_FILES.some(name => item.endsWith(`/${name}`))), host.writes.join(', '));
}

const removedOf = (host: Host, round: number): unknown =>
  read<{ removed: unknown }>(host, `pool/l2/frontend20/round-${round}.json`).removed;

function openFile(host: Host, round: number, open: Partial<PlanOpenFile>): void {
  seed(host, l4Info(`pool/l2/frontend20/open-${round}.json`), JSON.stringify({ round, items: [], offers: [], ...open }));
}

const cannot = (answerId: string): PlanAnswer => ({
  answerId, kind: 'do', basis: [], does: 'x', refuses: [], reads: [], writes: [], answer: 'cannot',
  missing: { what: 'O lugar', where: 'l4', nearest: 'none', whyNot: 'O L4 não diz onde guardar.' },
});

const nothing = { pages: [], removePages: [], withoutScreen: [], replies: [] };
const unchanged = { pages: [], removePages: [], removeActs: [], withoutScreen: [] };
const revision = { ...first, file: 'l2/frontend20/changes-1.json' };
const ruleChange: L4DiffItem = {
  changeId: 'c1', kind: 'rule', op: 'changed', entity: 'Abastecimento', source: 'rules.defs.ts',
  before: { ruleId: 'r', description: 'O km é opcional.' },
  after: { ruleId: 'r', description: 'O km é obrigatório.' },
};

test('the first round asks with the whole L4 and writes only the round file, with the plan and the notes', async () => {
  const host = installHost();
  const step = frontendStep('frontend20', first);
  const request = promptOf(await ask(step));
  const part = (name: string): string => readFileSync(path.join(HERE, name), 'utf8');
  assert.equal(request.systemPrompt, `${part('prompt.md').trimEnd()}\n\n${part('rules.md')}`);
  assert.equal(request.tools?.[0].function.name, 'submitP2Frontend');
  assert.ok(request.humanPrompt.startsWith(`## l4/${MODULE}/module.defs.ts\n`));
  assert.ok(!request.humanPrompt.includes('# Problems in your last answer'));
  assert.deepEqual(host.writes, []);

  const plan = await complete([vehicles, fuelLogs]);
  const note = { subject: 's', l4Names: [], l4Says: 'x', decided: 'y', ifWrong: 'z', l4ShouldSay: 'w', importance: 'could' };
  const raw = flexible({ ...plan, notes: [note] });
  const done = statusOf(await answerWith(step, raw));
  assert.equal(done.status, 'completed', done.trace);
  assert.equal(done.trace, `frontend20 approved: l4/${MODULE}/pool/l2/frontend20/round-1.json; 1 note(s): s`);

  assert.equal(host.writes[0], RESPONSE('1-1'), 'the raw answer is the first write');
  assert.deepEqual(outputs(host), [ROUND(1)], 'no plan file, no pipeline.json, no pool message');
  const response = read<{ raw: unknown; verdict: string }>(host, 'pool/l2/responses/frontend20/frontend-1-1.json');
  assert.deepEqual(response.raw, raw);
  assert.equal(response.verdict, 'accepted');

  assert.deepEqual(roundOf(host, 1), {
    round: 1,
    changed: ['web.vehicles.listVehicles', 'web.vehicles.createVehicle', 'web.fuelLogs.listFuelLogs', 'web.fuelLogs.registerFuelLog'],
    replies: [],
    warnings: [],
    removed: [],
    plan: { frontend: 'web', ...plan },
    notes: [note],
  });
});

test('a refused answer goes back with the messages of the check and, the third time, stops with nothing written', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const wrong: FrontendPlanDraft = {
    ...plan,
    pages: [{ ...vehicles, does: [vehicles.does[0], { ...vehicles.does[1], from: ['Veiculo.fly'] }] }, fuelLogs],
  };
  const raw = flexible({ ...wrong, notes: [{ subject: 'kept through the repair' }] });

  const one = await answerWith(frontendStep('frontend20', first), raw);
  assert.equal(statusOf(one).status, 'completed');
  const repair = addedStep(one);
  assert.equal(repair.planning?.planId, 'frontend20-repair-1');
  const prompt = JSON.parse(repair.prompt || '{}') as Record<string, unknown>;
  assert.equal(prompt.l4Files, true);
  assert.equal(prompt.round, 1);
  assert.equal(prompt.repairAttempt, 1);
  const feedback = String(prompt.gateFeedback);
  assert.match(feedback, /^- \[L4PLAN_UNKNOWN_FROM\] pages\[vehicles\]\.does\[createVehicle\]: from 'Veiculo\.fly' is not a capability or transition of the L4\. Valid from: /mu);

  const asked = promptOf(await ask(repair));
  assert.ok(asked.humanPrompt.startsWith(`## l4/${MODULE}/module.defs.ts\n`));
  assert.ok(asked.humanPrompt.includes(feedback));
  assert.ok(asked.humanPrompt.includes(`# The plan you proposed\n\n${JSON.stringify({ ...strict(wrong), notes: [{ subject: 'kept through the repair' }] })}`));
  assert.ok(asked.humanPrompt.includes('Keep your notes, except one that the correction resolves.'));

  const two = await answerWith(repair, raw);
  const second = addedStep(two);
  assert.equal(second.planning?.planId, 'frontend20-repair-2');
  const three = await answerWith(second, raw);
  assert.equal(three.length, 1);
  const stopped = statusOf(three);
  assert.equal(stopped.status, 'failed');
  assert.equal(stopped.stepId, 20);
  assert.match(stopped.trace, /^frontend20 round 1 refused:\n- \[L4PLAN_UNKNOWN_FROM\]/u);
  assert.deepEqual(outputs(host), []);
  assert.ok(host.files[keyOf(l4Info('pool/l2/responses/frontend20/frontend-1-3.json'))]);
});

test('an icon that Lucide does not have is written empty, with a warning and no repair', async () => {
  const host = installHost();
  const plan = await complete([{ ...vehicles, icon: 'Truck' }, fuelLogs]);
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.match(done.trace, /\(1 warning\(s\)\)$/u);
  assert.deepEqual(roundOf(host, 1).plan.pages.map(page => page.icon), ['', 'fuel']);
  assert.deepEqual(roundOf(host, 1).warnings, [
    { code: 'P2_FRONTEND_ICON', where: 'pages[vehicles].icon', message: 'icon dropped: vehicles Truck' },
  ]);
});

test('only "no place" left after one return is written, with the warning', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const [left, ...rest] = plan.withoutScreen;
  const raw = flexible({ pages: plan.pages, withoutScreen: rest });

  const one = await answerWith(frontendStep('frontend20', first), raw);
  const repair = addedStep(one);
  assert.deepEqual(outputs(host), []);

  const done = statusOf(await answerWith(repair, raw));
  assert.equal(done.status, 'completed', done.trace);
  assert.match(done.trace, /\(1 warning\(s\)\)$/u);
  assert.deepEqual(outputs(host), [ROUND(1)]);
  const round = roundOf(host, 1);
  assert.deepEqual(round.warnings.map(warning => [warning.code, warning.where]), [['L4PLAN_NO_PLACE', left.from]]);
});

const settings: PlanPageDraft = { ...fuelLogs, pageId: 'settings' };

test('from scratch, settings in the middle goes to the end, with nothing said about it', async () => {
  const host = installHost();
  const plan = await complete([settings, vehicles]);
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 1).plan.pages.map(page => page.pageId), ['vehicles', 'settings']);
  assert.deepEqual(roundOf(host, 1).warnings, []);
});

test('a new screen of the second round stays before settings', async () => {
  const host = installHost();
  const plan = await complete([settings]);
  statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  openFile(host, 2, {});
  const done = statusOf(await answerWith(frontendStep('frontend20-2', later(2)), flexible({ ...nothing, pages: [vehicles] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 2).plan.pages.map(page => page.pageId), ['vehicles', 'settings']);
});

test('the second round changes only the page that came back', async () => {
  const host = installHost();
  const plan = await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog')] });
  const step = frontendStep('frontend20-2', later(2));

  const request = promptOf(await ask(step));
  assert.equal(request.systemPrompt, readFileSync(path.join(HERE, 'rounds.md'), 'utf8'));
  assert.match(request.systemPrompt, /<!-- modelType: reasoning -->/u);
  assert.equal(request.tools?.[0].function.name, 'submitP2FrontendRound');
  assert.ok(request.humanPrompt.includes('## web.fuelLogs.registerFuelLog'));
  assert.ok(!request.humanPrompt.includes('"contract"'));

  const page: PlanPageDraft = { ...fuelLogs, does: [fuelLogs.does[0], { ...fuelLogs.does[1], detail: 'Aparece na lista.' }] };
  const replies = [{ answerId: 'web.fuelLogs.registerFuelLog', reply: 'Mudei o que se espera.' }];
  const done = statusOf(await answerWith(step, flexible({ ...nothing, pages: [page], replies, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.equal(host.writes[0], RESPONSE('2-1'));
  assert.deepEqual(outputs(host), [ROUND(2)]);

  assert.deepEqual(roundOf(host, 2), {
    round: 2, changed: ['web.fuelLogs.registerFuelLog'], replies, warnings: [], removed: [], notes: [],
    plan: { frontend: 'web', pages: [plan.pages[0], page], withoutScreen: plan.withoutScreen },
  });
});

test('a round with only offers and no change writes an empty changed and the same plan', async () => {
  const host = installHost();
  const plan = await afterFirstRound(host);
  openFile(host, 2, { offers: [{ answerId: 'web.fuelLogs.listFuelLogs', text: 'Filtro por período.', basis: [] }] });
  const done = statusOf(await answerWith(frontendStep('frontend20-2', later(2)), flexible(nothing)));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 2), {
    round: 2, changed: [], replies: [], warnings: [], removed: [], notes: [], plan: { frontend: 'web', ...plan },
  });
});

test('a round answer that loses a closed act goes back, with its own round and file', async () => {
  const host = installHost();
  await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog')] });
  const lost = flexible({
    ...nothing,
    pages: [{ ...fuelLogs, does: [fuelLogs.does[1]] }],
    replies: [{ answerId: 'web.fuelLogs.registerFuelLog', reply: 'x' }],
  });

  const repair = addedStep(await answerWith(frontendStep('frontend20-2', later(2)), lost));
  assert.equal(repair.planning?.planId, 'frontend20-2-repair-1');
  const prompt = JSON.parse(repair.prompt || '{}') as Record<string, unknown>;
  assert.deepEqual([prompt.round, prompt.file, prompt.l4Files], [2, 'l2/frontend20/open-2.json', true]);
  assert.match(String(prompt.gateFeedback), /P2_ROUND_CLOSED_ACT_REMOVED.*listFuelLogs/u);

  const asked = promptOf(await ask(repair));
  assert.equal(asked.tools?.[0].function.name, 'submitP2FrontendRound');
  assert.ok(asked.humanPrompt.includes('# Your last answer'));
  assert.ok(asked.humanPrompt.includes(String(prompt.gateFeedback)));

  const second = addedStep(await answerWith(repair, lost));
  assert.equal(second.planning?.planId, 'frontend20-2-repair-2');
  assert.equal(statusOf(await answerWith(second, lost)).status, 'failed');
  assertNoPlanFileWritten(host);
  assert.equal(host.files[keyOf(l4Info('pool/l2/frontend20/round-2.json'))], undefined);
});

test('a page taken out in the second round stays out in the third, and only the second says it left', async () => {
  const host = installHost();
  const plan = await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog'), cannot('web.fuelLogs.listFuelLogs')] });
  openFile(host, 3, {});
  const removal = [{ pageId: 'fuelLogs', why: 'O L4 não diz onde guardar.' }];
  // What the page covered gets a reason in the same answer, or the round would go back for "no place".
  const rows = (await complete([vehicles])).withoutScreen.filter(row => !plan.withoutScreen.some(old => old.from === row.from));

  const two = statusOf(await answerWith(frontendStep('frontend20-2', later(2)), flexible({
    ...nothing, removePages: removal, withoutScreen: rows,
    replies: ['registerFuelLog', 'listFuelLogs'].map(id => ({ answerId: `web.fuelLogs.${id}`, reply: 'Tirei.' })),
  })));
  assert.equal(two.status, 'completed', two.trace);
  assert.deepEqual(roundOf(host, 2).plan.pages.map(page => page.pageId), ['vehicles']);
  assert.deepEqual(removedOf(host, 2), [{ id: 'fuelLogs', why: removal[0].why }]);

  const three = statusOf(await answerWith(frontendStep('frontend20-3', later(3)), flexible(nothing)));
  assert.equal(three.status, 'completed', three.trace);
  assert.deepEqual(roundOf(host, 3).plan, roundOf(host, 2).plan);
  assert.deepEqual(removedOf(host, 3), [], 'each round says only what left in it');
});

test('an open act that leaves a page in a round is in removed, with the reply to it', async () => {
  const host = installHost();
  const plan = await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog')] });
  const left: PlanPageDraft = { ...fuelLogs, does: [fuelLogs.does[0]] };
  const rows = (await complete([vehicles, left])).withoutScreen.filter(row => !plan.withoutScreen.some(old => old.from === row.from));
  const reply = 'O L4 não diz onde guardar; tirei o lançamento.';
  const done = statusOf(await answerWith(frontendStep('frontend20-2', later(2)), flexible({
    ...nothing, pages: [left], withoutScreen: rows, replies: [{ answerId: 'web.fuelLogs.registerFuelLog', reply }],
  })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(removedOf(host, 2), [{ id: 'fuelLogs.registerFuelLog', why: reply }]);
});

/** The same answer three times: the first of the round and its two repairs. */
async function sameThrice(payload: unknown): Promise<{ feedback: string; last: { status: string; trace: string } }> {
  const one = addedStep(await answerWith(frontendStep('frontend20-2', later(2)), payload));
  const two = addedStep(await answerWith(one, payload));
  assert.equal(two.planning?.planId, 'frontend20-2-repair-2');
  const feedback = String((JSON.parse(one.prompt || '{}') as Record<string, unknown>).gateFeedback);
  return { feedback, last: statusOf(await answerWith(two, payload)) };
}

test('a missing reply goes back twice; the third time the round is written with the warning, and the act that left is in removed', async () => {
  const host = installHost();
  const plan = await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog')] });
  const left: PlanPageDraft = { ...fuelLogs, does: [fuelLogs.does[0]] };
  const rows = (await complete([vehicles, left])).withoutScreen.filter(row => !plan.withoutScreen.some(old => old.from === row.from));
  const unknown = { answerId: 'web.x.y', reply: 'a' };

  const { feedback, last } = await sameThrice(flexible({ ...nothing, pages: [left], withoutScreen: rows, replies: [unknown] }));
  assert.match(feedback, /P2_ROUND_UNKNOWN_REPLY[\s\S]*P2_ROUND_NO_REPLY/u);
  assert.equal(last.status, 'completed', last.trace);
  const round = roundOf(host, 2);
  assert.deepEqual(round.replies, []);
  assert.deepEqual(round.warnings.map(warning => warning.code), ['P2_ROUND_UNKNOWN_REPLY', 'P2_ROUND_NO_REPLY']);
  assert.deepEqual(removedOf(host, 2), [{ id: 'fuelLogs.registerFuelLog', why: 'left the plan in round 2 with no reply' }]);
});

test('a missing reply with a screen issue stops the third time, with nothing written', async () => {
  const host = installHost();
  await afterFirstRound(host);
  openFile(host, 2, { items: [cannot('web.fuelLogs.registerFuelLog')] });
  const { last } = await sameThrice(flexible({ ...nothing, pages: [{ ...fuelLogs, does: [fuelLogs.does[1]] }] }));
  assert.equal(last.status, 'failed');
  assert.match(last.trace, /P2_ROUND_NO_REPLY[\s\S]*P2_ROUND_CLOSED_ACT_REMOVED/u);
  assert.equal(host.files[keyOf(l4Info('pool/l2/frontend20/round-2.json'))], undefined);
});

/** A plan from scratch does not see the ready screens, so it would give them as removed. */
test('a first round with no file over ready screens is refused, before the call and after it', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  seedDefinition(host, [{ ...vehicles, pageId: 'fleet' }], []);
  for (const intents of [
    await ask(frontendStep('frontend20', first)),
    await answerWith(frontendStep('frontend20', first), flexible(plan)),
  ]) {
    assert.equal(intents.length, 1);
    assert.equal(statusOf(intents).status, 'failed');
    assert.match(statusOf(intents).trace, new RegExp(`does not plan manutencaoFrota from scratch: l4/manutencaoFrota/${FRONTEND_PLAN_FILE}\\.json has ready screens`, 'u'));
  }
  assert.deepEqual(outputs(host), []);
});

test('an answer out of the shape goes back, and a failed call is asked once more', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const marked = flexible({ ...plan, pages: [{ ...vehicles, mark: 'new' }, { ...fuelLogs, does: 'none' }] });
  const repair = addedStep(await answerWith(frontendStep('frontend20', first), marked));
  const feedback = String((JSON.parse(repair.prompt || '{}') as { gateFeedback: string }).gateFeedback);
  assert.match(feedback, /answer\.pages\[0\]: 'mark' is not a key of the answer\./u);
  assert.match(feedback, /answer\.pages\[1\]\.does: it must be array; it is string\./u);

  const failed = await answerWith(frontendStep('frontend20', first), flexible('the model timed out' as unknown as object));
  assert.equal(addedStep(failed).planning?.planId, 'frontend20-transport-1');
  assert.equal(statusOf(failed).trace, 'frontend20 transport retry 1 scheduled: the model timed out');
});

test('a missing answer is retried once, keeping what a repair carries', async () => {
  const host = installHost();
  const repair = frontendStep('frontend20-2-repair-1', {
    ...later(2), planId: 'frontend20-2', repairAttempt: 1, gateFeedback: 'x', previousAttempt: '2-1',
  });
  const retry = addedStep(await answerWith(repair, null));
  assert.equal(retry.planning?.planId, 'frontend20-2-transport-1');
  assert.deepEqual(JSON.parse(retry.prompt || '{}'), {
    planId: 'frontend20-2', moduleName: MODULE, transportAttempt: 1, l4Files: true, round: 2,
    file: 'l2/frontend20/open-2.json', repairAttempt: 1, gateFeedback: 'x', previousAttempt: '2-1',
  });
  const stopped = statusOf(await answerWith(retry, null));
  assert.equal(stopped.status, 'failed');
  assert.deepEqual(outputs(host), []);
});

test('without l4Files the step is refused; a round without its file or its open file says so', async () => {
  const host = installHost();
  for (const [planId, prompt, message] of [
    ['frontend20', { moduleName: MODULE, round: 1 }, /only runs for agentPlannerL4 \/l4files/u],
    ['frontend20', { moduleName: MODULE, l4Files: true }, /needs a round from 1 to 3/u],
    ['frontend20-2', { moduleName: MODULE, l4Files: true, round: 2 }, /needs file 'l2\/frontend20\/open-2\.json'/u],
    ['frontend20-2', later(2), /cannot read l4\/manutencaoFrota\/pool\/l2\/frontend20\/(open-2|round-1)\.json/u],
  ] as const) {
    const refused = await ask(frontendStep(planId, prompt));
    assert.equal(refused.length, 1);
    assert.equal(statusOf(refused).status, 'failed');
    assert.match(statusOf(refused).trace, message);
  }
  assert.equal(statusOf(await answerWith(frontendStep('frontend20', { moduleName: MODULE, round: 1 }), flexible({}))).status, 'failed');
  assert.ok(host.writes.every(item => item.endsWith('/log_l2.json')), host.writes.join(', '));
});

test('@@agentPlannerL2 <module> still builds the steps of the menu conversation and no frontend20', async () => {
  const host = installHost();
  seed(host, l4Info('pipeline/pipeline.json'), JSON.stringify({ moduleName: MODULE, status: 'complete', steps: {} }));
  const thread = `${MODULE}-20261222000000`;
  seed(host, l4Info(`pool/l2/20261222000000_${thread}_1.json`), JSON.stringify({
    from: 'l4', to: 'l2', thread, round: 1, mode: 'estimate', subject: 's', artifacts: ['module.defs.ts'], body: 'b',
  }));
  // `listPoolBox` walks `mls.stor.files`, which the seeds above are in.
  const context = { message: { orderAt: '', threadId: 'thread-1', content: '' }, task: undefined } as unknown as mls.msg.ExecutionContext;
  const intents = await agent.beforePromptImplicit!(agentMeta(), context, `@@agentPlannerL2 ${MODULE}`);
  const planIds = intents
    .filter((intent): intent is mls.msg.AgentIntentAddStep => intent.type === 'add-step')
    .map(intent => intent.step.planning?.planId);
  assert.deepEqual(planIds, ['entry10', 'menu20', 'needs30'], JSON.stringify(intents));
});

test('a revision with one screen changed keeps the others byte for byte and goes back on what no longer holds', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  seedPlanBefore(host, plan);
  changesFile(host, [ruleChange]);
  const step = frontendStep('frontend20', revision);

  const request = promptOf(await ask(step));
  const part = (name: string): string => readFileSync(path.join(HERE, name), 'utf8');
  assert.equal(request.systemPrompt, `${part('revise.md').trimEnd()}\n\n${part('rules.md')}`);
  assert.equal(request.tools?.[0].function.name, 'submitP2FrontendRevision');
  assert.ok(request.humanPrompt.includes(JSON.stringify(plan)), 'the plan from before, whole and without contract');
  assert.ok(!request.humanPrompt.includes('"contract"'));
  assert.ok(request.humanPrompt.includes(`# What changed in the L4\n\n${JSON.stringify(ruleChange)}`));
  assert.ok(request.humanPrompt.includes('# What in your plan no longer holds\n\nNone.'));
  assert.deepEqual(host.writes, []);

  const changedPage: PlanPageDraft = { ...fuelLogs, does: [fuelLogs.does[0], { ...fuelLogs.does[1], detail: 'O km fica gravado.' }] };
  const wrong: PlanPageDraft = { ...changedPage, does: [fuelLogs.does[0], { ...changedPage.does[1], from: ['Abastecimento.fly'] }] };
  const repair = addedStep(await answerWith(step, flexible({ ...unchanged, pages: [wrong], notes: [{ subject: 'kept through the repair' }] })));
  assert.equal(repair.planning?.planId, 'frontend20-repair-1');
  const prompt = JSON.parse(repair.prompt || '{}') as Record<string, unknown>;
  assert.deepEqual([prompt.round, prompt.file, prompt.candidate], [1, 'l2/frontend20/changes-1.json', undefined]);
  assert.match(String(prompt.gateFeedback), /L4PLAN_UNKNOWN_FROM/u, 'the applied plan is checked whole');
  assert.deepEqual(outputs(host), []);
  const asked = promptOf(await ask(repair));
  assert.equal(asked.tools?.[0].function.name, 'submitP2FrontendRevision');
  assert.ok(asked.humanPrompt.includes(`# Your last answer\n\n${JSON.stringify({ ...strict({ ...unchanged, pages: [wrong] }), notes: [{ subject: 'kept through the repair' }] })}`));

  const done = statusOf(await answerWith(repair, flexible({ ...unchanged, pages: [changedPage], notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(outputs(host), [ROUND(1)]);
  assert.equal(JSON.stringify(roundOf(host, 1).plan.pages[0]), JSON.stringify(plan.pages[0]));
  assert.deepEqual(roundOf(host, 1), {
    round: 1, changed: ['web.fuelLogs.registerFuelLog'], replies: [], warnings: [], removed: [], notes: [],
    plan: { frontend: 'web', pages: [plan.pages[0], changedPage], withoutScreen: plan.withoutScreen },
  });
});

test('the revision asks for the plan as a whole in the rules and only for new rows in withoutScreen', async () => {
  const host = installHost();
  seedPlanBefore(host, await complete([vehicles, fuelLogs]));
  changesFile(host, [ruleChange]);
  const { systemPrompt } = promptOf(await ask(frontendStep('frontend20', revision)));
  assert.ok(systemPrompt.includes([
    'Never rename a page id or an act id. What leaves goes in `removePages` or `removeActs`, with the reason.',
    '',
    'The rules below describe the plan as a whole, after your changes. Your plan already lists what has no screen, and those rows stay by themselves: in `withoutScreen`, return only a row that is new or has a new reason.',
    '',
    'How to decide:',
  ].join('\n')), systemPrompt);
});

test('an empty list of changes and a plan with no error writes the round file with no call', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  seedPlanBefore(host, plan);
  changesFile(host, []);
  const intents = await ask(frontendStep('frontend20', revision));
  assert.equal(intents.length, 1, 'no prompt_ready');
  const done = statusOf(intents);
  assert.equal(done.status, 'completed', done.trace);
  assert.equal(done.trace, `frontend20 approved with no call, the L4 did not change and the plan holds: l4/${MODULE}/pool/l2/frontend20/round-1.json`);
  assert.deepEqual(outputs(host), [ROUND(1)]);
  assert.ok(!host.writes.some(item => item.includes('/responses/')));
  assert.deepEqual(roundOf(host, 1), {
    round: 1, changed: [], replies: [], warnings: [], removed: [], notes: [], plan: { frontend: 'web', ...plan },
  });
});

test('a screen and an act taken out in a revision leave the plan and are in removed, each with its reason', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  seedPlanBefore(host, plan);
  changesFile(host, [ruleChange]);
  const left: PlanPageDraft = { ...fuelLogs, does: [fuelLogs.does[0]] };
  const rows = (await complete([left])).withoutScreen.filter(row => !plan.withoutScreen.some(old => old.from === row.from));
  const removePages = [{ pageId: 'vehicles', why: 'Os veículos passam a vir de fora.' }];
  const removeActs = [{ pageId: 'fuelLogs', actionId: 'registerFuelLog', why: 'O lançamento passou a vir de fora.' }];
  const done = statusOf(await answerWith(frontendStep('frontend20', revision), flexible({
    pages: [left], removePages, removeActs, withoutScreen: rows,
  })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 1).plan.pages.map(page => page.pageId), ['fuelLogs']);
  assert.deepEqual(removedOf(host, 1), [
    { id: 'vehicles', why: removePages[0].why },
    { id: 'fuelLogs.registerFuelLog', why: removeActs[0].why },
  ]);
});

test('in a revision, what the request already said is a warning at once; what only the answer brings goes back once', async () => {
  const host = installHost();
  seedPlanBefore(host, await complete([vehicles, fuelLogs]));
  // One capability more, with no place in the plan from before: the request says so.
  const vehicle = host.files[keyOf(l4Info('ontology/Veiculo.defs.ts'))];
  const from = '"create": "O gestor cadastra o veículo';
  assert.ok(vehicle.content.includes(from), 'the fixture changed');
  vehicle.content = vehicle.content.replace(from, `"comment": "O gestor anota o que viu no veículo.",\n    ${from}`);
  changesFile(host, [ruleChange]);
  const step = frontendStep('frontend20', revision);
  assert.ok(promptOf(await ask(step)).humanPrompt.includes("capability 'Veiculo.comment' has no place"));
  const warned = (): string[][] => roundOf(host, 1).warnings.map(row => [row.code, row.where]);

  const done = statusOf(await answerWith(step, flexible(unchanged)));
  assert.equal(done.status, 'completed', done.trace);
  assert.match(done.trace, /^frontend20 approved: .*\(1 warning\(s\)\)$/u);
  assert.deepEqual(warned(), [['L4PLAN_NO_PLACE', 'Veiculo.comment']]);

  // Same code in another place, left by this answer: it was not said.
  host.writes.length = 0;
  const dropped = flexible({
    ...unchanged,
    pages: [{ ...fuelLogs, does: [fuelLogs.does[0]] }],
    removeActs: [{ pageId: 'fuelLogs', actionId: 'registerFuelLog', why: 'O lançamento passou a vir de fora.' }],
  });
  const repair = addedStep(await answerWith(step, dropped));
  assert.equal(repair.planning?.planId, 'frontend20-repair-1');
  assert.deepEqual(outputs(host), []);
  const second = statusOf(await answerWith(repair, dropped));
  assert.equal(second.status, 'completed', second.trace);
  assert.deepEqual(warned(), [
    ['L4PLAN_NO_PLACE', 'Veiculo.comment'], ['L4PLAN_NO_PLACE', 'Abastecimento.create'],
    ['L4PLAN_NO_PLACE', 'registrarAbastecimento.lancarAbastecimento'],
  ]);
});

test('with candidate every round reads and writes only in the root of the version, and the module stays as it was', async () => {
  const host = installHost();
  // The L4 of the version has one capability more: only who reads it there sees and may cite it.
  for (const relative of fixtureFiles()) {
    let content = readFileSync(path.join(FIXTURE, relative), 'utf8');
    if (relative === 'ontology/Veiculo.defs.ts') {
      const from = '"create": "O gestor cadastra o veículo';
      assert.ok(content.includes(from), 'the fixture changed');
      content = content.replace(from, `"comment": "O gestor anota o que viu no veículo.",\n    ${from}`);
    }
    seed(host, l4Info(`${VERSION}/${relative}`), content);
  }
  const plan = await complete([vehicles, fuelLogs]);
  seedPlanBefore(host, plan, [], `${VERSION}/`);
  // The module has its own plan, which is not the one to revise.
  await afterFirstRound(host);
  const inVersion = (key: string): boolean => key.includes(`_${CANDIDATE}`);
  const moduleState = (): [string, string][] => Object.entries(host.files).filter(([key]) => !inVersion(key)).map(([key, file]) => [key, file.content]);
  const before = moduleState();
  const onlyVersion = (): void => {
    assert.ok(host.writes.length);
    assert.ok(host.writes.every(item => item.startsWith(`4:${CANDIDATE}/`)), host.writes.join(', '));
    assert.equal(moduleFolder(MODULE), MODULE, 'the root does not outlive the step');
  };

  seed(host, l4Info(`${VERSION}/pool/l2/frontend20/changes-1.json`), JSON.stringify({
    round: 1, items: [{ changeId: 'c2', kind: 'entity', op: 'changed', entity: 'Veiculo', source: 'ontology/Veiculo.defs.ts' }],
  }));
  const step = frontendStep('frontend20', { ...revision, candidate: CANDIDATE });
  const request = promptOf(await ask(step));
  assert.ok(request.humanPrompt.includes(`## l4/${CANDIDATE}/module.defs.ts`));
  assert.ok(request.humanPrompt.includes("capability 'Veiculo.comment' has no place"));

  const lost: PlanPageDraft = { ...vehicles, does: [vehicles.does[0]] };
  const repair = addedStep(await answerWith(step, flexible({ ...unchanged, pages: [lost] })));
  const prompt = JSON.parse(repair.prompt || '{}') as Record<string, unknown>;
  assert.equal(prompt.candidate, CANDIDATE);
  assert.match(String(prompt.gateFeedback), /P2_REVISION_ACT_LOST/u);
  assert.ok(promptOf(await ask(repair)).humanPrompt.includes(String(prompt.gateFeedback)));
  const transport = addedStep(await answerWith(repair, null));
  assert.equal((JSON.parse(transport.prompt || '{}') as { candidate: string }).candidate, CANDIDATE);

  const withComment: PlanPageDraft = {
    ...vehicles, does: [...vehicles.does, act({ actionId: 'commentVehicle', kind: 'do', from: ['Veiculo.comment'], steps: ['cadastrarVeiculo.atribuirMotorista'] })],
  };
  const done = statusOf(await answerWith(repair, flexible({ ...unchanged, pages: [withComment] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.equal(done.trace, `frontend20 approved: l4/${CANDIDATE}/pool/l2/frontend20/round-1.json`);
  onlyVersion();
  assert.deepEqual(roundOf(host, 1, `${VERSION}/`).changed, ['web.vehicles.commentVehicle']);
  assert.deepEqual(moduleState(), before);

  // Round 2 reads its open file and the round before of the version too.
  host.writes.length = 0;
  seed(host, l4Info(`${VERSION}/pool/l2/frontend20/open-2.json`), JSON.stringify({ round: 2, items: [cannot('web.vehicles.commentVehicle')], offers: [] }));
  const two = frontendStep('frontend20-2', { ...later(2), candidate: CANDIDATE });
  assert.ok(promptOf(await ask(two)).humanPrompt.includes(`## web.vehicles.commentVehicle\nwhy it is open: cannot: O L4 não diz onde guardar.\nact: page vehicles, `));
  const stillThere = [{ answerId: 'web.vehicles.commentVehicle', reply: 'O L4 tem a capacidade.' }];
  const second = statusOf(await answerWith(two, flexible({ ...nothing, replies: stillThere })));
  assert.equal(second.status, 'completed', second.trace);
  onlyVersion();
  assert.deepEqual(moduleState(), before);

  // With no call too.
  host.writes.length = 0;
  seed(host, l4Info(`${VERSION}/pool/l2/frontend20/changes-1.json`), JSON.stringify({ round: 1, items: [] }));
  const kept = statusOf(await ask(step));
  assert.equal(kept.status, 'completed', kept.trace);
  onlyVersion();
  assert.deepEqual(moduleState(), before);
});

test('the next step with no candidate does not inherit the root of the one before', async () => {
  const host = installHost();
  for (const relative of fixtureFiles()) seed(host, l4Info(`${VERSION}/${relative}`), readFileSync(path.join(FIXTURE, relative), 'utf8'));
  const plan = await complete([vehicles, fuelLogs]);
  const one = statusOf(await answerWith(frontendStep('frontend20', { ...first, candidate: CANDIDATE }), flexible(plan)));
  assert.equal(one.status, 'completed', one.trace);
  assert.deepEqual(planFiles(host), [undefined, undefined, undefined, undefined]);
  host.writes.length = 0;

  try {
    // Also when something else left a root behind: the step points at the module, and puts that root back.
    for (const leftover of [null, CANDIDATE]) {
      setModuleRoot(MODULE, leftover);
      assert.ok(promptOf(await ask(frontendStep('frontend20', first))).humanPrompt.startsWith(`## l4/${MODULE}/module.defs.ts\n`));
      const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible(plan)));
      assert.equal(done.trace, `frontend20 approved: l4/${MODULE}/pool/l2/frontend20/round-1.json`);
      assert.equal(moduleFolder(MODULE), leftover || MODULE);
    }
  } finally {
    setModuleRoot(MODULE, null);
  }
  assert.ok(host.writes.every(item => !item.includes(VERSION)), host.writes.join(', '));
});

test('the refusals: a changes file that cannot be read, a file with no plan before, another file and a bad candidate', async () => {
  const host = installHost();
  const refused = async (prompt: object, message: RegExp): Promise<void> => {
    const intents = await ask(frontendStep('frontend20', prompt));
    assert.equal(intents.length, 1);
    assert.equal(statusOf(intents).status, 'failed');
    assert.match(statusOf(intents).trace, message);
  };

  changesFile(host, []);
  await refused(revision, new RegExp(`frontend20 round 1 has no plan to change: manutencaoFrota has no ${FRONTEND_PLAN_FILE}\\.json\\.`, 'u'));
  await afterFirstRound(host);
  seedPlanBefore(host, await complete([vehicles, fuelLogs]));
  const changes = l4Info('pool/l2/frontend20/changes-1.json');
  delete host.files[keyOf(changes)];
  await refused(revision, /cannot read l4\/manutencaoFrota\/pool\/l2\/frontend20\/changes-1\.json: /u);
  for (const content of ['{ not json', '{"round":1}', '{"round":1,"items":"none"}', '{"round":1,"items":[1]}']) {
    seed(host, changes, content);
    await refused(revision, /cannot read l4\/manutencaoFrota\/pool\/l2\/frontend20\/changes-1\.json/u);
  }
  await refused({ ...first, file: 'l2/frontend20/open-2.json' }, /needs file 'l2\/frontend20\/changes-1\.json' or none; it got/u);
  await refused({ ...first, candidate: '../x' }, /\.\./u);
  assert.deepEqual(outputs(host), []);
});

const noteOf = (subject: string) => ({
  subject, l4Names: [], l4Says: 'x', decided: 'y', ifWrong: 'z', l4ShouldSay: 'w', importance: 'could',
});

test('a three-round conversation: the notes add up, the next round reads them and the plan files stay byte for byte', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  // Plan files with nothing ready, so the conversation may start over them.
  seedPlanBefore(host, plan, [noteOf('fromBefore')]);
  seed(host, l4Info('backend.json'), JSON.stringify({
    schemaVersion: BACKEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, operations: [], tables: [{ entity: 'Veiculo' }],
  }));
  seed(host, l4Info('tobe_backend.json'), JSON.stringify({
    schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName: MODULE,
    tasks: [{ item: planTableItem('Veiculo'), do: 'create', why: 'new table' }], notes: [],
  }));
  const before = planFiles(host);
  statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [noteOf('noteOne')] })));
  assert.deepEqual(roundOf(host, 1).notes, [noteOf('noteOne')], 'from scratch only the new ones');
  openFile(host, 2, {});
  openFile(host, 3, {});
  const said = ['noteOne'];
  for (const [round, subject] of [[2, 'noteTwo'], [3, 'noteThree']] as const) {
    const step = frontendStep(`frontend20-${round}`, later(round));
    const { humanPrompt } = promptOf(await ask(step));
    const { frontend: _frontend, ...left } = roundOf(host, round - 1).plan;
    assert.deepEqual(left, plan);
    assert.ok(humanPrompt.includes(`# Your plan\n\n${JSON.stringify(left)}`), 'the plan of the round before');
    assert.ok(humanPrompt.endsWith(`# Notes already left\n\nWrite only what these do not say.\n\n${said.map(subject => JSON.stringify(noteOf(subject))).join('\n')}`), humanPrompt.slice(-300));
    const done = statusOf(await answerWith(step, flexible({ ...nothing, notes: [noteOf(subject)] })));
    assert.equal(done.status, 'completed', done.trace);
    said.push(subject);
    assert.ok(done.trace.endsWith(`; ${said.length} note(s): ${said.join(' | ')}`), done.trace);
    assert.deepEqual(roundOf(host, round).notes, said.map(noteOf));
  }
  assert.deepEqual(planFiles(host), before);
  assertNoPlanFileWritten(host);
});

test('a failing round leaves the plan files byte for byte and writes no round file', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  seedPlanBefore(host, plan);
  const before = planFiles(host);
  const wrong = { ...plan, pages: [{ ...vehicles, does: [vehicles.does[0], { ...vehicles.does[1], from: ['Veiculo.fly'] }] }, fuelLogs] };
  const one = addedStep(await answerWith(frontendStep('frontend20', first), flexible(wrong)));
  const two = addedStep(await answerWith(one, flexible(wrong)));
  assert.equal(statusOf(await answerWith(two, flexible(wrong))).status, 'failed');
  assert.deepEqual(planFiles(host), before);
  assert.deepEqual(outputs(host), []);
});

test('the second round with no round file of the first, or one with no plan, stops and names it', async () => {
  const host = installHost();
  openFile(host, 2, {});
  const refused = async (): Promise<void> => {
    for (const intents of [
      await ask(frontendStep('frontend20-2', later(2))),
      await answerWith(frontendStep('frontend20-2', later(2)), flexible(nothing)),
    ]) {
      assert.equal(statusOf(intents).status, 'failed');
      assert.match(statusOf(intents).trace, /cannot read l4\/manutencaoFrota\/pool\/l2\/frontend20\/round-1\.json/u);
    }
  };
  await refused();
  seed(host, l4Info('pool/l2/frontend20/round-1.json'), JSON.stringify({ round: 1, changed: [] }));
  await refused();
  assert.deepEqual(outputs(host), []);
});

test('what the answer brings empty is not in the plan; a what beside a field is a warning of the round, never said', async () => {
  const host = installHost();
  const period = { field: null, what: 'O período', required: false };
  const listed: PlanPageDraft = {
    ...fuelLogs,
    does: [{ ...fuelLogs.does[0], informs: [{ field: 'Abastecimento.data', what: 'A data', required: false }, period] }, fuelLogs.does[1]],
  };
  // `complete` checks what it is given, and the `what` beside a field is only dropped by the step.
  const plan = { ...await complete([vehicles, fuelLogs]), pages: [vehicles, listed] };
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible(plan)));
  assert.equal(done.status, 'completed', done.trace);
  assert.match(done.trace, /\(1 warning\(s\)\)$/u);
  const round = roundOf(host, 1);
  assert.deepEqual(round.plan.pages[0], vehicles);
  assert.deepEqual(round.plan.pages[1].does[0].informs, [{ field: 'Abastecimento.data', required: false }, period]);
  assert.deepEqual(round.warnings.map(warning => warning.code), ['P2_FRONTEND_WHAT']);
});

test(`a revision starts with no note: those of ${TOBE_FRONTEND_PLAN_FILE}.json stay out, with no call and with an answer`, async () => {
  const host = installHost();
  seedPlanBefore(host, await complete([vehicles, fuelLogs]), [noteOf('noteFromBefore')]);
  changesFile(host, []);
  assert.doesNotMatch(statusOf(await ask(frontendStep('frontend20', revision))).trace, /note/u);
  assert.deepEqual(roundOf(host, 1).notes, []);
  changesFile(host, [ruleChange]);
  assert.ok(!promptOf(await ask(frontendStep('frontend20', revision))).humanPrompt.includes('noteFromBefore'));
  const done = statusOf(await answerWith(frontendStep('frontend20', revision), flexible({ ...unchanged, notes: [noteOf('revised')] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 1).notes, [noteOf('revised')]);
});

interface PlanLogLine {
  type: string;
  agent: string;
  item: string;
  what: string;
  where: string;
  why: string;
  todo: string;
  command?: string;
}

const LOG_INFO = { project: PROJECT, level: 4, folder: MODULE, shortName: 'log_l2', extension: '.json' };

function planLog(host: Host): { lines: PlanLogLine[] } | undefined {
  const file = host.files[keyOf(LOG_INFO)];
  return file ? JSON.parse(file.content) as { lines: PlanLogLine[] } : undefined;
}

function setLanguage(host: Host, language: string): void {
  const file = host.files[keyOf(l4Info('module.defs.ts'))];
  file.content = file.content.replace(/"userLanguage": "[^"]*"/u, `"userLanguage": "${language}"`);
}

function assertPlanLine(line: PlanLogLine, round: number, stepName: string, codes: string): void {
  assert.equal(line.type, 'error');
  assert.equal(line.agent, 'agentPlannerL2');
  assert.equal(line.item, 'module');
  assert.equal(line.todo, 'again');
  assert.equal(line.command, undefined);
  assert.equal(line.where, `l4/${MODULE}/${FRONTEND_PLAN_FILE}.json`);
  assert.match(line.what, new RegExp(`volta ${round}`, 'u'));
  assert.equal(line.why, `Tarefa task-1, passo ${stepName}: ${codes}.`);
}

const refusedPlan = async (host: Host): Promise<PlanLogLine> => {
  const plan = await complete([vehicles, fuelLogs]);
  const wrong = { ...plan, pages: [{ ...vehicles, does: [vehicles.does[0], { ...vehicles.does[1], from: ['Veiculo.fly'] }] }, fuelLogs] };
  const one = addedStep(await answerWith(frontendStep('frontend20', first), flexible(wrong)));
  const two = addedStep(await answerWith(one, flexible(wrong)));
  const stopped = statusOf(await answerWith(two, flexible(wrong)));
  assert.equal(stopped.status, 'failed');
  assert.match(stopped.trace, /^frontend20 round 1 refused:\n/u);
  const lines = planLog(host)?.lines ?? [];
  assert.equal(lines.length, 1);
  assert.equal(lines[0].command, undefined);
  assert.doesNotMatch(`${lines[0].what}\n${lines[0].why}`, /Veiculo\.fly/u);
  return lines[0];
};

test('a refused answer, a lost call and an error before the model each leave one line, without the error text', async () => {
  const host = installHost();
  assertPlanLine(await refusedPlan(host), 1, 'frontend20-repair-2', 'L4PLAN_UNKNOWN_FROM, L4PLAN_NO_PLACE');

  const fresh = installHost();
  const retry = addedStep(await answerWith(frontendStep('frontend20', first), flexible('the model timed out' as unknown as object)));
  assert.equal(planLog(fresh), undefined, 'a scheduled retry has not failed');
  const lost = statusOf(await answerWith(retry, null));
  assert.match(lost.trace, /returned no usable plan/u);
  const lostLine = planLog(fresh)?.lines ?? [];
  assert.equal(lostLine.length, 1);
  assertPlanLine(lostLine[0], 1, 'frontend20-transport-1', 'UNEXPECTED_ERROR');
  assert.doesNotMatch(`${lostLine[0].what}\n${lostLine[0].why}`, /timed out|usable plan/u);

  seedDefinition(fresh, [{ ...vehicles, pageId: 'fleet' }], []);
  const before = statusOf(await ask(frontendStep('frontend20', first)));
  assert.match(before.trace, /does not plan/u);
  const beforeLine = planLog(fresh)?.lines ?? [];
  assert.equal(beforeLine.length, 1);
  assertPlanLine(beforeLine[0], 1, 'frontend20', 'UNEXPECTED_ERROR');
  assert.doesNotMatch(`${beforeLine[0].what}\n${beforeLine[0].why}`, /ready screens/u);
});

test('the line is in the language of the module, and in English when that language is unknown', async () => {
  const host = installHost();
  assert.match((await refusedPlan(host)).what, /^O plano das telas parou na volta 1\./u);

  const english = installHost();
  setLanguage(english, 'fr');
  const line = await refusedPlan(english);
  assert.match(line.what, /^The screen plan stopped on round 1\./u);
  assert.match(line.why, /^Task task-1, step /u);
});

test('an accepted round removes the failure line and keeps a line of another agent', async () => {
  const host = installHost();
  await refusedPlan(host);
  const current = JSON.parse(host.files[keyOf(LOG_INFO)].content) as { lines: PlanLogLine[] };
  current.lines.push({
    type: 'error', agent: 'agentMaterializeL2', item: 'page:vehicles', what: 'kept', where: 'x', why: 'y', todo: 'generator',
  });
  host.files[keyOf(LOG_INFO)].content = JSON.stringify(current);
  const plan = await complete([vehicles, fuelLogs]);
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(planLog(host)?.lines.map(line => line.agent), ['agentMaterializeL2']);
});

test('an accepted round with no failure before does not create the log', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.equal(planLog(host), undefined);
  assert.ok(!host.writes.some(item => item.endsWith('/log_l2.json')));
});

test('a scheduled retry and a version write nothing in the log', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const wrong = { ...plan, pages: [{ ...vehicles, does: [vehicles.does[0], { ...vehicles.does[1], from: ['Veiculo.fly'] }] }, fuelLogs] };
  await answerWith(frontendStep('frontend20', first), flexible(wrong));
  assert.equal(planLog(host), undefined);

  const version = statusOf(await ask(frontendStep('frontend20-2', { ...later(2), candidate: CANDIDATE })));
  assert.equal(version.status, 'failed');
  assert.equal(planLog(host), undefined);
  assert.ok(host.writes.every(item => !item.endsWith('/log_l2.json')));
});

test('an unreadable log is said on the failure and does not drop an accepted round', async () => {
  const host = installHost();
  seed(host, LOG_INFO, '{');
  seedDefinition(host, [{ ...vehicles, pageId: 'fleet' }], []);
  const failed = statusOf(await ask(frontendStep('frontend20', first)));
  assert.match(failed.trace, /does not plan/u);
  assert.match(failed.trace, / The log was not written: /u);

  const ok = installHost();
  seed(ok, LOG_INFO, '{');
  const plan = await complete([vehicles, fuelLogs]);
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(' ')); };
  try {
    const done = statusOf(await answerWith(frontendStep('frontend20', first), flexible({ ...plan, notes: [] })));
    assert.equal(done.status, 'completed', done.trace);
    assert.equal(done.trace.includes('The log was not written'), false);
  } finally {
    console.warn = warn;
  }
  assert.ok(warnings.some(text => text.startsWith('log_l2 could not be written:')));
  assert.equal(roundOf(ok, 1).round, 1);
});

test('a refused answer leaves no note; only those of the accepted one are written', async () => {
  const host = installHost();
  const plan = await complete([vehicles, fuelLogs]);
  const wrong = { ...plan, pages: [{ ...vehicles, does: [vehicles.does[0], { ...vehicles.does[1], from: ['Veiculo.fly'] }] }, fuelLogs] };
  const repair = addedStep(await answerWith(frontendStep('frontend20', first), flexible({ ...wrong, notes: [noteOf('refused')] })));
  const done = statusOf(await answerWith(repair, flexible({ ...plan, notes: [noteOf('accepted')] })));
  assert.equal(done.status, 'completed', done.trace);
  assert.deepEqual(roundOf(host, 1).notes, [noteOf('accepted')]);
});
