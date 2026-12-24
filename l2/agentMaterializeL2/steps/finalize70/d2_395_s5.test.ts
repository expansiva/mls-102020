/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/d2_395_s5.test.ts" enhancement="_blank"/>

/** d2_395 s5: the materializer removes its run folder when the module is whole, and the help is not asked again. In-memory store, invented module. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { initializeM4Pipeline } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { runM4Input } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { sharedDeclarationInfo, sharedReceiptInfo, sharedSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { m4ChainStart } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { pageSourceInfo, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { createAgent as helpAgent } from '/_102020_/l2/agentMaterializeL2/steps/help65/agentM4Help.js';
import { createAgent as navAgent } from '/_102020_/l2/agentMaterializeL2/steps/nav67/agentM4Nav.js';
import { createAgent as finalizeAgent } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/agentM4Finalize.js';

interface Fixture { project: number; module: string; knownMolecules: string[]; pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }> }

const invented = (text: string) => text.replaceAll('controleEstoque', 'lojaInventada').replaceAll('ControleEstoque', 'LojaInventada').replaceAll('controle-estoque', 'loja-inventada');
const local = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const BASE = new URL('../../../../../', import.meta.url);
const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
const fixture = JSON.parse(invented(local('../input20/fixtures/controleEstoque.json'))) as Fixture;
const identity = { project: fixture.project, module: fixture.module };
const pageIds = Object.keys(fixture.pages);
const at = (level: number, folder: string, shortName: string, extension: string, project = identity.project): Ns5FileInfo => ({ project, level, folder, shortName, extension });
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const literal = (name: string, value: unknown) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const;\n`;

const HELP = at(2, `${identity.module}/web`, 'help', '.json');
const ABOUT = pageSourceInfo(identity, 'about', 'desktop');
const CONFIG = at(5, '', 'config', '.json');
const ABOUT_JOURNEY = at(4, `${identity.module}/journeys`, 'aboutModule', '.defs.ts');

const aboutJourney = (description: string) => literal('aboutModuleJourney', {
  journeyId: 'aboutModule',
  business: { actorRef: 'operador', title: 'Sobre', steps: [{ stepId: 'why', kind: 'explain', entity: 'Coisa', title: 'Para quê', description }] },
});
const tourJourney = literal('tourJourney', {
  journeyId: 'tour',
  business: { actorRef: 'operador', title: 'Visão', steps: [{ stepId: 'what', kind: 'explain', entity: 'Coisa', title: 'O quê', description: 'Intenção escrita no L4.' }, { stepId: 'see', kind: 'view', entity: 'Coisa', title: 'Ver', description: 'Ver.' }] },
});

async function studio() {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    const file = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) ?? '', getValueInfo: async () => ({ content: contents.get(key) ?? '' }) };
    files[key] = file;
    return file;
  };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: identity.project,
    events: { fireFileAction: () => undefined, addEventListener: () => undefined },
    editor: { models: {}, getKeyModel: () => '' },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { delete files[keyOf(file)]; contents.delete(keyOf(file)); },
        removeDir: async (project: number, level: number, folder: string) => Object.keys(files).filter(key => key.startsWith(`${project}_${level}_${folder}/`)),
      },
    },
  };
  const folders = { contract: 'web/contracts', shared: 'web/shared', desktop: 'web/desktop/page11', mobile: 'web/mobile/page11' } as const;
  for (const [pageId, row] of Object.entries(fixture.pages)) {
    for (const [kind, folder] of Object.entries(folders)) add(at(2, `${identity.module}/${folder}`, pageId, '.defs.ts'), row[kind as keyof typeof row]);
    for (const info of [sharedSourceInfo(identity, pageId), sharedDeclarationInfo(identity, pageId), pageSourceInfo(identity, pageId, 'desktop'), pageSourceInfo(identity, pageId, 'mobile')]) add(info, 'on disk');
  }
  add(at(2, `${identity.module}/pipeline/agentDefsL2`, 'pipeline', '.json'), JSON.stringify({ status: 'complete' }));
  for (const step of ['shared40', 'pages50', 'help65']) add(at(2, `agentMaterializeL2/steps/${step}`, 'prompt', '.md', 102020), local(`../${step}/prompt.md`));
  add(at(1, 'mdm/defs', 'ontology', '.ts', 102034), real('mls-102034/l1/mdm/defs/ontology.ts'));
  for (const group of new Set(fixture.knownMolecules.map(tag => tag.split('--')[0]))) {
    const index = real(`mls-102040/l2/molecules/${group}/index.defs.ts`);
    add(at(2, `molecules/${group}`, 'index', '.defs.ts', 102040), index);
    const usage = /usageContract\s*=\s*'\/_102020_\/l2\/(aura\/molecules\/skills\/[^/]+)\/usage'/u.exec(index)?.[1];
    if (usage) add(at(2, usage, 'usage', '.ts', 102020), real(`mls-102020/l2/${usage}/usage.ts`));
  }
  add(at(4, identity.module, 'module', '.defs.ts'), literal('moduleDefs', { title: 'Loja', userLanguage: 'pt-BR', productLanguages: ['pt-BR'] }));
  add(ABOUT_JOURNEY, aboutJourney('Texto do L4.'));
  add(at(4, `${identity.module}/journeys`, 'tour', '.defs.ts'), tourJourney);
  add(at(4, `${identity.module}/pool/l2/web`, 'menu', '.json'), JSON.stringify({
    tree: pageIds.map(id => ({ id, kind: 'page', label: id })), authorities: { operador: pageIds }, meta: { journeys: { tour: [pageIds[0]] } },
  }));
  add(CONFIG, `${JSON.stringify({ projects: { [identity.project]: { modules: [{ moduleId: identity.module }] } } }, null, 2)}\n`);
  const row = (stepId: string, title: string, text: string) => ({ stepId, title: { 'pt-BR': title }, text: { 'pt-BR': text } });
  add(HELP, JSON.stringify({ schemaVersion: '2026-12-06-help-v1', pages: { about: [row('why', 'Para quê', 'Texto do L4.')], [pageIds[0]]: [row('what', 'O que é', 'Texto do modelo.')] } }));
  const folder = () => Object.keys(files).filter(key => key.startsWith(`${identity.project}_2_${identity.module}/pipeline/agentMaterializeL2/`)).sort();
  return { files, contents, add, folder, read: (info: Ns5FileInfo) => contents.get(keyOf(info)) };
}

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;
async function call(agent: ReturnType<typeof helpAgent>): Promise<mls.msg.AgentIntent[]> {
  return agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify(identity));
}

/** One run over the production functions, without the model: entry, input, chains, help, navigation, finalize. */
async function run(stor: Awaited<ReturnType<typeof studio>>, seed: () => void = () => undefined) {
  await initializeM4Pipeline(identity);
  await runM4Input(identity);
  const chains = await m4ChainStart(identity, {});
  seed();
  const help = await call(helpAgent());
  const nav = await call(navAgent());
  const sends = chains.steps.length + [...help, ...nav].filter(intent => intent.type === 'prompt_ready').length;
  const done = sends ? [] : await call(finalizeAgent());
  const result = done.find(intent => intent.type === 'add-step') as mls.msg.AgentIntentAddStep | undefined;
  return { sends, result: (result?.step as mls.msg.AIResultStep | undefined)?.result ?? '' };
}

