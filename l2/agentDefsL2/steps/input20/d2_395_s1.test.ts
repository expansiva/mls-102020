/// <mls fileReference="_102020_/l2/agentDefsL2/steps/input20/d2_395_s1.test.ts" enhancement="_blank"/>

/** d2_395 s1 and s1b: the defs run again over a ready module, and /force. entry10 and input20 over an in-memory store; invented tool club. */

import { improveNotesInfo } from '/_102035_/l2/solution/improve/notes.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { createAgent as inputAgent } from '/_102020_/l2/agentDefsL2/steps/input20/agentD2Input.js';
import { createAgent as entryAgent } from '/_102020_/l2/agentDefsL2/steps/entry10/agentD2Entry.js';
import { d2InputFile, readD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { destinationsFor } from '/_102020_/l2/helpers/defsInput/gate.js';
import { D2_HELP, buildD2PlannedSteps, parseD2MessageInvocation, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { readApprovedPage11, readPreviousPage11 } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { buildD2PagesDecisionPrompt, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { parseD2SharedV2, renderD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { executeD2Shared, productionSharedPort } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { D2_BFF_VERSION, buildD2BffPrompt, loadD2BffContext, readApprovedD2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { createAgent as finalizeAgent } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { PlanTask } from '/_102035_/l2/solution/plan/types.js';
import { TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const json = (name: string): any => JSON.parse(readFileSync(path.join(HERE, '../../../agentPlannerL2/steps/frontend20/fixtures/toolClub', name), 'utf8'));
const PROJECT = 900001;
const identity = { project: PROJECT, module: 'toolClub' };
const PAGES = ['lend', 'returns', 'settings'];
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;

/** A store that starts with the L4 and the two plan files of the club. */
function club(tasks?: (rows: PlanTask[]) => PlanTask[]) {
  const l4 = json('l4.json');
  for (const grant of l4['access.defs.ts'].grants) grant.dataScope.mode = 'organization';
  l4['ontology/Implement.defs.ts'].transitions = [{ transitionId: 'retire', from: ['kept'], to: 'retired', by: ['keeper'] }];
  const pages = planFromAnswer(json('answer.json').pages as FrontendAnswerPage[]).pages;
  const settings = pages.find(page => page.pageId === 'settings')!;
  for (const row of settings.shows) row.maintenance = 'CRUD';
  settings.does.find(action => action.actionId === 'retireImplement')!.from = ['Implement.retire'];

  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const log: string[] = [];
  const failing = { key: '' };
  const afterDelete: Array<() => void> = [];
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    const file = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
    files[key] = file;
    return file;
  };
  (globalThis as any).mls = {
    actualProject: PROJECT,
    events: { fireFileAction: () => undefined },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { log.push(`write ${keyOf(file)}`); contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => {
          if (keyOf(file) === failing.key) throw new Error('disk busy');
          delete files[keyOf(file)];
          contents.delete(keyOf(file));
          log.push(`delete ${keyOf(file)}`);
          afterDelete.forEach(check => check());
        },
        removeDir: async (_project: number, _level: number, folder: string) => {
          const held = Object.keys(files).filter(key => key.startsWith(`${PROJECT}_2_${folder}/`));
          if (!held.length) log.push(`removeDir ${folder}`);
          return held;
        },
      },
    },
  };
  const put = (relative: string, content: string) => {
    const full = `toolClub/${relative}`;
    const slash = full.lastIndexOf('/');
    const name = full.slice(slash + 1);
    const extension = name.endsWith('.defs.ts') ? '.defs.ts' : '.json';
    add({ project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: name.slice(0, -extension.length), extension }, content);
  };
  for (const [name, value] of Object.entries(l4)) put(name, `export const data = ${JSON.stringify(value)} as const;\n`);
  const rows = pages.map((page): PlanTask => ({ item: `page:${page.pageId}`, do: 'create', why: 'new' }));
  put(`${FRONTEND_PLAN_FILE}.json`, JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages, withoutScreen: [] }));
  put(`${TOBE_FRONTEND_PLAN_FILE}.json`, JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: tasks ? tasks(rows) : rows, notes: [] }));

  const defsInfo = (file: string): Ns5FileInfo => {
    const slash = file.lastIndexOf('/');
    return { project: PROJECT, level: 2, folder: file.slice('l2/'.length, slash), shortName: file.slice(slash + 1, -'.defs.ts'.length), extension: '.defs.ts' };
  };
  const l2 = (file: string, content = '{}') => {
    const slash = file.lastIndexOf('/');
    const name = file.slice(slash + 1);
    const extension = name.endsWith('.defs.ts') ? '.defs.ts' : name.endsWith('.test.ts') ? '.test.ts' : name.slice(name.lastIndexOf('.'));
    add({ project: PROJECT, level: 2, folder: slash < 0 ? 'toolClub' : `toolClub/${file.slice(0, slash)}`, shortName: name.slice(0, -extension.length), extension: extension as Ns5FileInfo['extension'] }, content);
  };
  return {
    files,
    add,
    log,
    failing,
    afterDelete,
    l2,
    content: (key: string) => contents.get(key),
    defs: (pageId: string, count = 4) => { for (const item of destinationsFor(identity, pageId).slice(0, count)) add(defsInfo(item.path), 'export const d = {} as const;\n'); },
    snapshot: (): D2InputSnapshot => JSON.parse(contents.get(keyOf(d2InputFile(identity)))!),
  };
}

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;

