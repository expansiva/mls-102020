/// <mls fileReference="_102020_/l2/agentEffortL2/agentEffortL2.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { createAgent } from '/_102020_/l2/agentEffortL2/agentEffortL2.js';
import { moduleFolder, setModuleRoot, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { BACKEND_PLAN_SCHEMA_VERSION, FRONTEND_PLAN_FILE, FRONTEND_PLAN_SCHEMA_VERSION, TOBE_FRONTEND_PLAN_FILE, TOBE_PLAN_SCHEMA_VERSION } from '/_102035_/l2/solution/plan/types.js';

const PROJECT = 109999;
const MODULE = 'sample';
const VERSION = `${MODULE}/pipeline/changes/c1/revisions/r1/l4`;
const PRIOR = `${MODULE}/kept`;

interface StorFile {
  project: number;
  level: number;
  folder: string;
  shortName: string;
  extension: string;
  status: string;
  content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
}

type Info = Pick<StorFile, 'project' | 'level' | 'folder' | 'shortName' | 'extension'>;

const keyOf = (info: Info): string => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const files: Record<string, StorFile> = {};

function storFile(info: Info, content: string): void {
  const file: StorFile = {
    ...info,
    status: 'changed',
    content,
    getValueInfo: async () => ({ content: file.content }),
    getContent: async () => file.content,
  };
  files[keyOf(info)] = file;
}

(globalThis as unknown as { mls: unknown }).mls = {
  actualProject: PROJECT,
  events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
  stor: {
    files,
    getKeyToFile: keyOf,
    addOrUpdateFile: async (info: Info) => {
      if (!files[keyOf(info)]) storFile(info, '');
      return files[keyOf(info)];
    },
    localStor: {
      setContent: async (file: StorFile, value: { content: string }) => { file.content = value.content; },
      deleteFile: async () => {},
    },
  },
};

function put(path: string, content: unknown): void {
  const slash = path.lastIndexOf('/');
  const name = path.slice(slash + 1);
  const dot = name.indexOf('.');
  storFile(
    { project: PROJECT, level: 4, folder: path.slice(0, slash), shortName: name.slice(0, dot), extension: name.slice(dot) },
    typeof content === 'string' ? content : JSON.stringify(content),
  );
}

function reset(): void {
  for (const key of Object.keys(files)) delete files[key];
  setModuleRoot(MODULE, null);
}

function page(pageId: string): Record<string, unknown> {
  return { pageId, label: pageId, icon: 'dot', actors: ['actor'], explain: { short: pageId, more: pageId }, shows: [], does: [], contract: `contract:${pageId}` };
}

function putVersion(root: string): void {
  put(`${root}/${FRONTEND_PLAN_FILE}.json`, {
    schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, frontend: 'web',
    pages: [page('home'), page('added')], withoutScreen: [],
  });
  put(`${root}/backend.json`, { schemaVersion: BACKEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, operations: [], tables: [] });
  put(`${root}/${TOBE_FRONTEND_PLAN_FILE}.json`, {
    schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName: MODULE, notes: [],
    tasks: [{ item: 'page:added', do: 'create', why: 'close' }, { item: 'page:gone', do: 'remove', why: 'close' }],
  });
  put(`${root}/tobe_backend.json`, { schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName: MODULE, tasks: [], notes: [] });
  put(`${root}/pool/l1/web/l4diff.json`, { items: [{ changeId: 'field:note', op: 'added', kind: 'field', entity: 'Item', source: 'item.defs.ts' }] });
  put(`${root}/pool/l2/web/menu.json`, { tree: [] });
}

const agent = createAgent();

async function run(prompt: unknown): Promise<mls.msg.AgentIntentUpdateStatus> {
  const step = { stepId: 4, type: 'agent', prompt: typeof prompt === 'string' ? prompt : JSON.stringify(prompt) } as mls.msg.AIAgentStep;
  const context = { message: { orderAt: 1, threadId: 'thread', content: '' }, task: { PK: 'task' } } as mls.msg.ExecutionContext;
  const intents = await agent.beforePromptStep!(agent, context, { stepId: 1 } as mls.msg.AIAgentStep, step, 1);
  assert.equal(intents.length, 1);
  return intents[0] as mls.msg.AgentIntentUpdateStatus;
}

function listAt(root: string): { items: { item: string; do: string; why: string }[]; all: boolean } | undefined {
  const info: Ns5FileInfo = { project: PROJECT, level: 4, folder: `${root}/pool/l2`, shortName: 'effortList', extension: '.json' };
  const file = files[keyOf(info)];
  return file ? JSON.parse(file.content) as { items: { item: string; do: string; why: string }[]; all: boolean } : undefined;
}

void test('the list is written on the version, the previous root comes back, and nothing else is written', async () => {
  reset();
  putVersion(VERSION);
  put(`${MODULE}/${FRONTEND_PLAN_FILE}.json`, { schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName: MODULE, frontend: 'web', pages: [], withoutScreen: [] });
  setModuleRoot(MODULE, PRIOR);
  const before = new Map(Object.entries(files).map(([key, file]) => [key, file.content]));
  const done = await run({ moduleName: MODULE, effort: true, candidate: VERSION });
  assert.equal(done.status, 'completed', done.traceMsg);
  assert.equal(done.traceMsg, '1 screens to change, 1 to create, 1 to remove; test file not used');
  assert.equal(moduleFolder(MODULE), PRIOR);
  const written = listAt(VERSION);
  assert.equal(written?.all, true);
  assert.deepEqual(written?.items.map(row => [row.item, row.do]), [
    ['page:home', 'change'],
    ['page:added', 'create'],
    ['page:gone', 'remove'],
  ]);
  assert.deepEqual(written?.items.map(row => row.why), ['added field:note', 'added field:note', 'added field:note']);
  assert.equal(listAt(MODULE), undefined);
  const added = Object.keys(files).filter(key => !before.has(key));
  assert.deepEqual(added, [keyOf({ project: PROJECT, level: 4, folder: `${VERSION}/pool/l2`, shortName: 'effortList', extension: '.json' })]);
  for (const [key, content] of before) assert.equal(files[key].content, content);
});

void test('a version without the tobe file still lists the plan pages as changes', async () => {
  reset();
  putVersion(VERSION);
  delete files[keyOf({ project: PROJECT, level: 4, folder: VERSION, shortName: TOBE_FRONTEND_PLAN_FILE, extension: '.json' })];
  const done = await run({ moduleName: MODULE, effort: true, candidate: VERSION });
  assert.equal(done.status, 'completed', done.traceMsg);
  assert.deepEqual(listAt(VERSION)?.items.map(row => [row.item, row.do]), [
    ['page:home', 'change'],
    ['page:added', 'change'],
  ]);
});

void test('a test file is named in the line and limits the list', async () => {
  reset();
  putVersion(VERSION);
  put(`${MODULE}/tobe/effortTest.json`, { l2: ['page:home'], l1: [] });
  const done = await run({ moduleName: MODULE, effort: true, candidate: VERSION });
  assert.equal(done.status, 'completed', done.traceMsg);
  assert.match(done.traceMsg, /test file used/);
  assert.deepEqual(listAt(VERSION)?.items.map(row => row.item), ['page:home']);
  assert.equal(listAt(VERSION)?.all, false);
});

void test('a missing plan, a wrong argument or a bad test file fails and writes nothing', async () => {
  reset();
  putVersion(VERSION);
  delete files[keyOf({ project: PROJECT, level: 4, folder: VERSION, shortName: FRONTEND_PLAN_FILE, extension: '.json' })];
  const missing = await run({ moduleName: MODULE, effort: true, candidate: VERSION });
  assert.equal(missing.status, 'failed');
  assert.match(missing.traceMsg, new RegExp(`${FRONTEND_PLAN_FILE}\\.json`));
  assert.doesNotMatch(missing.traceMsg, new RegExp(TOBE_FRONTEND_PLAN_FILE));
  assert.equal(listAt(VERSION), undefined);

  reset();
  putVersion(VERSION);
  const wrong = await run({ moduleName: MODULE, effort: false, candidate: VERSION });
  assert.equal(wrong.status, 'failed');
  assert.match(wrong.traceMsg, /effort: true/);
  assert.equal(listAt(VERSION), undefined);
  assert.equal(moduleFolder(MODULE), MODULE);

  reset();
  putVersion(MODULE);
  put(`${MODULE}/tobe/effortTest.json`, '{');
  const bad = await run({ moduleName: MODULE, effort: true, candidate: '' });
  assert.equal(bad.status, 'failed');
  assert.match(bad.traceMsg, /effortTest\.json/);
  assert.equal(listAt(MODULE), undefined);
});