/** The Studio compiler and the editor model of a new `.ts` are not here: both are faked for the module files. */
async function withStudio(errors: string[], body: (stor: Awaited<ReturnType<typeof studio>>) => Promise<void>): Promise<void> {
  const { compile, writeText } = studioPagePort;
  const stor = await studio();
  studioPagePort.compile = async () => ({ errors, declaration: null });
  studioPagePort.writeText = async (info, text) => (info.extension === '.ts' ? void stor.add(info, text) : writeText(info, text));
  try { await body(stor); } finally { Object.assign(studioPagePort, { compile, writeText }); }
}

void test('d2_395 s5: a whole module loses the run folder, says its findings first, and the next run sends nothing', () => withStudio([], async stor => {
  const first = await run(stor, () => { stor.add(sharedReceiptInfo(identity, pageIds[0]), JSON.stringify({ findings: [{ code: 'FINDING_X', message: 'the defs miss a state.' }] })); });
  assert.equal(first.sends, 0);
  assert.ok(first.result.includes(`FINDING_X [${pageIds[0]}] the defs miss a state.`), first.result);
  assert.deepEqual(stor.folder(), []);
  const outputs = () => [HELP, ABOUT, CONFIG].map(info => stor.read(info));
  const before = outputs();
  assert.ok(before.every(Boolean));
  assert.equal((await run(stor)).sends, 0, 'a business step with a complete help.json is not asked again');
  assert.deepEqual(outputs(), before);
  assert.deepEqual(stor.folder(), []);

  stor.add(ABOUT_JOURNEY, aboutJourney('Outro texto do L4.'));
  assert.equal((await run(stor)).sends, 1, 'a copied text that changed in the L4 makes help65 work again');
}));

void test('d2_395 s5: a missing page file keeps the folder', () => withStudio([], async stor => {
  await initializeM4Pipeline(identity);
  await runM4Input(identity);
  delete stor.files[keyOf(pageSourceInfo(identity, pageIds[0], 'mobile'))];
  await call(finalizeAgent());
  assert.ok(stor.folder().length > 0);
}));

void test('d2_395 s5: an About page that does not compile is undone, keeps the folder and says it again', () => withStudio(['line 1 - TS1005'], async stor => {
  for (let round = 0; round < 2; round += 1) {
    const { result } = await run(stor);
    assert.match(result, /M4_ABOUT_COMPILE: .*TS1005/u);
    assert.equal(stor.read(ABOUT), undefined);
    assert.ok(stor.folder().length > 0);
  }
}));