async function run(agent: ReturnType<typeof inputAgent>, scope: 'all' | 'contracts' = 'all', force = false) {
  const intents = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ ...identity, scope, ...(force ? { force: true } : {}) }));
  return intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus;
}

async function input(): Promise<void> {
  assert.equal((await run(entryAgent())).status, 'completed');
  const status = await run(inputAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
}

void test('d2_395 s1: a create whose four definitions exist, with no run before, writes nothing', async () => {
  const stor = club();
  for (const pageId of PAGES) stor.defs(pageId);
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, []);
  assert.deepEqual(stor.snapshot().selection.preservePageIds, PAGES);
});

void test('d2_395 s1: a page with one of the four definitions missing is written', async () => {
  const stor = club();
  stor.defs('lend', 3);
  stor.defs('returns');
  stor.defs('settings');
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, ['lend']);
});

void test('d2_395 s1: a page of the open run stays in it after its definitions are written, with the same snapshot', async () => {
  const stor = club();
  await input();
  const open = stor.snapshot();
  assert.deepEqual(open.selection.writePageIds, PAGES);
  stor.defs('lend');
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, PAGES);
  assert.equal(stor.snapshot().snapshotHash, open.snapshotHash);
});

void test('d2_395 s1: a change is written even with the four definitions', async () => {
  const stor = club(rows => rows.map(row => (row.item === 'page:lend' ? { ...row, do: 'change' } : row)));
  for (const pageId of PAGES) stor.defs(pageId);
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, ['lend']);
});

void test('d2_395 s1: a removal with no inventory before is accepted with the four destinations', async () => {
  const stor = club(rows => [...rows, { item: 'page:gone', do: 'remove', why: 'unused' }]);
  await input();
  assert.deepEqual(stor.snapshot().selection.remove, [{ pageId: 'gone', status: 'toRemove', destinations: destinationsFor(identity, 'gone') }]);
});

void test('d2_395 s1: /rederive with nothing recorded is refused and creates no file', async () => {
  const stor = club();
  const before = Object.keys(stor.files);
  const status = await run(entryAgent(), 'contracts');
  assert.equal(status.status, 'failed');
  assert.equal(status.traceMsg, 'Nothing recorded to rederive; run @@agentDefsL2 toolClub.');
  assert.deepEqual(Object.keys(stor.files), before);
});

const at = (file: string) => `${PROJECT}_2_toolClub/${file}`;
const STATE = at('pipeline/agentDefsL2/pipeline.json');
const RUN_FILES = [
  'pipeline/agentDefsL2/pages50/lend.json', 'pipeline/agentDefsL2/pages50/responses/lend-1.json',
  'pipeline/agentDefsL2/page11Needs/lendDesktop.json', 'pipeline/agentDefsL2/bff/lend.json',
  'pipeline/agentDefsL2/bff55/lend.json', 'pipeline/agentDefsL2/bff55/responses/lend-1.json',
];
const notebook = improveNotesInfo(PROJECT, 'toolClub', 2);
const NOTES = `${notebook.folder}/${notebook.shortName}${notebook.extension}`.slice('toolClub/'.length);
const KEPT = ['web/desktop/page21/lend.defs.ts', 'web/shared/lend.ts', NOTES];

