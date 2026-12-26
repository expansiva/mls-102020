/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/shared40/d2_405_s1.test.ts" enhancement="_blank"/>

// d2_405 s1: a unit that does not come out also ends its chain, so the run reaches finalize70. The real steps run by
// the dependencies of the plan; the store is in memory and the model and the compiler are faked. Invented module.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { buildM4PlannedSteps, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { sharedDeclarationInfo, sharedSourceInfo, studioSharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { m4ChainSettled, m4FailureInfo, m4SlotFailure, type M4UnitRef } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { pageSourceInfo, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';

interface Fixture { project: number; module: string; knownMolecules: string[]; pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }> }

const invented = (text: string) => text.replaceAll('controleEstoque', 'lojaInventada').replaceAll('ControleEstoque', 'LojaInventada').replaceAll('controle-estoque', 'loja-inventada');
const local = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const BASE = new URL('../../../../../', import.meta.url);
const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
const fixture = JSON.parse(invented(local('../input20/fixtures/controleEstoque.json'))) as Fixture;
const sharedRef = (JSON.parse(invented(local('./fixtures/produtosShared.json'))) as { source: string }).source;
const pageRef = JSON.parse(invented(local('../pages50/fixtures/produtosDesktop.json'))) as { source: string; sharedDeclaration: string };
const identity = { project: fixture.project, module: fixture.module };
const at = (level: number, folder: string, shortName: string, extension: string, project = identity.project): Ns5FileInfo => ({ project, level, folder, shortName, extension });
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const literal = (name: string, value: unknown) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const;\n`;
const RUN = `${identity.project}_2_${identity.module}/pipeline/agentMaterializeL2/`;
const [FIRST, SECOND] = ['movimentacoes', 'produtos'];

async function studio() {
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
        deleteFile: async (file: Ns5FileInfo) => drop(file),
        removeDir: async (project: number, level: number, folder: string) => Object.keys(files).filter(key => key.startsWith(`${project}_${level}_${folder}/`)),
      },
    },
  };
  const folders = { contract: 'web/contracts', shared: 'web/shared', desktop: 'web/desktop/page11', mobile: 'web/mobile/page11' } as const;
  for (const [pageId, row] of Object.entries(fixture.pages)) {
    for (const [kind, folder] of Object.entries(folders)) add(at(2, `${identity.module}/${folder}`, pageId, '.defs.ts'), row[kind as keyof typeof row]);
    for (const info of [sharedSourceInfo(identity, pageId), pageSourceInfo(identity, pageId, 'desktop'), pageSourceInfo(identity, pageId, 'mobile')]) add(info, 'on disk');
    add(sharedDeclarationInfo(identity, pageId), pageRef.sharedDeclaration);
  }
  add(at(2, `${identity.module}/pipeline/agentDefsL2`, 'pipeline', '.json'), JSON.stringify({ status: 'complete' }));
  for (const step of ['shared40', 'pages50', 'help65']) for (const name of ['prompt', 'promptRepair']) add(at(2, `agentMaterializeL2/steps/${step}`, name, '.md', 102020), local(`../${step}/${name}.md`));
  add(at(2, 'agentMaterializeL2/steps/review55', 'prompt', '.md', 102020), local('../review55/prompt.md'));
  add(at(4, 'collabux', 'forms', '.md', 102020), '# form guide');
  add(at(1, 'mdm/defs', 'ontology', '.ts', 102034), real('mls-102034/l1/mdm/defs/ontology.ts'));
  for (const group of new Set(fixture.knownMolecules.map(tag => tag.split('--')[0]))) {
    const index = real(`mls-102040/l2/molecules/${group}/index.defs.ts`);
    add(at(2, `molecules/${group}`, 'index', '.defs.ts', 102040), index);
    const usage = /usageContract\s*=\s*'\/_102020_\/l2\/(aura\/molecules\/skills\/[^/]+)\/usage'/u.exec(index)?.[1];
    if (usage) add(at(2, usage, 'usage', '.ts', 102020), real(`mls-102020/l2/${usage}/usage.ts`));
  }
  add(at(4, identity.module, 'module', '.defs.ts'), literal('moduleDefs', { title: 'Loja', userLanguage: 'pt-BR', productLanguages: ['pt-BR'] }));
  add(at(4, `${identity.module}/pool/l2/web`, 'menu', '.json'), JSON.stringify({ tree: Object.keys(fixture.pages).map(id => ({ id, kind: 'page', label: id })), authorities: { operador: Object.keys(fixture.pages) }, meta: {} }));
  add(at(5, '', 'config', '.json'), `${JSON.stringify({ projects: { [identity.project]: { modules: [{ moduleId: identity.module }] } } }, null, 2)}\n`);
  return { files, add, drop, has: (info: Ns5FileInfo) => keyOf(info) in files, run: () => Object.fromEntries([...contents].filter(([key]) => key.startsWith(RUN)).map(([key, value]) => [key.slice(RUN.length), value])) };
}
type Studio = Awaited<ReturnType<typeof studio>>;

/** The model: a source per unit. An empty one is refused every time, so the unit spends its attempts. */
type Answer = (unit: M4UnitRef) => string;
const refuse: Answer = () => '';

/** The Studio compiler and the editor model of a new `.ts` are not here: both are faked, in the two ports. */
async function withStudio(compileError: (info: Ns5FileInfo) => string, body: (stor: Studio) => Promise<void>): Promise<void> {
  const ports = [studioSharedPort, studioPagePort];
  const saved = ports.map(port => ({ ...port }));
  const stor = await studio();
  for (const port of ports) {
    const writeText = port.writeText;
    port.writeText = async (info, text) => (info.extension === '.ts' ? void stor.add(info, text) : writeText(info, text));
    port.deleteText = async info => stor.drop(info);
    port.declarations = async () => [];
    port.compile = async info => {
      const error = compileError(info);
      return { errors: error ? [error] : [], declaration: !error && info.folder.endsWith('/web/shared') ? pageRef.sharedDeclaration : null };
    };
  }
  try { await body(stor); } finally { ports.forEach((port, index) => Object.assign(port, saved[index])); }
}
const compiles = () => '';

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const STEPS: Record<string, string> = { agentM4Entry: 'entry10', agentM4Input: 'input20', agentM4Shared: 'shared40', agentM4SharedPage: 'shared40', agentM4ChainPage: 'shared40', agentM4Pages: 'pages50', agentM4PagesPage: 'pages50', agentM4Review: 'review55', agentM4ReviewPage: 'review55', agentM4Help: 'help65', agentM4Nav: 'nav67', agentM4Finalize: 'finalize70' };
type Run = mls.msg.AIAgentStep & { msg?: string; cleaner?: string };

/** One run of the plan, as the host does it: a step runs when the plan ids it depends on are completed. */
async function drive(stor: Studio, answer: Answer, scope: M4RunScope = {}) {
  const agents: Record<string, ReturnType<typeof import('/_102020_/l2/agentMaterializeL2/steps/shared40/agentM4SharedPage.js')['createAgent']>> = {};
  for (const [name, folder] of Object.entries(STEPS)) agents[name] = (await import(`/_102020_/l2/agentMaterializeL2/steps/${folder}/${name}.js`)).createAgent();
  const steps = buildM4PlannedSteps(identity, scope).map((step, index) => ({ ...step, stepId: index + 2 })) as Run[];
  const calls: string[] = [];
  const results: Array<{ title: string; result: string }> = [];
  let atFinalize: Record<string, string> = {};
  let id = 100;
  const take = (intents: mls.msg.AgentIntent[], current: Run) => {
    for (const intent of intents as Array<Record<string, any>>) {
      if (intent.type === 'add-step') {
        const added = { ...intent.step, stepId: id++ };
        steps.push(added);
        if (added.type === 'result') results.push({ title: added.stepTitle, result: added.result });
      } else if (intent.type === 'update-status') { current.status = intent.status; current.msg = intent.traceMsg; current.cleaner = intent.cleaner; }
    }
  };
  for (let n = 0; n < 300; n += 1) {
    const done = new Set(steps.filter(step => step.status === 'completed').map(step => step.planning?.planId));
    const step = steps.find(item => item.type === 'agent' && ['waiting_human_input', 'waiting_dependency'].includes(item.status as string) && (item.planning?.dependsOn ?? []).every(planId => done.has(planId)));
    if (!step) break;
    step.status = 'in_progress';
    const agent = agents[step.agentName];
    if (step.agentName === 'agentM4Finalize') atFinalize = stor.run();
    const out = await agent.beforePromptStep!(agent, context, step, step, 1);
    if (!out.some(intent => intent.type === 'prompt_ready')) { take(out, step); continue; }
    const args = JSON.parse(step.prompt || '{}') as M4UnitRef & { attempt?: number };
    const review = step.agentName === 'agentM4ReviewPage';
    calls.push(review ? `review ${args.pageId} ${args.device}` : `${args.device ?? 'shared'} ${args.pageId} #${args.attempt ?? 1}`);
    step.interaction = { payload: [review ? { summary: 'Fine.', findings: [] } : { source: answer(args) }], trace: [] } as unknown as mls.msg.AIAgentStep['interaction'];
    take(await agent.afterPromptStep!(agent, context, step, step, 1), step);
  }
  const agentSteps = steps.filter(step => step.type === 'agent');
  // The group of a page is completed by the engine after its last child.
  const open = agentSteps.filter(step => step.agentName !== 'agentM4ChainPage' && !['completed', 'failed'].includes(step.status as string)).map(step => step.agentName);
  // What finalize70 says about a missing unit is not decided here.
  const failed = agentSteps.filter(step => step.status === 'failed' && step.agentName !== 'agentM4Finalize').map(step => `${step.agentName}: ${step.msg}`);
  const trace = (agentName: string) => agentSteps.filter(step => step.agentName === agentName).map(step => String(step.msg));
  /** What the server is told to clear on each unit: `input` keeps the answer of the model. */
  const cleaners = (agentName: string) => agentSteps.filter(step => step.agentName === agentName).map(step => `${/_(?:REPAIR_LIMIT|ENVIRONMENT) /u.test(String(step.msg)) ? 'gave up' : String(step.msg).split(' ')[0]} ${step.cleaner}`).sort();
  return { calls: calls.sort(), results, open, failed, trace, atFinalize, cleaners };
}
type Driven = Awaited<ReturnType<typeof drive>>;

