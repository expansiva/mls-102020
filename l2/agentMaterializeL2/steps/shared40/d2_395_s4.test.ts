/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/shared40/d2_395_s4.test.ts" enhancement="_blank"/>

// d2_395 s4: without --force the pair of files decides. A `.ts` on disk is done, a missing one is work.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { runM4Input } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { approveM4Shared, buildM4SharedContext, sharedDeclarationInfo, sharedSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { m4ChainAfterShared, m4ChainSettled, m4ChainStart } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { approveM4Page, buildM4PageContext, pageSourceInfo, type M4PagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';

interface Fixture { project: number; module: string; knownMolecules: string[]; pages: Record<string, { contract: string; shared: string; desktop: string; mobile: string }> }

/** The recorded module of the tests, under an invented name. */
const invented = (text: string) => text.replaceAll('controleEstoque', 'lojaInventada').replaceAll('ControleEstoque', 'LojaInventada').replaceAll('controle-estoque', 'loja-inventada');
const local = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const BASE = new URL('../../../../../', import.meta.url);
const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
const fixture = JSON.parse(invented(local('../input20/fixtures/controleEstoque.json'))) as Fixture;
const reference = (JSON.parse(invented(local('./fixtures/produtosShared.json'))) as { source: string }).source;
const pageRef = JSON.parse(invented(local('../pages50/fixtures/produtosDesktop.json'))) as { source: string; sharedDeclaration: string };
const identity = { project: fixture.project, module: fixture.module };
const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder}/${info.shortName}${info.extension}`;

async function studio() {
  const files = new Map<string, string>();
  const compiled: string[] = [];
  const pageErrors: string[] = [];
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  const folders = { contract: 'web/contracts', shared: 'web/shared', desktop: 'web/desktop/page11', mobile: 'web/mobile/page11' } as const;
  for (const [pageId, row] of Object.entries(fixture.pages)) {
    for (const [kind, folder] of Object.entries(folders)) put({ project: identity.project, level: 2, folder: `${identity.module}/${folder}`, shortName: pageId, extension: '.defs.ts' }, row[kind as keyof typeof row]);
  }
  put({ project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2`, shortName: 'pipeline', extension: '.json' }, JSON.stringify({ status: 'complete' }));
  for (const [step, name] of [['shared40', 'prompt'], ['pages50', 'prompt']]) {
    put({ project: 102020, level: 2, folder: `agentMaterializeL2/steps/${step}`, shortName: name, extension: '.md' }, local(`../${step}/${name}.md`));
  }
  put({ project: 102020, level: 4, folder: 'collabux', shortName: 'forms', extension: '.md' }, '# form guide');
  put({ project: 102034, level: 1, folder: 'mdm/defs', shortName: 'ontology', extension: '.ts' }, real('mls-102034/l1/mdm/defs/ontology.ts'));
  for (const group of new Set(fixture.knownMolecules.map(tag => tag.split('--')[0]))) {
    const index = real(`mls-102040/l2/molecules/${group}/index.defs.ts`);
    put({ project: 102040, level: 2, folder: `molecules/${group}`, shortName: 'index', extension: '.defs.ts' }, index);
    const usage = /usageContract\s*=\s*'\/_102020_\/l2\/(aura\/molecules\/skills\/[^/]+)\/usage'/u.exec(index)?.[1];
    if (usage) put({ project: 102020, level: 2, folder: usage, shortName: 'usage', extension: '.ts' }, real(`mls-102020/l2/${usage}/usage.ts`));
  }
  const listDefs = (project: number, folder: string, level = 2) => {
    const prefix = `${project}/l${level}/${folder}/`;
    return [...files.keys()].filter(item => item.startsWith(prefix) && item.endsWith('.defs.ts') && !item.slice(prefix.length).includes('/')).map(item => item.slice(item.lastIndexOf('/') + 1, -'.defs.ts'.length));
  };
  const port: M4PagePort = {
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`file not found: ${key(info)}`); return text; },
    exists: info => files.has(key(info)),
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
    deleteText: async info => { files.delete(key(info)); },
    compile: async info => {
      compiled.push(key(info));
      return info.folder.endsWith('/web/shared') ? { errors: [], declaration: pageRef.sharedDeclaration } : { errors: [...pageErrors], declaration: null };
    },
    declarations: async () => [],
    listDefs,
  };
  await runM4Input(identity, { listDefs, exists: port.exists, read: port.read, readJson: port.readJson, write: port.writeJson });
  return { port, files, compiled, pageErrors };
}

