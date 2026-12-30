/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/d2_426_s2.test.ts" enhancement="_blank"/>

/** l2_d2_426 s2: a whole defs run deletes tobe_frontend_web after keeping the pages that did not come out. In-memory store. */

import assert from 'node:assert/strict';
import test from 'node:test';
import { improveNotesInfo, readImproveNotes } from '/_102035_/l2/solution/improve/notes.js';
import { fileExists, readSourceText, writeJson, writeSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { readTobeFrontendPlan, tobeFrontendPlanFile, writeFrontendPlan, writeTobeFrontendPlan } from '/_102035_/l2/solution/plan/files.js';
import { FRONTEND_PLAN_SCHEMA_VERSION, TOBE_PLAN_SCHEMA_VERSION, type PlanNote, type PlanTask } from '/_102035_/l2/solution/plan/types.js';
import { d2LlmResponseInfo } from '/_102020_/l2/helpers/llmResponses.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { D2_PAGES_REFUSAL_VERSION } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { createAgent } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import type { D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';

const project = 900426;
const moduleName = 'sample';
const identity = { project, module: moduleName };
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const at = (folder: string, shortName: string): Ns5FileInfo => ({ project, level: 2, folder: `${moduleName}/${folder}`, shortName, extension: '.json' });

const note: PlanNote = {
  subject: 'list', l4Names: [], l4Says: 'the list is open', decided: 'keep it until the run ends',
  ifWrong: 'the same work is paid again', l4ShouldSay: 'when the list is finished', importance: 'should',
};

interface Selection {
  writePageIds?: string[];
  remove?: string[];
  pages?: Array<{ pageId: string; status: 'toCreate' | 'toUpdate'; why?: string }>;
}

async function store() {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  (globalThis as { mls?: unknown }).mls = {
    actualProject: project,
    events: { fireFileAction: () => undefined },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => {
        const key = keyOf(info);
        const file = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
        files[key] = file;
        return file;
      },
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { delete files[keyOf(file)]; contents.delete(keyOf(file)); },
        removeDir: async (_project: number, _level: number, folder: string) => Object.keys(files).filter(key => key.startsWith(`${project}_2_${folder}/`)),
      },
    },
  };
  await writeJson(at('pipeline/agentDefsL2', 'pipeline'), { status: 'complete' });
  await writeJson(at('pipeline/agentDefsL2', 'input'), {});
  await writeJson(at('pipeline/agentDefsL2/bff', 'first'), {});
  await writeJson(improveNotesInfo(project, moduleName, 2), { schemaVersion: '2026-12-22-improve-notes-v1', moduleName, lastId: 0, notes: [] });
  // A plan note needs an L4 the release id can read.
  const defs = async (folder: string, shortName: string, value: unknown) => {
    await writeSourceText({ project, level: 4, folder: folder ? `${moduleName}/${folder}` : moduleName, shortName, extension: '.defs.ts' }, `export const data = ${JSON.stringify(value)} as const;\n`);
  };
  await defs('', 'module', { schemaVersion: '2026-09-10-ns5-module-v2', moduleName });
  await defs('ontology', 'index', { schemaVersion: 'fixture', entities: [] });
  await defs('', 'rules', { schemaVersion: 'fixture' });
  await defs('', 'workflows', { schemaVersion: 'fixture' });
  await defs('', 'access', { schemaVersion: 'fixture' });
  await defs('', 'integration', { schemaVersion: 'fixture' });
  await defs('journeys', 'index', { schemaVersion: 'fixture', journeys: [] });
  const folder = () => Object.keys(files).filter(key => key.startsWith(`${project}_2_${moduleName}/pipeline/agentDefsL2/`)).sort();
  return { folder };
}

async function plans(tasks: PlanTask[], notes: PlanNote[] = [note]) {
  await writeFrontendPlan({ schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName, frontend: 'web', pages: [], withoutScreen: [] });
  await writeTobeFrontendPlan({ schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName, tasks, notes });
}

