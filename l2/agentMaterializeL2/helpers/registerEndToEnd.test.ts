/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/registerEndToEnd.test.ts" enhancement="_blank"/>
import { TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

/**
 * l2_d2_409 s7: register pages from the plan to the screens, by the real steps of agentDefsL2 and then of
 * agentMaterializeL2 over one store in memory. No model: the only answers are the recorded translation and help.
 * The compiler of the Studio is faked. The module is invented: pages with 3, 4, 5 and 6 registers.
 *
 * REGISTER_SCREENS_DIR writes the generated files of every case there, for the browser.
 * REGISTER_PLAN_DIR adds the Settings pages of a recorded plan: `<dir>/l4/<module>/…` and
 * `<dir>/envio/gravado/{frontend,backend}.json`.
 * REGISTER_DESIGN_SYSTEM=<designSystem.ts> gives the project of the store that design system.
 */

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { BACKEND_PLAN_SCHEMA_VERSION, type PlanRegister, type PlanRegisterField } from '/_102035_/l2/solution/plan/types.js';
import { createAgent as d2Entry } from '/_102020_/l2/agentDefsL2/steps/entry10/agentD2Entry.js';
import { createAgent as d2Input } from '/_102020_/l2/agentDefsL2/steps/input20/agentD2Input.js';
import { createAgent as d2Pages } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2Pages.js';
import { createAgent as d2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2Bff.js';
import { createAgent as d2Shared } from '/_102020_/l2/agentDefsL2/steps/shared60/agentD2Shared.js';
import { createAgent as d2Contracts } from '/_102020_/l2/agentDefsL2/steps/contracts70/agentD2Contracts70.js';
import { createAgent as d2Finalize } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import { parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { buildM4PlannedSteps } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { studioSharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { gateM4PageSource, m4MoleculeEvents } from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';
import { registerSharedClassName } from '/_102020_/l2/helpers/registers/sharedSource.js';
import { registerLayout } from '/_102020_/l2/helpers/registers/layout.js';
import { applyTranslatedI18nBlock, collectPending, extractI18nBlock } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageCore.js';
import { sourceWithoutLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguagePages.js';

const BASE = fileURLToPath(new URL('../../../../', import.meta.url));
const real = (file: string) => readFileSync(path.join(BASE, file), 'utf8');
const PROJECT = 102047;
const DEVICES = ['desktop', 'mobile'] as const;
const SCREENS_DIR = process.env.REGISTER_SCREENS_DIR;
const PLAN_DIR = process.env.REGISTER_PLAN_DIR;
const DESIGN_SYSTEM = process.env.REGISTER_DESIGN_SYSTEM;

const at = (level: number, folder: string, shortName: string, extension: string, project = PROJECT): Ns5FileInfo => ({ project, level, folder, shortName, extension });
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const defsText = (value: unknown) => `export const data = ${JSON.stringify(value)} as const;\n`;

interface PlanPageFile { pageId: string; registers?: Array<{ entity: string }>; [key: string]: unknown }
interface Case { module: string; l4: Record<string, string>; frontend: { pages: PlanPageFile[] } & Record<string, unknown>; backend: { registers: PlanRegister[] } & Record<string, unknown> }

// ---- the invented module ----

const MODULE = 'aeroclube';
const ENTITIES = ['Socio', 'Carretel', 'Sede', 'Modelo', 'Fabricante', 'Turma'] as const;
const PAGES = [['trio', 3], ['quarteto', 4], ['quinteto', 5], ['sexteto', 6]] as const;

/** One name per page: `planRegisters` keeps a single register of each entity. */
const entityOf = (base: string, pageId: string) => `${base}${pageId.charAt(0).toUpperCase()}${pageId.slice(1)}`;

/** One ontology field, the shape `planRegisters` reads back from a register field. */
function ontologyFields(items: readonly PlanRegisterField[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const item of items) {
    out[item.key] = {
      type: item.type, title: item.title,
      ...(item.required ? { required: true } : {}),
      ...(item.list ? { collection: true } : {}),
      ...(item.values ? { values: item.values } : {}),
      ...(item.refersTo ? { to: [item.refersTo.entity] } : {}),
      ...(item.maxLength === undefined ? {} : { maxLength: item.maxLength }),
      ...(item.fields ? { fields: ontologyFields(item.fields) } : {}),
    };
  }
  return out;
}

function registerOf(base: string, pageId: string): PlanRegister {
  const entity = entityOf(base, pageId);
  const field = (key: string, title: string, type: string, extra: Partial<PlanRegisterField> = {}): PlanRegisterField =>
    ({ key, field: `${entity}.details.${key}`, title, type, required: false, ...extra });
  const member = base === 'Socio';
  const kind = member || base === 'Turma' ? 'crudDeactivate' : 'crud';
  const fields = member ? [
    field('name', 'Nome', 'string', { required: true, maxLength: 80 }), field('notes', 'Observações', 'text'),
    field('flights', 'Voos', 'integer', { required: true }), field('weight', 'Peso', 'number'), field('fee', 'Mensalidade', 'money', { required: true }),
    field('solo', 'Voa solo', 'boolean', { required: true }), field('joined', 'Entrada', 'date', { required: true }),
    field('checked', 'Última vistoria', 'timestamp', { required: true }),
    field('level', 'Nível', 'enum', { required: true, values: [{ value: 'novice', title: 'Novato' }, { value: 'pilot', title: 'Piloto' }] }),
    field('winds', 'Ventos', 'enum', { list: true, values: [{ value: 'sea', title: 'Mar' }, { value: 'hill', title: 'Serra' }] }),
    field('tutor', 'Instrutor', 'record', { required: true, refersTo: { entity: entityOf('Carretel', pageId), display: 'name' } }),
    field('consent', 'Consentimento de privacidade', 'object', { fields: [
      field('consentedAt', 'Data e hora do consentimento', 'timestamp', { required: true }),
      field('consentVersion', 'Versão da política', 'string', { required: true }),
      field('channel', 'Forma de obtenção', 'string'),
    ] }),
  ] : [
    field('name', 'Nome', 'string', { required: true, maxLength: 40 }), field('size', 'Tamanho', 'number'), field('cost', 'Custo', 'money'),
  ];
  const names = ['list', 'create', 'update', ...(kind === 'crud' ? ['delete'] : ['deactivate', 'reactivate']), ...(member ? ['options'] : [])] as const;
  return {
    entity, kind, pageId, step: `settings_${pageId}.keep${entity}`, store: { in: 'module', table: `${MODULE}_${entity.toLowerCase()}` }, display: 'name',
    fields, readOnly: [], inUse: kind === 'crud' ? null : { field: `${entity}.inUse`, on: true, off: false, where: 'module' },
    unique: [], matchBy: [], pointedAtBy: [], search: member ? ['name'] : [], filters: member ? ['level', 'solo'] : [], order: ['name'], rules: [],
    operations: names.map(name => ({ name, operationId: `web.${pageId}.${name}${entity}`, route: `${MODULE}.${pageId}.${name}${entity}` })),
  } as PlanRegister;
}

/** The L4 around the registers of a plan: one actor and one journey per page, one grant of the organization per register. */
function aroundThePlan(moduleName: string, registers: PlanRegister[], actorOf: (register: PlanRegister) => string) {
  const actors = [...new Set(registers.map(actorOf))];
  const entities = [...new Set(registers.map(register => register.entity))];
  return {
    'access.defs.ts': defsText({ schemaVersion: '2026-09-12-ns5-access-v3', moduleName, actors: actors.map(actorId => ({ actorId, kind: 'internal', origin: 'named', title: actorId, description: actorId, personEntity: '' })),
      grants: actors.flatMap(actor => entities.filter(entity => registers.some(row => row.entity === entity && actorOf(row) === actor)).map(entity => ({
        grantId: `${actor}${entity}`, actorRef: actor, title: entity, description: entity, entityRefs: [entity],
        dataScope: { mode: 'organization', description: 'All.' }, disclosure: { mode: 'fullRecord', description: 'All of it.' } }))) }),
    'integration.defs.ts': defsText({ schemaVersion: '2026-09-12-ns5-integration-v2', moduleName, inbound: [], outbound: [], plugins: [] }),
    'rules.defs.ts': defsText({ schemaVersion: '2026-09-16-ns5-rules-v2', moduleName, rules: {} }),
  };
}

function inventedCase(languages: string[] = ['pt-BR']): Case {
  const registers = PAGES.flatMap(([pageId, count]) => ENTITIES.slice(0, count).map(base => registerOf(base, pageId)));
  const ofPage = (pageId: string) => registers.filter(row => row.pageId === pageId);
  const journeys = PAGES.map(([pageId]) => ({
    schemaVersion: '2026-09-10-ns5-journey-v1', journeyId: `settings_${pageId}`, group: 'settings', tables: ofPage(pageId).map(row => ({ entity: row.entity, maintenance: 'CRUD' })),
    business: { actorRef: pageId, title: `settings_${pageId}`, goal: 'x', entry: { mode: 'coldStart' },
      steps: ofPage(pageId).map(row => ({ stepId: `keep${row.entity}`, kind: row.kind, entity: row.entity, title: row.entity, description: 'x' })) },
  }));
  const l4: Record<string, string> = {
    ...aroundThePlan(MODULE, registers, register => register.pageId),
    'module.defs.ts': defsText({ schemaVersion: '2026-09-10-ns5-module-v2', moduleName: MODULE, title: 'Aeroclube', userLanguage: 'pt-BR', productLanguages: languages, defaultLanguage: 'pt-BR', sourcePrompt: 'Um clube.' }),
    'workflows.defs.ts': defsText({ schemaVersion: '2026-09-17-ns5-workflows-v3', moduleName: MODULE, processes: [], journeyDecisions: [] }),
    'journeys/index.defs.ts': defsText({ schemaVersion: '2026-09-10-ns5-journey-v1', moduleName: MODULE, journeys: journeys.map(row => ({ journeyId: row.journeyId, actorRef: row.business.actorRef, title: row.journeyId })) }),
    'ontology/index.defs.ts': defsText({ schemaVersion: '2026-09-17-ns5-ontology-v3.1', moduleName: MODULE, businessDomain: 'A club.', entities: registers.map(row => ({ entityId: row.entity, kind: 'entity', class: 'core' })), relationships: [] }),
  };
  for (const journey of journeys) l4[`journeys/${journey.journeyId}.defs.ts`] = defsText(journey);
  for (const row of registers) {
    l4[`ontology/${row.entity}.defs.ts`] = defsText({
      schemaVersion: '2026-09-17-ns5-ontology-v3.1', moduleName: MODULE, entityId: row.entity, title: row.entity, description: row.entity, displayField: 'details.name', relationships: {},
      capabilities: { create: 'create', update: 'update' }, rules: [], kind: 'entity', class: 'core', storage: { target: 'moduleDatabase', table: `${MODULE}_${row.entity.toLowerCase()}`, kind: 'relational' },
      record: { fields: {
        id: { type: 'uuid', required: true, title: 'Id', derived: true },
        version: { type: 'integer', required: true, derived: true },
        details: { type: 'object', required: true, title: 'Details', fields: ontologyFields(row.fields) },
      } },
    });
  }
  const pages: PlanPageFile[] = PAGES.map(([pageId]) => ({
    pageId, label: 'Configurações', icon: 'box', actors: [pageId], explain: { short: 'Cadastros do clube.', more: 'Use para manter os registros do clube.' }, shows: [], does: [],
    contract: `l2/${MODULE}/web/contracts/${pageId}.defs.ts`,
    registers: ofPage(pageId).map(row => ({ entity: row.entity, title: `${row.entity}s`, singular: row.entity, explain: `Os registros de ${row.entity}.`, confirm: `Confirma em ${row.entity}?` })),
  }));
  return { module: MODULE, l4, frontend: { schemaVersion: '2026-12-23-frontend-v2', moduleName: MODULE, frontend: 'web', pages, withoutScreen: [] },
    backend: { schemaVersion: BACKEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, operations: [], tables: [], registers } };
}

/** The Settings pages of a recorded plan; its other pages ask a model and stay out. Grants are invented here. */
function recordedCase(dir: string): Case {
  const json = (name: string) => JSON.parse(readFileSync(path.join(dir, 'envio/gravado', name), 'utf8'));
  const [moduleName] = readdirSync(path.join(dir, 'l4'));
  const root = path.join(dir, 'l4', moduleName!);
  const l4: Record<string, string> = {};
  for (const folder of ['', 'journeys', 'ontology']) {
    for (const name of readdirSync(path.join(root, folder))) if (name.endsWith('.defs.ts')) l4[path.posix.join(folder, name)] = readFileSync(path.join(root, folder, name), 'utf8');
  }
  // the recorded folder keeps only the journeys of the registers
  const index = 'journeys/index.defs.ts';
  const listed = JSON.parse(/= (\{[\s\S]*\}) as const/u.exec(l4[index]!)![1]!) as { journeys: Array<{ journeyId: string }> };
  l4[index] = defsText({ ...listed, journeys: listed.journeys.filter(row => l4[`journeys/${row.journeyId}.defs.ts`]) });
  const frontend = json(`${FRONTEND_PLAN_FILE}.json`);
  frontend.pages = frontend.pages.filter((page: PlanPageFile) => page.registers?.length);
  const backend = json('backend.json');
  const actors = new Map<string, string>(frontend.pages.map((page: PlanPageFile) => [page.pageId, (page.actors as string[])[0]!]));
  for (const [name, text] of Object.entries(aroundThePlan(moduleName!, backend.registers, register => actors.get(register.pageId)!))) l4[name] ??= text;
  const entities = readdirSync(path.join(root, 'ontology')).map(name => name.replace('.defs.ts', ''));
  l4['ontology/index.defs.ts'] ??= defsText({ schemaVersion: '2026-09-17-ns5-ontology-v3.1', moduleName, businessDomain: 'x', entities: entities.map(entityId => ({ entityId, kind: 'entity', class: 'core' })), relationships: [] });
  return { module: moduleName!, l4, frontend, backend };
}

// ---- the Studio in memory ----

function studio(plan: Case) {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    files[key] = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) ?? '', getValueInfo: async () => ({ content: contents.get(key) ?? '' }) };
    return files[key];
  };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: PROJECT,
    events: { fireFileAction: () => undefined, addEventListener: () => undefined },
    editor: { models: {}, getKeyModel: () => '' },
    stor: {
      files, getKeyToFile: keyOf,
      convertFileToFileReference: (info: Ns5FileInfo) => `_${info.project}_/l${info.level}/${info.folder}/${info.shortName}${info.extension}`,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { delete files[keyOf(file)]; contents.delete(keyOf(file)); },
        removeDir: async (project: number, level: number, folder: string) => Object.keys(files).filter(key => key.startsWith(`${project}_${level}_${folder}/`)),
      },
    },
  };
  const l4 = (relative: string, content: string) => {
    const full = `${plan.module}/${relative}`;
    const slash = full.lastIndexOf('/');
    const name = full.slice(slash + 1);
    const extension = name.endsWith('.defs.ts') ? '.defs.ts' : '.json';
    add(at(4, full.slice(0, slash), name.slice(0, -extension.length), extension), content);
  };
  if (DESIGN_SYSTEM) add(at(2, '', 'designSystem', '.ts'), readFileSync(DESIGN_SYSTEM, 'utf8'));
  for (const [name, content] of Object.entries(plan.l4)) l4(name, content);
  l4(`${FRONTEND_PLAN_FILE}.json`, JSON.stringify(plan.frontend));
  l4('backend.json', JSON.stringify(plan.backend));
  l4(`${TOBE_FRONTEND_PLAN_FILE}.json`, JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: plan.module, notes: [], tasks: plan.frontend.pages.map(page => ({ item: `page:${page.pageId}`, do: 'create', why: 'new' })) }));
  for (const step of ['shared40', 'pages50', 'help65']) for (const name of ['prompt', 'promptRepair']) add(at(2, `agentMaterializeL2/steps/${step}`, name, '.md', 102020), real(`mls-102020/l2/agentMaterializeL2/steps/${step}/${name}.md`));
  add(at(4, 'collabux', 'forms', '.md', 102020), '# form guide');
  add(at(1, 'mdm/defs', 'ontology', '.ts', 102034), real('mls-102034/l1/mdm/defs/ontology.ts'));
  add(at(5, '', 'config', '.json'), `${JSON.stringify({ projects: { [PROJECT]: { modules: [{ moduleId: plan.module }] } } }, null, 2)}\n`);
  const read = (info: Ns5FileInfo) => contents.get(keyOf(info));
  const has = (info: Ns5FileInfo) => keyOf(info) in files;
  const web = (pageId: string, folder: string, extension = '.ts') => at(2, `${plan.module}/web/${folder}`, pageId, extension);
  const sources = () => Object.fromEntries(plan.frontend.pages.flatMap(({ pageId }) => [web(pageId, 'shared'), ...DEVICES.map(device => web(pageId, `${device}/page11`))])
    .map(info => [keyOf(info), read(info)]));
  return { add, read, has, web, sources, contents, plan };
}
type Studio = ReturnType<typeof studio>;

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;

