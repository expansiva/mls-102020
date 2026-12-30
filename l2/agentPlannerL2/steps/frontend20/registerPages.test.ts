/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/registerPages.test.ts" enhancement="_blank"/>

/**
 * Settings screens written by code. No model is called: the steps run with answers written here, over the Frota
 * copy plus invented registers.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { createAgent } from '/_102020_/l2/agentPlannerL2/agentPlannerL2.js';
import { registerSide } from '/_102020_/l2/agentPlannerL2/steps/frontend20/registerPages.js';
import { loadWholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { checkFrontendPlan } from '/_102035_/l2/solution/plan/check.js';
import type { FrontendPlanDraft, PlanFrontendRound, PlanPageDraft } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Stored = Info & { content: string; status: string; versionRef: string; getValueInfo: () => Promise<{ content: string }>; getContent: () => Promise<string> };
type Host = Record<string, Stored>;
const keyOf = (i: Info): string => `${i.project}_${i.level}_${i.folder}/${i.shortName}${i.extension}`;

function info(full: string, project = PROJECT, level = 4): Info {
  const slash = full.lastIndexOf('/');
  const name = full.slice(slash + 1);
  const at = name.endsWith('.defs.ts') ? name.length - '.defs.ts'.length : name.lastIndexOf('.');
  return { project, level, folder: full.slice(0, slash), shortName: name.slice(0, at), extension: name.slice(at) };
}

function seed(host: Host, at: Info, content: string): Stored {
  const file: Stored = { ...at, content, status: 'changed', versionRef: '1', getValueInfo: async () => ({ content: file.content }), getContent: async () => file.content };
  host[keyOf(at)] = file;
  return file;
}

function installHost(): Host {
  const host: Host = {};
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
    stor: {
      files: host,
      getKeyToFile: keyOf,
      addOrUpdateFile: (at: Info & { source?: string }) => seed(host, {
        project: at.project, level: at.level, folder: at.folder, shortName: at.shortName, extension: at.extension,
      }, at.source || ''),
      localStor: { setContent: async (file: Stored, value: { content: string }) => { file.content = value.content; }, listFolder: () => [] },
    },
  };
  const walk = (sub: string): string[] => readdirSync(path.join(FIXTURE, sub)).flatMap(name => {
    const relative = sub ? `${sub}/${name}` : name;
    return statSync(path.join(FIXTURE, relative)).isDirectory() ? walk(relative) : [relative];
  });
  for (const relative of walk('')) seed(host, info(`${MODULE}/${relative}`), readFileSync(path.join(FIXTURE, relative), 'utf8'));
  for (const name of ['prompt.md', 'rules.md', 'rounds.md', 'revise.md', 'frontend.schema.json', 'rounds.schema.json', 'revision.schema.json']) {
    seed(host, info(`agentPlannerL2/steps/frontend20/${name}`, 102020, 2), readFileSync(path.join(HERE, name), 'utf8'));
  }
  return host;
}

/** The object of a `.defs.ts` of the fixture, changed and written back. */
function edit(host: Host, relative: string, change: (value: any) => void): void {
  const file = host[keyOf(info(`${MODULE}/${relative}`))];
  const match = /= (\{[\s\S]*\}) as const satisfies/u.exec(file.content)!;
  const value = JSON.parse(match[1]);
  change(value);
  file.content = file.content.replace(match[1], () => JSON.stringify(value));
}

function put(host: Host, relative: string, value: object): void {
  seed(host, info(`${MODULE}/${relative}`), `export const x = ${JSON.stringify(value)} as const satisfies unknown;\nexport default x;\n`);
}