/** A module with its definitions, the run files that would be reused, and the files /force must not touch. */
function seed(stor: ReturnType<typeof club>): void {
  for (const pageId of PAGES) stor.defs(pageId);
  for (const file of RUN_FILES) stor.l2(file, JSON.stringify({ schemaVersion: D2_BFF_VERSION, designHash: 'x' }));
  for (const file of KEPT) stor.l2(file);
}

async function force(): Promise<void> {
  const status = await run(entryAgent(), 'all', true);
  assert.equal(status.status, 'completed', status.traceMsg);
}

async function assertNothingToReuse(stor: ReturnType<typeof club>): Promise<void> {
  for (const file of RUN_FILES) assert.equal(stor.files[at(file)], undefined, file);
  for (const file of KEPT) assert.ok(stor.files[at(file)], file);
  for (const pageId of PAGES) {
    for (const item of destinationsFor(identity, pageId)) assert.equal(stor.files[`${PROJECT}_2_${item.path.slice('l2/'.length)}`], undefined, item.path);
    assert.equal(await readApprovedPage11(identity, pageId), null);
    assert.equal(await readApprovedD2Bff(identity, pageId), null);
  }
}

for (const [name, tasks] of [['with its tasks', undefined], ['with no task in tobe_', () => []]] as const) {
  void test(`d2_395 s1b: /force over a ready and clean module ${name} writes every page from nothing`, async () => {
    const stor = club(tasks);
    seed(stor);
    for (const file of RUN_FILES) delete stor.files[at(file)];
    await force();
    await input();
    assert.deepEqual(stor.snapshot().selection.writePageIds, PAGES);
    await assertNothingToReuse(stor);
  });

  void test(`d2_395 s1b: /force over an open run ${name}; a page that gets its definitions stays in it, same snapshot`, async () => {
    const stor = club(tasks);
    await input();
    seed(stor);
    assert.ok(stor.files[at('pipeline/agentDefsL2/input.json')]);
    await force();
    assert.equal(stor.files[at('pipeline/agentDefsL2/input.json')], undefined);
    await assertNothingToReuse(stor);
    await input();
    const open = stor.snapshot();
    assert.deepEqual(open.selection.writePageIds, PAGES);
    stor.defs('lend');
    await input();
    assert.deepEqual(stor.snapshot().selection.writePageIds, PAGES);
    assert.equal(stor.snapshot().snapshotHash, open.snapshotHash);
  });
}

void test('d2_395 s1b: with no task, a page without its four definitions is written and a ready one is not', async () => {
  const stor = club(() => []);
  stor.defs('lend', 3);
  stor.defs('returns');
  stor.defs('settings');
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, ['lend']);
});

void test('d2_395 s1b: /force writes the new pipeline.json first and the agent folder never stops existing', async () => {
  const stor = club();
  seed(stor);
  stor.l2('pipeline/agentDefsL2/pipeline.json', '{"status":"complete"}');
  let checks = 0;
  stor.afterDelete.push(() => {
    checks += 1;
    assert.ok(stor.files[STATE], 'pipeline.json is gone');
    assert.equal(JSON.parse(stor.content(STATE)!).status, 'inProgress');
  });
  stor.log.length = 0;
  await force();
  assert.equal(checks, PAGES.length * 4 + RUN_FILES.length);
  assert.equal(stor.log[0], `write ${STATE}`);
  const deleted = stor.log.filter(line => line.startsWith('delete '));
  assert.ok(deleted.slice(0, PAGES.length * 4).every(line => line.endsWith('.defs.ts')), deleted.join('\n'));
  assert.ok(deleted.slice(PAGES.length * 4).every(line => line.includes('/pipeline/agentDefsL2/')), deleted.join('\n'));
  assert.ok(!stor.log.some(line => line.startsWith('removeDir ')));
});