/** agentDefsL2 step by step, `stopAfter` of them. A step that asks a model would add an agent: none may. */
async function define(stor: Studio, stopAfter = Infinity): Promise<number> {
  const compiles = { compile: async (_identity: unknown, sources: Array<{ path: string }>, hashes: Map<string, string>) => sources.map(source => ({ path: source.path, sha256: hashes.get(source.path)!, status: 'passed' as const, diagnostics: [] })) };
  const agents = [d2Entry(), d2Input(), d2Pages(), d2Bff(), d2Shared(), d2Contracts(), d2Finalize(compiles as never)];
  const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;
  let done = 0;
  for (const agent of agents) {
    if (done >= stopAfter) return done;
    const intents: any[] = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ project: PROJECT, module: stor.plan.module, scope: 'all' }));
    const status = intents.find(intent => intent.type === 'update-status');
    assert.equal(status.status, 'completed', `${agent.agentName}: ${status.traceMsg}`);
    assert.deepEqual(intents.filter(intent => intent.type === 'add-step' && intent.step.type === 'agent'), [], agent.agentName);
    assert.doesNotMatch(status.traceMsg ?? '', /REFUSED/u);
    done += 1;
  }
  return done;
}

/** The molecules the defs name, as the library has them. */
function addMolecules(stor: Studio): void {
  for (const { pageId } of stor.plan.frontend.pages) for (const device of DEVICES) {
    const defs = parseD2Page11Definition(stor.read(stor.web(pageId, `${device}/page11`, '.defs.ts'))!).definition;
    for (const choice of Object.values(defs.molecules).flat()) {
      const group = choice.preferred.split('--')[0]!;
      const index = real(`mls-102040/l2/molecules/${group}/index.defs.ts`);
      stor.add(at(2, `molecules/${group}`, 'index', '.defs.ts', 102040), index);
      const usage = /usageContract\s*=\s*'\/_102020_\/l2\/(aura\/molecules\/skills\/[^/]+)\/usage'/u.exec(index)?.[1];
      if (usage) stor.add(at(2, usage, 'usage', '.ts', 102020), real(`mls-102020/l2/${usage}/usage.ts`));
    }
  }
}