/** An invented register with fields of several types. */
function addRecord(host: Host, entityId: string, title: string): void {
  put(host, `ontology/${entityId}.defs.ts`, {
    schemaVersion: '2026-09-17-ns5-ontology-v3.1', moduleName: MODULE, entityId, title, description: title, displayField: 'codigo',
    relationships: {}, rules: [], kind: 'entity', class: 'core',
    capabilities: { create: 'c', update: 'u', delete: 'd', 'locate.byColumn': 'l', 'read.byId': 'r' },
    storage: { target: 'moduleDatabase', table: `frota_${entityId.toLowerCase()}`, kind: 'relational' },
    record: { fields: {
      id: { type: 'uuid', required: true, derived: true },
      version: { type: 'integer', required: true, derived: true },
      codigo: { type: 'string', required: true, title: 'Código' },
      agente: { type: 'enum', values: ['po', 'agua'], title: 'Agente' },
      details: { type: 'object', fields: {
        preco: { type: 'money', title: 'Preço' },
        validade: { type: 'date', title: 'Validade' },
        fixo: { type: 'boolean', title: 'Fixo' },
      } },
    } },
  });
  edit(host, 'ontology/index.defs.ts', value => value.entities.push({ entityId, kind: 'entity', class: 'core' }));
}

const step = (entity: string, kind: 'crud' | 'crudDeactivate') => ({
  stepId: `keep${entity}`, kind, entity, title: `${entity}s`, description: `Mantém ${entity}.`,
  ...(kind === 'crudDeactivate' ? { deactivate: { where: 'module', why: 'histórico', confirm: `Desativar ${entity}?` } } : {}),
});

function addSettings(host: Host, actorRef: string, steps: object[], extra: object = {}): string {
  const journeyId = `settings${actorRef.charAt(0).toUpperCase()}${actorRef.slice(1)}`;
  put(host, `journeys/${journeyId}.defs.ts`, {
    schemaVersion: '2026-09-10-ns5-journey-v1', journeyId, group: 'settings', ...extra,
    business: { actorRef, title: 'Manter os cadastros da frota', goal: 'Manter os cadastros.', entry: { mode: 'coldStart' }, steps, outcome: { statement: 's', evidence: [] } },
  });
  edit(host, 'journeys/index.defs.ts', value => value.journeys.push({ journeyId, actorRef, title: 'Manter os cadastros da frota' }));
  // Who keeps a register sees the whole organization, or the plan builds no screen for it.
  for (const row of steps as { kind: string; entity: string }[]) {
    if (!row.kind.startsWith('crud')) continue;
    edit(host, 'access.defs.ts', value => value.grants.push({
      grantId: `${actorRef}Keeps${row.entity}`, actorRef, entityRefs: [row.entity],
      dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' },
    }));
  }
  return journeyId;
}

function withRegisters(host: Host): Host {
  addRecord(host, 'Extintor', 'Extintor');
  addRecord(host, 'TipoPeca', 'Tipo de peça');
  addSettings(host, 'gestor', [step('Extintor', 'crudDeactivate'), step('TipoPeca', 'crud')]);
  return host;
}

const act = (actionId: string, kind: 'see' | 'do', from: string, ref: string) => ({ actionId, kind, from: [from], steps: [ref], informs: [] });
const vehicles: PlanPageDraft = {
  pageId: 'vehicles', label: 'Veículos', icon: 'truck', actors: ['gestor'], explain: { short: 'Frota.', more: 'Todo dia.' },
  shows: [{ entity: 'Veiculo', fields: ['Veiculo.placa'] }],
  does: [
    act('listVehicles', 'see', 'Veiculo.locate.byColumn', 'cadastrarPlanoPreventiva.localizarVeiculoPlano'),
    act('createVehicle', 'do', 'Veiculo.create', 'cadastrarVeiculo.criarVeiculo'),
  ],
};

