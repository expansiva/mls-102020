/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_427_t2a.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { stampDefsCreatedAt, withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { writeDef } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { approveD2SharedPage, type D2SharedPage, type D2SharedReceipt } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { approveD2Contracts70, contractSourceFor, type D2Contracts70Page, type D2Contracts70Writer } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';
import { renderD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';
import { D2_SHARED_VERSION } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const at = new Date('2026-12-30T11:12:19.000Z');
const identity = { project: 102047, module: 'mod' };

function sharedPage(actor = ''): D2SharedPage {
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
      access: { actors: actor ? [actor] : [], grants: [] }, entities: {}, siblings: [],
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

function oneStamp(source: string): void {
  assert.equal((source.match(/\/\/ createdAt: /gu) ?? []).length, 1);
}

void test('shared60: a new def has one creation line; the same bytes come back; a change gets a new date', async () => {
  const written: string[] = [];
  const writer = { writeSource: async (_info: Ns5FileInfo, source: string) => { written.push(source); }, writeJson: async () => undefined };
  const first = await approveD2SharedPage(sharedPage(), { source: null, receipt: null }, writer);
  oneStamp(written[0]);
  assert.equal(first.receipt.sourceHash, await sha256Text(withoutDefsCreatedAt(written[0])));
  const sameReceipt = { ...first.receipt, inputHash: 'other' };
  const again = await approveD2SharedPage(sharedPage(), { source: written[0], receipt: sameReceipt }, writer);
  assert.equal(again.wrote, true);
  assert.equal(written[1], written[0]);
  const changed = await approveD2SharedPage(sharedPage('clerk'), { source: written[0], receipt: first.receipt }, writer);
  assert.equal(changed.wrote, true);
  oneStamp(written[2]);
  assert.notEqual(written[2], written[0]);
  assert.equal(written[2].includes(written[0].match(/\/\/ createdAt: .+/)![0]), false);
});

void test('contracts70: a new contract has one creation line and an equal rewrite keeps that file', async () => {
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
  const writer: D2Contracts70Writer = { writeSource: async (_info, source) => { written.push(source); }, writeJson: async () => undefined };
  const first = await approveD2Contracts70(page, { source: null, receipt: null }, writer);
  oneStamp(written[0]);
  assert.equal(withoutDefsCreatedAt(written[0]), bare);
  assert.equal(first.receipt.sourceHash, await sha256Text(bare));
  const again = await approveD2Contracts70(page, { source: written[0], receipt: { ...first.receipt, designHash: 'other' } }, writer);
  assert.equal(again.wrote, true);
  assert.equal(written[1], written[0]);
});

void test('writeDef stamps a new file and returns the previous bytes when the def text is unchanged', async () => {
  const prior = (globalThis as { mls?: unknown }).mls;
  const project = 109997;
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
  const def: Ns5FileInfo = { project, level: 2, folder: `${moduleName}/web/shared`, shortName: pageId, extension: '.defs.ts' };
  const receiptFile: Ns5FileInfo = { project, level: 2, folder: `${moduleName}/pipeline/agentDefsL2/shared60`, shortName: pageId, extension: '.json' };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: project,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
    stor: {
      files, getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => {
        const key = keyOf(info);
        if (!files[key]) put(info, '');
        return files[key];
      },
      localStor: { setContent: async (file: StorFile, value: { content: string }) => { file.content = value.content; } },
    },
  };
  try {
    const created = await writeDef({ project, module: moduleName }, pageId, def, bare, receiptFile, { sourceHash: 'a' });
    assert.equal(created.wrote, true);
    oneStamp(files[keyOf(def)].content);
    const kept = files[keyOf(def)].content;
    const same = await writeDef({ project, module: moduleName }, pageId, def, bare, receiptFile, { sourceHash: 'b' });
    assert.equal(same.wrote, true);
    assert.equal(files[keyOf(def)].content, kept);
    const next = bare.replace('{}', '{ "name": "row" }');
    const changed = await writeDef({ project, module: moduleName }, pageId, def, next, receiptFile, { sourceHash: 'b' });
    assert.equal(changed.wrote, true);
    oneStamp(files[keyOf(def)].content);
    assert.notEqual(files[keyOf(def)].content, kept);
    assert.equal(withoutDefsCreatedAt(files[keyOf(def)].content), next);
  } finally {
    (globalThis as { mls?: unknown }).mls = prior;
  }
});
