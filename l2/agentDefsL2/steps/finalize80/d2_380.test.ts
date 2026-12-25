/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/d2_380.test.ts" enhancement="_blank"/>

/**
 * d2_380 s3: finalize80 writes the Improve notebook of l2 from the recorded answers. The answers are built by hand and
 * the notebook is read and written by the real functions, over an in-memory store. Synthetic module, pages and fields.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { tobeArtifactFileInfo, type Ns5TobeArtifactPath } from '/_102035_/l2/solution/candidate/tobePaths.js';
import { writeJson, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { improveNotesInfo, readImproveNotes, type ImproveNote, type ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { d2LlmResponseInfo } from '/_102020_/l2/helpers/llmResponses.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { D2_BFF_VERSION, bffReceiptInfo } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { finalizeD2Pages, type D2PagesFinalizePort, type D2PagesFinalizeReport } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';

const project = 102047;
const moduleName = 'sample';
const identity = { project, module: moduleName };
const SOURCE = "export const definition = 'page' as const;\n";
const PAGES = 'agentDefsL2/pages50';
const ORIGINS = 'agentDefsL2/pages50/origins';
const BFF = 'agentDefsL2/bff55';
const MENU = 'agentPlannerL2/menu20';

function installStor() {
  const previous = (globalThis as { mls?: unknown }).mls;
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const keyOf = (info: Ns5FileInfo) => `${info.project}:${info.level}:${info.folder || ''}:${info.shortName}${info.extension}`;
  const add = (info: Ns5FileInfo, content: string, status = 'unchanged') => {
    const key = keyOf(info);
    contents.set(key, content);
    const file = { ...info, status, versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
    files[key] = file;
    return file;
  };
  (globalThis as { mls?: unknown }).mls = {
    actualProject: project,
    events: { fireFileAction: () => undefined },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, '', 'new'),
      localStor: { setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); } },
    },
  };
  // The L4 the notebook reads its release id from.
  const l4: Array<[Ns5TobeArtifactPath, object]> = [
    ['module.defs.ts', { schemaVersion: '2026-09-10-ns5-module-v2', moduleName }],
    ['journeys/index.defs.ts', { schemaVersion: 'fixture', journeys: [] }],
    ['ontology/index.defs.ts', { schemaVersion: 'fixture', entities: [] }],
    ['rules.defs.ts', { schemaVersion: 'fixture' }],
    ['workflows.defs.ts', { schemaVersion: 'fixture' }],
    ['access.defs.ts', { schemaVersion: 'fixture' }],
    ['integration.defs.ts', { schemaVersion: 'fixture' }],
  ];
  for (const [path, value] of l4) add(tobeArtifactFileInfo(project, moduleName, path, 'asis'), `export const fixture = ${JSON.stringify(value)} as const;\n`);
  const notebook = () => contents.get(keyOf(improveNotesInfo(project, moduleName, 2)));
  return {
    notebook,
    notes: async (): Promise<ImproveNote[]> => (await readImproveNotes(project, moduleName, 2))?.notes ?? [],
    restore: () => { (globalThis as { mls?: unknown }).mls = previous; },
  };
}

function draft(subject: string): ImproveNoteDraft {
  return { subject, l4Names: ['Item'], l4Says: 'nothing', decided: `decided about ${subject}`, ifWrong: 'a wrong value', l4ShouldSay: 'the value', importance: 'should' };
}

const flexible = (toolName: string, answer: unknown) => ({ type: 'flexible', result: { toolName, arguments: answer } });
const withNotes = (notes?: unknown) => (notes === undefined ? { kept: true } : { kept: true, notes });

async function menuAnswer(notes?: unknown): Promise<void> {
  const folder = `${moduleName}/pool/l2/responses/menu20`;
  await writeJson({ project, level: 4, folder, shortName: 'input', extension: '.json' }, { inputHash: 'sha256:menu', attempt: '1' });
  await writeJson(d2LlmResponseInfo(project, folder, 'menu', '1', 4), { attempt: '1', verdict: 'accepted', receivedAt: '2026-01-01T00:00:00Z', raw: flexible('submitD2Menu', withNotes(notes)) });
}

async function decisionAnswer(pageId: string, notes?: unknown, attempt = 1, receivedAt = '2026-01-01T00:00:00Z', verdict = 'accepted'): Promise<void> {
  await writeJson(d2LlmResponseInfo(project, `${moduleName}/pipeline/agentDefsL2/pages50/responses`, pageId, `decision-${attempt}`),
    { attempt: `decision-${attempt}`, verdict, receivedAt, raw: flexible('submitD2Pages', withNotes(notes)) });
}

async function bffAnswer(pageId: string, notes?: unknown): Promise<void> {
  await writeJson(bffReceiptInfo(identity, pageId), { schemaVersion: D2_BFF_VERSION, ...identity, pageId, promptHash: 'sha256:prompt', promptChars: 10 });
  await writeJson(d2LlmResponseInfo(project, `${moduleName}/pipeline/agentDefsL2/bff55/responses`, pageId, '1'),
    { attempt: '1', verdict: 'accepted', receivedAt: '2026-01-01T00:00:00Z', promptHash: 'sha256:prompt', promptChars: 10, raw: flexible('submitD2Bff', withNotes(notes)) });
}

async function pagesReceipt(pageId: string, origins: string[] = []): Promise<void> {
  const hash = await sha256Text(SOURCE);
  await writeJson({ project, level: 2, folder: `${moduleName}/pipeline/agentDefsL2/pages50`, shortName: pageId, extension: '.json' },
    { pageId, sourceHashes: { desktop: hash, mobile: hash }, ...(origins.length ? { fieldOrigins: origins.map(pageField => ({ pageField, origin: 'system', reason: 'Generated.', inputHash: 'sha256:field' })) } : {}) });
}

async function finalize(menu: string[], writePageIds: string[], port: D2PagesFinalizePort = {}): Promise<D2PagesFinalizeReport> {
  const snapshot = { ...identity, snapshotHash: 'sha256:input', selection: { writePageIds } } as D2InputSnapshot;
  const pipeline = { ...identity, steps: { entry10: { status: 'approved' }, input20: { status: 'approved' }, pages50: { status: 'approved', snapshotHash: snapshot.snapshotHash } } } as D2PipelineState;
  return (await finalizeD2Pages(identity, {
    readInput: async () => snapshot,
    readBundle: async () => ({ artifacts: { menu: { tree: menu.map(id => ({ id, kind: 'page' })) } } as never, files: [], changedPageIds: [] }),
    assertStable: async () => undefined,
    readPipeline: async () => pipeline,
    reusable: async () => true,
    indexed: () => true,
    readSource: async () => SOURCE,
    compile: async (_identity, files, hashes) => files.map(file => ({ path: file.path, sha256: hashes.get(file.path)!, status: 'passed' as const, diagnostics: [] })),
    markComplete: async () => undefined,
    markBlocked: async () => undefined,
    ...port,
  })).report;
}

const of = (notes: ImproveNote[], producer: string, where: string) => notes.filter(note => note.producer === producer && note.where === where);
const subjects = (notes: ImproveNote[], producer: string, where: string) => of(notes, producer, where).map(note => note.subject);

async function readyModule(notes: boolean): Promise<void> {
  await menuAnswer(notes ? [draft('menu matter')] : undefined);
  for (const pageId of ['first', 'second']) {
    await pagesReceipt(pageId, notes ? ['Item.code'] : []);
    await decisionAnswer(pageId, notes ? [draft(`${pageId} screen`)] : null);
    await bffAnswer(pageId, notes ? [draft(`${pageId} routes`)] : undefined);
  }
}

void test('d2_380: a module without notes gets no notebook', async () => {
  const stor = installStor();
  try {
    await readyModule(false);
    const report = await finalize(['first', 'second'], ['first']);
    assert.equal(report.status, 'complete');
    assert.equal('warnings' in report, false);
    assert.equal(stor.notebook(), undefined);
  } finally { stor.restore(); }
});

void test('d2_380: the notebook takes the four producers, and only what changed is written again', async () => {
  const stor = installStor();
  try {
    await readyModule(true);
    await finalize(['first', 'second'], ['first']);
    const written = await stor.notes();
    assert.deepEqual(subjects(written, MENU, 'menu'), ['menu matter']);
    // `second` is in the menu and not in the write list: its notes are read too.
    for (const pageId of ['first', 'second']) {
      assert.deepEqual(subjects(written, PAGES, `page:${pageId}`), [`${pageId} screen`]);
      assert.deepEqual(subjects(written, BFF, `page:${pageId}`), [`${pageId} routes`]);
      const [origin] = of(written, ORIGINS, `page:${pageId}`);
      assert.deepEqual([origin.origin, origin.importance, origin.l4Names], ['code', 'could', ['Item.code']]);
    }
    assert.equal(written.length, 7);
    assert.equal(of(written, PAGES, 'page:first')[0].origin, 'model');

    const same = stor.notebook();
    await finalize(['first', 'second'], ['first']);
    assert.equal(stor.notebook(), same);

    // `first` is redone: the repair that was accepted after its old answer replaces only its screen note.
    await decisionAnswer('first', [draft('first screen, again')], 2, '2026-02-01T00:00:00Z');
    await finalize(['first', 'second'], ['first']);
    const redone = await stor.notes();
    assert.deepEqual(subjects(redone, PAGES, 'page:first'), ['first screen, again']);
    assert.deepEqual(redone.filter(note => note.id !== 'n8'), written.filter(note => !(note.producer === PAGES && note.where === 'page:first')));
    assert.equal(of(redone, PAGES, 'page:first')[0].id, 'n8');

    // A refused attempt is never read.
    await decisionAnswer('first', [draft('refused')], 1, '2026-03-01T00:00:00Z', 'D2_PAGE11_GATE');
    await finalize(['first', 'second'], ['first']);
    assert.deepEqual(await stor.notes(), redone);

    // `second` leaves the menu.
    await finalize(['first'], ['first']);
    assert.deepEqual(await stor.notes(), redone.filter(note => note.where !== 'page:second'));
  } finally { stor.restore(); }
});

void test('d2_380: each accepted call writes its notes, also in a blocked report; a refused one keeps what it had', async () => {
  const stor = installStor();
  try {
    await readyModule(true);
    await finalize(['first', 'second'], ['first']);
    const before = stor.notebook();
    await decisionAnswer('first', [draft('new screen')]);
    await bffAnswer('first', [draft('new routes')]);

    const stale = await finalize(['first', 'second'], ['first'], { reusable: async () => false });
    // l2_d2_410: a stale page is a pending of that page; the run ends.
    assert.equal(stale.status, 'complete');
    assert.equal(stor.notebook(), before);

    const refusedIn = async (stage: string) => (await finalizeD2Pages({ ...identity, scope: 'all' as const }, {
      readInput: async () => ({ ...identity, snapshotHash: 'sha256:input', selection: { writePageIds: ['first'] } } as D2InputSnapshot),
      readBundle: async () => ({ artifacts: { menu: { tree: [{ id: 'first', kind: 'page' }, { id: 'second', kind: 'page' }] } } as never, files: [], changedPageIds: [] }),
      assertStable: async () => undefined,
      readPipeline: async () => null,
      reusable: async () => true,
      indexed: () => true,
      readSource: async () => SOURCE,
      compile: async () => [],
      markBlocked: async () => undefined,
      readRefusal: async () => ({ stage, diagnostic: 'D2_X_REPAIR_LIMIT: x' }),
    })).report;

    // The routes were refused: the screen notes are written and the old routes notes stay.
    assert.equal((await refusedIn('bff55')).status, 'blocked');
    assert.deepEqual(subjects(await stor.notes(), PAGES, 'page:first'), ['new screen']);
    assert.deepEqual(subjects(await stor.notes(), BFF, 'page:first'), ['first routes']);

    // The shared was refused: both calls were accepted and both are written.
    await decisionAnswer('first', [draft('newer screen')]);
    assert.equal((await refusedIn('shared60')).status, 'blocked');
    assert.deepEqual(subjects(await stor.notes(), PAGES, 'page:first'), ['newer screen']);
    assert.deepEqual(subjects(await stor.notes(), BFF, 'page:first'), ['new routes']);
  } finally { stor.restore(); }
});

void test('d2_380: a note without subject and a failed write are warnings, never a failed run', async () => {
  const stor = installStor();
  try {
    await readyModule(false);
    await decisionAnswer('first', [draft('kept'), { ...draft('x'), subject: '' }]);
    const report = await finalize(['first'], ['first']);
    assert.equal(report.status, 'complete');
    assert.deepEqual(report.warnings, [{ code: 'D2_FINALIZE_NOTE_REFUSED', pageId: 'first',
      message: `Improve note of ${PAGES} at page:first refused (missing subject): decided about x` }]);
    assert.deepEqual(subjects(await stor.notes(), PAGES, 'page:first'), ['kept']);

    // The next run writes nothing and still says it.
    const same = stor.notebook();
    const again = await finalize(['first'], ['first']);
    assert.equal(stor.notebook(), same);
    assert.deepEqual(again.warnings, report.warnings);

    await menuAnswer([draft('menu matter')]);
    const failed = await finalize(['first'], ['first'], { replaceNotes: async () => { throw new Error('disk full'); } });
    assert.equal(failed.status, 'complete');
    assert.deepEqual(failed.warnings?.map(item => item.code), ['D2_FINALIZE_NOTES_FAILED', 'D2_FINALIZE_NOTE_REFUSED']);
    assert.match(failed.warnings![0].message, /agentPlannerL2\/menu20 were not written: disk full/u);
  } finally { stor.restore(); }
});