/** With registers every journey of the work asks for a screen: the first action of the first page cites the rest. */
function cited(pages: PlanPageDraft[], full: Awaited<ReturnType<typeof loadWholeL4>>, left: readonly string[] = []): PlanPageDraft[] {
  const said = new Set(pages.flatMap(page => page.does.flatMap(action => action.steps)));
  const missing = full.journeys.map(file => file.content)
    .filter(journey => !journey.group && !left.includes(journey.journeyId))
    .filter(journey => !journey.business.steps.some(row => said.has(`${journey.journeyId}.${row.stepId}`)));
  const [first, ...rest] = pages;
  const [head, ...others] = first!.does;
  const actors = [...new Set([...first!.actors, ...missing.map(journey => journey.business.actorRef)])];
  const steps = [...head!.steps, ...missing.map(journey => `${journey.journeyId}.${journey.business.steps[0]!.stepId}`)];
  return [{ ...first!, actors, does: [{ ...head!, steps }, ...others] }, ...rest];
}

/** A reason for every place the pages leave empty, leaving out what the registers keep. */
async function complete(pages: PlanPageDraft[]): Promise<FrontendPlanDraft> {
  const full = await loadWholeL4(MODULE);
  const side = registerSide(MODULE, full);
  const l4 = side?.l4 ?? full;
  pages = cited(pages, full);
  const issues = checkFrontendPlan({ pages, withoutScreen: [] }, {
    access: l4.access.content, rules: l4.rules.content, journeys: l4.journeys.map(f => f.content),
    entities: l4.entities.map(f => f.content), workflows: l4.workflows.content, integration: l4.integration.content,
  });
  return { pages, withoutScreen: issues.filter(i => i.code === 'L4PLAN_NO_PLACE' && !side?.kept.has(i.where)).map(i => ({ from: i.where, why: 'Fora.' })) };
}

function strict(plan: object): object {
  const { pages } = plan as { pages: PlanPageDraft[] };
  return { ...plan, pages: pages.map(page => ({ ...page, does: page.does.map(a => ({ ...a, order: [], detail: '', informs: [] })) })) };
}

const FIRST = { moduleName: MODULE, l4Files: true, round: 1 };
const REVISION = { ...FIRST, file: 'l2/frontend20/changes-1.json' };
const SECOND = { moduleName: MODULE, l4Files: true, round: 2, file: 'l2/frontend20/open-2.json' };

async function run(prompt: object, result?: object): Promise<mls.msg.AgentIntent[]> {
  const step = {
    type: 'agent', stepId: 20, status: 'waiting_human_input', nextSteps: [], agentName: 'agentPlannerL2', prompt: JSON.stringify(prompt),
    planning: { planId: (prompt as { round: number }).round === 1 ? 'frontend20' : 'frontend20-2' },
    interaction: result ? { payload: [{ type: 'flexible', result }] } : null,
  } as unknown as mls.msg.AIAgentStep;
  const root = { type: 'agent', stepId: 1, status: 'waiting_human_input', nextSteps: [step], agentName: 'agentPlannerL4' } as unknown as mls.msg.AIAgentStep;
  const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'k', iaCompressed: { nextSteps: [root], longMemory: {} } } } as unknown as mls.msg.ExecutionContext;
  const agent = createAgent();
  const meta = { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2' } as IAgentMeta;
  return result ? agent.afterPromptStep!(meta, context, root, step, 1) : agent.beforePromptStep!(meta, context, root, step, 1);
}

async function request(prompt: object): Promise<mls.msg.AgentIntentPromptReady> {
  const [intent] = await run(prompt);
  assert.equal(intent.type, 'prompt_ready', JSON.stringify(intent));
  return intent as mls.msg.AgentIntentPromptReady;
}

async function accepted(prompt: object, result: object): Promise<void> {
  const intents = await run(prompt, result);
  assert.equal(intents.length, 1, JSON.stringify(intents));
  assert.equal((intents[0] as mls.msg.AgentIntentUpdateStatus).status, 'completed', JSON.stringify(intents));
}

const round = (host: Host, n: number): PlanFrontendRound =>
  JSON.parse(host[keyOf(info(`${MODULE}/pool/l2/frontend20/round-${n}.json`))].content) as PlanFrontendRound;