void test('d2_395 s1b: a delete that fails stops entry10 with the path and asks for /force again', async () => {
  for (const file of ['web/shared/lend.defs.ts', 'pipeline/agentDefsL2/bff/lend.json']) {
    const stor = club();
    seed(stor);
    stor.failing.key = at(file);
    const status = await run(entryAgent(), 'all', true);
    assert.equal(status.status, 'failed');
    assert.ok(status.traceMsg!.includes(`l2/toolClub/${file}`), status.traceMsg);
    assert.ok(status.traceMsg!.includes('Run @@agentDefsL2 toolClub /force again.'), status.traceMsg);
    assert.equal(JSON.parse(stor.content(STATE)!).status, 'inProgress');
  }
});

void test('d2_395 s1b: /force goes alone and only entry10 gets the mark', () => {
  assert.deepEqual(parseD2MessageInvocation('@@agentDefsL2 toolClub /force', PROJECT), { kind: 'run', ...identity, scope: 'all', force: true });
  for (const command of ['toolClub /force /pages', 'toolClub /force /rederive', 'toolClub /pages /force', '/force toolClub', 'toolClub /force x']) {
    assert.equal(parseD2MessageInvocation(`@@agentDefsL2 ${command}`, PROJECT).kind, 'refusal', command);
  }
  const steps = buildD2PlannedSteps({ ...identity, scope: 'all', force: true });
  assert.deepEqual(steps.filter(item => 'force' in JSON.parse(item.prompt || '{}')).map(item => item.planning?.planId), ['entry10']);
  assert.deepEqual(parseD2StepInvocation(steps[0].prompt || '', PROJECT), { kind: 'run', ...identity, scope: 'all', force: true });
  assert.equal(parseD2StepInvocation(JSON.stringify({ ...identity, scope: 'pages', force: true }), PROJECT).kind, 'refusal');
  assert.match(D2_HELP, /\/force goes alone/u);
});

void test('d2_395 s1b: cleanAgentPipeline removes pipeline.json last, keeps the notes and returns what stayed', async () => {
  const stor = club();
  seed(stor);
  stor.l2('pipeline/agentDefsL2/pipeline.json');
  stor.failing.key = at('pipeline/agentDefsL2/bff/lend.json');
  assert.equal(await cleanAgentPipeline(identity, 'agentDefsL2'), 'l2/toolClub/pipeline/agentDefsL2/bff/lend.json could not be deleted: disk busy');
  assert.ok(stor.files[STATE]);
  stor.failing.key = '';
  stor.log.length = 0;
  assert.equal(await cleanAgentPipeline(identity, 'agentDefsL2'), '');
  assert.equal(stor.log.filter(line => line.startsWith('delete ')).at(-1), `delete ${STATE}`);
  assert.deepEqual(stor.log.slice(-2), ['removeDir toolClub/pipeline/agentDefsL2', 'removeDir toolClub/pipeline']);
  assert.ok(stor.files[at(NOTES)]);
});

/** d2_397 s2: a page the plan removes leaves whole, and a ready page that navigated to it is redone. */

const page11 = (pageId: string, device: 'desktop' | 'mobile', to: string): string => {
  const definition = {
    template: { category: 'list', experience: 'browse' },
    intent: 'Use the club.',
    sections: [{ id: 'main', priority: 'primary', purpose: 'Use it.', organisms: ['body'] }],
    organisms: { body: { kind: 'list', text: 'Rows of the club.', intents: to ? [{ id: 'open', kind: 'navigate', to }] : [] } },
    molecules: { body: [{ role: 'list', preferred: 'groupviewdata--ml-card-grid', alternative: 'groupviewdata--ml-timeline-view' }] },
  };
  return `/// <mls fileReference="_${PROJECT}_/l2/toolClub/web/${device}/page11/${pageId}.defs.ts" enhancement="_blank"/>\n\nexport const definition = ${JSON.stringify(definition, null, 2)} as const;\n`;
};

/** Every file a page can have, a genome variant included. */
const pageFiles = (pageId: string): string[] => [
  `web/contracts/${pageId}.defs.ts`, `web/contracts/${pageId}.ts`,
  `web/shared/${pageId}.defs.ts`, `web/shared/${pageId}.ts`, `web/shared/${pageId}Dts.txt`,
  `web/shared/${pageId}.test.ts`, `web/desktop/page11/${pageId}.test.ts`,
  ...['desktop', 'mobile'].flatMap(device => [`web/${device}/page11/${pageId}.defs.ts`, `web/${device}/page11/${pageId}.ts`, `web/${device}/page21/${pageId}.ts`]),
];