/** The recorded translation: every text of the catalogue with the language in front, the {…} places kept. */
function translation(human: string) {
  const languages = /Add languages: (.+)/u.exec(human)![1]!.split(', ');
  const source = JSON.parse(/const pageMessage_\w+ = (\{[\s\S]*?\n\});/u.exec(human)![1]!) as Record<string, string>;
  const blocks = languages.map(language => `const pageMessage_${language.replace(/-/gu, '_')} = ${JSON.stringify(Object.fromEntries(Object.entries(source).map(([key, text]) => [key, `[${language}] ${text}`])), null, 2)};`);
  return { type: 'flexible', result: { i18n: ['/// **collab_i18n_start**', ...blocks, '/// **collab_i18n_end**'].join('\n') } };
}

const M4_STEPS: Record<string, string> = { agentM4Entry: 'entry10', agentM4Input: 'input20', agentM4Shared: 'shared40', agentM4SharedPage: 'shared40', agentM4ChainPage: 'shared40', agentM4Pages: 'pages50', agentM4PagesPage: 'pages50', agentM4Review: 'review55', agentM4ReviewPage: 'review55', agentM4Help: 'help65', agentM4Nav: 'nav67', agentM4Finalize: 'finalize70' };

/** One run of agentMaterializeL2; `stopAfter`: interrupted after that many step executions. */
async function materialize(stor: Studio, stopAfter = Infinity) {
  const ports = [studioSharedPort, studioPagePort];
  const saved = ports.map(port => ({ ...port }));
  for (const port of ports) {
    const writeText = port.writeText;
    port.writeText = async (info, text) => (info.extension === '.ts' ? void stor.add(info, text) : writeText(info, text));
    port.deleteText = async info => { await mls.stor.localStor.deleteFile(info as never); };
    port.declarations = async () => [];
    port.compile = async info => ({ errors: [], declaration: info.folder.endsWith('/web/shared') ? 'export declare class Shared {}\n' : null });
  }
  try {
    const agents: Record<string, any> = {};
    for (const [name, folder] of Object.entries(M4_STEPS)) agents[name] = (await import(`/_102020_/l2/agentMaterializeL2/steps/${folder}/${name}.js`)).createAgent();
    const steps = buildM4PlannedSteps({ project: PROJECT, module: stor.plan.module }, {}).map((step, index) => ({ ...step, stepId: index + 2 })) as Array<mls.msg.AIAgentStep & { msg?: string }>;
    const calls: string[] = [];
    let executed = 0;
    let id = 100;
    const take = (intents: any[], current: mls.msg.AIAgentStep & { msg?: string }) => {
      for (const intent of intents) {
        if (intent.type === 'add-step') steps.push({ ...intent.step, stepId: id++ });
        else if (intent.type === 'update-status') { current.status = intent.status; current.msg = intent.traceMsg; }
      }
    };
    while (executed < stopAfter) {
      const done = new Set(steps.filter(step => step.status === 'completed').map(step => step.planning?.planId));
      const step = steps.find(item => item.type === 'agent' && ['waiting_human_input', 'waiting_dependency'].includes(item.status as string) && (item.planning?.dependsOn ?? []).every(planId => done.has(planId)));
      if (!step) break;
      executed += 1;
      assert.ok(executed < 300, 'the plan ends');
      step.status = 'in_progress';
      const agent = agents[step.agentName];
      const out: any[] = await agent.beforePromptStep(agent, context, step, step, 1);
      const prompt = out.find(intent => intent.type === 'prompt_ready') as { humanPrompt: string } | undefined;
      if (!prompt) { take(out, step); continue; }
      const unit = JSON.parse(step.prompt || '{}') as { pageId?: string };
      const translating = !!unit.pageId && step.agentName === 'agentM4PagesPage' && prompt.humanPrompt.startsWith('Add languages:');
      calls.push(translating ? `translate ${unit.pageId}` : `${step.agentName} ${unit.pageId ?? ''}`.trim());
      step.interaction = { payload: [translating ? translation(prompt.humanPrompt) : {}], trace: [] } as unknown as mls.msg.AIAgentStep['interaction'];
      take(await agent.afterPromptStep(agent, context, step, step, 1), step);
    }
    const final = steps.find(step => step.agentName === 'agentM4Finalize');
    const failed = steps.filter(step => step.type === 'agent' && step.status === 'failed').map(step => `${step.agentName}: ${step.msg}`);
    return { executed, calls: calls.sort(), status: final?.status as string, text: final?.msg ?? '', failed };
  } finally {
    ports.forEach((port, index) => Object.assign(port, saved[index]));
  }
}

