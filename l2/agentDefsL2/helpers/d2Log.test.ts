/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Log.test.ts" enhancement="_blank"/>

/** l2_d2_410 s1: the lines of agentDefsL2 in `log_l2.json`, by the real steps over an in-memory store. Invented club. No model. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createAgent as entryAgent } from '/_102020_/l2/agentDefsL2/steps/entry10/agentD2Entry.js';
import { createAgent as inputAgent } from '/_102020_/l2/agentDefsL2/steps/input20/agentD2Input.js';
import { createAgent as pagesAgent } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2Pages.js';
import { createAgent as bffAgent } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2Bff.js';
import { createAgent as sharedAgent } from '/_102020_/l2/agentDefsL2/steps/shared60/agentD2Shared.js';
import { createAgent as contractsAgent } from '/_102020_/l2/agentDefsL2/steps/contracts70/agentD2Contracts70.js';
import { createAgent as finalizeAgent } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { BACKEND_PLAN_SCHEMA_VERSION, FRONTEND_PLAN_FILE, TOBE_FRONTEND_PLAN_FILE, type PlanRegister, type PlanRegisterField, type PlanRegisterOperationName } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { beforePromptStep as workerStep } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { d2LogTodo } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { fileExists, writeSourceText } from '/_102035_/l2/solution/fs.js';
import { addLogLines, closeLog, logPendingCount, openLog } from '/_102035_/l2/solution/log/store.js';

import { afterPromptStep as afterPages } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { afterPromptStep as afterBff } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { readD2Input, readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { buildM4PlannedSteps } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { studioSharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (relative: string): string => readFileSync(path.join(HERE, relative), 'utf8');
const json = (name: string): any => JSON.parse(read(`../../agentPlannerL2/steps/frontend20/fixtures/toolClub/${name}`));
const PROJECT = 900001;
const identity = { project: PROJECT, module: 'toolClub' };
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;

const field = (key: string, type: string, extra: Partial<PlanRegisterField> = {}): PlanRegisterField =>
  ({ key, field: `Implement.details.${key}`, title: key, type, required: false, ...extra });

const operations = (entity: string, names: PlanRegisterOperationName[]): PlanRegister['operations'] =>
  names.map(name => ({ name, operationId: `web.settings.${name}${entity}`, route: `toolClub.settings.${name}${entity}` }));

/** A register of each kind, with a field of each type. */
function registers(): PlanRegister[] {
  const implement: PlanRegister = {
    entity: 'Implement', kind: 'crudDeactivate', pageId: 'settings', step: 'settingsKeeper.keepImplement',
    store: { in: 'module', table: 'toolclub_implement' }, display: 'name',
    fields: [
      field('name', 'string', { required: true }), field('notes', 'text'), field('quantity', 'integer', { required: true }),
      field('weight', 'number'), field('cost', 'money'), field('fragile', 'boolean'), field('bought', 'date'), field('checked', 'timestamp'),
      field('size', 'enum', { values: [{ value: 'small', title: 'Small' }, { value: 'large', title: 'Large' }] }),
      field('uses', 'enum', { list: true, values: [{ value: 'wood', title: 'Wood' }, { value: 'soil', title: 'Soil' }] }),
      field('owner', 'record', { refersTo: { entity: 'Borrower', display: 'name' } }),
      field('consent', 'object', { fields: [field('given', 'boolean', { required: true }), field('at', 'date')] }),
    ],
    readOnly: [field('code', 'uuid')],
    inUse: { field: 'Implement.inUse', on: true, off: false, where: 'module' },
    unique: [], matchBy: [], pointedAtBy: [], search: ['name'], filters: ['size'], order: ['name'],
    rules: [{ ruleId: 'heavyNeedsNote', on: ['create', 'update'], when: 'Heavy without a note', says: 'Say why.' }],
    operations: operations('Implement', ['list', 'create', 'update', 'deactivate', 'reactivate', 'options']),
  };
  const borrower: PlanRegister = {
    ...implement, entity: 'Borrower', kind: 'crud', step: 'settingsKeeper.keepBorrower', inUse: null,
    fields: [field('name', 'string', { required: true })], readOnly: [], search: [], filters: [], rules: [],
    operations: operations('Borrower', ['list', 'create', 'update', 'delete']),
  };
  return [implement, borrower];
}

interface Options { registers?: PlanRegister[]; others?: boolean; tasks?: Array<{ item: string; do: string; why: string }> }

/** One ontology field, from the register field `planRegisters` will read back. */
function ontologyField(item: PlanRegisterField, filled = false): Record<string, unknown> {
  return {
    type: item.type, title: item.title,
    ...(item.required ? { required: true } : {}),
    ...(item.list ? { collection: true } : {}),
    ...(item.values ? { values: item.values } : {}),
    ...(item.refersTo ? { to: [item.refersTo.entity] } : {}),
    ...(filled ? { filledBy: 'system' } : {}),
    ...(item.fields ? { fields: Object.fromEntries(item.fields.map(child => [child.key, ontologyField(child)])) } : {}),
  };
}

/** The path inside the record. The handwritten fields name `Implement` even on the other register. */
function recordPath(item: PlanRegisterField): string {
  return item.field.split('.').slice(1).join('.');
}

/** Writes the registers into the L4 `planRegisters` reads: steps, and the record of each entity. */
function paintRegisters(l4: Record<string, any>, rows: PlanRegister[]): void {
  if (!rows.length) return;
  l4['journeys/settingsKeeper.defs.ts'].business.steps = rows.map(register => ({
    stepId: register.step.split('.')[1], kind: register.kind, entity: register.entity, title: `${register.entity}s`, description: 'Keeps them.',
  }));
  for (const register of rows) {
    const entity = l4[`ontology/${register.entity}.defs.ts`];
    const shown = [...register.fields, ...register.readOnly].find(item => item.key === register.display);
    entity.displayField = shown ? recordPath(shown) : register.display;
    if (register.store.in === 'module') entity.storage.table = register.store.table;
    const fields = entity.record.fields as Record<string, any>;
    const details = { ...(fields.details?.fields ?? {}) };
    for (const item of [...register.fields, ...register.readOnly]) {
      const parts = recordPath(item).split('.');
      const name = parts[0] === 'details' ? parts[1] : parts[0];
      details[name] = ontologyField(item, register.readOnly.includes(item));
    }
    fields.details = { type: 'object', required: true, title: 'Details', fields: details };
  }
}