const removeGone = (rows: PlanTask[]): PlanTask[] => [...rows, { item: 'page:gone', do: 'remove', why: 'unused' }];

/** A ready club that still has the page `gone` on disk; `lend` navigates to it on the mobile only, `returns` elsewhere. */
function readyWithGone(tasks = removeGone): ReturnType<typeof club> {
  const stor = club(tasks);
  for (const pageId of [...PAGES, 'gone']) {
    for (const file of pageFiles(pageId)) stor.l2(file);
    for (const device of ['desktop', 'mobile'] as const) {
      const to = pageId === 'lend' && device === 'mobile' ? 'gone' : pageId === 'returns' ? 'lend' : '';
      stor.l2(`web/${device}/page11/${pageId}.defs.ts`, page11(pageId, device, to));
    }
  }
  return stor;
}

async function finalize(scope: 'all' | 'pages' = 'all', blocked = false) {
  // The pages of the run are not materialized here: only the removal and the folder are under test.
  const real = (await readD2Input(identity))!;
  const snapshot: D2InputSnapshot = { ...real, selection: { ...real.selection, writePageIds: [] } };
  const approved = { status: 'approved', snapshotHash: snapshot.snapshotHash };
  const pipeline = { ...identity, steps: { entry10: approved, input20: approved, pages50: approved, bff55: approved, shared60: approved, contracts70: approved } } as unknown as D2PipelineState;
  const agent = finalizeAgent({
    readInput: async () => snapshot,
    readBundle: async () => ({ artifacts: { menu: { tree: [] } }, files: [], changedPageIds: [] }) as never,
    assertStable: async () => undefined,
    readPipeline: async () => (blocked ? null : pipeline),
    markComplete: async () => undefined,
    markBlocked: async () => undefined,
  });
  const intents = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ ...identity, scope }));
  return intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus;
}

const present = (stor: ReturnType<typeof club>, pageId: string): string[] => pageFiles(pageId).filter(file => stor.files[at(file)]);
const agentFolder = (stor: ReturnType<typeof club>): string[] => Object.keys(stor.files).filter(key => key.startsWith(at('pipeline/agentDefsL2/')));

void test('d2_397 s2: a ready page that navigates to the removed one is changed, with the reason; the others stay', async () => {
  const stor = readyWithGone();
  await input();
  const { selection, snapshotHash } = stor.snapshot();
  assert.deepEqual(selection.writePageIds, ['lend']);
  assert.deepEqual(selection.preservePageIds, ['returns', 'settings']);
  assert.deepEqual(selection.pages.map(page => [page.pageId, page.status, page.why]), [
    ['lend', 'toUpdate', 'the page gone was removed; drop the navigation to it'], ['returns', 'done', undefined], ['settings', 'done', undefined],
  ]);
  // The open run rewrites the page11 without the link: the page stays a change, same snapshot.
  stor.l2('web/mobile/page11/lend.defs.ts', page11('lend', 'mobile', ''));
  await input();
  assert.equal(stor.snapshot().snapshotHash, snapshotHash);
});

void test('d2_397 s2: with no removal no page11 is read and nothing is changed', async () => {
  const stor = readyWithGone(rows => rows);
  stor.l2('web/desktop/page11/returns.defs.ts', 'not a page11');
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, []);
});

void test('d2_397 s2: a complete run deletes every file of the removed page and nothing else', async () => {
  const stor = readyWithGone();
  stor.l2('web/shared/goneByFar.ts');
  await input();
  const tobe = `${PROJECT}_4_toolClub/${TOBE_FRONTEND_PLAN_FILE}.json`;
  const others = Object.keys(stor.files).filter(key => key !== tobe && !key.includes('/pipeline/') && !pageFiles('gone').map(at).includes(key));
  const status = await finalize();
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual(present(stor, 'gone'), []);
  assert.equal(stor.files[tobe], undefined);
  assert.deepEqual(others.filter(key => !stor.files[key]), []);
  assert.deepEqual(agentFolder(stor), []);

  // The task is still open and the linking page was redone: the second run has nothing to do.
  stor.l2('web/mobile/page11/lend.defs.ts', page11('lend', 'mobile', ''));
  await input();
  assert.deepEqual(stor.snapshot().selection.writePageIds, []);
  stor.log.length = 0;
  const again = await finalize();
  assert.equal(again.status, 'completed', again.traceMsg);
  assert.ok(stor.log.filter(line => line.startsWith('delete ')).every(line => line.includes('/pipeline/')), stor.log.join('\n'));
});

