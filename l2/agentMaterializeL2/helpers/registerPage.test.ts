/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/registerPage.test.ts" enhancement="_blank"/>

/**
 * l2_d2_409 s6: a module with a register page and a common page, through the real steps of the materializer. The store
 * is in memory, the model and the compiler are faked. Invented module and register.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { withDefsHistory } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';
import ts from 'typescript';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { buildM4PlannedSteps, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { sharedDeclarationInfo, sharedSourceInfo, studioSharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { pageSourceInfo, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4MenuFromPlan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { linkExplainSteps } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { buildD2RegisterDefs, renderD2RegisterContract } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';
import { renderD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { renderD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { readM4Register } from '/_102020_/l2/agentMaterializeL2/helpers/registerPage.js';
import { readRegisterPage } from '/_102020_/l2/helpers/registers/describe.js';
import { sourceWithoutLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguagePages.js';

const KITES = 'cadastros';

/** The register page of the module: the two plans of the L4 and the four defs agentDefsL2 writes by code. */
function addRegisterPage(add: (info: Ns5FileInfo, content: string) => unknown, others: string[]) {
  const route = (name: string) => ({ name, operationId: `${name}Pipa`, route: `${identity.module}.${KITES}.${name}Pipa` });
  const field = (key: string, title: string, extra: object = {}) => ({ key, field: `Pipa.${key}`, title, type: 'string', required: false, ...extra });
  const backend = { registers: [{
    entity: 'Pipa', kind: 'crud', pageId: KITES, step: 'settings.keepPipa', store: { in: 'module' }, display: 'nome',
    fields: [field('nome', 'Nome', { required: true, maxLength: 40 })], readOnly: [] as unknown[], inUse: null, unique: [], matchBy: [],
    pointedAtBy: [], search: [], filters: [], order: ['nome'], rules: [],
    operations: ['list', 'create', 'update', 'delete'].map(route),
  }] };
  const page = (pageId: string, label: string, extra: object = {}) => ({ pageId, label, icon: 'box', actors: ['operador'], does: [] as unknown[], contract: '', ...extra });
  const frontend = {
    schemaVersion: '2026-12-23-frontend-v2', moduleName: identity.module, withoutScreen: [],
    pages: [
      page(KITES, 'Configurações', { registers: [{ entity: 'Pipa', title: 'Pipas', singular: 'Pipa', explain: 'As pipas do clube.', confirm: 'Excluir a pipa?' }] }),
      ...others.map(id => page(id, id, id === OTHER ? { does: [{ kind: 'see', from: [], steps: ['tour.see'] }] } : {})),
    ],
  };
  const write = (name: string, value: unknown) => add(at(4, identity.module, name, '.json'), JSON.stringify(value));
  write('backend', backend);
  write(FRONTEND_PLAN_FILE, frontend);
  const access = {
    actors: [{ actorId: 'operador', title: 'Operador' }],
    grants: [{ grantId: 'operadorPipa', actorRef: 'operador', entityRefs: ['Pipa'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' } }],
  };
  const settingsJourney = {
    journeyId: 'settings', group: 'settings',
    business: { actorRef: 'operador', steps: [{ stepId: 'keepPipa', kind: 'crud', entity: 'Pipa', title: 'Pipas', description: 'As pipas do clube.' }] },
  };
  const pipa = {
    entityId: 'Pipa', kind: 'entity', displayField: 'nome', relationships: {},
    storage: { target: 'moduleDatabase', table: 'pipa' },
    record: { fields: { nome: { type: 'string', title: 'Nome', required: true, maxLength: 40 } } },
  };
  add(at(4, identity.module, 'access', '.defs.ts'), literal('accessDefs', access));
  add(at(4, `${identity.module}/journeys`, 'index', '.defs.ts'), literal('journeysIndex', { journeys: [{ journeyId: 'settings' }] }));
  add(at(4, `${identity.module}/journeys`, 'settings', '.defs.ts'), literal('settingsJourney', settingsJourney));
  add(at(4, `${identity.module}/ontology`, 'index', '.defs.ts'), literal('ontologyIndex', { entities: [{ entityId: 'Pipa' }] }));
  add(at(4, `${identity.module}/ontology`, 'Pipa', '.defs.ts'), literal('pipaEntity', pipa));
  const made = buildD2RegisterDefs({
    module: identity.module, pageId: KITES, userLanguage: 'pt-BR', description: readRegisterPage((backend as { registers: never }).registers, frontend as never, KITES),
    grants: [{ grantId: 'operadorPipa', actorRef: 'operador', entityRefs: ['Pipa'], dataScope: { mode: 'organization' } }],
    journeys: [{ journeyId: 'settings', business: { actorRef: 'operador', steps: [{ stepId: 'keepPipa' }] } }] as never,
  });
  add(defs(KITES, 'web/contracts'), renderD2RegisterContract({ ...identity, pageId: KITES }, made.contract));
  add(defs(KITES, 'web/shared'), renderD2SharedV2({ ...identity, pageId: KITES }, made.shared));
  for (const device of ['desktop', 'mobile'] as const) {
    add(defs(KITES, `web/${device}/page11`), renderD2Page11Definition({ ...identity, pageId: KITES, device }, made.page11[device]));
    for (const tag of Object.values(made.page11[device].molecules).flat()) {
      const group = tag.preferred.split('--')[0];
      add(at(2, `molecules/${group}`, 'index', '.defs.ts', 102040), real(`mls-102040/l2/molecules/${group}/index.defs.ts`));
    }
  }
  return { backend, frontend, write };
}

/** The model translating a catalogue: every text gets the language in front. */
function translation(human: string) {
  const languages = /Add languages: (.+)/u.exec(human)![1].split(', ');
  const source = JSON.parse(/const pageMessage_\w+ = (\{[\s\S]*?\n\});/u.exec(human)![1]) as Record<string, string>;
  const blocks = languages.map(language => {
    const out = Object.fromEntries(Object.entries(source).map(([key, text]) => [key, `[${language}] ${text}`]));
    return `const pageMessage_${language.replace(/-/gu, '_')} = ${JSON.stringify(out, null, 2)};`;
  });
  return { type: 'flexible', result: { i18n: ['/// **collab_i18n_start**', ...blocks, '/// **collab_i18n_end**'].join('\n') } };
}

interface Fixture { project: number; module: string; knownMolecules: string[]; pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }> }

const invented = (text: string) => text.replaceAll('controleEstoque', 'lojaInventada').replaceAll('ControleEstoque', 'LojaInventada').replaceAll('controle-estoque', 'loja-inventada');
const local = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const BASE = new URL('../../../../', import.meta.url);
const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
const source = (path: string) => (JSON.parse(invented(local(path))) as { source: string }).source;
const fixture = JSON.parse(invented(local('../steps/input20/fixtures/controleEstoque.json'))) as Fixture;
const sharedRef = source('../steps/shared40/fixtures/produtosShared.json');
const screenRef = { desktop: source('../steps/pages50/fixtures/produtosDesktop.json'), mobile: source('../steps/pages50/fixtures/produtosMobile.json') };
const declaration = (JSON.parse(invented(local('../steps/pages50/fixtures/produtosDesktop.json'))) as { sharedDeclaration: string }).sharedDeclaration;
const identity = { project: fixture.project, module: fixture.module };
const at = (level: number, folder: string, shortName: string, extension: string, project = identity.project): Ns5FileInfo => ({ project, level, folder, shortName, extension });
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const literal = (name: string, value: unknown) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const;\n`;
const RUN = `${identity.project}_2_${identity.module}/pipeline/agentMaterializeL2/`;
// Only `produtos` has recorded screens, so it is the one that goes missing and comes back.
const [OTHER, PAGE] = ['movimentacoes', 'produtos'];
const COMMAND = `@@agentMaterializeL2 ${identity.module}`;

const HELP = at(2, `${identity.module}/web`, 'help', '.json');
const CONFIG = at(5, '', 'config', '.json');
const ABOUT = pageSourceInfo(identity, 'about', 'desktop');
const screen = (pageId: string, device: 'desktop' | 'mobile') => pageSourceInfo(identity, pageId, device);
const defs = (pageId: string, folder: string) => at(2, `${identity.module}/${folder}`, pageId, '.defs.ts');

const row = (stepId: string, title: string, text: string) => ({ stepId, title: { 'pt-BR': title }, text: { 'pt-BR': text } });
const HELP_ABOUT = row('why', 'Para quê', 'Texto do L4.');
const HELP_WHAT = row('what', 'O que é', 'Texto do modelo.');
const journey = (journeyId: string, steps: unknown[]) => literal(`${journeyId}Journey`, { journeyId, business: { actorRef: 'operador', title: journeyId === 'aboutModule' ? 'Sobre' : 'Visão', steps } });

async function studio(languages: string[] = ['pt-BR']) {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    files[key] = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) ?? '', getValueInfo: async () => ({ content: contents.get(key) ?? '' }) };
    return files[key];
  };
  const drop = (info: Ns5FileInfo) => { delete files[keyOf(info)]; contents.delete(keyOf(info)); };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: identity.project,
    events: { fireFileAction: () => undefined, addEventListener: () => undefined },
    editor: { models: {}, getKeyModel: () => '' },
    stor: {
      files,
      getKeyToFile: keyOf,
      convertFileToFileReference: (info: Ns5FileInfo) => `_${info.project}_/l${info.level}/${info.folder}/${info.shortName}${info.extension}`,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { drop(file); },
        removeDir: async (project: number, level: number, folder: string) => Object.keys(files).filter(key => key.startsWith(`${project}_${level}_${folder}/`) && (files[key] as { status: string }).status !== 'deleted'),
      },
    },
  };
  const folders = { contract: 'web/contracts', shared: 'web/shared', desktop: 'web/desktop/page11', mobile: 'web/mobile/page11' } as const;
  for (const [pageId, page] of Object.entries(fixture.pages)) {
    for (const [kind, folder] of Object.entries(folders)) add(defs(pageId, folder), page[kind as keyof typeof page]);
    for (const info of [sharedSourceInfo(identity, pageId), screen(pageId, 'desktop'), screen(pageId, 'mobile')]) add(info, 'on disk');
    add(sharedDeclarationInfo(identity, pageId), declaration);
  }
  add(at(2, `${identity.module}/pipeline/agentDefsL2`, 'pipeline', '.json'), JSON.stringify({ status: 'complete' }));
  for (const step of ['shared40', 'pages50', 'help65']) for (const name of ['prompt', 'promptRepair']) add(at(2, `agentMaterializeL2/steps/${step}`, name, '.md', 102020), local(`../steps/${step}/${name}.md`));
  add(at(4, 'collabux', 'forms', '.md', 102020), '# form guide');
  add(at(1, 'mdm/defs', 'ontology', '.ts', 102034), real('mls-102034/l1/mdm/defs/ontology.ts'));
  for (const group of new Set(fixture.knownMolecules.map(tag => tag.split('--')[0]))) {
    const index = real(`mls-102040/l2/molecules/${group}/index.defs.ts`);
    add(at(2, `molecules/${group}`, 'index', '.defs.ts', 102040), index);
    const usage = /usageContract\s*=\s*'\/_102020_\/l2\/(aura\/molecules\/skills\/[^/]+)\/usage'/u.exec(index)?.[1];
    if (usage) add(at(2, usage, 'usage', '.ts', 102020), real(`mls-102020/l2/${usage}/usage.ts`));
  }
  const speaks = (productLanguages: string[]) => add(at(4, identity.module, 'module', '.defs.ts'), literal('moduleDefs', { title: 'Loja', userLanguage: 'pt-BR', productLanguages }));
  speaks(languages);
  add(at(4, `${identity.module}/journeys`, 'aboutModule', '.defs.ts'), journey('aboutModule', [{ stepId: 'why', kind: 'explain', entity: 'Coisa', title: 'Para quê', description: 'Texto do L4.' }]));
  add(at(4, `${identity.module}/journeys`, 'tour', '.defs.ts'), journey('tour', [{ stepId: 'what', kind: 'explain', entity: 'Coisa', title: 'O quê', description: 'Intenção escrita no L4.' }, { stepId: 'see', kind: 'view', entity: 'Coisa', title: 'Ver', description: 'Ver.' }]));
  const ids = Object.keys(fixture.pages);
  add(at(4, `${identity.module}/pool/l2/web`, 'menu', '.json'), JSON.stringify({ tree: ids.map(id => ({ id, kind: 'page', label: id })), authorities: { operador: [PAGE, OTHER] }, meta: { journeys: { tour: [OTHER] } } }));
  add(CONFIG, `${JSON.stringify({ projects: { [identity.project]: { modules: [{ moduleId: identity.module }] } } }, null, 2)}\n`);
  const inEvery = (entry: typeof HELP_ABOUT) => ({ ...entry, title: Object.fromEntries(languages.map(language => [language, entry.title['pt-BR']])), text: Object.fromEntries(languages.map(language => [language, entry.text['pt-BR']])) });
  add(HELP, JSON.stringify({ schemaVersion: '2026-12-06-help-v1', pages: { about: [inEvery(HELP_ABOUT)], [OTHER]: [inEvery(HELP_WHAT)] } }));

  const read = (info: Ns5FileInfo) => contents.get(keyOf(info));
  const folder = () => Object.entries(files).filter(([key, file]) => key.startsWith(RUN) && (file as { status: string }).status !== 'deleted').map(([key]) => key.slice(RUN.length)).sort();
  const entry = () => (JSON.parse(read(CONFIG)!) as { projects: Record<string, { modules: Array<{ navigation: Array<Record<string, unknown> & { id: string }>; landings: Array<{ pageId: string }>; frontend: { pages: Array<{ pageId: string }> }; languages: string[] }> }> }).projects[identity.project].modules[0];
  const menu = () => ({ navigation: entry().navigation.map(item => item.id), pages: entry().frontend.pages.map(item => item.pageId), landings: entry().landings.map(item => item.pageId) });
  /** Every file of the module and l5, without the run folder. */
  const outputs = () => Object.fromEntries([...contents].filter(([key]) => !key.startsWith(RUN)).sort());
  const plan = addRegisterPage(add, ids);
  return { files, add, drop, has: (info: Ns5FileInfo) => keyOf(info) in files, read, folder, entry, menu, outputs, speaks, plan };
}
type Studio = Awaited<ReturnType<typeof studio>>;

interface Unit { pageId?: string; device?: 'desktop' | 'mobile' }
/** The model. By default every screen of `produtos` and every help text comes out right. */
type Answer = (unit: Unit, agentName: string, human: string) => unknown;
const helpAnswer = { pages: { about: { why: { title: HELP_ABOUT.title, text: HELP_ABOUT.text } }, [OTHER]: { what: { title: HELP_WHAT.title, text: HELP_WHAT.text } } } };
const good: Answer = (unit, agentName, human) => {
  if (unit.pageId === KITES) return translation(human);
  if (agentName === 'agentM4Help') return helpAnswer;
  if (agentName === 'agentM4Nav') return {};
  return { source: unit.pageId !== PAGE ? '' : unit.device ? screenRef[unit.device] : sharedRef };
};
const refuse: Answer = () => ({ source: '' });

/** The Studio compiler and the editor model of a new `.ts` are not here: both are faked, in the two ports. */
async function withStudio(body: (stor: Studio) => Promise<void>, options: { languages?: string[]; compileError?: (info: Ns5FileInfo) => string } = {}): Promise<void> {
  const ports = [studioSharedPort, studioPagePort];
  const saved = ports.map(port => ({ ...port }));
  const stor = await studio(options.languages);
  for (const port of ports) {
    const writeText = port.writeText;
    port.writeText = async (info, text) => (info.extension === '.ts' ? void stor.add(info, text) : writeText(info, text));
    port.deleteText = async info => stor.drop(info);
    port.declarations = async () => [];
    port.compile = async info => {
      const error = options.compileError?.(info) ?? '';
      return { errors: error ? [error] : [], declaration: !error && info.folder.endsWith('/web/shared') ? declaration : null };
    };
  }
  try { await body(stor); } finally { ports.forEach((port, index) => Object.assign(port, saved[index])); }
}

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const STEPS: Record<string, string> = { agentM4Entry: 'entry10', agentM4Input: 'input20', agentM4Shared: 'shared40', agentM4SharedPage: 'shared40', agentM4ChainPage: 'shared40', agentM4Pages: 'pages50', agentM4PagesPage: 'pages50', agentM4Review: 'review55', agentM4ReviewPage: 'review55', agentM4Help: 'help65', agentM4Nav: 'nav67', agentM4Finalize: 'finalize70' };
type Run = mls.msg.AIAgentStep & { msg?: string; cleaner?: string };

/** One run of the plan, as the host does it. `stopAfter`: the task is interrupted after that many step executions. */
async function drive(answer: Answer, scope: M4RunScope = {}, stopAfter = Infinity) {
  const agents: Record<string, ReturnType<typeof finalizeAgent>> = {};
  for (const [name, folder] of Object.entries(STEPS)) agents[name] = (await import(`/_102020_/l2/agentMaterializeL2/steps/${folder}/${name}.js`)).createAgent();
  const steps = buildM4PlannedSteps(identity, scope).map((step, index) => ({ ...step, stepId: index + 2 })) as Run[];
  const calls: string[] = [];
  const asked: Array<{ unit: Unit; human: string }> = [];
  const results: string[] = [];
  let executed = 0;
  let id = 100;
  const take = (intents: mls.msg.AgentIntent[], current: Run) => {
    for (const intent of intents as Array<Record<string, any>>) {
      if (intent.type === 'add-step') {
        const added = { ...intent.step, stepId: id++ };
        steps.push(added);
        if (added.type === 'result') results.push(added.result);
      } else if (intent.type === 'update-status') { current.status = intent.status; current.msg = intent.traceMsg; current.cleaner = intent.cleaner; }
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
    const out = await agent.beforePromptStep!(agent, context, step, step, 1);
    const prompt = out.find(intent => intent.type === 'prompt_ready') as { humanPrompt: string } | undefined;
    if (!prompt) { take(out, step); continue; }
    const args = JSON.parse(step.prompt || '{}') as Unit;
    const model = step.agentName === 'agentM4Help' ? 'help' : step.agentName === 'agentM4Nav' ? 'nav' : `${args.device ?? 'shared'} ${args.pageId}`;
    calls.push(model);
    asked.push({ unit: args, human: prompt.humanPrompt });
    step.interaction = { payload: [answer(args, step.agentName, prompt.humanPrompt)], trace: [] } as unknown as mls.msg.AIAgentStep['interaction'];
    take(await agent.afterPromptStep!(agent, context, step, step, 1), step);
  }
  const of = (agentName: string) => steps.find(step => step.type === 'agent' && step.agentName === agentName);
  const final = of('agentM4Finalize');
  const failed = steps.filter(step => step.type === 'agent' && step.status === 'failed').map(step => step.agentName);
  const cleaners = (agentName: string) => steps.filter(step => step.type === 'agent' && step.agentName === agentName).map(step => step.cleaner);
  return { cleaners, asked, calls: [...new Set(calls)].sort(), executed, status: final?.status as string, text: final?.msg ?? '', input: of('agentM4Input')?.msg ?? '', results, failed };
}
type Driven = Awaited<ReturnType<typeof drive>>;

function show(name: string, text: string): void {
  if (process.env.D2_405_MESSAGES) console.log(`<<<${name}\n${text}\n>>>`);
}


function assertDone(stor: Studio, run: Driven): void {
  assert.equal(run.status, 'completed', run.text || run.input);
  assert.deepEqual(run.failed, []);
  assert.deepEqual(stor.folder(), []);
}
const DEVICES = ['desktop', 'mobile'] as const;
const kiteFiles = () => [sharedSourceInfo(identity, KITES), screen(KITES, 'desktop'), screen(KITES, 'mobile')];
const produced = () => [...kiteFiles(), sharedSourceInfo(identity, PAGE), screen(PAGE, 'desktop'), screen(PAGE, 'mobile')];
/** The module before the run: the common page `produtos` is still to be made. */
function fresh(stor: Studio): void {
  for (const info of [sharedSourceInfo(identity, PAGE), sharedDeclarationInfo(identity, PAGE), screen(PAGE, 'desktop'), screen(PAGE, 'mobile')]) stor.drop(info);
}
const PRODUCTS = [`desktop ${PAGE}`, `mobile ${PAGE}`, `shared ${PAGE}`];
const read = (stor: Studio, infos: Ns5FileInfo[]) => infos.map(info => stor.read(info));
const ofRegister = (run: Driven) => run.asked.filter(item => item.unit.pageId === KITES);
function parses(source: string): void {
  const out = ts.transpileModule(source, { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, experimentalDecorators: true } });
  assert.deepEqual(out.diagnostics, []);
}

void test('readM4Register returns the register through studioPagePort, which filters defs by level', () => withStudio(async () => {
  const register = await readM4Register(identity, KITES);
  assert.equal(register?.pageId, KITES);
  assert.equal(register?.registers.length, 1);
  assert.equal(register?.registers[0]?.entity, 'Pipa');
  assert.equal(register?.registers[0]?.kind, 'crud');
  assert.equal(register?.registers[0]?.step, 'settings.keepPipa');
}));

void test('the register page is written with no model call, registered like any page; the common page is asked as before', () => withStudio(async stor => {
  fresh(stor);
  const run = await drive(good);
  assert.deepEqual(run.calls, PRODUCTS);
  assertDone(stor, run);
  for (const info of kiteFiles()) {
    assert.doesNotMatch(stor.read(info)!, /register-source/u);
    parses(stor.read(info)!);
  }
  assert.ok(stor.read(sharedDeclarationInfo(identity, KITES)));
  assert.match(stor.read(screen(KITES, 'mobile'))!, /Configurações/u);
  assert.deepEqual(stor.menu().navigation, ['about', KITES, PAGE, OTHER]);
  assert.ok(stor.menu().pages.includes(KITES));
  assert.equal(stor.read(screen(PAGE, 'desktop'))!.trim(), screenRef.desktop.trim());

  const before = stor.outputs();
  const again = await drive(refuse);
  assert.deepEqual(again.calls, []);
  assert.deepEqual(stor.outputs(), before);
}));

void test('a fall after any step: the next request finishes with the same screens', async () => {
  let total = 0;
  let whole: Array<string | undefined> = [];
  await withStudio(async stor => { fresh(stor); total = (await drive(good)).executed; whole = read(stor, produced()); });
  for (let stopAfter = 1; stopAfter < total; stopAfter += 1) {
    await withStudio(async stor => {
      fresh(stor);
      await drive(good, {}, stopAfter);
      assertDone(stor, await drive(good));
      assert.deepEqual(read(stor, produced()), whole, `after ${stopAfter}`);
    });
  }
});

void test('a screen on disk is done, whatever the L4 says: only the deletion by the def writes it again', () => withStudio(async stor => {
  fresh(stor);
  assertDone(stor, await drive(good));
  stor.add(screen(KITES, 'desktop'), `${stor.read(screen(KITES, 'desktop'))}// edited\n`);
  stor.plan.frontend.pages[0]!.registers![0]!.confirm = 'Apagar esta pipa?';
  stor.plan.write(FRONTEND_PLAN_FILE, stor.plan.frontend);
  const before = read(stor, produced());
  const run = await drive(refuse);
  assert.deepEqual(run.calls, []);
  assertDone(stor, run);
  assert.deepEqual(read(stor, produced()), before);
}));