/** The L4 of the tool club, with `settings` showing the two registers and no act of its own. */
function moduleFiles(options: Options = {}): Record<string, string> {
  const l4 = json('l4.json');
  for (const grant of l4['access.defs.ts'].grants) grant.dataScope.mode = 'organization';
  // The club gives its keeper no grant on the borrowers, and a register without one is not served.
  const { grants } = l4['access.defs.ts'];
  grants.push({ ...grants.find((grant: any) => grant.grantId === 'keeperImplement'), grantId: 'keeperBorrower', entityRefs: ['Borrower'] });
  const rows = options.registers ?? registers();
  paintRegisters(l4, rows);
  const planned = planFromAnswer(json('answer.json').pages as FrontendAnswerPage[]).pages;
  const settings: any = {
    ...planned.find(page => page.pageId === 'settings')!, actors: ['keeper'], shows: [], does: [],
    contract: 'l2/toolClub/web/contracts/settings.defs.ts',
    ...(rows.length ? { registers: rows.map(row => ({ entity: row.entity, title: `${row.entity}s`, singular: row.entity, explain: 'What the club keeps.', confirm: 'Sure?' })) } : {}),
  };
  const pages = [...(options.others ? planned.filter(page => page.pageId !== 'settings') : []), settings];
  const files: Record<string, string> = Object.fromEntries(Object.entries(l4).map(([name, value]) => [name, `export const data = ${JSON.stringify(value)} as const;\n`]));
  files[`${FRONTEND_PLAN_FILE}.json`] = JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages, withoutScreen: [] });
  files[`${TOBE_FRONTEND_PLAN_FILE}.json`] = JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: options.tasks ?? pages.map(page => ({ item: `page:${page.pageId}`, do: 'create', why: 'new' })), notes: [] });
  if (rows.length) files['backend.json'] = JSON.stringify({ schemaVersion: BACKEND_PLAN_SCHEMA_VERSION, moduleName: 'toolClub', operations: [], tables: [], registers: rows });
  return files;
}

/** The templates of the generator, read from disk by the gate test. */
const TEMPLATE_FILES = ['templates/categoryList.json', 'templates/experienceIndex.json'];

function store(files: Record<string, string>) {
  const stored: Record<string, any> = {};
  const contents = new Map<string, string>();
  const log: string[] = [];
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    stored[key] = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
    return stored[key];
  };
  (globalThis as any).mls = {
    actualProject: PROJECT,
    events: { fireFileAction: () => undefined, addEventListener: () => undefined },
    editor: { models: {}, getKeyModel: () => '' },
    stor: {
      files: stored, getKeyToFile: keyOf,
      convertFileToFileReference: (info: Ns5FileInfo) => `_${info.project}_/l${info.level}/${info.folder}/${info.shortName}${info.extension}`,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { log.push(keyOf(file)); contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { delete stored[keyOf(file)]; contents.delete(keyOf(file)); },
        removeDir: async (project: number, level: number, folder: string) => Object.keys(stored).filter(key => key.startsWith(`${project}_${level}_${folder}/`)),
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
  for (const [name, content] of Object.entries(files)) put(name, content);
  const at = (file: string) => `${PROJECT}_2_toolClub/${file}`;
  return { add, put, log, content: (file: string) => contents.get(at(file)), log_l2: () => contents.get(`${PROJECT}_4_toolClub/log_l2.json`)! };
}

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;

async function run(agent: ReturnType<typeof inputAgent>): Promise<{ status: mls.msg.AgentIntentUpdateStatus; added: any[] }> {
  const intents: any[] = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ ...identity, scope: 'all' }));
  return { status: intents.find(intent => intent.type === 'update-status'), added: intents.filter(intent => intent.type === 'add-step') };
}

const SHARED = 'web/shared/settings.defs.ts';
const CONTRACT = 'web/contracts/settings.defs.ts';
const PAGE11 = (device: string) => `web/${device}/page11/settings.defs.ts`;

type Port = 'passed' | 'failed';
const compiler = (status: Port) => ({ compile: async (_identity: unknown, sources: Array<{ path: string }>, hashes: Map<string, string>) =>
  sources.map(source => ({ path: source.path, sha256: hashes.get(source.path)!, status, diagnostics: status === 'passed' ? [] : ['TS2304 sample'] })) });

type Stor = ReturnType<typeof store>;
const logOf = (stor: Stor) => JSON.parse(stor.log_l2()) as { running: Array<{ agent: string; taskId: string; command: string }>; lines: Array<Record<string, string>> };

async function steps(agents: Array<ReturnType<typeof inputAgent>>): Promise<any[]> {
  const added: any[] = [];
  for (const agent of agents) {
    const out = await run(agent);
    assert.equal(out.status.status, 'completed', out.status.traceMsg);
    added.push(...out.added);
  }
  return added;
}
const full = (status: Port) => steps([entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent(compiler(status) as never)]);
const texts = (added: any[]) => added.map(intent => intent.step.result).filter(Boolean);

test('the run opens with the task and closes; with nothing missing both lists end empty', async () => {
  const stor = store(moduleFiles());
  await steps([entryAgent()]);
  assert.deepEqual(logOf(stor).running.map(row => [row.agent, row.taskId, row.command]), [['agentDefsL2', 'task', '@@agentDefsL2 toolClub']]);
  const added = await full('passed');
  assert.deepEqual([logOf(stor).running, logOf(stor).lines], [[], []]);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed.']);
});

test('a field with no place is one line of its register; the card counts the lines of the log; asking again takes it out', async () => {
  const rows = registers();
  rows[0].fields.push(field('extra', 'json'), field('more', 'json'));
  const stor = store(moduleFiles({ registers: rows }));
  const tobe = { project: PROJECT, level: 4, folder: 'toolClub', shortName: TOBE_FRONTEND_PLAN_FILE, extension: '.json' };
  assert.equal(fileExists(tobe), true);
  const added = await full('passed');
  assert.equal(fileExists(tobe), false);
  const log = logOf(stor);
  assert.deepEqual(log.lines.map(line => [line.id, line.type, line.todo]), [['agentDefsL2:register:Implement', 'error', 'generator']]);
  assert.match(log.lines[0].what, /«Implements».*extra, more/u);
  assert.equal(logPendingCount([log as never]), 1);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed with 1 pending: Implements.']);
  assert.deepEqual(log.running, []);
  assert.ok(stor.content(SHARED));

  stor.put('ontology/Implement.defs.ts', moduleFiles()['ontology/Implement.defs.ts']);
  stor.put(`${TOBE_FRONTEND_PLAN_FILE}.json`, moduleFiles({ tasks: [] })[`${TOBE_FRONTEND_PLAN_FILE}.json`]);
  await full('passed');
  assert.deepEqual(logOf(stor).lines, []);
});

