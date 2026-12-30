/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/d2_405_s2.test.ts" enhancement="_blank"/>

// d2_405 s2: the end of a run. The folder goes, complete or not; what was asked and did not come out fails the last step
// and is named in its first line. The real steps run by the dependencies of the plan; the store is in memory and the
// model and the compiler are faked. Invented module.
// With D2_405_MESSAGES set, each closing message is printed between markers (the certification file is made from that).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { logPendingCount } from '/_102035_/l2/solution/log/store.js';
import type { ModuleLog } from '/_102035_/l2/solution/log/types.js';
import { addL2LogLines, closeL2Log, openL2Log } from '/_102020_/l2/helpers/moduleLogL2.js';
import { logM4PageFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';
import { recordM4Failure } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { buildM4PlannedSteps, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { sharedDeclarationInfo, sharedSourceInfo, studioSharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { pageSourceInfo, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { createAgent as finalizeAgent } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/agentM4Finalize.js';
import { createAgent as inputAgent } from '/_102020_/l2/agentMaterializeL2/steps/input20/agentM4Input.js';
import { finalizeForLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';
import { removeMenuHelpThenFinalize } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.js';
import { materializerOutcome } from '/_102020_/l2/agentNewReleaseL2/helpers/steps.js';

interface Fixture { project: number; module: string; knownMolecules: string[]; pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }> }

const invented = (text: string) => text.replaceAll('controleEstoque', 'lojaInventada').replaceAll('ControleEstoque', 'LojaInventada').replaceAll('controle-estoque', 'loja-inventada');
const local = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const BASE = new URL('../../../../../', import.meta.url);
const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
const source = (path: string) => (JSON.parse(invented(local(path))) as { source: string }).source;
const fixture = JSON.parse(invented(local('../input20/fixtures/controleEstoque.json'))) as Fixture;
const sharedRef = source('../shared40/fixtures/produtosShared.json');
const screenRef = { desktop: source('../pages50/fixtures/produtosDesktop.json'), mobile: source('../pages50/fixtures/produtosMobile.json') };
const declaration = (JSON.parse(invented(local('../pages50/fixtures/produtosDesktop.json'))) as { sharedDeclaration: string }).sharedDeclaration;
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
  const stuck = new Set<string>();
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
        deleteFile: async (file: Ns5FileInfo) => { if (stuck.has(file.shortName)) throw new Error('the disk is read only'); drop(file); },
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
  for (const step of ['shared40', 'pages50', 'help65']) for (const name of ['prompt', 'promptRepair']) add(at(2, `agentMaterializeL2/steps/${step}`, name, '.md', 102020), local(`../${step}/${name}.md`));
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
  return { files, add, drop, has: (info: Ns5FileInfo) => keyOf(info) in files, read, folder, entry, menu, outputs, speaks, stuck };
}
type Studio = Awaited<ReturnType<typeof studio>>;

interface Unit { pageId?: string; device?: 'desktop' | 'mobile' }
/** The model. By default every screen of `produtos` and every help text comes out right. */
type Answer = (unit: Unit, agentName: string) => unknown;
const helpAnswer = { pages: { about: { why: { title: HELP_ABOUT.title, text: HELP_ABOUT.text } }, [OTHER]: { what: { title: HELP_WHAT.title, text: HELP_WHAT.text } } } };
const good: Answer = (unit, agentName) => {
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
    if (!out.some(intent => intent.type === 'prompt_ready')) { take(out, step); continue; }
    const args = JSON.parse(step.prompt || '{}') as Unit;
    const model = step.agentName === 'agentM4Help' ? 'help' : step.agentName === 'agentM4Nav' ? 'nav' : `${args.device ?? 'shared'} ${args.pageId}`;
    calls.push(model);
    step.interaction = { payload: [answer(args, step.agentName)], trace: [] } as unknown as mls.msg.AIAgentStep['interaction'];
    take(await agent.afterPromptStep!(agent, context, step, step, 1), step);
  }
  const of = (agentName: string) => steps.find(step => step.type === 'agent' && step.agentName === agentName);
  const final = of('agentM4Finalize');
  const failed = steps.filter(step => step.type === 'agent' && step.status === 'failed').map(step => step.agentName);
  const cleaners = (agentName: string) => steps.filter(step => step.type === 'agent' && step.agentName === agentName).map(step => step.cleaner);
  return { cleaners, calls: [...new Set(calls)].sort(), executed, status: final?.status as string, text: final?.msg ?? '', input: of('agentM4Input')?.msg ?? '', results, failed };
}
type Driven = Awaited<ReturnType<typeof drive>>;

function show(name: string, text: string): void {
  if (process.env.D2_405_MESSAGES) console.log(`<<<${name}\n${text}\n>>>`);
}

/** The run ended with something pending: folder gone, no step failed, and its first line says what. */
function assertMissing(stor: Studio, run: Driven, firstLine: string, name?: string): string[] {
  if (name) show(name, run.text);
  const lines = run.text.split('\n');
  assert.equal(run.status, 'completed', run.text);
  assert.deepEqual(run.failed, []);
  assert.deepEqual(run.results.filter(Boolean), [run.results.at(-1)], 'only the last step has text: it is what the card shows');
  assert.equal(lines[0], firstLine, run.text);
  assert.ok(lines[0].length <= 100, `${lines[0].length}: ${lines[0]}`);
  assert.deepEqual(stor.folder(), []);
  assert.ok(run.results.at(-1)!.startsWith(run.text), 'the result step carries the same message');
  return lines;
}
function assertDone(stor: Studio, run: Driven): void {
  assert.equal(run.status, 'completed', run.text || run.input);
  assert.deepEqual(run.failed, []);
  assert.deepEqual(stor.folder(), []);
}

void test('A: a screen that spends its attempts: the folder goes, the step names it, and the next request asks only for it', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  const run = await drive(refuse);
  const lines = assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (mobile).`, 'mobile screen missing (only the phone)');
  assert.match(run.text, /\n- produtos \(mobile\): M4_PAGE_REPAIR_LIMIT produtos\/mobile: M4_PAGE_EMPTY/u);
  assert.ok(lines.includes(`Only the mobile screen of ${PAGE} is missing: the page stays in the menu, and a phone opens its desktop screen.`), run.text);
  assert.equal(lines.at(-1), `To redo only what is missing, repeat: ${COMMAND}`);
  assert.ok(stor.menu().navigation.includes(PAGE), 'a phone opens the desktop screen');

  const next = await drive(good);
  assert.deepEqual(next.calls, [`mobile ${PAGE}`]);
  assertDone(stor, next);
}));

void test('a desktop screen that did not come out leaves menu, route and landing, and comes back at the end', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  const whole = stor.read(CONFIG);
  assertDone(stor, await drive(good));
  assert.equal(stor.read(CONFIG), whole, 'a module with nothing missing keeps l5 byte for byte');
  assert.equal(stor.menu().navigation.at(-1), OTHER);
  assert.ok(stor.menu().landings.includes(PAGE));

  stor.drop(screen(PAGE, 'desktop'));
  const run = await drive(refuse);
  assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (desktop).`, 'screen missing');
  const without = stor.menu();
  assert.deepEqual(without.navigation, ['about', OTHER]);
  assert.ok(!without.pages.includes(PAGE));
  assert.deepEqual(without.landings, [OTHER], 'the actor gets another landing');

  const back = await drive(good);
  assert.deepEqual(back.calls, [`desktop ${PAGE}`]);
  assertDone(stor, back);
  assert.deepEqual(stor.menu().navigation, ['about', OTHER, PAGE]);
  assert.ok(stor.menu().pages.includes(PAGE));
}));