const pageOf = (host: Host, n: number, pageId: string): PlanPageDraft | undefined => round(host, n).plan.pages.find(p => p.pageId === pageId);
const changes = (host: Host, items: object[]): void => { seed(host, info(`${MODULE}/pool/l2/frontend20/changes-1.json`), JSON.stringify({ round: 1, items })); };

function definition(host: Host, plan: FrontendPlanDraft): void {
  seed(host, info(`${MODULE}/${FRONTEND_PLAN_FILE}.json`), JSON.stringify({
    schemaVersion: '2026-12-23-frontend-v2', moduleName: MODULE, frontend: 'web',
    pages: plan.pages.map(p => ({ ...p, contract: 'c' })), withoutScreen: plan.withoutScreen,
  }));
}

const SETTINGS_SAID = [
  '; a screen that only keeps the records that work uses comes last',
  ' The screens of Settings are the exception.',
  '- The journeys whose `group` is `settings` keep the base tables.',
];
const codePage = (): PlanPageDraft => ({
  pageId: 'settings', label: 'Configurações', icon: 'settings', actors: ['gestor'], explain: { short: 'x', more: 'y' }, shows: [], does: [],
  registers: [{ entity: 'Extintor', title: 'Extintors', singular: 'Extintor', explain: 'e', confirm: 'c' }],
});

test('a module without crud steps has no register side', async () => {
  installHost();
  assert.equal(registerSide(MODULE, await loadWholeL4(MODULE)), null);
});

test('the request does not ask for the registers', async () => {
  withRegisters(installHost());
  const asked = await request(FIRST);
  for (const gone of ['settingsGestor', 'keepExtintor', 'keepTipoPeca']) assert.ok(!asked.humanPrompt!.includes(gone), gone);
  for (const sentence of SETTINGS_SAID) assert.ok(!asked.systemPrompt!.includes(sentence), sentence);
  assert.ok(asked.humanPrompt!.includes('# Records code already keeps'));
  assert.ok(asked.humanPrompt!.includes('Extintor, TipoPeca.'));
});

test('the round carries the Settings screen written by code, and the register capabilities need no place', async () => {
  const host = withRegisters(installHost());
  await accepted(FIRST, strict({ ...await complete([vehicles]), notes: [] }));
  assert.deepEqual(round(host, 1).plan.pages.map(p => p.pageId), ['vehicles', 'settings']);
  assert.deepEqual(round(host, 1).warnings, []);
  assert.deepEqual(pageOf(host, 1, 'settings'), {
    pageId: 'settings', label: 'Configurações', icon: 'settings', actors: ['gestor'],
    explain: { short: 'Manter os cadastros.', more: 'Manter os cadastros da frota\n\nMantém Extintor.\n\nMantém TipoPeca.' }, shows: [], does: [],
    registers: [
      { entity: 'Extintor', title: 'Extintors', singular: 'Extintor', explain: 'Mantém Extintor.', confirm: 'Desativar Extintor?' },
      { entity: 'TipoPeca', title: 'TipoPecas', singular: 'Tipo de peça', explain: 'Mantém TipoPeca.', confirm: 'Excluir este registro? Ele é apagado e não volta.' },
    ],
  });
});

test('two actors with registers get one screen each, named after the actor', async () => {
  const host = withRegisters(installHost());
  addRecord(host, 'Capacete', 'Capacete');
  addSettings(host, 'motorista', [step('Capacete', 'crud')]);
  const side = registerSide(MODULE, await loadWholeL4(MODULE))!;
  assert.deepEqual(side.pages.map(p => [p.pageId, p.label]), [
    ['settingsMotorista', 'Configurações · Motorista'], ['settingsGestor', 'Configurações · Gestor de frota'],
  ]);
});