test('a screen where no register fits gets a line per register, no defs, and the other screens go on', async () => {
  const rows = registers();
  for (const row of rows) row.fields.push(field('raw', 'json', { required: true }));
  const stor = store(moduleFiles({ registers: rows, others: true }));
  await steps([entryAgent(), inputAgent()]);
  const pages = await run(pagesAgent());
  assert.equal(pages.status.status, 'completed', pages.status.traceMsg);
  assert.ok(pages.added.some(intent => intent.step.type === 'agent'), 'the other screens are asked');
  assert.deepEqual(logOf(stor).lines.map(line => line.item), ['register:Implement', 'register:Borrower']);
  assert.equal(stor.content(PAGE11('desktop')), undefined);

  const alone = store(moduleFiles({ registers: rows }));
  const added = await full('passed');
  assert.equal(alone.content(SHARED), undefined);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed with 2 pending: Implements, Borrowers.']);
});

test('a screen that uses up its attempts is one line, the stage ends and the run ends with it pending', async () => {
  const stor = store(moduleFiles({ others: true, registers: [], tasks: [{ item: 'page:lend', do: 'create', why: 'new' }] }));
  await steps([entryAgent(), inputAgent()]);
  const workers = (await run(pagesAgent())).added.filter(intent => intent.step.type === 'agent').map(intent => intent.step);
  const settled: string[][] = [];
  for (const worker of workers) {
    const intents: any[] = await workerStep(undefined as never, context, step, worker, 1, {
      reusable: async () => false, context: async () => { throw new Error('D2_PAGES_REPAIR_LIMIT: D2_PAGE11_SAMPLE: a sentence of the answer'); },
    });
    assert.equal(intents.find(intent => intent.type === 'update-status').status, 'completed');
    settled.push(intents.filter(intent => intent.type === 'add-step').map(intent => intent.step.planning.planId));
  }
  assert.ok(workers.length > 1);
  assert.deepEqual(settled, workers.map((_, index) => index === workers.length - 1 ? ['pages50-done'] : []), 'the last screen ends the stage');
  const lines = logOf(stor).lines;
  const line = lines.find(row => row.item === 'page:lend')!;
  assert.deepEqual([line.todo, line.command, line.why], ['again', '@@agentDefsL2 toolClub', 'pages50: D2_PAGES_REPAIR_LIMIT, D2_PAGE11_SAMPLE']);
  assert.match(line.what, /was not created/u);

  const added = await steps([bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent(compiler('passed') as never)]);
  assert.equal(added.filter(intent => intent.step.type === 'agent').length, 0, 'the screens given up are not asked');
  assert.ok(texts(added)[0].startsWith(`agentDefsL2 toolClub: completed with ${workers.length} pending: `), texts(added)[0]);
  assert.equal(logOf(stor).lines.length, workers.length);
});

test('a screen that does not compile is one line for both devices and is taken again when asked', async () => {
  const stor = store(moduleFiles());
  await full('failed');
  const log = logOf(stor);
  assert.deepEqual(log.lines.map(line => line.item), ['page:settings']);
  assert.match(log.lines[0].why, /D2_FINALIZE_COMPILE_FAILED/u);
  assert.deepEqual(log.running, []);
  const added = await full('passed');
  assert.deepEqual(logOf(stor).lines, []);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed.']);
});

test('the lines of what left the plan go; without an input the run stops with the module line', async () => {
  const stor = store(moduleFiles());
  await openLog({ project: PROJECT, moduleName: 'toolClub', layer: 'l2', agent: 'agentDefsL2', command: 'x', taskId: 'task', clear: [] });
  await addLogLines(PROJECT, 'toolClub', 'l2', ['page:gone', 'register:Gone'].map(item => ({ type: 'error' as const, agent: 'agentDefsL2', item, what: 'x', where: 'x', why: 'x', todo: 'again' as const })));
  await steps([entryAgent(), inputAgent()]);
  assert.deepEqual(logOf(stor).lines, []);

  stor.put(`${FRONTEND_PLAN_FILE}.json`, '{}');
  await steps([entryAgent()]);
  const out = await run(inputAgent());
  assert.equal(out.status.status, 'failed');
  assert.deepEqual([logOf(stor).running, logOf(stor).lines.map(line => line.item)], [[], ['module']]);
});

test('a log that cannot be written stops the step', async () => {
  store(moduleFiles());
  const local = (globalThis as any).mls.stor.localStor;
  const write = local.setContent;
  local.setContent = async (info: Ns5FileInfo, value: { content: string }) => {
    if (info.shortName === 'log_l2') throw new Error('disk full');
    return write(info, value);
  };
  const out = await run(entryAgent());
  assert.equal(out.status.status, 'failed');
  assert.match(out.status.traceMsg!, /disk full/u);
});

/** Breaks one write: the file whose key ends in `end`. Returns how to mend it. */
function breakWrite(end: string, message: string): () => void {
  const local = (globalThis as any).mls.stor.localStor;
  const write = local.setContent;
  local.setContent = async (info: Ns5FileInfo, value: { content: string }) => {
    if (keyOf(info).endsWith(end)) throw new Error(message);
    return write(info, value);
  };
  return () => { local.setContent = write; };
}

test('an entry10 started again after it ended opens no run', async () => {
  const stor = store(moduleFiles());
  const ended = { ...context, task: { PK: 'task', iaCompressed: { nextSteps: [{ type: 'result', stepId: 2, status: 'completed', planning: { planId: 'entry10-done' }, interaction: null, nextSteps: [] }] } } } as unknown as mls.msg.ExecutionContext;
  const intents: any[] = await entryAgent().beforePromptStep!(entryAgent() as never, ended, step, step, 1, JSON.stringify({ ...identity, scope: 'all' }));
  assert.equal(intents.find(intent => intent.type === 'update-status').status, 'completed');
  assert.equal(stor.log_l2(), undefined);
});