void test('d2_397 s2: a blocked report or /pages keeps the removed page', async () => {
  for (const [scope, blocked, outcome] of [['all', true, 'failed'], ['pages', false, 'completed']] as const) {
    const stor = readyWithGone();
    await input();
    assert.equal((await finalize(scope, blocked)).status, outcome);
    assert.deepEqual(present(stor, 'gone'), pageFiles('gone'));
  }
});

void test('d2_397 s2: a delete that fails fails the step with the path and keeps the agent folder', async () => {
  const stor = readyWithGone();
  await input();
  stor.failing.key = at('web/shared/gone.defs.ts');
  const status = await finalize();
  assert.equal(status.status, 'failed');
  assert.ok(status.traceMsg!.includes('D2_DROP_PAGE_FAILED') && status.traceMsg!.includes('l2/toolClub/web/shared/gone.defs.ts'), status.traceMsg);
  assert.ok(agentFolder(stor).length > 0);
});

/** d2_397 s3: a changed page starts from what is on disk, so it keeps its names. */

const MOLECULES = ['groupviewdata--ml-card-grid', 'groupviewdata--ml-timeline-view'];
const CHANGE_WHY = 'the loan now asks the return date';
const CONTRACT = 'export const contract = { loanRoute: 1 } as const;\n';
const changeLend = (rows: PlanTask[]): PlanTask[] => rows.map(row => (row.item === 'page:lend' ? { ...row, do: 'change', why: CHANGE_WHY } : row));

/** A ready club with a shared that writes a key the page no longer has, a contract, and no agent folder. */
function ready(tasks = changeLend): ReturnType<typeof club> {
  const stor = club(tasks);
  for (const pageId of PAGES) {
    for (const device of ['desktop', 'mobile'] as const) stor.l2(`web/${device}/page11/${pageId}.defs.ts`, page11(pageId, device, ''));
    stor.l2(`web/shared/${pageId}.defs.ts`, renderD2SharedV2({ ...identity, pageId }, {
      entry: { params: {} }, states: {}, journeys: [], rules: [], access: { actors: [], grants: [] },
      requests: { oldSave: { kind: 'cmd', trigger: 'save', writes: 'Gone.update', returns: [] } },
    }));
    stor.l2(`web/contracts/${pageId}.defs.ts`, CONTRACT);
  }
  stor.add({ project: 102020, level: 2, folder: 'agentDefsL2/steps/bff55', shortName: 'prompt', extension: '.md' }, 'Design the routes.');
  return stor;
}

/** The pages50 question, mounted by the production code; only the Studio catalogs are stood in for. */
async function pagesQuestion(pageId: string, previous = readPreviousPage11): Promise<any> {
  const snapshot = (await readD2Input(identity))!;
  const data = {
    identity, snapshot, artifacts: (await readD2InputBundle(identity)).artifacts,
    page: snapshot.selection.pages.find(page => page.pageId === pageId)!,
    template: { categories: [], navigation: {} }, selectedGroups: {}, groups: [{ groupId: 'view', tags: MOLECULES }],
  } as unknown as D2PagesContext;
  return buildD2PagesDecisionPrompt(data, undefined, await previous(identity, pageId)).prompt;
}

/** What pages50 leaves before bff55 runs: the new page11 pair and its needs drafts. */
function pagesDone(stor: ReturnType<typeof club>, pageId: string): void {
  for (const device of ['desktop', 'mobile'] as const) {
    stor.l2(`web/${device}/page11/${pageId}.defs.ts`, page11(pageId, device, ''));
    stor.l2(`pipeline/agentDefsL2/page11Needs/${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}.json`, JSON.stringify({ organisms: { body: { reads: [], edits: [], selects: '', submits: [] } } }));
  }
}