test('a screen of the model may not take the id of a code screen', async () => {
  withRegisters(installHost());
  const plan = await complete([vehicles]);
  const intents = await run(FIRST, strict({ ...plan, pages: [{ ...vehicles, pageId: 'settings' }], notes: [] }));
  assert.ok(intents.some(i => i.type === 'add-step'), JSON.stringify(intents));
  assert.match(JSON.stringify(intents), /P2_FRONTEND_REGISTER_PAGE/u);
});

test('settings steps that are not registers stay with the model, and its screen takes the registers', async () => {
  const host = installHost();
  addRecord(host, 'Extintor', 'Extintor');
  addSettings(host, 'gestor', [
    step('Extintor', 'crudDeactivate'),
    { stepId: 'fixVehicle', kind: 'act', effect: 'update', entity: 'Veiculo', title: 'Corrigir', description: 'Corrige.' },
  ], { tables: [{ entity: 'Veiculo' }] });
  const asked = await request(FIRST);
  assert.ok(asked.humanPrompt!.includes('fixVehicle') && !asked.humanPrompt!.includes('keepExtintor'));
  for (const sentence of SETTINGS_SAID) assert.ok(asked.systemPrompt!.includes(sentence), sentence);
  const settings: PlanPageDraft = {
    ...vehicles, pageId: 'settings', label: 'Ajustes',
    does: [act('listKept', 'see', 'Veiculo.locate.byColumn', 'settingsGestor.fixVehicle'), act('fixKept', 'do', 'Veiculo.update', 'settingsGestor.fixVehicle')],
  };
  await accepted(FIRST, strict({ ...await complete([vehicles, settings]), notes: [] }));
  assert.equal(pageOf(host, 1, 'settings')!.does.length, 2);
  // The model named it 'Ajustes': the menu says what code says.
  assert.equal(pageOf(host, 1, 'settings')!.label, 'Configurações');
  assert.deepEqual(pageOf(host, 1, 'settings')!.registers!.map(r => r.entity), ['Extintor']);
});

test('a revision in which only a register changed calls no model', async () => {
  const host = withRegisters(installHost());
  const plan = await complete([vehicles]);
  definition(host, { ...plan, pages: [vehicles, codePage()] });
  changes(host, [{ changeId: 'step:x', kind: 'step', op: 'changed', entity: 'Extintor', source: 's', after: { kind: 'crudDeactivate' } }]);
  const [intent] = await run(REVISION);
  assert.equal((intent as mls.msg.AgentIntentUpdateStatus).status, 'completed', JSON.stringify(intent));
  assert.deepEqual(round(host, 1).plan.pages.map(p => p.pageId), ['vehicles', 'settings']);
  assert.equal(pageOf(host, 1, 'settings')!.registers!.length, 2);
  assert.deepEqual(round(host, 1).removed, []);
});

test('a revision keeps the code screen out of the request, and the one the module had before its registers', async () => {
  const host = withRegisters(installHost());
  const old: PlanPageDraft = { ...vehicles, pageId: 'settings', label: 'Ajustes', does: [act('listOld', 'see', 'Veiculo.locate.byColumn', 'settingsGestor.oldStep')] };
  definition(host, { ...await complete([vehicles]), pages: [vehicles, old] });
  changes(host, [{ changeId: 'rule:x', kind: 'rule', op: 'changed', entity: '', source: 's' }]);
  const asked = await request(REVISION);
  assert.ok(!asked.humanPrompt!.includes('listOld'));
  for (const sentence of SETTINGS_SAID) assert.ok(!asked.systemPrompt!.includes(sentence), sentence);
  definition(host, { ...await complete([vehicles]), pages: [vehicles, codePage()] });
  assert.ok(!(await request(REVISION)).humanPrompt!.includes('"registers"'));
});

test('a register that left the L4 takes its screen out, with the reason', async () => {
  const host = installHost();
  definition(host, { ...await complete([vehicles]), pages: [vehicles, codePage()] });
  changes(host, []);
  const [intent] = await run(REVISION);
  assert.equal((intent as mls.msg.AgentIntentUpdateStatus).status, 'completed', JSON.stringify(intent));
  assert.deepEqual(round(host, 1).plan.pages.map(p => p.pageId), ['vehicles']);
  assert.deepEqual(round(host, 1).removed.map(r => r.id), ['settings']);
});