test('a register that fits and is not written is the line of the screen', async () => {
  const stor = store(moduleFiles());
  breakWrite('web/desktop/page11/settings.defs.ts', 'D2_PAGE11_SAMPLE');
  await full('passed');
  assert.deepEqual(logOf(stor).lines.map(line => [line.item, line.why]), [['page:settings', 'pages50: D2_PAGE11_SAMPLE']]);
});

for (const [stage, file] of [['shared60', 'web/shared/settings.defs.ts'], ['contracts70', 'web/contracts/settings.defs.ts']] as const) {
  test(`a register page refused in ${stage} keeps the cause and what to do in its line`, async () => {
    const stor = store(moduleFiles());
    breakWrite(file, 'D2_SHARED_V2_SAMPLE under D2_SHARED_REPAIR_LIMIT');
    await full('passed');
    assert.deepEqual(logOf(stor).lines.map(line => [line.item, line.todo, line.why]), [['page:settings', 'again', `${stage}: D2_SHARED_V2_SAMPLE, D2_SHARED_REPAIR_LIMIT`]]);
  });
}

test('a compilation that proves nothing still leaves a line: of the screen, or of the module for a proof of no screen', async () => {
  const stor = store(moduleFiles());
  const run1 = async (compile: (sources: Array<{ path: string }>, hashes: Map<string, string>) => unknown[]) =>
    steps([entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent({ compile: async (_i: unknown, sources: any, hashes: any) => compile(sources, hashes) } as never)]);
  await run1(sources => sources.map(source => ({ path: source.path, sha256: 'sha256:other', status: 'passed', diagnostics: [] })));
  assert.deepEqual(logOf(stor).lines.map(line => [line.item, line.todo]), [['page:settings', 'again']]);

  const other = store(moduleFiles());
  const added = await steps([entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent({ compile: async (_i: unknown, sources: Array<{ path: string }>, hashes: Map<string, string>) =>
    [...sources.map(source => ({ path: source.path, sha256: hashes.get(source.path)!, status: 'passed', diagnostics: [] })), { path: 'l2/other.ts', sha256: 'x', status: 'failed', diagnostics: ['boom'] }] } as never)]);
  assert.deepEqual(logOf(other).lines.map(line => [line.item, line.what]), [['module', 'The screens were not defined.']]);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed with 1 pending: screens.']);
});

test('what to do comes from whole codes: attempts, the run, the L4, and the rest is ours', () => {
  assert.equal(d2LogTodo(['D2_PAGES_REPAIR_LIMIT: D2_PAGE11_ACTOR_DENIED']), 'again');
  assert.equal(d2LogTodo(['D2_FINALIZE_SOURCE_CHANGED: l2/x']), 'again');
  assert.equal(d2LogTodo(['D2_PAGE11_ACTOR_DENIED: x']), 'l4');
  assert.equal(d2LogTodo(['D2_BFF_COMMAND_INPUT: x']), 'generator');
  assert.equal(d2LogTodo(['D2_CONTRACT_RENDER_ROUTE_MISSING: x']), 'generator');
});

const WEB = (file: string) => {
  const full = `toolClub/web/${file}`;
  const slash = full.lastIndexOf('/');
  const name = full.slice(slash + 1);
  const extension = name.endsWith('.defs.ts') ? '.defs.ts' : name.slice(name.indexOf('.'));
  return { project: PROJECT, level: 2, folder: full.slice(0, slash), shortName: name.slice(0, -extension.length), extension };
};
const DEFS = ['contracts/settings.defs.ts', 'shared/settings.defs.ts', 'desktop/page11/settings.defs.ts', 'mobile/page11/settings.defs.ts'];
const GENERATED = ['shared/settings.ts', 'shared/settingsDts.txt', 'desktop/page11/settings.ts', 'mobile/page11/settings.ts', 'desktop/page21/settings.ts'];
const BEFORE = `${PROJECT}_2_toolClub/pipeline/agentDefsL2/before/settings.json`;
const hasBefore = () => !!(globalThis as any).mls.stor.files[BEFORE];
const disk = (stor: Stor, files: string[]) => files.map(file => stor.content(`web/${file}`));

/** A screen that works, with its generated files, and a change of one of its registers. */
async function workingScreen(): Promise<{ stor: Stor; was: Array<string | undefined> }> {
  const stor = store(moduleFiles());
  await full('passed');
  for (const file of GENERATED) await writeSourceText(WEB(file), `// ${file}\n`);
  const was = disk(stor, [...DEFS, ...GENERATED]);
  const rows = registers();
  rows[0].fields.push(field('colour', 'string'));
  rows[0].rules.push({ ruleId: 'colourAsked', on: ['create'], when: 'No colour', says: 'Say it.' });
  const next = moduleFiles({ registers: rows, tasks: [{ item: 'register:Implement', do: 'change', why: 'a new field' }] });
  for (const name of ['ontology/Implement.defs.ts', `${TOBE_FRONTEND_PLAN_FILE}.json`]) stor.put(name, next[name]);
  return { stor, was };
}

for (const [stage, file] of [['shared60', 'web/shared/settings.defs.ts'], ['contracts70', 'web/contracts/settings.defs.ts'], ['finalize80', '']] as const) {
  test(`a screen that changes and fails in ${stage} is byte for byte as before`, async () => {
    const { stor, was } = await workingScreen();
    const mend = file ? breakWrite(file, 'D2_SAMPLE_FAILURE') : () => undefined;
    await steps([entryAgent(), inputAgent(), pagesAgent()]);
    assert.ok(hasBefore());
    await steps([bffAgent(), sharedAgent(), contractsAgent()]);
    assert.notDeepEqual(disk(stor, [...DEFS, ...GENERATED]), was, 'the run had written');
    mend();
    await steps([finalizeAgent(compiler(file ? 'passed' : 'failed') as never)]);
    assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
    const [line] = logOf(stor).lines;
    assert.deepEqual([line.item, line.what.includes('did not change; it stays as it was'), line.why.startsWith(`${stage}:`)], ['page:settings', true, true]);
    assert.ok(!hasBefore());

    await full('passed');
    assert.match(stor.content(CONTRACT)!, /colour/u, 'asked again, it changes');
    assert.deepEqual(logOf(stor).lines, []);
  });
}