async function bffQuestion(pageId: string): Promise<Record<string, unknown>> {
  return JSON.parse(buildD2BffPrompt(await loadD2BffContext(identity, pageId)).humanPrompt);
}

void test('d2_397 s3: a change in a clean module takes the two page11, the why and the contract of before', async () => {
  const stor = ready();
  await input();
  assert.equal(stor.snapshot().selection.pages.find(page => page.pageId === 'lend')!.why, CHANGE_WHY);
  const asked = JSON.parse(await pagesQuestion('lend'));
  assert.deepEqual(Object.keys(asked.approved.desktop), ['definition']);
  assert.deepEqual(Object.keys(asked.approved.mobile), ['definition']);
  assert.equal(asked.approved.mobile.definition.intent, 'Use the club.');
  assert.equal(asked.regeneration.reason[0], CHANGE_WHY);
  assert.ok(asked.regeneration.reason.some((line: string) => line.startsWith('the page no longer writes Gone.update;')), asked.regeneration.reason.join('\n'));
  assert.ok(asked.regeneration.reason.some((line: string) => line.startsWith('the page now writes ')), asked.regeneration.reason.join('\n'));

  pagesDone(stor, 'lend');
  stor.l2('pipeline/agentDefsL2/page11Needs/lendDesktop.json', JSON.stringify({ organisms: { body: { reads: [], edits: [], selects: '', submits: [] } } }));
  const routes = await bffQuestion('lend');
  assert.equal(routes.previousContract, CONTRACT);
  assert.equal(routes.previousContractHow, 'previousContract is the contract of this page before the change. Keep the route ids, the type names and the field names of everything the change does not reach.');
  assert.equal(routes.approved, null);
});

void test('d2_397 s3: a create and a page with its drafts are asked as before', async () => {
  const stor = ready(rows => rows);
  for (const item of destinationsFor(identity, 'lend')) delete stor.files[`${PROJECT}_2_${item.path.slice('l2/'.length)}`];
  stor.l2('web/desktop/page11/lend.defs.ts', page11('lend', 'desktop', ''));
  stor.l2('web/mobile/page11/lend.defs.ts', page11('lend', 'mobile', ''));
  stor.l2('web/contracts/lend.defs.ts', CONTRACT);
  await input();
  assert.equal(stor.snapshot().selection.pages.find(page => page.pageId === 'lend')!.why, undefined);
  assert.equal(await readPreviousPage11(identity, 'lend'), null);
  assert.equal(await pagesQuestion('lend'), await pagesQuestion('lend', async () => null));
  pagesDone(stor, 'lend');
  assert.ok(!('previousContract' in await bffQuestion('lend')));

  const open = ready();
  await input();
  pagesDone(open, 'lend');
  assert.ok(await readApprovedPage11(identity, 'lend'));
  assert.equal(await pagesQuestion('lend'), await pagesQuestion('lend', readApprovedPage11 as typeof readPreviousPage11));
});

void test('d2_397 s3: /force takes nothing of before', async () => {
  const stor = ready();
  await force();
  await input();
  assert.equal(await readPreviousPage11(identity, 'lend'), null);
  assert.equal(await pagesQuestion('lend'), await pagesQuestion('lend', async () => null));
  pagesDone(stor, 'lend');
  assert.ok(!('previousContract' in await bffQuestion('lend')));
});

/** d2_397 s4: a page redone alone keeps the param a ready page opens it with. */

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
/** One route that takes the implement the page was opened with and shows its nickname. */
const DESIGN = {
  types: [],
  endpoints: [{
    id: 'findImplement', kind: 'qry', when: 'onLoad', rules: [], jsdoc,
    input: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Implement.id'] } }],
    output: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Implement.id'] } }],
  }],
  bindings: { organisms: [{ organism: 'body', reads: 'findImplement.id' }], commands: [], selections: [], updates: [],
    journeys: ['findBorrower', 'writeBorrowing', 'findImplement'].map(step => ({ step: `lendImplement/${step}`, organisms: ['body'] })),
  },
};