const attempts = (unit: string) => [1, 2, 3, 4].map(n => `${unit} #${n}`);
function assertReachedFinalize(run: Driven): void {
  assert.deepEqual(run.failed, [], 'no step of a unit fails the task');
  assert.deepEqual(run.open, [], 'nothing waits forever');
  assert.equal(run.results.filter(item => item.title === 'Pages registered').length, 1, 'finalize70 ran');
}
const record = (run: Driven, unit: M4UnitRef) => {
  const info = m4FailureInfo(identity, unit);
  const text = run.atFinalize[`${info.folder.split('/agentMaterializeL2/')[1]}/${info.shortName}.json`];
  return text ? JSON.parse(text) as { pageId: string; device?: string; reason: string; createdAt: string } : null;
};

test('a screen spends its four attempts: the other comes out, it is not asked again, finalize70 runs', () => withStudio(compiles, async stor => {
  stor.drop(pageSourceInfo(identity, FIRST, 'mobile'));
  stor.drop(pageSourceInfo(identity, SECOND, 'desktop'));
  const run = await drive(stor, unit => (unit.pageId === SECOND ? pageRef.source : ''));
  assert.deepEqual(run.calls, [`desktop ${SECOND} #1`, ...attempts(`mobile ${FIRST}`)].sort());
  assertReachedFinalize(run);
  assert.ok(stor.has(pageSourceInfo(identity, SECOND, 'desktop')), 'the other screen is on disk');
  const failure = record(run, { pageId: FIRST, device: 'mobile' });
  assert.match(failure?.reason ?? '', /M4_PAGE_REPAIR_LIMIT movimentacoes\/mobile: M4_PAGE_EMPTY/u);
  assert.equal(failure?.createdAt, (JSON.parse(run.atFinalize['pipeline.json']) as { createdAt: string }).createdAt);
  assert.match(run.trace('agentM4PagesPage').join('\n'), /M4_PAGE_REPAIR_LIMIT/u);
  assert.deepEqual(run.cleaners('agentM4PagesPage'), ['Page input_output', ...Array<string>(3).fill('Repair input_output'), 'gave up input']);
  assert.match(run.trace('agentM4Pages').join('\n'), /reused 3 page\(s\).*1 unit\(s\) did not come out/u);
}));