test('a screen put back and asked again, out of the plan tasks, is byte for byte as at the start when it fails again', async () => {
  const { stor, was } = await workingScreen();
  await full('failed');
  assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
  stor.put(`${TOBE_FRONTEND_PLAN_FILE}.json`, moduleFiles({ tasks: [] })[`${TOBE_FRONTEND_PLAN_FILE}.json`]);
  await full('failed');
  assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
  assert.match(logOf(stor).lines[0].what, /did not change; it stays as it was/u);
});

test('a run that stops while keeping the screen has not taken it yet: asked again, it is kept', async () => {
  const { stor, was } = await workingScreen();
  // A generated file that cannot be read stops input20 in the middle of keeping.
  const file = (globalThis as any).mls.stor.files[`${PROJECT}_2_toolClub/web/shared/settings.ts`];
  const { getContent, getValueInfo } = file;
  file.getContent = file.getValueInfo = async () => { throw new Error('disk busy'); };
  await steps([entryAgent()]);
  assert.equal((await run(inputAgent())).status.status, 'failed');
  Object.assign(file, { getContent, getValueInfo });
  await full('failed');
  assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
});

test('an empty copy of the screen is kept again, and the screen goes back to it', async () => {
  const { stor, was } = await workingScreen();
  await writeSourceText({ project: PROJECT, level: 2, folder: 'toolClub/pipeline/agentDefsL2/before', shortName: 'settings', extension: '.json' }, '');
  await full('failed');
  assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
});

test('a screen refused in bff55 is put back, and what was not there is deleted; a resumed run keeps the oldest', async () => {
  const { stor, was } = await workingScreen();
  await steps([entryAgent(), inputAgent(), pagesAgent()]);
  await writeSourceText(WEB('desktop/page31/settings.ts'), '// new\n');
  await steps([entryAgent(), inputAgent()]);
  const approved = { status: 'approved', snapshotHash: JSON.parse(stor.content('pipeline/agentDefsL2/input.json')!).snapshotHash };
  await steps([finalizeAgent({
    ...compiler('passed'), reusable: async () => true,
    readPipeline: async () => ({ steps: { entry10: approved, input20: approved, pages50: approved, bff55: approved, shared60: approved, contracts70: approved } }) as never,
    readRefusal: async () => ({ stage: 'bff55', diagnostic: 'D2_BFF_REPAIR_LIMIT: x' }), markComplete: async () => undefined,
  } as never)]);
  assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
  assert.equal(stor.content('web/desktop/page31/settings.ts'), undefined);
});

test('a screen that changes and passes changes; a new screen keeps nothing', async () => {
  const fresh = store(moduleFiles());
  await steps([entryAgent(), inputAgent()]);
  assert.ok(!hasBefore());
  assert.equal(fresh.content(CONTRACT), undefined);

  const { stor } = await workingScreen();
  await full('passed');
  assert.match(stor.content(CONTRACT)!, /colour/u);
  assert.ok(!hasBefore());
});

test('a restore that fails stops the agent, says the path and keeps the folder', async () => {
  await workingScreen();
  await steps([entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent()]);
  breakWrite('web/contracts/settings.defs.ts', 'disk busy');
  const out = await run(finalizeAgent(compiler('failed') as never));
  assert.equal(out.status.status, 'failed');
  assert.match(out.status.traceMsg!, /D2_RESTORE_FAILED: l2\/toolClub\/web\/contracts\/settings\.defs\.ts/u);
  assert.ok(hasBefore());
});

/**
 * A change of a register: the whole run deletes the old screens in pages50, then a write (or the compilation) fails
 * and the screen is put back. `reused`: the run stopped after pages50 and was sent again, so the page11 on disk is
 * reused (the receipts of a run that ended are gone, so only an open run reuses it).
 */
for (const [kind, stage, file] of [
  ['written', 'pages50', 'web/desktop/page11/settings.defs.ts'],
  ['written', 'pages50', 'web/mobile/page11/settings.defs.ts'],
  ['written', 'shared60', 'web/shared/settings.defs.ts'],
  ['written', 'contracts70', 'web/contracts/settings.defs.ts'],
  ['reused', 'shared60', 'web/shared/settings.defs.ts'],
  ['reused', 'contracts70', 'web/contracts/settings.defs.ts'],
  ['reused', 'finalize80', ''],
] as const) {
  test(`register screen, page11 ${kind}: failing ${file || 'the compilation'} after the old screens are gone puts them back`, async () => {
    const { stor, was } = await workingScreen();
    if (kind === 'reused') {
      await steps([entryAgent(), inputAgent(), pagesAgent()]);
      assert.deepEqual(disk(stor, GENERATED), GENERATED.map(() => undefined), 'the stopped run had deleted the old screens');
    }
    const mend = file ? breakWrite(file, 'D2_SAMPLE_FAILURE') : () => undefined;
    await steps([entryAgent(), inputAgent()]);
    stor.log.length = 0;
    await steps([pagesAgent()]);
    assert.deepEqual(disk(stor, GENERATED), GENERATED.map(() => undefined), 'the old screens were deleted');
    if (kind === 'reused') assert.deepEqual(stor.log.filter(key => key.endsWith('page11/settings.defs.ts')), [], 'the page11 is reused');
    await steps([bffAgent(), sharedAgent(), contractsAgent()]);
    mend();
    await steps([finalizeAgent(compiler(file ? 'passed' : 'failed') as never)]);
    assert.deepEqual(disk(stor, [...DEFS, ...GENERATED]), was);
    const [line] = logOf(stor).lines;
    assert.deepEqual([line.item, line.what.includes('did not change; it stays as it was'), line.why.startsWith(`${stage}:`)], ['page:settings', true, true], line.why);
    assert.ok(!hasBefore());
  });
}

// ── s4: provoked failures ────────────────────────────────────────────────────

const AGENTS = () => [entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent(compiler('passed') as never)];
const lineIds = (stor: Stor) => logOf(stor).lines.map(line => line.id);
/** Runs until a step fails; returns which. */
async function untilFailure(): Promise<string> {
  for (const agent of AGENTS()) {
    const out = await run(agent);
    if (out.status.status !== 'completed') return String(out.status.traceMsg);
  }
  return '';
}