function refusal(pageId: string, registers?: true) {
  return async (_identity: unknown, asked: string) => asked === pageId
    ? { schemaVersion: D2_PAGES_REFUSAL_VERSION, diagnostic: 'the screen was refused', ...(registers ? { registers } : {}) }
    : null;
}

async function finalize(scope: 'all' | 'pages' | 'contracts' = 'all', port: D2PagesFinalizePort = {}, selection: Selection = {}) {
  const snapshot = {
    ...identity,
    snapshotHash: 'sha256:input',
    selection: {
      writePageIds: selection.writePageIds ?? [],
      remove: (selection.remove ?? []).map(pageId => ({ pageId })),
      pages: selection.pages ?? [],
    },
  } as unknown as D2InputSnapshot;
  const approved = { status: 'approved', snapshotHash: snapshot.snapshotHash };
  const pipeline = { ...identity, steps: { entry10: approved, input20: approved, pages50: approved, bff55: approved, shared60: approved, contracts70: approved } } as unknown as D2PipelineState;
  const agent = createAgent({
    readInput: async () => snapshot,
    readBundle: async () => ({ artifacts: { menu: { tree: [] } }, files: [], changedPageIds: [] }) as never,
    assertStable: async () => undefined,
    readPipeline: async () => pipeline,
    markComplete: async () => undefined,
    markBlocked: async () => undefined,
    ...port,
  });
  const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
  const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;
  const intents = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ ...identity, scope }));
  return intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus;
}

async function tobe(): Promise<{ tasks: PlanTask[]; notes: PlanNote[] } | null> {
  return readTobeFrontendPlan(moduleName);
}

void test('d2_426 s2: a finished run deletes the file and keeps the plan notes in the notebook', async () => {
  const stor = await store();
  await plans([{ item: 'page:one', do: 'create', why: 'new' }, { item: 'menu', do: 'change', why: 'order' }, { item: 'register:Item', do: 'change', why: 'fields' }]);
  const status = await finalize();
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.equal(await tobe(), null);
  assert.equal(fileExists(tobeFrontendPlanFile(moduleName)), false);
  const saved = await readImproveNotes(project, moduleName, 2);
  assert.equal(saved?.notes.length, 1);
  assert.equal(saved?.notes[0]?.subject, note.subject);
  assert.equal(saved?.notes[0]?.producer, 'agentPlannerL4');
  assert.deepEqual(stor.folder(), []);
});

void test('d2_426 s2: a failed page keeps only its task, and the file has no notes', async () => {
  const stor = await store();
  const task: PlanTask = { item: 'page:one', do: 'change', why: 'the screen changed' };
  await plans([task, { item: 'page:two', do: 'create', why: 'other' }, { item: 'menu', do: 'change', why: 'order' }]);
  const status = await finalize('all', { readReceipt: refusal('one') as never }, {
    writePageIds: ['one'],
    pages: [{ pageId: 'one', status: 'toUpdate', why: 'the screen changed' }],
  });
  assert.equal(status.status, 'completed', status.traceMsg);
  const left = await tobe();
  assert.deepEqual(left?.tasks, [task]);
  assert.deepEqual(left?.notes, []);
  assert.equal((await readImproveNotes(project, moduleName, 2))?.notes[0]?.subject, note.subject);
  assert.deepEqual(stor.folder(), []);
});

void test('d2_426 s2: a page given up for its registers keeps its task', async () => {
  const stor = await store();
  const task: PlanTask = { item: 'page:settings', do: 'change', why: 'registers of the screen' };
  await plans([task, { item: 'register:Item', do: 'change', why: 'fields' }]);
  const status = await finalize('all', { readReceipt: refusal('settings', true) as never }, {
    writePageIds: ['settings'],
    pages: [{ pageId: 'settings', status: 'toUpdate', why: 'registers of the screen' }],
  });
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual((await tobe())?.tasks, [task]);
  assert.deepEqual(stor.folder(), []);
});