async function wholeWay(plan: Case) {
  const stor = studio(plan);
  await define(stor);
  addMolecules(stor);
  const run = await materialize(stor);
  assert.equal(run.status, 'completed', `${run.text}\n${run.failed.join('\n')}`);
  assert.deepEqual(run.failed, []);
  return { stor, run };
}

function moleculeEvents(tags: string[]): Record<string, string[]> {
  return Object.fromEntries(tags.map(tag => {
    const [group, name] = tag.split('--');
    return [tag, m4MoleculeEvents(real(`mls-102040/l2/molecules/${group}/${name}.ts`))];
  }));
}

/** The gate of the screens over what was written, against the page11 the defs step wrote. */
function gate(stor: Studio): number {
  const languages = /"productLanguages":\s*\[([^\]]*)\]/u.exec(stor.plan.l4['module.defs.ts']!)![1]!.split(',').map(item => item.trim().replace(/"/gu, '').toLowerCase());
  let pages = 0;
  for (const { pageId } of stor.plan.frontend.pages) for (const device of DEVICES) {
    const page11 = parseD2Page11Definition(stor.read(stor.web(pageId, `${device}/page11`, '.defs.ts'))!).definition;
    const issues = gateM4PageSource(stor.read(stor.web(pageId, `${device}/page11`))!, {
      project: PROJECT, module: stor.plan.module, pageId, device, page11: page11 as never,
      sharedClassName: registerSharedClassName(stor.plan.module, pageId), locales: languages, tokens: ['border-default'],
      sharedSource: stor.read(stor.web(pageId, 'shared'))!,
      moleculeEvents: moleculeEvents(Object.values(page11.molecules).flat().map(choice => choice.preferred)),
    });
    assert.deepEqual(issues, [], `${pageId} ${device}`);
    pages += 1;
  }
  return pages;
}

/** The generated shared, contracts and screens compile together against the real platform. */
function compile(stor: Studio): void {
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(BASE, 'test/tsconfig.runtime.json'), ts.sys.readFile).config, ts.sys, path.join(BASE, 'test'),
  );
  const l2 = path.join(BASE, `mls-${PROJECT}/l2`);
  const files = new Map(stor.plan.frontend.pages.flatMap(({ pageId }) => [
    stor.web(pageId, 'contracts', '.defs.ts'), stor.web(pageId, 'shared'), ...DEVICES.map(device => stor.web(pageId, `${device}/page11`)),
  ]).map(info => [path.join(l2, info.folder, `${info.shortName}${info.extension}`), stor.read(info)!] as const));
  const host = ts.createCompilerHost(config.options);
  const { fileExists, readFile, getSourceFile, directoryExists } = host;
  host.fileExists = name => files.has(name) || fileExists.call(host, name);
  host.readFile = name => files.get(name) ?? readFile.call(host, name);
  host.directoryExists = name => [...files.keys()].some(file => file.startsWith(`${name}/`)) || directoryExists!.call(host, name);
  host.getSourceFile = (name, version, ...rest) => files.has(name)
    ? ts.createSourceFile(name, files.get(name)!, version, true) : getSourceFile.call(host, name, version, ...rest);
  const program = ts.createProgram([...files.keys()], config.options, host);
  const found = [...files.keys()].flatMap(name => {
    const own = program.getSourceFile(name)!;
    return [...program.getSyntacticDiagnostics(own), ...program.getSemanticDiagnostics(own)]
      .map(item => `${path.relative(l2, name)}:${own.getLineAndCharacterOfPosition(item.start ?? 0).line + 1} ${ts.flattenDiagnosticMessageText(item.messageText, ' ')}`);
  });
  assert.deepEqual(found, []);
}