test('s4: a fall after each step: the same agent only takes it out, the other says it stopped until the fallen one ends', async () => {
  for (let after = 1; after < AGENTS().length; after++) {
    for (const other of [false, true]) {
      const stor = store(moduleFiles());
      await steps(AGENTS().slice(0, after));
      assert.deepEqual(logOf(stor).running.map(row => row.agent), ['agentDefsL2']);
      if (other) {
        await openLog({ project: PROJECT, moduleName: 'toolClub', layer: 'l2', agent: 'agentMaterializeL2', command: 'm', taskId: 'mat', clear: [] });
        assert.deepEqual(lineIds(stor), ['agentDefsL2:run']);
        await closeLog(PROJECT, 'toolClub', 'l2', 'mat');
      }
      await steps(AGENTS());
      assert.deepEqual([logOf(stor).running, logOf(stor).lines], [[], []], `after ${after}, other ${other}`);
      assert.deepEqual(DEFS.filter(file => !stor.content(`web/${file}`)), []);
    }
  }
});

test('s4: without the L4 to read the run stops with the module line, and asking again takes it out', async () => {
  for (const name of [`${FRONTEND_PLAN_FILE}.json`, 'module.defs.ts', 'access.defs.ts']) {
    const stor = store(moduleFiles());
    const files = (globalThis as any).mls.stor.files;
    const key = Object.keys(files).find(item => item.endsWith(`toolClub/${name}`))!;
    const file = files[key];
    delete files[key];
    assert.match(await untilFailure(), /INPUT_READ_FAILURE/u, name);
    assert.deepEqual([lineIds(stor), logOf(stor).running], [['agentDefsL2:module'], []], name);
    files[key] = file;
    await steps(AGENTS());
    assert.deepEqual(lineIds(stor), [], name);
  }
});

test('s4: a def that cannot be written is the line of the screen, and asking again takes it out', async () => {
  for (const file of ['web/shared/settings.defs.ts', 'web/contracts/settings.defs.ts', 'web/desktop/page11/settings.defs.ts']) {
    const stor = store(moduleFiles());
    const mend = breakWrite(file, 'disk full');
    await steps(AGENTS());
    assert.deepEqual([lineIds(stor), logOf(stor).running], [['agentDefsL2:page:settings'], []], file);
    mend();
    await steps(AGENTS());
    assert.deepEqual(lineIds(stor), [], file);
  }
});

test('s4: two screens giving up at the same time keep both lines, and asking again takes them as screens to redo', async () => {
  const stor = store(moduleFiles({ others: true, registers: [], tasks: [{ item: 'page:lend', do: 'create', why: 'new' }] }));
  await steps([entryAgent(), inputAgent()]);
  const workers = (await run(pagesAgent())).added.filter(intent => intent.step.type === 'agent').map(intent => intent.step);
  assert.ok(workers.length > 1);
  await Promise.all(workers.map(worker => workerStep(undefined as never, context, step, worker, 1, {
    reusable: async () => false, context: async () => { throw new Error('D2_PAGES_REPAIR_LIMIT: x'); },
  })));
  assert.equal(new Set(lineIds(stor)).size, workers.length);
  await steps([bffAgent(), sharedAgent(), contractsAgent(), finalizeAgent(compiler('passed') as never)]);
  assert.deepEqual([logOf(stor).lines.length, logOf(stor).running], [workers.length, []]);
  await steps([entryAgent(), inputAgent()]);
  assert.deepEqual(lineIds(stor), []);
  const again = (await run(pagesAgent())).added.filter(intent => intent.step.type === 'agent');
  assert.equal(again.length, workers.length);
});

test('without backend.json the register screen still comes out', async () => {
  const files = moduleFiles({ others: true });
  delete files['backend.json'];
  const stor = store(files);
  await steps([entryAgent(), inputAgent(), pagesAgent()]);
  assert.equal(logOf(stor).lines.length, 0);
  assert.ok(stor.content('web/desktop/page11/settings.defs.ts'));

  const plain = moduleFiles({ registers: [], others: true });
  assert.equal(plain['backend.json'], undefined);
  store(plain);
  await steps([entryAgent(), inputAgent()]);
});

// ── A register page without a grant beside a common page, to the screens ──────

/** The answers of the model for `welcome`, the common page: a list of what it sees. */
const SHARED_SRC = `/// <mls fileReference="_900001_/l2/toolClub/web/shared/welcome.ts" enhancement="_102020_/l2/enhancementAura"/>

import { property } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import { execBff } from '/_102029_/l2/bffClient.js';
import { setState, subscribe, unsubscribe } from '/_102029_/l2/collabState.js';
import type { WelcomeContracts, Row } from '/_900001_/l2/toolClub/web/contracts/welcome.defs.js';
export type { WelcomeContracts, Row } from '/_900001_/l2/toolClub/web/contracts/welcome.defs.js';

export class ToolClubWelcomeShared extends StateLitElement {
  /** state items — the list; source listImplements.items; organism lista */
  @property({ attribute: false }) items: Row[] = [];
  /** state pageStatus — the status of the page */
  @property({ attribute: false }) pageStatus: 'idle' | 'loading' | 'empty' | 'success' | 'error' = 'idle';
  /** state listImplementsStatus — the status of the list */
  @property({ attribute: false }) listImplementsStatus: 'idle' | 'loading' | 'success' | 'error' = 'idle';
  /** state listImplementsError — the error of the list */
  @property({ attribute: false }) listImplementsError: { code: string; message: string } | null = null;
  /** state scenary — the visible scene of the page; '' until the page shows its first scene */
  @property({ attribute: false }) scenary = '';

  /** scene — sets the visible scene */
  public setScenario(value: string): void {
    this.scenary = value;
    setState('ui.toolClub.welcome.scenary', value);
  }

  public connectedCallback(): void {
    super.connectedCallback();
    subscribe(['ui.toolClub.welcome.items'], this);
    for (const member of ['listImplementsStatus', 'listImplementsError', 'scenary']) void member;
    this.listImplementsStatus = 'idle';
    this.listImplementsError = null;
    this.pageStatus = 'idle';
    this.scenary = '';
    void this.listImplements();
  }

  public disconnectedCallback(): void {
    unsubscribe(['ui.toolClub.welcome.items'], this);
    super.disconnectedCallback();
  }

  /** request listImplements — loads the list; redraws items (replace) */
  public async listImplements(): Promise<void> {
    this.listImplementsStatus = 'loading';
    const response = await execBff<WelcomeContracts['toolClub.welcome.listImplements']['output']>('toolClub.welcome.listImplements', {}, { mode: 'silent' });
    if (!response.ok || !response.data) {
      this.listImplementsStatus = 'error';
      return;
    }
    this.items = response.data.items;
    this.listImplementsStatus = 'success';
  }
}
`;
const pageSrc = (device: string) => `/// <mls fileReference="_900001_/l2/toolClub/web/${device}/page11/welcome.ts" enhancement="_102020_/l2/enhancementAura"/>

import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { ToolClubWelcomeShared } from '/_900001_/l2/toolClub/web/shared/welcome.js';

@customElement('tool-club--web--${device}--page11--welcome-900001')
export class ToolClubWelcomePage extends ToolClubWelcomeShared {
  render() {
    return html\`<ul>\${this.items.map(row => html\`<li>\${row.nickname}</li>\`)}</ul>\`;
  }
}
`;

