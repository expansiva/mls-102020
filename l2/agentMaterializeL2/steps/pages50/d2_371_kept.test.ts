/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/d2_371_kept.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { m4UnitDefsHash, runM4Input, type M4InputSnapshot, type M4PriorInput } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { m4CheckExistingPage, type M4PagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { M4_DEFS_CHANGED, m4CheckExistingShared, type M4SharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';

/**
 * d2_371. The fixture holds the defs, the receipts and the generated `.ts` the s1 test used to read
 * with git show. Names of that module live in manifest.json, not in this file.
 */
const FIXTURE = new URL('./fixtures/d2_371/', import.meta.url);
const BASE = new URL('../../../../../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', FIXTURE), 'utf8')) as { project: number; module: string; pageId: string };
const identity = { project: manifest.project, module: manifest.module };
const pageId = manifest.pageId;

const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder ? `${info.folder}/` : ''}${info.shortName}${info.extension}`;
const fixtureText = (root: URL, path: string) => readFileSync(new URL(path, root), 'utf8');

function loadTree(root: URL, into: Map<string, string>, project: number) {
  const walk = (dir: URL, parts: string[]) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const next = new URL(`${name.name}${name.isDirectory() ? '/' : ''}`, dir);
      if (name.isDirectory()) walk(next, [...parts, name.name]);
      else {
        const [level, ...rest] = parts;
        const folder = rest.join('/');
        const short = name.name.replace(/(\.defs)?\.[a-z]+$/u, '');
        const extension = name.name.slice(short.length);
        into.set(key({ project, level: Number(level.slice(1)), folder, shortName: short, extension }), fixtureText(root, `${parts.join('/')}/${name.name}`));
      }
    }
  };
  walk(root, []);
}

async function loaded() {
  const files = new Map<string, string>();
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  const real = (path: string) => readFileSync(new URL(path, BASE), 'utf8');
  loadTree(new URL('defs/', FIXTURE), files, identity.project);
  const page11 = files.get(key({ project: identity.project, level: 2, folder: `${identity.module}/web/desktop/page11`, shortName: pageId, extension: '.defs.ts' }))!;
  const tags = [...page11.matchAll(/"(?:preferred|alternative)": "([^"]+)"/gu)].map(match => match[1]);
  for (const group of new Set(tags.map(tag => tag.split('--')[0]))) {
    const indexPath = `mls-102040/l2/molecules/${group}/index.defs.ts`;
    if (!existsSync(new URL(indexPath, BASE))) continue;
    const index = real(indexPath);
    put({ project: 102040, level: 2, folder: `molecules/${group}`, shortName: 'index', extension: '.defs.ts' }, index);
    const usage = /usageContract\s*=\s*'\/_102020_\/l2\/([^']+)\/([^'/]+)'/u.exec(index);
    if (usage && existsSync(new URL(`mls-102020/l2/${usage[1]}/${usage[2]}.ts`, BASE))) {
      put({ project: 102020, level: 2, folder: usage[1], shortName: usage[2], extension: '.ts' }, real(`mls-102020/l2/${usage[1]}/${usage[2]}.ts`));
    }
  }
  put({ project: 102034, level: 1, folder: 'mdm/defs', shortName: 'ontology', extension: '.ts' }, real('mls-102034/l1/mdm/defs/ontology.ts'));
  put({ project: 102020, level: 2, folder: 'agentMaterializeL2/steps/shared40', shortName: 'prompt', extension: '.md' }, real('mls-102020/l2/agentMaterializeL2/steps/shared40/prompt.md'));
  put({ project: 102020, level: 2, folder: 'agentMaterializeL2/steps/pages50', shortName: 'prompt', extension: '.md' }, real('mls-102020/l2/agentMaterializeL2/steps/pages50/prompt.md'));
  const template = real('mls-102020/l4/collabux/templates/assetManagement/page21.md');
  put({ project: 102020, level: 4, folder: 'collabux/templates/assetManagement', shortName: 'page21', extension: '.md' }, template);

  const disk = (path: string) => fixtureText(new URL('fromDisk/', FIXTURE), path);
  const dts = disk(`l2/${identity.module}/web/shared/${pageId}Dts.txt`);
  const port: M4PagePort & M4SharedPort & { files: Map<string, string> } = {
    files,
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`file not found: ${key(info)}`); return text; },
    exists: info => files.has(key(info)),
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
    deleteText: async info => { files.delete(key(info)); },
    declarations: async () => [],
    listDefs: (project, folder, level) => {
      const prefix = `${project}/l${level}/${folder}/`;
      return [...files.keys()].filter(item => item.startsWith(prefix) && item.endsWith('.defs.ts') && !item.slice(prefix.length).includes('/')).map(item => item.slice(item.lastIndexOf('/') + 1, -'.defs.ts'.length));
    },
    compile: async info => info.folder.endsWith('/web/shared') ? { errors: [], declaration: dts } : { errors: [], declaration: null },
  };
  const input = await runM4Input(identity, {
    listDefs: (project, folder, level = 2) => port.listDefs(project, folder, level),
    exists: port.exists, read: port.read, readJson: port.readJson, write: port.writeJson,
  });
  const snapshot = input.snapshot;
  const page = snapshot.pages.find(item => item.pageId === pageId);
  assert.equal(page?.status, 'accepted', JSON.stringify(page?.problems ?? snapshot.moduleProblems));
  const rel = `l2/${identity.module}`;
  put({ project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: pageId, extension: '.ts' }, disk(`${rel}/web/shared/${pageId}.ts`));
  put({ project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: `${pageId}Dts`, extension: '.txt' }, dts);
  put({ project: identity.project, level: 2, folder: `${identity.module}/web/desktop/page11`, shortName: pageId, extension: '.ts' }, disk(`${rel}/web/desktop/page11/${pageId}.ts`));
  const sharedInfo = { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentMaterializeL2/shared40`, shortName: pageId, extension: '.json' };
  const pageInfo = { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentMaterializeL2/pages50`, shortName: `${pageId}Desktop`, extension: '.json' };
  put(sharedInfo, disk(`${rel}/pipeline/agentMaterializeL2/shared40/${pageId}.json`));
  put(pageInfo, disk(`${rel}/pipeline/agentMaterializeL2/pages50/${pageId}Desktop.json`));
  const sharedKey = key({ project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: pageId, extension: '.ts' });
  const pageKey = key({ project: identity.project, level: 2, folder: `${identity.module}/web/desktop/page11`, shortName: pageId, extension: '.ts' });
  return { port, snapshot: snapshot as M4InputSnapshot, page: page!, sharedInfo, pageInfo, sharedKey, pageKey };
}

test('d2_371: a compiling page whose own defs moved is repaired, not kept', async () => {
  const { port, snapshot, page } = await loaded();
  const sharedUnit = page.units.find(item => item.kind === 'shared')?.inputHash;
  const sharedReceipt = JSON.parse(port.files.get(key({ project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentMaterializeL2/shared40`, shortName: pageId, extension: '.json' }))!);
  assert.notEqual(sharedReceipt.unitInputHash, sharedUnit);
  assert.equal(sharedReceipt.defsHash, undefined);
  const shared = await m4CheckExistingShared(identity, pageId, port, snapshot);
  assert.equal(shared.verdict, 'repair');
  assert.equal(shared.diagnostic, M4_DEFS_CHANGED);
  const desktop = await m4CheckExistingPage(identity, pageId, 'desktop', 'page11', port, snapshot);
  assert.equal(desktop.verdict, 'repair');
  assert.equal(desktop.diagnostic, M4_DEFS_CHANGED);
});