/** What pages50 and bff55 leave for every page before shared60; `returns` opens `lend` when asked. */
async function designed(stor: ReturnType<typeof club>, opened: boolean): Promise<void> {
  for (const pageId of PAGES) {
    for (const device of ['desktop', 'mobile'] as const) {
      stor.l2(`web/${device}/page11/${pageId}.defs.ts`, page11(pageId, device, pageId === 'returns' && opened ? 'lend' : ''));
      stor.l2(`pipeline/agentDefsL2/page11Needs/${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}.json`, JSON.stringify({ organisms: { body: { reads: ['Implement.id'], edits: [], selects: '', submits: [] } } }));
    }
    stor.l2(`pipeline/agentDefsL2/bff/${pageId}.json`, JSON.stringify(DESIGN));
    stor.l2(`pipeline/agentDefsL2/bff55/${pageId}.json`, JSON.stringify({ schemaVersion: D2_BFF_VERSION, ...identity, pageId, designHash: await sha256Text(JSON.stringify(DESIGN)) }));
  }
}

const SHARED_LEND = at('web/shared/lend.defs.ts');

async function shared60(stor: ReturnType<typeof club>): Promise<string> {
  const result = await executeD2Shared(await productionSharedPort(identity), identity);
  assert.ok([...result.wrote, ...result.reused].includes('lend'), JSON.stringify(result.refused));
  return stor.content(SHARED_LEND)!;
}

/** The whole module in the round, as generated from nothing. */
async function fromNothing(opened = true, disk?: string): Promise<string> {
  const stor = club();
  if (disk) stor.l2('web/shared/lend.defs.ts', disk);
  await input();
  await designed(stor, opened);
  assert.deepEqual(stor.snapshot().selection.writePageIds, PAGES);
  return shared60(stor);
}

/** Only `lend` in the round, over the shared that is on disk. */
async function alone(disk: string, opened = true): Promise<string> {
  const stor = ready();
  stor.l2('web/shared/lend.defs.ts', disk);
  await input();
  await designed(stor, opened);
  assert.deepEqual(stor.snapshot().selection.writePageIds, ['lend']);
  return shared60(stor);
}

const paramsOf = (source: string) => parseD2SharedV2(source).definition.entry.params;

/** The shared on disk with one more param of an organism. */
function withParam(source: string, name: string, effect: string): string {
  const { definition } = parseD2SharedV2(source);
  definition.entry.params[name] = { type: 'string', sources: ['url'], effect, persist: false, required: false };
  return renderD2SharedV2({ ...identity, pageId: 'lend' }, definition);
}

void test('d2_397 s4: a page redone alone has the same shared as from nothing, the opening param included', async () => {
  const whole = await fromNothing();
  assert.equal(paramsOf(whole).implementId?.effect, 'select:body');
  assert.equal(paramsOf(whole).implementId?.required, true);
  assert.equal(await alone(whole), whole);
});

void test('d2_397 s4: the param of an organism that left goes with it, and a filter of the disk is not copied', async () => {
  const whole = await fromNothing();
  const disk = withParam(withParam(whole, 'borrowerId', 'select:gone'), 'term', 'filter:body');
  assert.equal(withoutDefsCreatedAt(await alone(disk)), withoutDefsCreatedAt(whole));
});

void test('d2_397 s4: with no page that opens it, the page comes out as before', async () => {
  const whole = await fromNothing();
  const unopened = await fromNothing(false);
  assert.equal(paramsOf(unopened).implementId, undefined);
  assert.equal(withoutDefsCreatedAt(await alone(whole, false)), withoutDefsCreatedAt(unopened));
});

void test('d2_397 s4: with the whole module in the round the shared on disk is not read', async () => {
  const whole = await fromNothing();
  assert.equal(withoutDefsCreatedAt(await fromNothing(true, withParam(whole, 'borrowerId', 'select:body'))), withoutDefsCreatedAt(whole));
  assert.equal(withoutDefsCreatedAt(await fromNothing(true, 'not a shared')), withoutDefsCreatedAt(whole));
});

void test('d2_397 s4: a shared touched by the Studio, with history and CRLF, is still read', async () => {
  const whole = await fromNothing();
  const touched = `${whole}\nexport const history = [] as const;\n`.replace(/\n/gu, '\r\n');
  assert.equal(withoutDefsCreatedAt(await alone(touched)), withoutDefsCreatedAt(whole));
});