/** `welcome` sees one thing and writes nothing; `settings` keeps the two registers. */
function grantModule(): Record<string, string> {
  const files = moduleFiles();
  const plan = JSON.parse(files[`${FRONTEND_PLAN_FILE}.json`]);
  const [settings] = plan.pages;
  plan.pages = [{ ...settings, pageId: 'welcome', label: 'Welcome', registers: undefined, contract: 'l2/toolClub/web/contracts/welcome.defs.ts',
    shows: [{ entity: 'Implement', fields: ['Implement.nickname'] }], does: json('answer.json').pages[0].does.slice(0, 1) }, settings];
  files[`${FRONTEND_PLAN_FILE}.json`] = JSON.stringify(plan);
  files[`${TOBE_FRONTEND_PLAN_FILE}.json`] = JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: plan.pages.map((page: any) => ({ item: `page:${page.pageId}`, do: 'create', why: 'new' })), notes: [] });
  return files;
}

const answered = (prompt: unknown, toolName: string, args: unknown) =>
  ({ ...step, prompt: JSON.stringify(prompt), interaction: { payload: [{ type: 'flexible', result: { toolName, arguments: args } }] } }) as never;

/** Every step of agentDefsL2, its workers answered. The molecule catalog and the templates of pages50 are stand-ins. */
async function defsAnswered(stor: Stor): Promise<any[]> {
  const device = () => ({
    definition: { template: { category: 'inventoryControl' }, intent: 'Welcome.', sections: [{ id: 'main', priority: 'main', purpose: 'Welcome.', organisms: ['lista'] }],
      organisms: [{ id: 'lista', kind: 'list', text: 'Implements.', intents: [] }], molecules: [] },
    needs: { organisms: [{ id: 'lista', reads: ['Implement.nickname'], edits: [], selects: '', submits: [] }] },
  });
  const context_ = async () => {
    const snapshot = (await readD2Input(identity))!;
    return { identity, snapshot, artifacts: (await readD2InputBundle(identity)).artifacts, page: snapshot.selection.pages.find(page => page.pageId === 'welcome')!,
      template: { categories: JSON.parse(read('../../../l4/collabux/templates/categoryList.json')).categories, catalog: '{}', catalogHash: 'sha256:c', templatePaths: new Set(['templates/inventoryControl/page21.md']),
        select: async () => ({ experience: 'splitViewOperations', reason: 'Derived.', reference: '_102020_/l4/collabux/templates/inventoryControl/page21.md', content: 't', hash: 'sha256:t' }) },
      inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:i' }, selectedGroups: {}, groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt' } as never;
  };
  const added: any[] = [];
  const workers = async (agent: ReturnType<typeof inputAgent>) => (await steps([agent])).filter(intent => (added.push(intent), intent.step.type === 'agent')).map(intent => JSON.parse(intent.step.prompt));
  const done = (intents: any[]) => { added.push(...intents.filter(intent => intent.type === 'add-step')); assert.doesNotMatch(intents.find(intent => intent.type === 'update-status').traceMsg, /repair|refused/iu); };

  stor.add({ project: 102020, level: 2, folder: 'agentDefsL2/steps/bff55', shortName: 'prompt', extension: '.md' }, read('../steps/bff55/prompt.md'));
  await workers(entryAgent());
  await workers(inputAgent());
  for (const worker of await workers(pagesAgent())) {
    assert.equal(worker.pageId, 'welcome', 'the register page is not asked');
    done(await afterPages(undefined as never, context, step, answered({ ...worker, stage: 'decision', selectedGroups: {} }, 'submitD2Pages', { desktop: device(), mobile: device(), categoryReason: 'Inventory.' }), 1,
      context_, { origins: { catalog: async () => [], receipt: async () => null }, approved: async () => null, reusable: async () => true }));
  }
  for (const worker of await workers(bffAgent())) {
    done(await afterBff(undefined as never, context, step, answered(worker, 'submitD2Bff', {
      types: [{ name: 'Row', description: 'A row.', fields: [{ name: 'nickname', type: 'string', origin: { kind: 'field', paths: ['Implement.nickname'] } }] }],
      endpoints: [{ id: 'listImplements', kind: 'qry', when: 'onLoad', writes: '', input: [], output: [{ name: 'items', type: 'Row[]' }], rules: [], jsdoc: { purpose: 'p', input: 'i', processing: 'c', output: 'o' } }],
      bindings: { organisms: [{ organism: 'lista', reads: 'listImplements.items' }], commands: [], selections: [], journeys: [{ step: 'lendImplement/findImplement', organisms: ['lista'], endpoints: ['listImplements'] }], updates: [] },
    }), 1));
  }
  await workers(sharedAgent());
  await workers(contractsAgent());
  await workers(finalizeAgent({ ...compiler('passed'), reusable: async () => true } as never));
  return added;
}

const M4_STEPS: Record<string, string> = { agentM4Entry: 'entry10', agentM4Input: 'input20', agentM4Shared: 'shared40', agentM4SharedPage: 'shared40', agentM4ChainPage: 'shared40', agentM4Pages: 'pages50', agentM4PagesPage: 'pages50', agentM4Review: 'review55', agentM4ReviewPage: 'review55', agentM4Help: 'help65', agentM4Nav: 'nav67', agentM4Finalize: 'finalize70' };