void test('a molecule the project has its own copy of is imported from the project', () => withStudio(async stor => {
  fresh(stor);
  const table = 'ml-record-form-table';
  stor.add(at(2, 'molecules/groupviewtable', table, '.ts'), '// the copy of "Personalizar"');
  assertDone(stor, await drive(good));
  const source = stor.read(screen(KITES, 'mobile'))!;
  assert.ok(source.includes(`import '/_${identity.project}_/l2/molecules/groupviewtable/${table}.js';`), source.slice(0, 1500));
  assert.ok(!source.includes(`/_102040_/l2/molecules/groupviewtable/${table}.js`));
  // the others still come from the library
  assert.match(source, /import '\/_102040_\/l2\/molecules\//u);
}));

void test('a second language: one translation call for the page, the fixed sentences stay ours, and it comes out again', () => withStudio(async stor => {
  fresh(stor);
  const run = await drive(good);
  assert.equal(ofRegister(run).length, 1, 'one call for the two screens');
  assert.match(ofRegister(run)[0]!.human, /Add languages: es-es\n/u);
  for (const device of DEVICES) {
    const source = stor.read(screen(KITES, device))!;
    parses(source);
    assert.match(source, /"Pipa\.field\.nome": "\[es-es\] Nome"/u);
    assert.match(source, /"pageTitle": "\[es-es\] Configurações"/u);
    assert.match(source, /"save": "Guardar"/u);
    const without = sourceWithoutLanguage(source, 'es-ES', 'pt-BR');
    parses(without);
    assert.doesNotMatch(without, /es-es|es_es/u);
    assert.match(without, /pageMessage_pt_br/u);
  }
}, { languages: ['pt-BR', 'es-ES'] }));

void test('a language put after the screens exist leaves them to the language agent', () => withStudio(async stor => {
  fresh(stor);
  assertDone(stor, await drive(good));
  const before = read(stor, kiteFiles());
  stor.speaks(['pt-BR', 'es-ES']);
  assert.equal(ofRegister(await drive(good)).length, 0);
  assert.deepEqual(read(stor, kiteFiles()), before);
}));

void test('a translation that never comes out: both screens are named, after the four attempts', () => withStudio(async stor => {
  fresh(stor);
  const run = await drive((unit, agentName, human) => (unit.pageId === KITES ? { source: '' } : good(unit, agentName, human)));
  assert.equal(ofRegister(run).length, 4);
  assert.equal(run.status, 'completed', run.text);
  assert.match(run.text, /\n- cadastros \(desktop, mobile\): M4_PAGE_REPAIR_LIMIT cadastros\/desktop/u);
  const lines = (JSON.parse(stor.read(at(4, identity.module, 'log_l2', '.json'))!) as { lines: Array<{ item: string; type: string; why: string; todo: string }> }).lines;
  const line = lines.find(item => item.item === `page:${KITES}`)!;
  assert.deepEqual([line.type, line.todo], ['error', 'again']);
  assert.match(line.why, /^M4_PAGE_REPAIR_LIMIT, M4_REGISTER_BLOCK$/u);
  assert.ok(!stor.menu().navigation.includes(KITES));
}, { languages: ['pt-BR', 'es-ES'] }));

void test('--review asks no review of the register page, and a design system without the token leaves the border plain', () => withStudio(async stor => {
  fresh(stor);
  stor.add(at(2, '', 'designSystem', '.ts'), 'export const tokens = [{ color: { "text-default": "#000" } }];');
  const run = await drive(good, { pages: [KITES], review: true });
  assert.deepEqual(run.asked.filter(item => item.unit.pageId === KITES), []);
  assert.equal(run.status, 'completed', run.text);
  assert.doesNotMatch(stor.read(screen(KITES, 'desktop'))!, /border-default/u);
}));

void test('the menu of the plan says which page keeps a record, and "getting started" finds it', () => withStudio(async stor => {
  const menu = m4MenuFromPlan(stor.plan.frontend as never);
  assert.deepEqual(menu.meta.records, { Pipa: [KITES] });
  const linked = linkExplainSteps([{ journeyId: 'gettingStartedPipa', actorRef: 'operador', steps: [
    { stepId: 'why', kind: 'explain', entity: 'Pipa', title: 'Comece', description: 'Inclua uma pipa.' },
  ] }], menu);
  assert.deepEqual(linked.pages.map(page => page.pageId), [KITES]);
}));

void test('d2_410: the edits made in the Studio are a warning of the register page, and an open line of agentDefsL2 does not stop it', () => withStudio(async stor => {
  fresh(stor);
  const LOG = at(4, identity.module, 'log_l2', '.json');
  stor.add(LOG, JSON.stringify({ schemaVersion: '2026-12-25-log-v1', moduleName: identity.module, layer: 'l2', running: [],
    lines: [{ id: `agentDefsL2:page:${KITES}`, type: 'error', agent: 'agentDefsL2', item: `page:${KITES}`, what: 'x', where: 'x', why: 'x', todo: 'generator', at: 'x' }] }));
  const info = defs(KITES, 'web/desktop/page11');
  stor.add(info, withDefsHistory(stor.read(info)!, [{ kind: 'text', organism: null, target: 'h1', attribute: null, lang: null, from: 'a', to: 'b', at: '2026-12-25T10:00:00.000Z' }]));
  const run = await drive(good);
  assertDone(stor, run);
  assert.ok(stor.read(screen(KITES, 'desktop')), 'written by code all the same');
  const mine = (JSON.parse(stor.read(LOG)!) as { lines: Array<{ agent: string; item: string; type: string; why: string }> }).lines.filter(line => line.agent === 'agentMaterializeL2');
  assert.deepEqual(mine.map(line => [line.type, line.item, line.why]), [['warning', `page:${KITES}`, 'M4_REGISTER_STUDIO_EDITS']]);
  assert.doesNotMatch(run.text.split('\n')[0]!, /pending/u);
  // asked again with nothing to write: the warning stays
  assertDone(stor, await drive(good));
  assert.match(stor.read(LOG)!, /M4_REGISTER_STUDIO_EDITS/u);
}));