test('a shared that fails closes the screens of its page', () => withStudio(compiles, async stor => {
  stor.drop(sharedSourceInfo(identity, SECOND));
  stor.drop(pageSourceInfo(identity, SECOND, 'desktop'));
  stor.drop(pageSourceInfo(identity, SECOND, 'mobile'));
  const run = await drive(stor, refuse);
  assert.deepEqual(run.calls, attempts(`shared ${SECOND}`));
  assertReachedFinalize(run);
  assert.match(record(run, { pageId: SECOND })?.reason ?? '', /M4_SHARED_REPAIR_LIMIT produtos/u);
  assert.deepEqual(run.cleaners('agentM4SharedPage'), [...Array<string>(3).fill('Repair input_output'), 'gave up input']);
  assert.match(run.trace('agentM4Pages').join('\n'), /2 unit\(s\) did not come out/u);
}));

test('an environment failure of a screen: one call, no repair, finalize70 runs', () => withStudio(info => (info.folder.includes('/web/desktop/') ? 'Studio compile failed: offline' : ''), async stor => {
  stor.drop(pageSourceInfo(identity, SECOND, 'desktop'));
  const run = await drive(stor, () => pageRef.source);
  assert.deepEqual(run.calls, [`desktop ${SECOND} #1`]);
  assertReachedFinalize(run);
  assert.match(record(run, { pageId: SECOND, device: 'desktop' })?.reason ?? '', /M4_PAGE_ENVIRONMENT/u);
}));