test('d2_371: only the L4 slice moved, the receipt already has defsHash, the unit is kept', async () => {
  const { port, snapshot, page, sharedInfo, pageInfo } = await loaded();
  const defsHash = await m4UnitDefsHash(page, 'shared', '');
  const stored = JSON.parse(port.files.get(key(sharedInfo))!);
  port.files.set(key(sharedInfo), JSON.stringify({ ...stored, defsHash, unitInputHash: 'sha256:l4-only' }));
  const pageStored = JSON.parse(port.files.get(key(pageInfo))!);
  const pageHash = await m4UnitDefsHash(page, 'desktop', '');
  port.files.set(key(pageInfo), JSON.stringify({ ...pageStored, defsHash: pageHash, dataHash: 'sha256:l4-only' }));
  const shared = await m4CheckExistingShared(identity, pageId, port, snapshot, { pipelineStatus: null, pages: null });
  assert.equal(shared.verdict, 'kept');
  const desktop = await m4CheckExistingPage(identity, pageId, 'desktop', 'page11', port, snapshot, { pipelineStatus: null, pages: null });
  assert.equal(desktop.verdict, 'kept');
});

test('d2_371: no defsHash, defs equal the previous input, previous pipeline complete: kept and stamped', async () => {
  const { port, snapshot, page, sharedInfo, sharedKey, pageInfo, pageKey } = await loaded();
  const prior: M4PriorInput = { pipelineStatus: 'complete', pages: snapshot.pages };
  const beforeShared = port.files.get(sharedKey);
  const beforePage = port.files.get(pageKey);
  const shared = await m4CheckExistingShared(identity, pageId, port, snapshot, prior);
  assert.equal(shared.verdict, 'kept');
  assert.equal(port.files.get(sharedKey), beforeShared);
  assert.equal(JSON.parse(port.files.get(key(sharedInfo))!).defsHash, await m4UnitDefsHash(page, 'shared', ''));
  const desktop = await m4CheckExistingPage(identity, pageId, 'desktop', 'page11', port, snapshot, prior);
  assert.equal(desktop.verdict, 'kept');
  assert.equal(port.files.get(pageKey), beforePage);
  assert.equal(JSON.parse(port.files.get(key(pageInfo))!).defsHash, await m4UnitDefsHash(page, 'desktop', ''));
});

test('d2_371: no defsHash and defs differ from the previous input, or the previous pipeline is not complete: repair', async () => {
  const moved = await loaded();
  const changed = structuredClone(moved.snapshot.pages);
  const page = changed.find(item => item.pageId === pageId)!;
  page.inputs.contract = { path: page.inputs.contract?.path ?? '', sha256: 'sha256:other-defs' };
  const sharedMoved = await m4CheckExistingShared(identity, pageId, moved.port, moved.snapshot, { pipelineStatus: 'complete', pages: changed });
  assert.equal(sharedMoved.verdict, 'repair');
  assert.equal(sharedMoved.diagnostic, M4_DEFS_CHANGED);
  const open = await loaded();
  const sharedOpen = await m4CheckExistingShared(identity, pageId, open.port, open.snapshot, { pipelineStatus: 'failed', pages: open.snapshot.pages });
  assert.equal(sharedOpen.verdict, 'repair');
  const pageOpen = await m4CheckExistingPage(identity, pageId, 'desktop', 'page11', open.port, open.snapshot, { pipelineStatus: 'inProgress', pages: open.snapshot.pages });
  assert.equal(pageOpen.verdict, 'repair');
});