void test('d2_426 s2: notes that did not land leave the file and the folder', async () => {
  const stor = await store();
  const tasks: PlanTask[] = [{ item: 'page:one', do: 'create', why: 'new' }];
  await plans(tasks);
  const before = await readSourceText(tobeFrontendPlanFile(moduleName));
  const menu = `${moduleName}/pool/l2/responses/menu20`;
  await writeJson({ project, level: 4, folder: menu, shortName: 'input', extension: '.json' }, { attempt: '1' });
  await writeJson(d2LlmResponseInfo(project, menu, 'menu', '1', 4), { attempt: '1', verdict: 'accepted',
    raw: { type: 'flexible', result: { toolName: 'submitD2Menu', arguments: { notes: [{ subject: 's', decided: 'd', importance: 'should' }] } } } });
  const status = await finalize('all', { replaceNotes: async () => { throw new Error('disk full'); } });
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.equal(await readSourceText(tobeFrontendPlanFile(moduleName)), before);
  assert.ok(stor.folder().length >= 3);
});

void test('d2_426 s2: a failed page with no task gains one from how the run took it', async () => {
  await store();
  await plans([{ item: 'menu', do: 'change', why: 'order' }], []);
  const status = await finalize('all', { readReceipt: (async () => ({ schemaVersion: D2_PAGES_REFUSAL_VERSION, diagnostic: 'the screen was refused' })) as never }, {
    writePageIds: ['fresh', 'plain'],
    pages: [{ pageId: 'fresh', status: 'toCreate', why: 'a new screen' }, { pageId: 'plain', status: 'toUpdate' }],
  });
  assert.equal(status.status, 'completed', status.traceMsg);
  const left = await tobe();
  assert.deepEqual(left?.tasks, [
    { item: 'page:fresh', do: 'create', why: 'a new screen' },
    { item: 'page:plain', do: 'change', why: 'the screen was refused' },
  ]);
  assert.deepEqual(left?.notes, []);
});

void test('d2_426 s2: a failed page that pointed at one which left keeps that reason', async () => {
  await store();
  const task: PlanTask = { item: 'page:linker', do: 'change', why: 'the screen gone left; drop the navigation to it' };
  await plans([task, { item: 'page:gone', do: 'remove', why: 'the screen left' }]);
  const status = await finalize('all', { readReceipt: refusal('linker') as never }, {
    writePageIds: ['linker'],
    remove: ['gone'],
    pages: [{ pageId: 'linker', status: 'toUpdate', why: task.why }],
  });
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual((await tobe())?.tasks, [task]);
});

void test('d2_426 s2: /pages and /rederive leave the file', async () => {
  await store();
  const tasks: PlanTask[] = [{ item: 'page:one', do: 'create', why: 'new' }];
  await plans(tasks);
  const before = await readSourceText(tobeFrontendPlanFile(moduleName));
  assert.equal((await finalize('pages')).status, 'completed');
  assert.equal(await readSourceText(tobeFrontendPlanFile(moduleName)), before);
  assert.equal((await finalize('contracts')).status, 'completed');
  assert.equal(await readSourceText(tobeFrontendPlanFile(moduleName)), before);
});

void test('d2_426 s2: a finish that fails leaves the file and the folder', async () => {
  const stor = await store();
  await writeFrontendPlan({ schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName, frontend: 'web', pages: [], withoutScreen: [] });
  const info = tobeFrontendPlanFile(moduleName);
  await writeJson(info, { schemaVersion: 'not-a-plan', moduleName, tasks: [{ item: 'page:one', do: 'create', why: 'new' }], notes: [] });
  const before = await readSourceText(info);
  const status = await finalize();
  assert.equal(status.status, 'failed');
  assert.match(status.traceMsg || '', /schemaVersion/);
  assert.equal(await readSourceText(info), before);
  assert.ok(stor.folder().length >= 3);
});