function writeScreens(stor: Studio, name: string): void {
  if (!SCREENS_DIR) return;
  for (const { pageId } of stor.plan.frontend.pages) {
    for (const info of [stor.web(pageId, 'contracts', '.defs.ts'), stor.web(pageId, 'shared'), ...DEVICES.map(device => stor.web(pageId, `${device}/page11`))]) {
      const target = path.join(SCREENS_DIR, name, 'l2', info.folder, `${info.shortName}${info.extension}`);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, stor.read(info)!);
    }
  }
}

void test('s7: 3, 4, 5 and 6 registers go from the plan to the screens with no model, pass the gate and compile', async () => {
  const { stor, run } = await wholeWay(inventedCase());
  assert.deepEqual(run.calls, []);
  assert.equal(gate(stor), 8);
  compile(stor);
  // the cuts of the count, in the files written
  for (const [pageId, count] of PAGES) for (const device of DEVICES) {
    const source = stor.read(stor.web(pageId, `${device}/page11`))!;
    const layout = registerLayout(count, device);
    assert.equal(source.includes('mode="tabs"'), layout === 'tabs', `${pageId} ${device}`);
    assert.equal(source.includes('<Scene value="registerList"'), layout === 'list', `${pageId} ${device}`);
  }
  writeScreens(stor, 'inventado');
});

