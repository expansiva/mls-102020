/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_427_t1c.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { stampDefsCreatedAt, withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { writeDef } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import type { D2PagesReceipt } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { approveD2SharedPage, type D2SharedPage } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { approveD2Contracts70, contractSourceFor, type D2Contracts70Page, type D2Contracts70Writer } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';
import { renderD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';
import { D2_SHARED_VERSION, type D2SharedReceipt } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { finalizeD2Pages, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';

const at = new Date('2026-12-30T11:12:19.000Z');
const identity = { project: 102047, module: 'mod' };

function sharedPage(): D2SharedPage {
  const blank = { template: { category: 'list', experience: 'consultar' }, intent: 'consultar', sections: [], organisms: {}, molecules: {} };
  const draft = { organisms: {} };
  return {
    identity, inputHash: 'hash',
    page11Text: { desktop: '', mobile: '' },
    draftText: { desktop: '{}', mobile: '{}' },
    derive: {
      pageId: 'produtos', page11: { desktop: blank, mobile: blank }, drafts: { desktop: draft, mobile: draft },
      need: { pageId: 'produtos', actors: [], reads: [], writes: [] },
      menu: { tree: [], authorities: {} },
      design: { types: [], endpoints: [], bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] } },
      access: { actors: [], grants: [] }, entities: {}, siblings: [],
    },
  };
}

const design: D2BffDesign = {
  types: [{ name: 'Row', description: 'One row.', fields: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Item.id'] } }] }],
  endpoints: [{ id: 'load', kind: 'qry', when: 'onLoad', input: [], output: [{ name: 'rows', type: 'Row[]' }], rules: [],
    jsdoc: { purpose: 'Open.', input: 'None.', processing: 'Rows.', output: 'rows.' } }],
  bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
};

function sharedOf(endpoints: D2BffDesign['endpoints']): D2SharedV2Definition {
  return {
    entry: { params: {} },
    requests: Object.fromEntries(endpoints.map(item => [item.id, { kind: item.kind, trigger: item.when, returns: item.output.map(leaf => leaf.name) }])),
    states: {}, journeys: [], rules: [], access: { actors: ['clerk'], grants: ['manage'] },
  };
}

void test('shared60: a creation line on the shared is the same def, so nothing is rewritten or deleted', async () => {
  const page = sharedPage();
  const written: string[] = [];
  let dropped = 0;
  const writer = {
    writeSource: async (_info: Ns5FileInfo, source: string) => { written.push(source); },
    writeJson: async () => undefined,
    dropTs: async () => { dropped += 1; },
  };
  const first = await approveD2SharedPage(page, { source: null, receipt: null }, writer);
  assert.equal(first.wrote, true);
  assert.equal((written[0].match(/\/\/ createdAt: /gu) ?? []).length, 1);
  assert.equal(first.receipt.sourceHash, await sha256Text(withoutDefsCreatedAt(written[0])));
  dropped = 0;
  const dated = stampDefsCreatedAt(written[0], [], at);
  const again = await approveD2SharedPage(page, { source: dated, receipt: first.receipt }, writer);
  assert.equal(again.wrote, false);
  assert.equal(written.length, 1);
  assert.equal(dropped, 0);
  assert.equal(again.receipt.sourceHash, first.receipt.sourceHash);
});

void test('contracts70: a creation line on the shared and the contract is the same result', async () => {
  const pageId = 'rows';
  const sharedSource = renderD2SharedV2({ ...identity, pageId }, sharedOf(design.endpoints));
  const sharedReceipt = {
    schemaVersion: D2_SHARED_VERSION, ...identity, pageId, sourceHash: await sha256Text(sharedSource), designHash: await sha256Text(JSON.stringify(design)),
  } as D2SharedReceipt;
  const page: D2Contracts70Page = {
    identity, pageId, userLanguage: 'en', design, access: { actors: ['clerk'], grants: ['manage'], scope: 'organization' }, entities: {},
    sharedSource: stampDefsCreatedAt(sharedSource, [], at), sharedReceipt,
  };
  const bare = await contractSourceFor(page);
  const written: string[] = [];
  let dropped = 0;
  const writer: D2Contracts70Writer = {
    writeSource: async (_info, source) => { written.push(source); },
    writeJson: async () => undefined,
    dropTs: async () => { dropped += 1; },
  };
  const first = await approveD2Contracts70(page, { source: null, receipt: null }, writer);
  assert.equal(first.wrote, true);
  assert.equal(first.receipt.sharedHash, await sha256Text(sharedSource));
  assert.equal(first.receipt.sourceHash, await sha256Text(bare));
  dropped = 0;
  const again = await approveD2Contracts70(page, { source: stampDefsCreatedAt(bare, [], at), receipt: first.receipt }, writer);
  assert.equal(again.wrote, false);
  assert.equal(written.length, 1);
  assert.equal(dropped, 0);
});

void test('finalize80: creation lines on shared and contract are not drift and are not deleted', async () => {
  const run = { project: 102047, module: 'sampleModule', scope: 'all' as const };
  const snapshot = { project: run.project, module: run.module, snapshotHash: 'sha256:input', selection: { writePageIds: ['leftPage'] } } as D2InputSnapshot;
  const pipeline = { project: run.project, module: run.module, steps: {
    entry10: { status: 'approved' }, input20: { status: 'approved' },
    pages50: { status: 'approved', snapshotHash: snapshot.snapshotHash },
    bff55: { status: 'approved', snapshotHash: snapshot.snapshotHash },
    shared60: { status: 'approved', snapshotHash: snapshot.snapshotHash },
    contracts70: { status: 'approved', snapshotHash: snapshot.snapshotHash },
  } } as D2PipelineState;
  const bareShared = '/// <mls fileReference="_102047_/l2/sampleModule/web/shared/leftPage.defs.ts" enhancement="_blank"/>\n\nexport const shared = \'leftPage\' as const;\n';
  const bareContract = '/// <mls fileReference="_102047_/l2/sampleModule/web/contracts/leftPage.defs.ts" enhancement="_blank"/>\n\nexport const contract = \'leftPage\' as const;\n';
  const sources = new Map<string, string>([
    ['l2/sampleModule/web/desktop/page11/leftPage.defs.ts', 'export const desktop = \'leftPage\' as const;'],
    ['l2/sampleModule/web/mobile/page11/leftPage.defs.ts', 'export const mobile = \'leftPage\' as const;'],
    ['l2/sampleModule/web/shared/leftPage.defs.ts', stampDefsCreatedAt(bareShared, [], at)],
    ['l2/sampleModule/web/contracts/leftPage.defs.ts', stampDefsCreatedAt(bareContract, [], at)],
  ]);
  const emptyDraft = await sha256Text('');
  const desktop = await sha256Text(sources.get('l2/sampleModule/web/desktop/page11/leftPage.defs.ts')!);
  const mobile = await sha256Text(sources.get('l2/sampleModule/web/mobile/page11/leftPage.defs.ts')!);
  let compiled = '';
  const port: D2PagesFinalizePort = {
    readInput: async () => snapshot,
    readBundle: async () => ({ artifacts: {} as never, files: [], changedPageIds: [] }),
    assertStable: async () => undefined,
    readPipeline: async () => pipeline,
    reusable: async () => true,
    readReceipt: async () => ({ sourceHashes: { desktop, mobile } }) as D2PagesReceipt,
    readSharedReceipt: async () => ({
      sourceHash: await sha256Text(bareShared),
      page11Hashes: { desktop, mobile },
      draftHashes: { desktop: emptyDraft, mobile: emptyDraft },
    }) as never,
    readContractReceipt: async () => ({
      sourceHash: await sha256Text(bareContract),
      sharedHash: await sha256Text(bareShared),
    }) as never,
    readDraftText: async () => '',
    indexed: () => true,
    readSource: async info => sources.get(displayPath(info)) || '',
    readJson: async () => null,
    writeJson: async () => '',
    compile: async (_id, files) => {
      compiled = files.map(file => file.source).join('\n');
      const out = [];
      for (const file of files) out.push({ path: file.path, sha256: await sha256Text(file.source), status: 'passed' as const, diagnostics: [] });
      return out;
    },
    markComplete: async () => undefined,
    readRefusal: async () => null,
    markBlocked: async () => undefined,
  };
  const ready = await finalizeD2Pages(run, port);
  assert.equal(ready.report.status, 'complete');
  assert.equal(ready.failures.length, 0);
  assert.equal(ready.report.pending.some(item => item.includes('DRIFT') || item.includes('STALE')), false);
  assert.match(compiled, /createdAt: 2026-12-30T11:12:19.000Z/u);
});

void test('register write: a creation line on the def is not a rewrite and the generated ts stays', async () => {
  const prior = (globalThis as { mls?: unknown }).mls;
  const project = 109998;
  const moduleName = 'mod';
  const pageId = 'rows';
  interface StorFile { project: number; level: number; folder: string; shortName: string; extension: string; status: string; content: string; getValueInfo: () => Promise<{ content: string }>; getContent: () => Promise<string> }
  const files: Record<string, StorFile> = {};
  const keyOf = (info: Pick<StorFile, 'project' | 'level' | 'folder' | 'shortName' | 'extension'>) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
  const put = (info: Pick<StorFile, 'project' | 'level' | 'folder' | 'shortName' | 'extension'>, content: string) => {
    const file: StorFile = { ...info, status: 'changed', content, getValueInfo: async () => ({ content: file.content }), getContent: async () => file.content };
    files[keyOf(info)] = file;
  };
  const bare = `/// <mls fileReference="_${project}_/l2/${moduleName}/web/shared/${pageId}.defs.ts" enhancement="_blank"/>\n\nexport const definition = {} as const;\n`;
  const dated = stampDefsCreatedAt(bare, [], at);
  const def: Ns5FileInfo = { project, level: 2, folder: `${moduleName}/web/shared`, shortName: pageId, extension: '.defs.ts' };
  const receiptFile: Ns5FileInfo = { project, level: 2, folder: `${moduleName}/pipeline/agentDefsL2/shared60`, shortName: pageId, extension: '.json' };
  const ts: Ns5FileInfo = { project, level: 2, folder: `${moduleName}/web/shared`, shortName: pageId, extension: '.ts' };
  const receipt = { sourceHash: 'sha256:kept' };
  put(def, dated);
  put(receiptFile, JSON.stringify(receipt));
  put(ts, 'export {};\n');
  (globalThis as { mls?: unknown }).mls = {
    actualProject: project,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
    stor: { files, getKeyToFile: keyOf, addOrUpdateFile: async (info: Ns5FileInfo) => files[keyOf(info)], localStor: { setContent: async (file: StorFile, value: { content: string }) => { file.content = value.content; } } },
  };
  try {
    const result = await writeDef({ project, module: moduleName }, pageId, def, bare, receiptFile, receipt);
    assert.equal(result.wrote, false);
    assert.equal(files[keyOf(def)].content, dated);
    assert.equal(files[keyOf(ts)].content, 'export {};\n');
  } finally {
    (globalThis as { mls?: unknown }).mls = prior;
  }
});