/** Hand-written outputs, with no receipt: only the files are there. */
function onDisk(files: Map<string, string>, pageIds = Object.keys(fixture.pages)) {
  for (const pageId of pageIds) {
    for (const info of [sharedSourceInfo(identity, pageId), sharedDeclarationInfo(identity, pageId), pageSourceInfo(identity, pageId, 'desktop'), pageSourceInfo(identity, pageId, 'mobile')]) files.set(key(info), 'on disk');
  }
}
const titles = (steps: mls.msg.AIAgentStep[]) => steps.map(step => step.stepTitle);

test('everything on disk: no send, no compile, no write', async () => {
  const { port, files, compiled } = await studio();
  onDisk(files);
  const before = new Map(files);
  const started = await m4ChainStart(identity, {}, port);
  assert.deepEqual(titles(started.steps), []);
  assert.deepEqual(started.lines, ['movimentacoes: shared reused; desktop reused; mobile reused', 'produtos: shared reused; desktop reused; mobile reused']);
  assert.equal((await m4ChainSettled(identity, {}, port)).settled, true);
  assert.deepEqual(compiled, []);
  assert.deepEqual(files, before);
});

test('one device missing: only that one', async () => {
  const { port, files } = await studio();
  onDisk(files);
  files.delete(key(pageSourceInfo(identity, 'produtos', 'mobile')));
  const started = await m4ChainStart(identity, {}, port);
  assert.deepEqual(titles(started.steps), ['Page mobile']);
  assert.deepEqual(started.chains.map(chain => chain.pageId), ['produtos']);
  assert.equal((await m4ChainSettled(identity, {}, port)).settled, false);
});

test('the shared missing: the shared, then the devices that are missing', async () => {
  const { port, files } = await studio();
  onDisk(files, ['produtos']);
  files.delete(key(sharedSourceInfo(identity, 'produtos')));
  files.delete(key(pageSourceInfo(identity, 'produtos', 'mobile')));
  const scope = { pages: ['produtos'] };
  assert.deepEqual(titles((await m4ChainStart(identity, scope, port)).steps), ['Shared']);
  await approveM4Shared(await buildM4SharedContext(identity, 'produtos', port), reference, 1, port);
  assert.deepEqual(titles(await m4ChainAfterShared(identity, 'produtos', scope, undefined, port)), ['Page mobile']);
});

test('a page refused by the compile leaves no .ts, and the next run generates it', async () => {
  const { port, files, pageErrors } = await studio();
  await approveM4Shared(await buildM4SharedContext(identity, 'produtos', port), reference, 1, port);
  pageErrors.push("line 4:1 - TS2339 - Property 'x' does not exist.");
  const context = await buildM4PageContext(identity, 'produtos', 'desktop', port);
  await assert.rejects(approveM4Page(context, pageRef.source, 1, port), /M4_PAGE_COMPILE/u);
  assert.equal(files.has(key(pageSourceInfo(identity, 'produtos', 'desktop'))), false);
  const next = await m4ChainStart(identity, { pages: ['produtos'], device: 'desktop' }, port);
  assert.deepEqual(titles(next.steps), ['Page desktop']);
  assert.deepEqual(next.lines, ['produtos: shared reused; desktop generated']);
});