void test('s7: a fall after any step of either agent, and the next request ends with the same screens', async () => {
  const whole = await wholeWay(inventedCase());
  const expected = whole.stor.sources();
  for (let stopAfter = 1; stopAfter < 7; stopAfter += 1) {
    const stor = studio(inventedCase());
    await define(stor, stopAfter);
    await define(stor);
    addMolecules(stor);
    assert.equal((await materialize(stor)).status, 'completed', `agentDefsL2 after ${stopAfter}`);
    assert.deepEqual(stor.sources(), expected, `agentDefsL2 after ${stopAfter}`);
  }
  for (let stopAfter = 1; stopAfter < whole.run.executed; stopAfter += 1) {
    const stor = studio(inventedCase());
    await define(stor);
    addMolecules(stor);
    await materialize(stor, stopAfter);
    const again = await materialize(stor);
    assert.equal(again.status, 'completed', `agentMaterializeL2 after ${stopAfter}: ${again.text}`);
    assert.deepEqual(again.failed, []);
    assert.deepEqual(stor.sources(), expected, `agentMaterializeL2 after ${stopAfter}`);
  }
});

void test('s7: a second language from the start: one recorded translation per page, and it comes out', async () => {
  const { stor, run } = await wholeWay(inventedCase(['pt-BR', 'es-ES']));
  // besides one translation per register page, the module asks for its menu and its help, as any module does
  assert.deepEqual(run.calls.filter(call => call.startsWith('translate')), PAGES.map(([pageId]) => `translate ${pageId}`).sort());
  assert.deepEqual([...new Set(run.calls.filter(call => !call.startsWith('translate')))], ['agentM4Help', 'agentM4Nav']);
  console.log(`s7 second language: ${run.calls.join(', ')} | ${run.text.split('\n')[0]}`);
  assert.equal(gate(stor), 8);
  compile(stor);
  for (const { pageId } of stor.plan.frontend.pages) for (const device of DEVICES) {
    const source = stor.read(stor.web(pageId, `${device}/page11`))!;
    assert.match(source, new RegExp(`"${entityOf('Socio', pageId)}\\.field\\.consent\\.consentedAt": "\\[es-es\\] Data e hora do consentimento"`, 'u'));
    assert.doesNotMatch(sourceWithoutLanguage(source, 'es-ES', 'pt-BR'), /es-es|es_es/u);
  }
});