test('the second round does not show the code screen to the model and keeps it', async () => {
  const host = withRegisters(installHost());
  await accepted(FIRST, strict({ ...await complete([vehicles]), notes: [] }));
  seed(host, info(`${MODULE}/pool/l2/frontend20/open-2.json`), JSON.stringify({ items: [], offers: [] }));
  const asked = await request(SECOND);
  assert.ok(!asked.humanPrompt!.includes('"registers"') && !asked.humanPrompt!.includes('keepExtintor'));
  await accepted(SECOND, { pages: [], removePages: [], withoutScreen: [], replies: [], notes: [] });
  assert.deepEqual(round(host, 2).plan.pages.map(p => p.pageId), ['vehicles', 'settings']);
});

const OWN = `${MODULE}.vistoria`;

test('only the platform capabilities of a register are silent, and the request says the same', async () => {
  const host = withRegisters(installHost());
  edit(host, 'ontology/Extintor.defs.ts', value => { value.capabilities[OWN] = 'Vistoria o extintor.'; });
  const side = registerSide(MODULE, await loadWholeL4(MODULE))!;
  assert.ok(side.kept.has('Extintor.create') && !side.kept.has(`Extintor.${OWN}`));
  const asked = await request(FIRST);
  assert.ok(asked.humanPrompt!.includes('the platform capabilities of these records'));
  assert.ok(asked.humanPrompt!.includes(`starts with \`${MODULE}.\``));
  assert.ok(!asked.humanPrompt!.includes('list their capabilities'));
  const plan = await complete([vehicles]);
  const unsaid = plan.withoutScreen.filter(row => row.from !== `Extintor.${OWN}`);
  assert.equal(unsaid.length, plan.withoutScreen.length - 1);
  const intents = await run(FIRST, strict({ ...plan, withoutScreen: unsaid, notes: [] }));
  assert.ok(intents.some(intent => intent.type === 'add-step'), JSON.stringify(intents));
});

test('a register that did not fit the form is silent in the plan and is not named in the request', async () => {
  const host = withRegisters(installHost());
  addRecord(host, 'Terceiro', 'Terceiro');
  // No field to show it by: the register stays out.
  edit(host, 'ontology/Terceiro.defs.ts', value => { value.displayField = 'semNome'; value.capabilities[OWN] = 'Vistoria.'; });
  addSettings(host, 'motorista', [step('Terceiro', 'crud')]);
  const side = registerSide(MODULE, await loadWholeL4(MODULE))!;
  assert.ok(!side.pages.some(page => page.registers!.some(row => row.entity === 'Terceiro')));
  const asked = await request(FIRST);
  assert.ok(asked.humanPrompt!.includes('Extintor, TipoPeca.'));
  assert.ok(!asked.humanPrompt!.includes('TipoPeca, Terceiro'));
  // A plan that says nothing of it but its own capability: no repair.
  const plan = await complete([vehicles]);
  const silent = plan.withoutScreen.filter(row => !row.from.startsWith('Terceiro.') || row.from === `Terceiro.${OWN}`);
  assert.deepEqual(silent.filter(row => row.from.startsWith('Terceiro.')).map(row => row.from), [`Terceiro.${OWN}`]);
  await accepted(FIRST, strict({ ...plan, withoutScreen: silent, notes: [] }));
  const unsaid = await run(FIRST, strict({ ...plan, withoutScreen: silent.filter(row => row.from !== `Terceiro.${OWN}`), notes: [] }));
  assert.ok(unsaid.some(intent => intent.type === 'add-step'), JSON.stringify(unsaid));
});

const LEFT = 'registrarAbastecimento';