/** The person renames and describes an item and moves it: the order and the words of l5 are theirs. */
function adjust(stor: Studio): Record<string, unknown> {
  const config = JSON.parse(stor.read(CONFIG)!) as { projects: Record<string, { modules: Array<{ navigation: Array<Record<string, unknown>> }> }> };
  const navigation = config.projects[identity.project].modules[0].navigation;
  const index = navigation.findIndex(item => item.id === PAGE);
  const [item] = navigation.splice(index, 1);
  Object.assign(item, { label: 'Meu nome', description: 'Minha descrição.' });
  navigation.push(item);
  stor.add(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
  return item;
}
const assertAdjusted = (stor: Studio, item: Record<string, unknown>) => {
  const navigation = stor.entry().navigation;
  assert.equal(navigation.at(-1)!.id, PAGE);
  const { labels: _labels, descriptions: _descriptions, ...now } = navigation.at(-1)!;
  assert.deepEqual(now, item);
};

void test('an item adjusted by hand stays as it is when its screen is redone, also with a language change or --force', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  const item = adjust(stor);

  stor.drop(screen(PAGE, 'desktop'));
  assertDone(stor, await drive(good));
  assertAdjusted(stor, item);

  // The language agent composes l5 while the screen is not there: it takes nothing out.
  stor.drop(screen(PAGE, 'desktop'));
  stor.speaks(['pt-BR', 'es-ES']);
  await finalizeForLanguage(identity);
  assertAdjusted(stor, item);
  assert.ok(stor.entry().languages.includes('es-ES'));
  stor.speaks(['pt-BR']);
  assert.equal((await removeMenuHelpThenFinalize(identity, ['es-ES'])).ran, true);
  assertAdjusted(stor, item);
  assert.deepEqual(stor.folder(), []);
  assertDone(stor, await drive(good));
  assertAdjusted(stor, item);

  const forced = await drive(good, { pages: [PAGE], force: true });
  assert.deepEqual(forced.calls, [`desktop ${PAGE}`, `mobile ${PAGE}`, `shared ${PAGE}`]);
  assertDone(stor, forced);
  assertAdjusted(stor, item);
}));