void test('s7: the language agent puts a language on the screens written and taking it out gives the same bytes back', async () => {
  const { stor } = await wholeWay(inventedCase());
  for (const { pageId } of stor.plan.frontend.pages) for (const device of DEVICES) {
    const source = stor.read(stor.web(pageId, `${device}/page11`))!;
    assert.deepEqual(collectPending([{ fileReference: pageId, source }], ['es-ES']).pending, [{ fileReference: pageId, languages: ['es-ES'] }]);
    // the recorded answer: the block it was given, with the new catalogue and its entry
    const block = extractI18nBlock(source)!;
    const written = /const pageMessage_pt_br = (\{[\s\S]*?\n\});/u.exec(block)![1]!;
    const answered = block
      .replace('const pageMessages:', `const pageMessage_es_es: PageMessageType = ${written.replace(/: "/gu, ': "[es] ')};\nconst pageMessages:`)
      .replace("'pt-br': pageMessage_pt_br", "'pt-br': pageMessage_pt_br, 'es-es': pageMessage_es_es");
    const added = applyTranslatedI18nBlock(source, answered);
    assert.match(added, /"save": "\[es\] Salvar"/u);
    assert.deepEqual(ts.transpileModule(added, { reportDiagnostics: true, compilerOptions: { experimentalDecorators: true } }).diagnostics, []);
    assert.equal(sourceWithoutLanguage(added, 'es-ES', 'pt-BR'), source, `${pageId} ${device}`);
  }
});