/** The materializer through its real steps; model, compiler and editor are faked. Returns the pages asked and the card. */
async function materialize(stor: Stor): Promise<{ asked: string[]; card: string }> {
  const BASE = new URL('../../../../', import.meta.url);
  const real = (file: string) => readFileSync(new URL(file, BASE), 'utf8');
  for (const folder of ['shared40', 'pages50', 'help65']) for (const name of ['prompt', 'promptRepair']) stor.add({ project: 102020, level: 2, folder: `agentMaterializeL2/steps/${folder}`, shortName: name, extension: '.md' }, real(`mls-102020/l2/agentMaterializeL2/steps/${folder}/${name}.md`));
  stor.add({ project: 102020, level: 4, folder: 'collabux', shortName: 'forms', extension: '.md' }, '# form guide');
  stor.add({ project: 102034, level: 1, folder: 'mdm/defs', shortName: 'ontology', extension: '.ts' }, real('mls-102034/l1/mdm/defs/ontology.ts'));
  for (const group of ['groupviewtable']) stor.add({ project: 102040, level: 2, folder: `molecules/${group}`, shortName: 'index', extension: '.defs.ts' }, real(`mls-102040/l2/molecules/${group}/index.defs.ts`));
  if (!(globalThis as any).mls.stor.files[`${PROJECT}_5_/config.json`]) stor.add({ project: PROJECT, level: 5, folder: '', shortName: 'config', extension: '.json' }, JSON.stringify({ projects: { [PROJECT]: { modules: [{ moduleId: 'toolClub' }] } } }));
  stor.put('pool/l2/web/menu.json', JSON.stringify({ tree: ['settings', 'welcome'].map(id => ({ id, kind: 'page', label: id })), authorities: { keeper: ['settings', 'welcome'] } }));
  const ports = [studioSharedPort, studioPagePort];
  const saved = ports.map(port => ({ ...port }));
  for (const port of ports) {
    const writeText = port.writeText;
    port.writeText = async (info, text) => (info.extension === '.ts' ? void stor.add(info, text) : writeText(info, text));
    port.declarations = async () => [];
    port.compile = async info => ({ errors: [], declaration: info.folder.endsWith('/web/shared') ? 'export declare class X {}' : null });
  }
  try {
    const agents: Record<string, any> = {};
    for (const [name, folder] of Object.entries(M4_STEPS)) agents[name] = (await import(`/_102020_/l2/agentMaterializeL2/steps/${folder}/${name}.js`)).createAgent();
    const plan = buildM4PlannedSteps(identity, {}).map((item, index) => ({ ...item, stepId: index + 2 })) as any[];
    const asked: string[] = [];
    let card = '';
    let id = 100;
    for (let executed = 0; ; executed++) {
      const done = new Set(plan.filter(item => item.status === 'completed').map(item => item.planning?.planId));
      const current = plan.find(item => item.type === 'agent' && ['waiting_human_input', 'waiting_dependency'].includes(item.status) && (item.planning?.dependsOn ?? []).every((planId: string) => done.has(planId)));
      if (!current) break;
      assert.ok(executed < 100, 'the plan ends');
      current.status = 'in_progress';
      const agent = agents[current.agentName];
      const take = (intents: any[]) => {
        for (const intent of intents) {
          if (intent.type === 'add-step') { plan.push({ ...intent.step, stepId: id++ }); card ||= intent.step.type === 'result' ? intent.step.result : ''; }
          else if (intent.type === 'update-status') { current.status = intent.status; assert.notEqual(intent.status, 'failed', intent.traceMsg); }
        }
      };
      const out = await agent.beforePromptStep(agent, context, current, current, 1);
      if (!out.some((intent: any) => intent.type === 'prompt_ready')) { take(out); continue; }
      const args = JSON.parse(current.prompt);
      asked.push(`${args.device ?? 'shared'} ${args.pageId}`);
      current.interaction = { payload: [{ source: args.device ? pageSrc(args.device) : SHARED_SRC }], trace: [] };
      take(await agent.afterPromptStep(agent, context, current, current, 1));
    }
    return { asked: asked.sort(), card };
  } finally { ports.forEach((port, index) => Object.assign(port, saved[index])); }
}

test('a register page without a grant is one line, generator and register:Borrower, and the common page goes on to its screens; with the grant back it is made', async () => {
  const files = grantModule();
  const withGrant = files['access.defs.ts'];
  const access = JSON.parse(/export const data = (.*) as const;/u.exec(withGrant)![1]!);
  access.grants.find((grant: any) => grant.grantId === 'keeperBorrower').actorRef = 'desk';
  files['access.defs.ts'] = `export const data = ${JSON.stringify(access)} as const;\n`;
  const stor = store(files);
  const screens = (pageId: string) => [`web/shared/${pageId}.ts`, `web/desktop/page11/${pageId}.ts`, `web/mobile/page11/${pageId}.ts`].map(file => stor.content(file) !== undefined);
  const defsOf = (pageId: string) => DEFS.map(file => stor.content(`web/${file.replace('settings', pageId)}`) !== undefined);
  const lines = () => logOf(stor).lines.map(line => [line.agent, line.item, line.type, line.todo, line.why]);
  const refused = [['agentDefsL2', 'register:Borrower', 'error', 'generator', 'pages50: noRegister']];
  const help = ['agentMaterializeL2', 'help', 'warning', 'l4', 'M4_HELP_STEPS_WITHOUT_PAGE'];

  const added = await defsAnswered(stor);
  assert.deepEqual([defsOf('welcome'), defsOf('settings')], [[true, true, true, true], [true, true, true, true]]);
  assert.deepEqual([logOf(stor).running, lines()], [[], refused]);
  assert.equal(logPendingCount([logOf(stor) as never]), 1);
  assert.deepEqual(texts(added), ['agentDefsL2 toolClub: completed with 1 pending: Borrowers.']);

  const first = await materialize(stor);
  assert.deepEqual(first.asked, ['desktop welcome', 'mobile welcome', 'shared welcome']);
  assert.deepEqual([screens('welcome'), screens('settings')], [[true, true, true], [true, true, true]]);
  assert.deepEqual([logOf(stor).running, lines()], [[], [...refused, help]]);

  stor.put('access.defs.ts', withGrant);
  stor.put(`${TOBE_FRONTEND_PLAN_FILE}.json`, JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: [], notes: [] }));
  const again = await defsAnswered(stor);
  assert.deepEqual(defsOf('settings'), [true, true, true, true]);
  assert.deepEqual(lines(), [help]);
  assert.deepEqual(texts(again), ['agentDefsL2 toolClub: completed.']);
  const second = await materialize(stor);
  assert.deepEqual(second.asked, [], 'the register page is written by code');
  assert.deepEqual([screens('settings'), lines()], [[true, true, true], [help]]);
});