void test('a --force run that loses a screen repeats without --force, and only the screen is asked for', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  const run = await drive((unit, agentName) => (unit.device === 'desktop' ? { source: '' } : good(unit, agentName)), { pages: [PAGE], force: true });
  const lines = assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (desktop).`, 'run with --force (--page produtos --force)');
  assert.equal(lines.at(-1), `To redo only what is missing, repeat: ${COMMAND} --page ${PAGE}`);
  const next = await drive(good, { pages: [PAGE] });
  assert.deepEqual(next.calls, [`desktop ${PAGE}`]);
  assertDone(stor, next);
}));

void test('a shared that fails: its screens are named, and the list too long for the card becomes a count', () => withStudio(async stor => {
  for (const info of [sharedSourceInfo(identity, PAGE), screen(PAGE, 'desktop'), screen(PAGE, 'mobile')]) stor.drop(info);
  const run = await drive(refuse);
  assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (desktop, mobile).`, 'shared missing');
  assert.match(run.text, /\n- produtos \(desktop, mobile\): M4_SHARED_REPAIR_LIMIT produtos/u);
  assert.doesNotMatch(run.text, /its shared did not come out/u);
  assert.doesNotMatch(run.text, /Only the mobile screen/u);

  for (const pageId of [OTHER, PAGE]) for (const info of [sharedSourceInfo(identity, pageId), screen(pageId, 'desktop'), screen(pageId, 'mobile')]) stor.drop(info);
  for (const pageId of [OTHER, PAGE]) stor.add(defs(pageId, 'web/desktop/page21'), 'broken');
  assertMissing(stor, await drive(refuse), 'Completed with 2 pending, named below.', 'names that do not fit in the first line');
}));

void test('B: a screen refused at input is pending, and repeating is not offered for it', () => withStudio(async stor => {
  stor.add(defs(OTHER, 'web/mobile/page11'), 'broken');
  const run = await drive(good);
  const lines = assertMissing(stor, run, `Completed with 1 pending: ${OTHER} (refused at input).`, 'refused at input');
  assert.match(run.text, /\n- movimentacoes \(refused at input\): M4_INPUT_DEFS_FORMAT: The mobile defs do not follow/u);
  assert.equal(lines.at(-2), `The fix for ${OTHER} is in the defs: repeating the command does not change a screen refused at input.`);
  assert.equal(lines.at(-1), `After the fix, ask again: ${COMMAND}`);

  stor.drop(screen(PAGE, 'mobile'));
  const both = await drive(refuse);
  const rest = assertMissing(stor, both, `Completed with 2 pending: ${PAGE} (mobile), ${OTHER} (refused at input).`, 'missing screen and refused screen');
  assert.equal(rest.at(-1), `To redo only the rest, repeat: ${COMMAND}`);
}));

void test('a refused screen with no .ts leaves the menu', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  stor.add(defs(OTHER, 'web/mobile/page11'), 'broken');
  stor.drop(screen(OTHER, 'desktop'));
  assertMissing(stor, await drive(good), `Completed with 1 pending: ${OTHER} (refused at input).`);
  assert.deepEqual(stor.menu().navigation, ['about', PAGE]);
}));