/** A plan with a place for everything, and `LEFT` with no screen. */
async function without(left: string): Promise<FrontendPlanDraft> {
  const full = await loadWholeL4(MODULE);
  return { ...await complete([vehicles]), pages: cited([vehicles], full, [left]) };
}

const flagged = (value: unknown): string[] =>
  [...JSON.stringify(value).matchAll(/\[L4PLAN_WORK_JOURNEY\] journeys\.([A-Za-z]+)/gu)].map(match => match[1]!);

test('with registers, a journey of the work with no screen goes back to the model, once, and Settings does not', async () => {
  withRegisters(installHost());
  const plan = await without(LEFT);
  const intents = await run(FIRST, strict({ ...plan, notes: [] }));
  assert.ok(intents.some(intent => intent.type === 'add-step'), JSON.stringify(intents));
  assert.deepEqual(flagged(intents), [LEFT]);
});

test('the revision tells the model of a journey the ready plan leaves with no screen', async () => {
  const host = withRegisters(installHost());
  definition(host, await without(LEFT));
  changes(host, [{ changeId: 'rule:x', kind: 'rule', op: 'changed', entity: '', source: 's' }]);
  const asked = await request(REVISION);
  assert.equal(asked.humanPrompt!.split(`journeys.${LEFT}`).length - 1, 1, asked.humanPrompt);
});

test('without registers a journey with no screen is not asked for', async () => {
  const host = installHost();
  const full = await loadWholeL4(MODULE);
  const all = await complete([vehicles]);
  definition(host, { ...all, pages: cited([vehicles], full, [LEFT]) });
  changes(host, []);
  const [intent] = await run(REVISION);
  assert.ok(!JSON.stringify(intent).includes(`journeys.${LEFT}`), JSON.stringify(intent));
});

/** A journey of the work over a register: `kind` 'see' only reads it, 'create' only fills it in. */
function overRegister(host: Host, journeyId: string, stepOfIt: object): void {
  put(host, `journeys/${journeyId}.defs.ts`, {
    schemaVersion: '2026-09-10-ns5-journey-v1', journeyId,
    business: { actorRef: 'gestor', title: journeyId, goal: journeyId, entry: { mode: 'coldStart' }, steps: [stepOfIt], outcome: { statement: 's', evidence: [] } },
  });
  edit(host, 'journeys/index.defs.ts', value => value.journeys.push({ journeyId, actorRef: 'gestor', title: journeyId }));
}

test('a journey that only looks a register up still asks for a screen', async () => {
  const host = withRegisters(installHost());
  const plan = await complete([vehicles]);
  overRegister(host, 'verExtintores', { stepId: 'list', kind: 'locate', entity: 'Extintor', title: 'Ver', description: 'Ver.' });
  assert.deepEqual(flagged(await run(FIRST, strict({ ...plan, notes: [] }))), ['verExtintores']);
});

test('a journey that only registers does not go back to the model', async () => {
  const host = withRegisters(installHost());
  const plan = await complete([vehicles]);
  overRegister(host, 'cadastrarExtintor', { stepId: 'create', kind: 'act', effect: 'create', entity: 'Extintor', title: 'Cadastrar', description: 'Cadastrar.' });
  assert.deepEqual(flagged(await run(FIRST, strict({ ...plan, notes: [] }))), []);
});

test('a ready Settings screen that only has registers keeps its old id on a revision', async () => {
  const host = withRegisters(installHost());
  const old: PlanPageDraft = { ...codePage(), pageId: 'baseTables' };
  definition(host, { ...await complete([vehicles]), pages: [vehicles, old] });
  changes(host, [{ changeId: 'rule:x', kind: 'rule', op: 'changed', entity: '', source: 's' }]);
  await accepted(REVISION, { pages: [], removePages: [], removeActs: [], withoutScreen: [], notes: [] });
  assert.deepEqual(round(host, 1).plan.pages.map(p => p.pageId), ['vehicles', 'baseTables']);
  assert.deepEqual(round(host, 1).removed, []);
});
