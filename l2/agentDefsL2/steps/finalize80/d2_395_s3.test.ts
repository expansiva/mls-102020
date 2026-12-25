/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/d2_395_s3.test.ts" enhancement="_blank"/>

/** d2_395 s3: the finalize80 step removes the agent pipeline folder when the whole run ended. In-memory store, invented module. */

import assert from 'node:assert/strict';
import test from 'node:test';
import { improveNotesInfo, readImproveNotes } from '/_102035_/l2/solution/improve/notes.js';
import { writeJson, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { d2LlmResponseInfo } from '/_102020_/l2/helpers/llmResponses.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { createAgent } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import type { D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';

const project = 900001;
const moduleName = 'sample';
const identity = { project, module: moduleName };
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
const at = (folder: string, shortName: string): Ns5FileInfo => ({ project, level: 2, folder: `${moduleName}/${folder}`, shortName, extension: '.json' });
const STATE = keyOf(at('pipeline/agentDefsL2', 'pipeline'));
const notebook = keyOf(improveNotesInfo(project, moduleName, 2));

async function store(withNotebook: boolean) {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const removed: string[] = [];
  const failing = { key: '' };
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    const file = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
    files[key] = file;
    return file;
  };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: project,
    events: { fireFileAction: () => undefined },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => {
          if (keyOf(file) === failing.key) throw new Error('disk busy');
          delete files[keyOf(file)];
          contents.delete(keyOf(file));
        },
        removeDir: async (_project: number, _level: number, folder: string) => {
          const held = Object.keys(files).filter(key => key.startsWith(`${project}_2_${folder}/`));
          if (!held.length) removed.push(folder);
          return held;
        },
      },
    },
  };
  await writeJson(at('pipeline/agentDefsL2', 'pipeline'), { status: 'complete' });
  await writeJson(at('pipeline/agentDefsL2', 'input'), {});
  await writeJson(at('pipeline/agentDefsL2/bff', 'first'), {});
  if (withNotebook) add(improveNotesInfo(project, moduleName, 2), JSON.stringify({ schemaVersion: '2026-12-22-improve-notes-v1', moduleName, lastId: 0, notes: [] }));
  const folder = () => Object.keys(files).filter(key => key.startsWith(`${project}_2_${moduleName}/pipeline/agentDefsL2/`)).sort();
  return { files, contents, removed, failing, folder };
}

async function finalize(scope: 'all' | 'pages' = 'all', port: D2PagesFinalizePort = {}, results: mls.msg.AIResultStep[] = []): Promise<mls.msg.AgentIntentUpdateStatus> {
  const snapshot = { ...identity, snapshotHash: 'sha256:input', selection: { writePageIds: [] as string[] } } as unknown as D2InputSnapshot;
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
  for (const intent of intents) if (intent.type === 'add-step') results.push(intent.step as mls.msg.AIResultStep);
  return intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus;
}

void test('d2_395 s3: a complete run removes the agent folder and keeps the Improve notebook', async () => {
  const stor = await store(true);
  const none: mls.msg.AIResultStep[] = [];
  await finalize('all', {}, none);
  assert.deepEqual(none.map(step => step.result), [`agentDefsL2 ${moduleName}: completed.`], 'nothing to warn: only the summary');
  await writeJson(at('pipeline/agentDefsL2', 'pipeline'), { status: 'complete' });
  stor.removed.length = 0;
  const before = stor.contents.get(notebook);
  const notes = await readImproveNotes(project, moduleName, 2);
  assert.ok(before && notes);
  const status = await finalize();
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual(stor.folder(), []);
  assert.equal(stor.contents.get(notebook), before);
  assert.deepEqual(await readImproveNotes(project, moduleName, 2), notes);
  assert.deepEqual(stor.removed, [`${moduleName}/pipeline/agentDefsL2`, `${moduleName}/pipeline`]);
});

void test('d2_395 s3: with no notebook the same folders go', async () => {
  const stor = await store(false);
  assert.equal((await finalize()).status, 'completed');
  assert.deepEqual(stor.folder(), []);
  assert.deepEqual(stor.removed, [`${moduleName}/pipeline/agentDefsL2`, `${moduleName}/pipeline`]);
});

void test('d2_395 s3: a blocked report, /pages or a failed note delete nothing', async () => {
  const blocked = await store(false);
  assert.equal((await finalize('all', { readPipeline: async () => null })).status, 'failed');
  assert.ok(blocked.files[STATE] && blocked.folder().length >= 3);

  const pages = await store(false);
  assert.equal((await finalize('pages')).status, 'completed');
  assert.ok(pages.files[STATE] && pages.folder().length >= 3);

  const notes = await store(false);
  const menu = `${moduleName}/pool/l2/responses/menu20`;
  await writeJson({ project, level: 4, folder: menu, shortName: 'input', extension: '.json' }, { attempt: '1' });
  await writeJson(d2LlmResponseInfo(project, menu, 'menu', '1', 4), { attempt: '1', verdict: 'accepted',
    raw: { type: 'flexible', result: { toolName: 'submitD2Menu', arguments: { notes: [{ subject: 's', decided: 'd', importance: 'should' }] } } } });
  let asked = 0;
  assert.equal((await finalize('all', { replaceNotes: async () => { asked += 1; throw new Error('disk full'); } })).status, 'completed');
  assert.equal(asked, 1);
  assert.ok(notes.files[STATE] && notes.folder().length >= 3);
});

void test('d2_395 s3: the step text keeps the warnings of the report that goes with the folder', async () => {
  const stor = await store(false);
  const menu = `${moduleName}/pool/l2/responses/menu20`;
  await writeJson({ project, level: 4, folder: menu, shortName: 'input', extension: '.json' }, { attempt: '1' });
  await writeJson(d2LlmResponseInfo(project, menu, 'menu', '1', 4), { attempt: '1', verdict: 'accepted',
    raw: { type: 'flexible', result: { toolName: 'submitD2Menu', arguments: { notes: [{ subject: '', decided: 'd', importance: 'should' }] } } } });
  const results: mls.msg.AIResultStep[] = [];
  const status = await finalize('all', {}, results);
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.equal(results.length, 1);
  assert.equal(results[0].type, 'result');
  assert.match(results[0].result, /^agentDefsL2 sample: completed\.\nD2_FINALIZE_NOTE_REFUSED: Improve note of .*\(missing subject\): d$/u);
  assert.ok(status.traceMsg!.includes('D2_FINALIZE_NOTE_REFUSED: Improve note of '), status.traceMsg);
  assert.ok(status.traceMsg!.includes('(missing subject): d'), status.traceMsg);
  assert.deepEqual(stor.folder(), []);
});

void test('d2_395 s3: a delete that fails ends the step, says the path and keeps pipeline.json', async () => {
  const stor = await store(false);
  stor.failing.key = keyOf(at('pipeline/agentDefsL2', 'input'));
  const status = await finalize();
  assert.equal(status.status, 'completed');
  assert.ok(status.traceMsg!.includes(`l2/${moduleName}/pipeline/agentDefsL2/input.json could not be deleted: disk busy`), status.traceMsg);
  assert.ok(stor.files[STATE]);
  assert.deepEqual(stor.removed, []);
});