test('an environment failure of a shared: one call, no repair, finalize70 runs', () => withStudio(info => (info.folder.endsWith('/web/shared') ? 'Studio compile failed: offline' : ''), async stor => {
  stor.drop(sharedSourceInfo(identity, SECOND));
  stor.drop(pageSourceInfo(identity, SECOND, 'desktop'));
  const run = await drive(stor, () => sharedRef);
  assert.deepEqual(run.calls, [`shared ${SECOND} #1`]);
  assertReachedFinalize(run);
  assert.match(record(run, { pageId: SECOND })?.reason ?? '', /M4_SHARED_ENVIRONMENT/u);
  assert.deepEqual(run.cleaners('agentM4SharedPage'), ['gave up input']);
}));

test('a failure of an earlier run does not count: the new run tries again', () => withStudio(compiles, async stor => {
  stor.drop(pageSourceInfo(identity, FIRST, 'mobile'));
  stor.drop(sharedSourceInfo(identity, SECOND));
  const stale = (unit: M4UnitRef) => stor.add(m4FailureInfo(identity, unit), JSON.stringify({ ...unit, reason: 'old', createdAt: '2000-01-01T00:00:00.000Z' }));
  stale({ pageId: FIRST, device: 'mobile' });
  stale({ pageId: SECOND });
  const run = await drive(stor, unit => (unit.device ? '' : sharedRef));
  assert.deepEqual(run.calls, [...attempts(`mobile ${FIRST}`), `shared ${SECOND} #1`].sort());
  assertReachedFinalize(run);
  // Outside a drive: the records on disk are only of the run of the pipeline.json beside them.
  stale({ pageId: FIRST, device: 'mobile' });
  stor.add(at(2, `${identity.module}/pipeline/agentMaterializeL2`, 'pipeline', '.json'), run.atFinalize['pipeline.json']);
  stor.add(at(2, `${identity.module}/pipeline/agentMaterializeL2`, 'input', '.json'), run.atFinalize['input.json']);
  assert.equal(await m4SlotFailure(identity, { pageId: FIRST, device: 'mobile' }), null);
  assert.equal((await m4ChainSettled(identity)).settled, false);
}));

test('--review: the screens that came out are reviewed, the one that failed is not', () => withStudio(compiles, async stor => {
  stor.drop(pageSourceInfo(identity, SECOND, 'mobile'));
  const run = await drive(stor, refuse, { review: true });
  assert.deepEqual(run.calls, [...attempts(`mobile ${SECOND}`), `review ${FIRST} desktop`, `review ${FIRST} mobile`, `review ${SECOND} desktop`].sort());
  assertReachedFinalize(run);
  assert.equal(run.results.filter(item => item.title === 'Review ready').length, 1);
}));

test('--review with a shared that fails: only the other page is reviewed', () => withStudio(compiles, async stor => {
  stor.drop(sharedSourceInfo(identity, SECOND));
  stor.drop(pageSourceInfo(identity, SECOND, 'desktop'));
  stor.drop(pageSourceInfo(identity, SECOND, 'mobile'));
  const run = await drive(stor, refuse, { review: true });
  assert.deepEqual(run.calls, [...attempts(`shared ${SECOND}`), `review ${FIRST} desktop`, `review ${FIRST} mobile`].sort());
  assertReachedFinalize(run);
}));