void test('a refused UX variant counts as refused at input', () => withStudio(async stor => {
  stor.add(defs(PAGE, 'web/desktop/page21'), 'broken');
  const run = await drive(good);
  assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (page21 refused at input).`, 'refused UX variant');
  assert.match(run.text, /\n- produtos \(page21 refused at input\): M4_INPUT_VARIANT_REFUSED: Variant page21/u);
  assert.ok(stor.menu().navigation.includes(PAGE));
}));

void test('C: every screen refused: no screen is asked for, finalize70 closes with the pending items and the folder goes', () => withStudio(async stor => {
  for (const pageId of [OTHER, PAGE]) stor.add(defs(pageId, 'web/mobile/page11'), 'broken');
  const run = await drive(good);
  assert.deepEqual(run.calls.filter(call => call !== 'help' && call !== 'nav'), [], 'no call for a screen');
  const named = `Completed with 2 pending, nothing generated: ${OTHER} (refused at input), ${PAGE} (refused at input).`;
  const lines = assertMissing(stor, run, named.length <= 100 ? named : 'Completed with 2 pending, nothing generated, named below.', 'every screen refused');
  assert.equal(lines.at(-1), `After the fix, ask again: ${COMMAND}`);
  assert.equal(stor.entry().navigation, undefined, 'nothing to register: l5 keeps the module as it was');

  // --page of a refused page is a page of the module: the run goes on and says it is pending.
  const one = await drive(good, { pages: [PAGE] });
  assert.deepEqual(one.calls.filter(call => call !== 'help' && call !== 'nav'), []);
  assertMissing(stor, one, `Completed with 1 pending, nothing generated: ${PAGE} (refused at input).`);
}));

void test('input20 restarted after the end writes nothing', () => withStudio(async stor => {
  const step = { type: 'agent', stepId: 3, prompt: JSON.stringify(identity) } as unknown as mls.msg.AIAgentStep;
  const before = stor.outputs();
  const again = await inputAgent().beforePromptStep!(inputAgent(), context, step, step, 1) as mls.msg.AgentIntentUpdateStatus[];
  assert.deepEqual(again.map(intent => intent.status), ['failed']);
  assert.equal(again[0].traceMsg, `This run has already ended and nothing was written. Ask again: ${COMMAND}`);
  assert.deepEqual(stor.folder(), []);
  assert.deepEqual(stor.outputs(), before);
}));

void test('--page of a page that does not exist: the folder goes too', () => withStudio(async stor => {
  const run = await drive(good, { pages: ['naoExiste'] });
  show('--page that does not exist (input20)', run.input);
  assert.deepEqual(run.failed, ['agentM4Input']);
  assert.equal(run.input.split('\n')[0], 'Nothing generated: --page naoExiste not accepted.');
  assert.deepEqual(stor.folder(), []);
}));

void test('D: only the help fails: the screens are said ready, and the next request asks only for the help', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  stor.add(HELP, JSON.stringify({ schemaVersion: '2026-12-06-help-v1', pages: { about: [HELP_ABOUT] } }));
  const run = await drive(refuse);
  assert.deepEqual(run.calls, ['help']);
  const lines = assertMissing(stor, run, 'All screens are ready and in the menu. 1 pending: help.', 'only help');
  assert.match(run.text, /\n- help: help65 failed: HELP_TOOL/u);
  assert.deepEqual(run.cleaners('agentM4Help'), ['input_output', 'input'], 'the answer that ends the unit stays on the step');
  assert.equal(lines.at(-1), `To redo only what is missing, repeat: ${COMMAND}`);

  const next = await drive(good);
  assert.deepEqual(next.calls, ['help']);
  assertDone(stor, next);
  assert.deepEqual(next.cleaners('agentM4Help'), ['input_output']);
}));

void test('only the navigation texts fail', () => withStudio(async stor => {
  const run = await drive(refuse);
  assert.deepEqual(run.calls, ['nav']);
  assertMissing(stor, run, 'All screens are ready and in the menu. 1 pending: navigation texts.', 'only navigation');
  assert.deepEqual(run.cleaners('agentM4Nav'), ['input_output', 'input']);
  assert.ok(stor.menu().navigation.includes(PAGE));
}, { languages: ['pt-BR', 'es-ES'] }));

void test('only the "About" page fails: l5 does not name it, and the next request puts it first', async () => {
  let broken = true;
  await withStudio(async stor => {
    const run = await drive(good);
    assertMissing(stor, run, 'All screens are ready and in the menu. 1 pending: About page.', 'only About');
    assert.match(run.text, /\n- About page: M4_ABOUT_COMPILE: /u);
    assert.match(run.text, /\nnavigation: added produtos, movimentacoes; kept 0\.\n/u);
    const without = stor.menu();
    assert.deepEqual(without.navigation, [PAGE, OTHER]);
    assert.deepEqual([...without.pages].sort(), [OTHER, PAGE]);
    assert.equal(stor.read(ABOUT), undefined);

    broken = false;
    const next = await drive(good);
    assert.deepEqual(next.calls, []);
    assertDone(stor, next);
    assert.deepEqual(stor.menu().navigation, ['about', PAGE, OTHER]);
    assert.ok(stor.menu().pages.includes('about'));

    // Registered, then a new text does not compile: the old file is back and l5 stays.
    const whole = stor.read(CONFIG);
    const file = stor.read(ABOUT);
    stor.add(at(4, `${identity.module}/journeys`, 'aboutModule', '.defs.ts'), journey('aboutModule', [{ stepId: 'why', kind: 'explain', entity: 'Coisa', title: 'Para quê', description: 'Outro texto do L4.' }]));
    broken = true;
    assertMissing(stor, await drive(good), 'All screens are ready and in the menu. 1 pending: About page.');
    assert.equal(stor.read(ABOUT), file);
    assert.equal(stor.read(CONFIG), whole);
  }, { compileError: info => (broken && info.shortName === 'about' ? 'line 1 - TS1005' : '') });
});

void test('a registered "About" whose file is gone and does not compile leaves l5 at the end of a run only', async () => {
  let broken = false;
  await withStudio(async stor => {
    assertDone(stor, await drive(good));
    stor.drop(ABOUT);
    broken = true;
    // In the middle of the work nothing is taken out.
    await finalizeForLanguage(identity);
    assert.deepEqual(stor.menu().navigation, ['about', PAGE, OTHER]);

    assertMissing(stor, await drive(good), 'All screens are ready and in the menu. 1 pending: About page.');
    assert.deepEqual(stor.menu().navigation, [PAGE, OTHER]);
    assert.ok(!stor.menu().pages.includes('about'));
    broken = false;
    assertDone(stor, await drive(good));
    assert.deepEqual(stor.menu().navigation, ['about', PAGE, OTHER]);

    // No screen left at all, from an earlier run: the "About" still leaves.
    for (const pageId of [OTHER, PAGE]) for (const info of [sharedSourceInfo(identity, pageId), screen(pageId, 'desktop'), screen(pageId, 'mobile')]) stor.drop(info);
    await drive(refuse);
    assert.deepEqual(stor.menu().navigation, ['about']);
    stor.drop(ABOUT);
    broken = true;
    await drive(refuse);
    assert.deepEqual(stor.menu(), { navigation: [], pages: [], landings: [] });
  }, { compileError: info => (broken && info.shortName === 'about' ? 'line 1 - TS1005' : '') });
});

void test('a business journey called aboutModule owes no "About" page',() => withStudio(async stor => {
  stor.add(at(4, `${identity.module}/journeys`, 'aboutModule', '.defs.ts'), journey('aboutModule', [{ stepId: 'why', kind: 'view', entity: 'Coisa', title: 'Ver', description: 'Ver.' }]));
  // Not onboarding, so help65 does not link an "about" entry.
  assertDone(stor, await drive((unit, agentName) => (agentName === 'agentM4Help' ? { pages: { [OTHER]: helpAnswer.pages[OTHER] } } : good(unit, agentName))));
  assert.equal(stor.read(ABOUT), undefined);
}));

void test('--page and --device: what is missing outside is said and is not pending', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  for (const scope of [{ pages: [OTHER] }, { device: 'desktop' as const }]) {
    const run = await drive(refuse, scope);
    assert.equal(run.status, 'completed', run.text);
    assert.equal(run.text.split('\n').at(-1), `Outside this run, not counted: ${PAGE} mobile.`);
    assert.deepEqual(stor.folder(), []);
    show(`missing only outside the run (${scope.pages ? '--page' : '--device'})`, run.text);
  }
  const inside = await drive(refuse, { pages: [PAGE], device: 'mobile' });
  const lines = assertMissing(stor, inside, `Completed with 1 pending: ${PAGE} (mobile).`);
  assert.equal(lines.at(-1), `To redo only what is missing, repeat: ${COMMAND} --page ${PAGE} --device mobile`);
}));

void test('a whole run: the folder goes, and the next one calls nothing and writes the same bytes', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  const before = stor.outputs();
  const run = await drive(refuse);
  assert.deepEqual(run.calls, []);
  assertDone(stor, run);
  assert.deepEqual(stor.outputs(), before);
}));

void test('a fall after any step keeps the folder, and the next request finishes', async () => {
  let total = 0;
  await withStudio(async stor => { stor.drop(screen(PAGE, 'mobile')); total = (await drive(good)).executed; });
  assert.ok(total >= 7, String(total));
  // The last execution is finalize70: after it the run is over.
  for (let stopAfter = 1; stopAfter < total; stopAfter += 1) {
    await withStudio(async stor => {
      stor.drop(screen(PAGE, 'mobile'));
      await drive(good, {}, stopAfter);
      assert.ok(stor.folder().includes('pipeline.json'), `after ${stopAfter}`);
      assertDone(stor, await drive(good));
      assert.ok(stor.has(screen(PAGE, 'mobile')), `after ${stopAfter}`);
    });
  }
});

void test('a delete that fails: the step ends and says the path', () => withStudio(async stor => {
  stor.stuck.add('input');
  const run = await drive(good);
  assert.equal(run.status, 'completed');
  assert.match(run.text, /\nPipeline not cleaned: l2\/lojaInventada\/pipeline\/agentMaterializeL2\/input\.json could not be deleted: the disk is read only$/u);
  assert.ok(stor.folder().includes('input.json'));
}));

void test('restarting finalize70 of a run that ended writes nothing and does not bring the folder back', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  assert.equal((await drive(refuse)).status, 'completed');
  stor.drop(screen(PAGE, 'desktop'));
  const before = stor.outputs();
  const step = { type: 'agent', stepId: 9, prompt: JSON.stringify({ ...identity, scope: { force: true, review: true } }) } as unknown as mls.msg.AIAgentStep;
  const out = await finalizeAgent().beforePromptStep!(finalizeAgent(), context, step, step, 1) as mls.msg.AgentIntentUpdateStatus[];
  assert.deepEqual(out.map(intent => [intent.type, intent.status]), [['update-status', 'failed']]);
  assert.equal(out[0].traceMsg, `This run has already ended and nothing was written. Ask again: ${COMMAND} --review`);
  assert.deepEqual(stor.folder(), []);
  assert.deepEqual(stor.outputs(), before);
}));

/** The engine completes the materializer step only when no child failed; a failed finalize70 leaves it open. */
void test('agentNewReleaseL2 reads a run with pending items as completed', () => withStudio(async stor => {
  stor.add(defs(OTHER, 'web/mobile/page11'), 'broken');
  stor.drop(screen(PAGE, 'mobile'));
  const run = await drive(refuse);
  const child = (result: string) => ({ type: 'result', status: 'completed', result, interaction: null, nextSteps: [] });
  const materialize = (status: string) => ({ type: 'agent', status, interaction: { trace: [] }, nextSteps: [child(''), child(run.text)] }) as unknown as mls.msg.AIPayload;
  assert.equal(materializerOutcome(materialize('in_progress')).status, 'failed');
  assert.deepEqual(materializerOutcome(materialize('completed')), { status: 'completed', message: run.text });
}));

// ---------------------------------------------------------------------------------------------------------------
// l2_d2_410 s2: the same run in `l4/<module>/log_l2.json`: one line per page, `help` and `navigation`.

const LOG = at(4, identity.module, 'log_l2', '.json');
const logOf = (stor: Studio): ModuleLog => JSON.parse(stor.read(LOG) ?? '{"running":[],"lines":[]}') as ModuleLog;
const items = (stor: Studio) => logOf(stor).lines.map(line => `${line.agent}:${line.type}:${line.item}`).sort();
/** The card counts what the log counts. */
function assertCounted(stor: Studio, run: Driven): void {
  const count = Number(/(\d+) pending/u.exec(run.text.split('\n')[0]!)?.[1] ?? 0);
  assert.equal(count, logPendingCount([logOf(stor)]), run.text);
  assert.deepEqual(logOf(stor).running, [], 'the run is closed');
}
const defsAgent = (clear: 'all' | string[] = []) => openL2Log({ ...identity, agent: 'agentDefsL2', command: `@@agentDefsL2 ${identity.module}`, taskId: 'other' }, clear);

void test('d2_410: a screen that does not come out leaves one line per page, and asking again takes it out', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  assertCounted(stor, await drive(refuse));
  const [line, ...rest] = logOf(stor).lines;
  assert.deepEqual(rest, []);
  assert.deepEqual([line!.id, line!.type, line!.todo, line!.command], [`agentMaterializeL2:page:${PAGE}`, 'error', 'again', COMMAND]);
  assert.equal(line!.what, 'A tela «produtos» não foi criada no celular.');
  assert.equal(line!.why, 'M4_PAGE_REPAIR_LIMIT, M4_PAGE_EMPTY');
  assertCounted(stor, await drive(good));
  assert.deepEqual(logOf(stor).lines, []);
}));

void test('d2_410: the line is written when the unit fails, and says both devices in whatever order they fail', async () => {
  for (const order of [['desktop', 'mobile'], ['mobile', 'desktop']] as const) {
    await withStudio(async stor => {
      for (const device of order) stor.drop(screen(PAGE, device));
      await drive(good, {}, 2);
      // The first one is slow after reading what failed, and the second fails meanwhile.
      const files = (globalThis as unknown as { mls: { stor: { files: Record<string, { getValueInfo(): Promise<{ content: string }> }> } } }).mls.stor.files;
      const moduleDefs = files[keyOf(at(4, identity.module, 'module', '.defs.ts'))]!;
      const getValueInfo = moduleDefs.getValueInfo;
      let slow = true;
      moduleDefs.getValueInfo = async () => {
        if (slow) { slow = false; await new Promise(resolve => setTimeout(resolve, 60)); }
        return getValueInfo();
      };
      const fail = async (device: 'desktop' | 'mobile') => {
        await recordM4Failure(identity, { pageId: PAGE, device }, `M4_PAGE_REPAIR_LIMIT ${PAGE}/${device}: no`);
        await logM4PageFailure(identity, 'task', PAGE, {});
      };
      const first = fail(order[0]);
      await new Promise(resolve => setTimeout(resolve, 20));
      await Promise.all([first, fail(order[1])]);
      assert.deepEqual(items(stor), [`agentMaterializeL2:error:page:${PAGE}`]);
      assert.equal(logOf(stor).lines[0]!.what, 'A tela «produtos» não foi criada no computador e no celular.');
    });
  }
});

void test('d2_410: help and menu texts that fail have their own lines', () => withStudio(async stor => {
  stor.add(HELP, JSON.stringify({ schemaVersion: '2026-12-06-help-v1', pages: { about: [HELP_ABOUT] } }));
  const run = await drive(refuse);
  assertCounted(stor, run);
  assert.deepEqual(items(stor), ['agentMaterializeL2:error:help', 'agentMaterializeL2:error:navigation']);
  assert.match(run.text.split('\n')[0]!, /2 pending/u);
}, { languages: ['pt-BR', 'es-ES'] }));

void test('d2_410: --device keeps the line of the page while the other screen is missing', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  await drive(refuse);
  const run = await drive(refuse, { device: 'desktop' });
  assert.equal(run.text.split('\n')[0], `Completed with 1 pending: ${PAGE} (mobile).`, run.text);
  assertCounted(stor, run);
  assert.deepEqual(items(stor), [`agentMaterializeL2:error:page:${PAGE}`]);
}));

void test('d2_410: a page with an open line of agentDefsL2 is not asked and gets no second line', () => withStudio(async stor => {
  for (const info of [screen(PAGE, 'desktop'), screen(PAGE, 'mobile')]) stor.drop(info);
  await defsAgent();
  await addL2LogLines(identity, 'other', [{ type: 'error', agent: 'agentDefsL2', item: `page:${PAGE}`, what: 'x', where: 'x', why: 'x', todo: 'again' }]);
  await closeL2Log(identity, 'other');
  const run = await drive(good);
  assert.deepEqual(run.calls.filter(call => call.endsWith(PAGE)), []);
  assert.equal(run.status, 'completed', run.text);
  assert.ok(run.text.split('\n').includes(`Not asked, waiting for their definitions (agentDefsL2 counts them): ${PAGE}.`), run.text);
  assert.doesNotMatch(run.text, /pending/u);
  assert.deepEqual(items(stor), [`agentDefsL2:error:page:${PAGE}`]);
}));

void test('d2_410: input refused while agentDefsL2 works: the log is not opened and nothing is called stopped', () => withStudio(async stor => {
  stor.add(at(2, `${identity.module}/pipeline/agentDefsL2`, 'pipeline', '.json'), JSON.stringify({ status: 'inProgress' }));
  await defsAgent();
  const before = stor.read(LOG);
  await drive(good);
  assert.equal(stor.read(LOG), before);
}));

void test('d2_410: a fall leaves the run open; the next agent says it stopped, and the materializer takes it out', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  await drive(good, {}, 2);
  assert.deepEqual(logOf(stor).running.map(run => run.agent), ['agentMaterializeL2']);
  await defsAgent();
  assert.deepEqual(items(stor), ['agentMaterializeL2:abend:run']);
  await closeL2Log(identity, 'other');
  assertCounted(stor, await drive(good));
  assert.deepEqual(logOf(stor).lines, []);
}));

void test('d2_410: with agentDefsL2 at work, a screen it deleted stays in the menu and l5 is byte for byte', () => withStudio(async stor => {
  assertDone(stor, await drive(good));
  const whole = stor.read(CONFIG);
  stor.drop(screen(PAGE, 'desktop'));
  stor.add(at(2, `${identity.module}/pipeline/agentDefsL2`, 'pipeline', '.json'), JSON.stringify({ status: 'inProgress' }));
  await drive(good, { pages: [PAGE] });
  assert.equal(stor.read(CONFIG), whole);
}));

void test('d2_410: a page asked and held by a line of agentDefsL2 is in the card with its screen on disk', () => withStudio(async stor => {
  await defsAgent();
  await addL2LogLines(identity, 'other', [{ type: 'error', agent: 'agentDefsL2', item: `page:${PAGE}`, what: 'x', where: 'x', why: 'x', todo: 'again' }]);
  await closeL2Log(identity, 'other');
  const run = await drive(good, { pages: [PAGE], force: true });
  assert.deepEqual(run.calls.filter(call => call.endsWith(PAGE)), []);
  assert.ok(run.text.split('\n').includes(`Not asked, waiting for their definitions (agentDefsL2 counts them): ${PAGE}.`), run.text);
}));

void test('d2_410: a step that fails after the log is open writes the module line and closes the run', () => withStudio(async stor => {
  const writeText = studioPagePort.writeText;
  studioPagePort.writeText = async (info, text) => {
    if (keyOf(info) === keyOf(CONFIG)) throw new Error('the disk is read only');
    return writeText(info, text);
  };
  const run = await drive(good);
  assert.equal(run.status, 'failed', run.text);
  assert.deepEqual(items(stor), ['agentMaterializeL2:error:module']);
  assert.deepEqual(logOf(stor).running, []);
  assert.equal(logOf(stor).lines[0]!.what, 'As telas não foram geradas.');
  studioPagePort.writeText = writeText;
}));

void test('a page of the plan with no def at all is not counted by the materializer (agentDefsL2 counts it)', () => withStudio(async stor => {
  const page = (pageId: string) => ({ pageId, label: pageId, icon: 'box', actors: ['operador'], does: [], sees: [], organisms: [] });
  stor.add(at(4, identity.module, FRONTEND_PLAN_FILE, '.json'), JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: identity.module, frontend: 'web', pages: [PAGE, OTHER, 'clientes'].map(page), withoutScreen: [] }));
  const whole = await drive(good);
  assertDone(stor, whole);
  assert.doesNotMatch(whole.text, /clientes|pending/u);

  stor.drop(screen(PAGE, 'mobile'));
  const run = await drive(refuse);
  assertMissing(stor, run, `Completed with 1 pending: ${PAGE} (mobile).`);
  assert.doesNotMatch(run.text, /clientes/u);
}));

// l2_d2_410 s4: provoked failures.

void test('s4: a fall after each step: the same agent only takes it out, the other says it stopped until the fallen one ends', async () => {
  for (let after = 2; after <= 8; after++) for (const other of [false, true]) await withStudio(async stor => {
    stor.drop(screen(PAGE, 'mobile'));
    await drive(good, {}, after);
    assert.deepEqual(logOf(stor).running.map(row => row.agent), ['agentMaterializeL2'], `after ${after}`);
    if (other) {
      await defsAgent();
      assert.deepEqual(items(stor), ['agentMaterializeL2:abend:run']);
      await closeL2Log(identity, 'other');
    }
    assertDone(stor, await drive(good));
    assert.deepEqual([logOf(stor).running, logOf(stor).lines], [[], []], `after ${after}, other ${other}`);
    assert.ok(stor.has(screen(PAGE, 'mobile')));
  });
});

void test('s4: a shared that does not come out is one line of its page, the other page stays, and asking again takes it out', () => withStudio(async stor => {
  stor.drop(sharedSourceInfo(identity, PAGE));
  assertCounted(stor, await drive(refuse));
  assert.deepEqual(logOf(stor).lines.map(line => [line.item, line.what, line.todo]), [[`page:${PAGE}`, 'A tela «produtos» ficou incompleta.', 'again']]);
  assert.ok(stor.has(screen(OTHER, 'desktop')));
  const next = await drive(good);
  assert.deepEqual(next.calls, [`shared ${PAGE}`]);
  assertDone(stor, next);
  assert.deepEqual(logOf(stor).lines, []);
}));

void test('s4: two pages failing in parallel keep both lines, and each leaves when its screen comes out', () => withStudio(async stor => {
  for (const pageId of [PAGE, OTHER]) stor.drop(screen(pageId, 'mobile'));
  assertCounted(stor, await drive(refuse));
  assert.deepEqual(items(stor), [`agentMaterializeL2:error:page:${OTHER}`, `agentMaterializeL2:error:page:${PAGE}`]);
  assertCounted(stor, await drive(good));
  assert.deepEqual(items(stor), [`agentMaterializeL2:error:page:${OTHER}`]);
}));

void test('s4: the help that fails has its line with everything else ready, and asking again takes it out', () => withStudio(async stor => {
  stor.add(HELP, JSON.stringify({ schemaVersion: '2026-12-06-help-v1', pages: { about: [HELP_ABOUT] } }));
  assertCounted(stor, await drive(refuse));
  assert.deepEqual(logOf(stor).lines.map(line => [line.item, line.why, line.todo]), [['help', 'HELP_TOOL', 'again']]);
  assert.ok(stor.has(screen(PAGE, 'desktop')));
  const next = await drive(good);
  assert.deepEqual(next.calls, ['help']);
  assertDone(stor, next);
  assert.deepEqual(logOf(stor).lines, []);
}));

void test('s4: a screen that cannot be written is the line of its page, and asking again takes it out', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  const writeText = studioPagePort.writeText;
  studioPagePort.writeText = async (info, text) => {
    if (keyOf(info) === keyOf(screen(PAGE, 'mobile'))) throw new Error('disk full');
    return writeText(info, text);
  };
  assertCounted(stor, await drive(good));
  assert.deepEqual(items(stor), [`agentMaterializeL2:error:page:${PAGE}`]);
  studioPagePort.writeText = writeText;
  assertDone(stor, await drive(good));
  assert.deepEqual(logOf(stor).lines, []);
}));

void test('s4: a log that stops being writable stops the run, which stays open until asked again', () => withStudio(async stor => {
  stor.drop(screen(PAGE, 'mobile'));
  const local = (globalThis as unknown as { mls: { stor: { localStor: { setContent(info: Ns5FileInfo, value: { content: string }): Promise<void> } } } }).mls.stor.localStor;
  const write = local.setContent;
  let writes = 0;
  local.setContent = async (info, value) => {
    if (info.shortName === 'log_l2' && ++writes > 1) throw new Error('disk full');
    return write(info, value);
  };
  const run = await drive(good);
  assert.deepEqual(run.failed, ['agentM4Input']);
  assert.equal(logOf(stor).running.length, 1);
  local.setContent = write;
  assertDone(stor, await drive(good));
  assert.deepEqual([logOf(stor).running, logOf(stor).lines], [[], []]);
}));