void test('s7: a register without a grant of the organization is dropped, and its page and the other pages go all the way', async () => {
  const plan = inventedCase();
  // only the page with six registers has this one
  const turma = entityOf('Turma', 'sexteto');
  const grantId = `sexteto${turma}`;
  plan.l4['access.defs.ts'] = plan.l4['access.defs.ts']!.replace(`"grantId":"${grantId}"`, `"grantId":"${grantId}","disclosure_":0`).replace(new RegExp(`("grantId":"${grantId}"[^{]*?)\\{"mode":"organization"`, 'u'), '$1{"mode":"own"');
  const stor = studio(plan);
  await define(stor);
  const log = JSON.parse(stor.read(at(4, plan.module, 'log_l2', '.json'))!) as { lines: Array<{ item: string; why: string; todo: string }> };
  assert.deepEqual(log.lines.map(line => [line.item, line.why, line.todo]), [[`register:${turma}`, 'pages50: noRegister', 'generator']]);
  assert.equal(stor.has(stor.web('sexteto', 'shared', '.defs.ts')), true);
  addMolecules(stor);
  const run = await materialize(stor);
  assert.equal(run.status, 'completed', run.text);
  assert.ok(stor.has(stor.web('sexteto', 'desktop/page11')));
  assert.ok(stor.has(stor.web('quinteto', 'desktop/page11')));
});

void test('s7: the Settings pages of the recorded plan', { skip: !(PLAN_DIR && existsSync(PLAN_DIR)) }, async () => {
  const plan = recordedCase(PLAN_DIR!);
  const { stor, run } = await wholeWay(plan);
  assert.deepEqual(run.calls.filter(call => !call.startsWith('agentM4Help') && !call.startsWith('agentM4Nav')), []);
  assert.equal(gate(stor), plan.frontend.pages.length * DEVICES.length);
  compile(stor);
  writeScreens(stor, 'plano');
});
