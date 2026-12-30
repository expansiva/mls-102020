/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Register.test.ts" enhancement="_blank"/>

/** l2_d2_409 s2: the four defs of a page with registers, by the real steps over an in-memory store. Invented club. No model. */

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { createAgent as entryAgent } from '/_102020_/l2/agentDefsL2/steps/entry10/agentD2Entry.js';
import { createAgent as inputAgent } from '/_102020_/l2/agentDefsL2/steps/input20/agentD2Input.js';
import { createAgent as pagesAgent } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2Pages.js';
import { createAgent as bffAgent } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2Bff.js';
import { createAgent as sharedAgent } from '/_102020_/l2/agentDefsL2/steps/shared60/agentD2Shared.js';
import { createAgent as contractsAgent } from '/_102020_/l2/agentDefsL2/steps/contracts70/agentD2Contracts70.js';
import { createAgent as finalizeAgent } from '/_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.js';
import { d2Page11Path, parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { d2Page11TemplateOptions, gateD2Page11 } from '/_102020_/l2/agentDefsL2/helpers/page11Gate.js';
import { buildD2RegisterDefs, D2_REGISTER_TEMPLATE, type D2RegisterGrant } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';
import { parseD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { parseD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';
import { readRegisterPage } from '/_102020_/l2/helpers/registers/describe.js';
import { registerSharedSource } from '/_102020_/l2/helpers/registers/sharedSource.js';
import { buildD2InputSnapshot } from '/_102020_/l2/helpers/defsInput/gate.js';
import { readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2PagesPromptPage, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { buildD2BffPrompt, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { registersFromL4, type RegistersFromL4Input } from '/_102020_/l2/helpers/registers/fromL4.js';
import { BACKEND_PLAN_SCHEMA_VERSION, FRONTEND_PLAN_FILE, TOBE_FRONTEND_PLAN_FILE, type PlanRegister, type PlanRegisterField, type PlanRegisterOperationName } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';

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

interface Options { registers?: PlanRegister[]; others?: boolean; does?: unknown[]; tasks?: Array<{ item: string; do: string; why: string }> }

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
    const details: Record<string, unknown> = {};
    for (const item of [...register.fields, ...register.readOnly]) {
      const parts = recordPath(item).split('.');
      const name = parts[0] === 'details' ? parts[1] : parts[0];
      details[name] = ontologyField(item, register.readOnly.includes(item));
    }
    entity.record.fields = {
      id: { type: 'uuid', required: true, title: 'Id', derived: true },
      version: { type: 'integer', required: true, derived: true },
      details: { type: 'object', required: true, title: 'Details', fields: details },
    };
  }
}

/** The registers `planRegisters` builds from the files of one run. */
function registersOf(files: Record<string, string>): PlanRegister[] {
  const data = (name: string): any => JSON.parse(/export const data = (.*) as const;\n/u.exec(files[name])![1]);
  const journeyIndex = data('journeys/index.defs.ts');
  const ontologyIndex = data('ontology/index.defs.ts');
  const journeys: RegistersFromL4Input['journeys'] = {};
  for (const row of journeyIndex.journeys) journeys[row.journeyId] = data(`journeys/${row.journeyId}.defs.ts`);
  const entities: RegistersFromL4Input['entities'] = {};
  for (const row of ontologyIndex.entities) entities[row.entityId] = data(`ontology/${row.entityId}.defs.ts`);
  return registersFromL4({
    moduleName: 'toolClub',
    frontend: JSON.parse(files[`${FRONTEND_PLAN_FILE}.json`]),
    access: data('access.defs.ts'),
    journeyIndex, journeys, ontologyIndex, entities,
  });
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
    ...planned.find(page => page.pageId === 'settings')!, actors: ['keeper'], shows: [], does: options.does ?? [],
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
    events: { fireFileAction: () => undefined },
    stor: {
      files: stored, getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { log.push(keyOf(file)); contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => { delete stored[keyOf(file)]; contents.delete(keyOf(file)); },
        removeDir: async () => [],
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
  return { put, add, stored, log, content: (file: string) => contents.get(at(file)), log_l2: () => contents.get(`${PROJECT}_4_toolClub/log_l2.json`)! };
}

const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'task' }, isTest: true } as unknown as mls.msg.ExecutionContext;
const step = { type: 'agent', stepId: 1, prompt: '' } as unknown as mls.msg.AIAgentStep;

async function run(agent: ReturnType<typeof inputAgent>, scope = 'all'): Promise<{ status: mls.msg.AgentIntentUpdateStatus; added: any[] }> {
  const intents: any[] = await agent.beforePromptStep!(agent as never, context, step, step, 1, JSON.stringify({ ...identity, scope }));
  return { status: intents.find(intent => intent.type === 'update-status'), added: intents.filter(intent => intent.type === 'add-step') };
}

/** The steps before finalize80. No step may add an agent: that is a call to a model. */
async function defs(): Promise<void> {
  for (const agent of [entryAgent(), inputAgent(), pagesAgent(), bffAgent(), sharedAgent(), contractsAgent()]) {
    const { status, added } = await run(agent);
    assert.equal(status.status, 'completed', status.traceMsg);
    assert.equal(added.filter(intent => intent.step.type === 'agent').length, 0, status.traceMsg);
    assert.doesNotMatch(status.traceMsg ?? '', /REFUSED/u);
  }
}

const compiles = { compile: async (_identity: unknown, sources: Array<{ path: string }>, hashes: Map<string, string>) => sources.map(source => ({ path: source.path, sha256: hashes.get(source.path)!, status: 'passed' as const, diagnostics: [] })) };
const CONTRACT = 'web/contracts/settings.defs.ts';
const SHARED = 'web/shared/settings.defs.ts';
const PAGE11 = (device: string) => `web/${device}/page11/settings.defs.ts`;

test('a page with registers gets its four defs without any call to a model, and finalize80 closes it', async () => {
  const stor = store(moduleFiles());
  await defs();

  const desktop = parseD2Page11Definition(stor.content(PAGE11('desktop'))!);
  const mobile = parseD2Page11Definition(stor.content(PAGE11('mobile'))!);
  assert.deepEqual(desktop.definition.sections.map(row => row.organisms), [['registerImplement'], ['registerBorrower']]);
  assert.deepEqual(Object.values(desktop.definition.organisms).map(row => row.kind), ['register', 'register']);
  const molecule = (page: typeof desktop, id: string) => page.definition.molecules[id][0].preferred;
  assert.equal(molecule(desktop, 'registerImplement'), 'groupviewtable--ml-record-form-table');
  assert.equal(molecule(desktop, 'registerBorrower'), 'groupviewtable--ml-inline-edit-table');
  assert.equal(molecule(mobile, 'registerBorrower'), 'groupviewtable--ml-record-form-table');

  const shared = parseD2SharedV2(stor.content(SHARED)!).definition;
  assert.deepEqual(shared.access, { actors: ['keeper'], grants: shared.access.grants });
  assert.ok(shared.access.grants.length);
  assert.deepEqual(shared.requests.createImplement, { kind: 'cmd', trigger: 'createImplement', returns: ['item', 'reused'], writes: 'Implement.create', refreshes: ['listImplement'] });
  assert.equal(shared.requests.updateImplement.refreshes, undefined);
  assert.deepEqual(shared.requests.listImplement.returns, ['items', 'page', 'pageSize', 'total', 'currency']);
  assert.deepEqual(shared.journeys.map(row => row.step), ['settingsKeeper/keepImplement', 'settingsKeeper/keepBorrower']);

  const contract = parseD2ContractV2(stor.content(CONTRACT)!);
  assert.deepEqual(contract.routes.map(route => `${route.kind} ${route.route}`), [
    'qry toolClub.settings.listImplement', 'qry toolClub.settings.optionsImplement', 'cmd toolClub.settings.createImplement',
    'cmd toolClub.settings.updateImplement', 'cmd toolClub.settings.deactivateImplement', 'cmd toolClub.settings.reactivateImplement',
    'qry toolClub.settings.listBorrower', 'cmd toolClub.settings.createBorrower', 'cmd toolClub.settings.updateBorrower',
    'cmd toolClub.settings.deleteBorrower',
  ]);
  assert.deepEqual(Object.keys(shared.requests).sort(), contract.routes.map(route => route.route.split('.')[2]).sort());
  for (const route of contract.routes) assert.deepEqual(route.access.actors, ['keeper'], route.route);
  assert.deepEqual(contract.routes.find(route => route.route.endsWith('createImplement'))!.rules, []);
  assert.deepEqual(contract.routes[0].access.grants, shared.access.grants.filter(id => contract.routes[0].access.grants.includes(id)));

  const { status } = await run(finalizeAgent(compiles as never));
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.match(status.traceMsg!, /finalize80 complete: 4 defs/u);
});

test('the page11 of the two devices pass the gate of the screens with the real templates', async () => {
  const stor = store(moduleFiles());
  await defs();
  const l4Templates = (file: string) => JSON.parse(read(`../../../l4/collabux/${file}`));
  const categories = l4Templates(TEMPLATE_FILES[0]).categories;
  const templateOptions = d2Page11TemplateOptions(categories, l4Templates(TEMPLATE_FILES[1]));
  assert.ok(templateOptions.get('masterDataManagement')!.some(option => option.reference === D2_REGISTER_TEMPLATE.category && option.experience === D2_REGISTER_TEMPLATE.experience));
  for (const device of ['desktop', 'mobile'] as const) {
    const source = stor.content(PAGE11(device))!;
    assert.ok(source.includes(d2Page11Path({ ...identity, pageId: 'settings', device })));
    const { definition } = parseD2Page11Definition(source);
    const issues = gateD2Page11(definition, JSON.parse(stor.content(`pipeline/agentDefsL2/page11Needs/settings${device === 'desktop' ? 'Desktop' : 'Mobile'}.json`)!), {
      pageId: 'settings', actor: 'keeper',
      menu: { tree: [{ id: 'settings', kind: 'page', organisms: [{ kind: 'register', text: '' }, { kind: 'register', text: '' }] }], authorities: { 'actor:keeper': ['settings'] } },
      needsPages: [{ pageId: 'settings', actors: ['keeper'], writes: [] }], entities: {}, access: { grants: [] }, categories,
      templatePaths: new Set(['templates/masterDataManagement/page11.md', 'templates/masterDataManagement/page21.md']), templateOptions,
      // the molecules that exist in the library
      moleculeTags: new Set(Object.values(definition.molecules).flat().map(choice => choice.preferred).filter(tag =>
        existsSync(path.join(HERE, `../../../../mls-102040/l2/molecules/${tag.replace('--', '/')}.ts`)))),
    });
    assert.deepEqual(issues, [], device);
  }
});

test('the contract compiles, and its inputs and outputs fit the types of the form', async () => {
  const stor = store(moduleFiles());
  await defs();
  const route = (name: string, side: 'input' | 'output') => `SettingsContracts['toolClub.settings.${name}']['${side}']`;
  const pairs: Array<[string, 'input' | 'output', string]> = [
    ['listImplement', 'input', 'RegisterListInput'], ['listImplement', 'output', 'RegisterListOutput'],
    ['createImplement', 'input', 'RegisterCreateInput'], ['createImplement', 'output', 'RegisterCreateOutput'],
    ['updateImplement', 'input', 'RegisterUpdateInput'], ['updateImplement', 'output', 'RegisterItemOutput'],
    ['deactivateImplement', 'input', 'RegisterRecordInput'], ['reactivateImplement', 'output', 'RegisterItemOutput'],
    ['deleteBorrower', 'output', 'RegisterDeleteOutput'], ['optionsImplement', 'input', 'RegisterOptionsInput'],
    ['optionsImplement', 'output', 'RegisterOptionsOutput'], ['listBorrower', 'output', 'RegisterListOutput'],
  ];
  const types = path.join(HERE, '../../../../mls-102035/l2/solution/plan/types.js');
  const check = [
    `import type { SettingsContracts, ImplementRefusal } from './contract.js';`,
    `import type { ${[...new Set(pairs.map(row => row[2]))].join(', ')}, RegisterRefusalDetails } from '${types}';`,
    ...pairs.map(([name, side, type], index) => `export const c${index} = (value: ${route(name, side)}): ${type} => value;`),
    'export const refusal = (value: ImplementRefusal): RegisterRefusalDetails => value;',
    // What must not compile, so the check above is not empty.
    `// @ts-expect-error a size outside the values\nexport const wrong: ${route('listImplement', 'input')} = { page: 1, pageSize: 1, filters: { size: 'huge' } };`,
  ].join('\n');
  const virtual: Record<string, string> = { [path.join(HERE, 'contract.ts')]: stor.content(CONTRACT)!, [path.join(HERE, 'check.ts')]: check };
  const compilerOptions: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, skipLibCheck: true, types: [], paths: { '/_102035_/*': [path.join(HERE, '../../../../mls-102035/*')], '/_102027_/*': [path.join(HERE, '../../../../mls-102027/*')] }, baseUrl: HERE };
  const host = ts.createCompilerHost(compilerOptions);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = file => file in virtual || fileExists.call(host, file);
  host.readFile = file => virtual[file] ?? readFile.call(host, file);
  host.getSourceFile = (file, language, ...rest) => file in virtual ? ts.createSourceFile(file, virtual[file], language) : getSourceFile.call(host, file, language, ...rest);
  const program = ts.createProgram(Object.keys(virtual), compilerOptions, host);
  const problems = Object.keys(virtual).flatMap(file => [...program.getSyntacticDiagnostics(program.getSourceFile(file)), ...program.getSemanticDiagnostics(program.getSourceFile(file))])
    .map(item => ts.flattenDiagnosticMessageText(item.messageText, ' '));
  assert.deepEqual(problems, []);
});

test('a second run writes no def; a register that changes rewrites it, even with no task of the page', async () => {
  const stor = store(moduleFiles());
  await defs();
  const before = stor.content(CONTRACT)!;
  stor.log.length = 0;
  await defs();
  assert.deepEqual(stor.log.filter(key => key.endsWith('.defs.ts') && key.includes('/web/')), []);

  const changed = registers();
  changed[0].fields.push(field('colour', 'string'));
  const next = moduleFiles({ registers: changed, tasks: [{ item: 'register:Implement', do: 'change', why: 'a new field' }] });
  for (const name of ['ontology/Implement.defs.ts', `${TOBE_FRONTEND_PLAN_FILE}.json`]) stor.put(name, next[name]);
  await defs();
  assert.match(stor.content(CONTRACT)!, /colour: string \| null/u);
  assert.notEqual(stor.content(CONTRACT), before);
});

const GENERATED: Array<[string, string, string]> = [
  ['web/shared', 'settings', '.ts'], ['web/shared', 'settingsDts', '.txt'],
  ['web/desktop/page11', 'settings', '.ts'], ['web/mobile/page11', 'settings', '.ts'],
];

test('a whole run writes again the screens of every register page the plan writes, whether a def changes or not', async () => {
  const changes: Array<{ name: string; item: string; apply(l4: { frontend: any; implement: any }): void }> = [
    { name: 'confirm', item: 'register:Implement', apply: ({ frontend }) => { frontend.pages[0].registers[0].confirm = 'Take it out?'; } },
    { name: 'field title', item: 'register:Implement', apply: ({ implement }) => { implement.record.fields.details.fields.notes.title = 'Remarks'; } },
    { name: 'label', item: 'page:settings', apply: ({ frontend }) => { frontend.pages[0].label = 'Club settings'; } },
    // nothing in the L4: a line left open, tried again after the generator was fixed
    { name: 'task only', item: 'page:settings', apply: () => undefined },
  ];
  for (const change of changes) {
    const files = moduleFiles();
    const stor = store(files);
    await defs();
    for (const [folder, shortName, extension] of GENERATED) stor.add({ project: PROJECT, level: 2, folder: `toolClub/${folder}`, shortName, extension }, 'generated');
    const before = stor.content(SHARED)!;
    assert.doesNotMatch(before, /register-source/u);

    const packed = { frontend: JSON.parse(files[`${FRONTEND_PLAN_FILE}.json`]), implement: JSON.parse(/export const data = (.*) as const;\n/u.exec(files['ontology/Implement.defs.ts'])![1]) };
    change.apply(packed);
    stor.put(`${FRONTEND_PLAN_FILE}.json`, JSON.stringify(packed.frontend));
    stor.put('ontology/Implement.defs.ts', `export const data = ${JSON.stringify(packed.implement)} as const;\n`);
    stor.put(`${TOBE_FRONTEND_PLAN_FILE}.json`, moduleFiles({ tasks: [{ item: change.item, do: 'change', why: change.name }] })[`${TOBE_FRONTEND_PLAN_FILE}.json`]);
    await defs();
    assert.deepEqual(GENERATED.filter(([folder, shortName, extension]) => stor.stored[`${PROJECT}_2_toolClub/${folder}/${shortName}${extension}`]), [], change.name);
  }
});

test('a page the plan does not write keeps its screens, even edited by hand', async () => {
  const stor = store(moduleFiles());
  await defs();
  const { status } = await run(finalizeAgent(compiles as never));
  assert.equal(status.status, 'completed', status.traceMsg);
  for (const [folder, shortName, extension] of GENERATED) stor.add({ project: PROJECT, level: 2, folder: `toolClub/${folder}`, shortName, extension }, 'edited by hand');
  stor.put(`${TOBE_FRONTEND_PLAN_FILE}.json`, moduleFiles({ tasks: [] })[`${TOBE_FRONTEND_PLAN_FILE}.json`]);
  await run(entryAgent());
  await run(inputAgent());
  assert.deepEqual(JSON.parse(stor.content('pipeline/agentDefsL2/input.json')!).selection.writePageIds, []);
  await run(pagesAgent());
  for (const [folder, shortName, extension] of GENERATED) assert.equal(stor.content(`${folder}/${shortName}${extension}`), 'edited by hand');
});

test('/pages deletes only by a def that changes', async () => {
  const stor = store(moduleFiles());
  await defs();
  for (const [folder, shortName, extension] of GENERATED) stor.add({ project: PROJECT, level: 2, folder: `toolClub/${folder}`, shortName, extension }, 'generated');
  const { status } = await run(pagesAgent(), 'pages');
  assert.equal(status.status, 'completed', status.traceMsg);
  for (const [folder, shortName, extension] of GENERATED) assert.equal(stor.content(`${folder}/${shortName}${extension}`), 'generated');
});

test('a page that mixes registers and an action of the model says in the log what did not come out', async () => {
  const does = planFromAnswer(json('answer.json').pages as FrontendAnswerPage[]).pages.find(page => page.pageId === 'lend')!.does.slice(0, 1);
  const stor = store(moduleFiles({ does: does.map(action => ({ ...action })) }));
  await run(entryAgent());
  await run(inputAgent());
  const { status } = await run(pagesAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.ok(stor.content(PAGE11('desktop')));
  const lines = JSON.parse(stor.log_l2()).lines as Array<{ type: string; item: string; what: string; todo: string }>;
  assert.deepEqual(lines.map(line => [line.type, line.item, line.todo]), [['error', 'page:settings', 'generator']]);
  assert.ok(lines[0].what.includes(does[0].actionId), lines[0].what);
});

test('what does not fit is named: an optional field leaves alone, a required one takes its register', async () => {
  const rows = registers();
  rows[0].fields.push(field('extra', 'json'));
  rows[1].fields.push(field('raw', 'json', { required: true }));
  const stor = store(moduleFiles({ registers: rows }));
  await run(entryAgent());
  await run(inputAgent());
  const { status, added } = await run(pagesAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual(added.map(intent => intent.step.result), [''], 'only the last step of the run has a text');
  const lines = JSON.parse(stor.log_l2()).lines as Array<{ item: string; why: string }>;
  assert.deepEqual(lines.map(line => [line.item, line.why]), [
    ['register:Implement', 'pages50: Implement.details.extra: json'],
    ['register:Borrower', 'pages50: Borrower.details.raw: json'],
  ]);
  assert.deepEqual(Object.keys(parseD2Page11Definition(stor.content(PAGE11('desktop'))!).definition.organisms), ['registerImplement']);
});

test('the other pages keep their workers and their requests byte for byte', async () => {
  const contextOf = async (files: Record<string, string>) => {
    store(files);
    const bundle = await readD2InputBundle(identity);
    const snapshot = await buildD2InputSnapshot(identity, bundle.artifacts);
    return { identity, snapshot, artifacts: bundle.artifacts, page: snapshot.selection.pages.find(page => page.pageId === 'lend')! } as unknown as D2PagesContext;
  };
  const bffPrompt = (data: D2PagesContext) => buildD2BffPrompt({
    pageId: 'lend', userLanguage: 'en', prompt: '', approved: null,
    page11: { desktop: { sections: [], organisms: {} }, mobile: { sections: [], organisms: {} } },
    drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
    need: (data.artifacts.needs as any).pages.find((page: any) => page.pageId === 'lend'), menu: data.artifacts.menu, entities: data.artifacts.entities,
    grants: (data.artifacts.access as any).grants, rules: {}, journeys: [], plan: data.page.plan,
  } as unknown as D2BffContext).humanPrompt;
  const withRegisters = moduleFiles({ others: true });
  // The same L4 and pages, with the settings page as it was before the registers.
  const plain = { ...withRegisters };
  const frontend = JSON.parse(plain[`${FRONTEND_PLAN_FILE}.json`]);
  delete frontend.pages.find((page: any) => page.pageId === 'settings').registers;
  plain[`${FRONTEND_PLAN_FILE}.json`] = JSON.stringify(frontend);
  const keeper = json('l4.json')['journeys/settingsKeeper.defs.ts'];
  plain['journeys/settingsKeeper.defs.ts'] = `export const data = ${JSON.stringify(keeper)} as const;\n`;
  const [a, b] = [await contextOf(withRegisters), await contextOf(plain)];
  assert.equal(JSON.stringify(d2PagesPromptPage(a)), JSON.stringify(d2PagesPromptPage(b)));
  assert.equal(bffPrompt(a), bffPrompt(b));

  store(withRegisters);
  await run(entryAgent());
  await run(inputAgent());
  const { status, added } = await run(pagesAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual(added.filter(intent => intent.step.type === 'agent').map(intent => intent.step.stepTitle), ['Page11 lend', 'Page11 returns']);
});

test('the list loads on opening, and the states are the ones the screen program publishes', async () => {
  const files = moduleFiles();
  const stor = store(files);
  await defs();
  const shared = parseD2SharedV2(stor.content(SHARED)!).definition;
  assert.equal(shared.requests.listImplement.trigger, 'onLoad');
  assert.equal(shared.requests.listBorrower.trigger, 'onLoad');
  const description = readRegisterPage(registersOf(files), JSON.parse(files[`${FRONTEND_PLAN_FILE}.json`]), 'settings');
  const program = registerSharedSource({ projectId: PROJECT, moduleName: 'toolClub', pageId: 'settings', registers: description.registers });
  const names = JSON.parse(/const STATE_NAMES[^=]*= (\{.*\});/u.exec(program)![1]) as Record<string, string>;
  assert.deepEqual(Object.keys(shared.states), Object.values(names));
  assert.deepEqual(Object.values(shared.states).map(state => state.organisms), [['registerImplement'], ['registerBorrower']]);
});

test('a reference inside an object goes by its dotted path, in labels and in options', async () => {
  const rows = registers();
  rows[0].fields.push(field('loan', 'object', { fields: [field('owner', 'record', { refersTo: { entity: 'Borrower', display: 'name' } })] }));
  const stor = store(moduleFiles({ registers: rows }));
  await defs();
  const contract = stor.content(CONTRACT)!;
  assert.match(contract, /labels\?: \{ owner\?: string; 'loan\.owner'\?: string \};/u);
  assert.match(contract, /key: 'owner' \| 'loan\.owner'; search\?: string/u);
  parseD2ContractV2(contract);
});

test('a register is served only with grants of its actor that all reach the organization', () => {
  const files = moduleFiles();
  const description = readRegisterPage(registersOf(files), JSON.parse(files[`${FRONTEND_PLAN_FILE}.json`]), 'settings');
  const grant = (grantId: string, mode?: string, extra: Partial<D2RegisterGrant> = {}): D2RegisterGrant =>
    ({ grantId, actorRef: 'keeper', entityRefs: ['Implement', 'Borrower'], dataScope: { mode }, disclosure: { mode: 'fullRecord' }, ...extra });
  const build = (grants: D2RegisterGrant[]) => buildD2RegisterDefs({
    module: 'toolClub', pageId: 'settings', userLanguage: 'en', description, grants,
    journeys: [{ journeyId: 'settingsKeeper', business: { actorRef: 'keeper', steps: [{ stepId: 'keepImplement' }, { stepId: 'keepBorrower' }] } }] as never,
  });
  const refused = (grants: D2RegisterGrant[], why: string) =>
    assert.throws(() => build(grants), new RegExp(`D2_REGISTER_GRANT: settings: Implement: ${why}`, 'u'), JSON.stringify(grants));
  const whole = grant('whole', 'organization');
  const own = grant('own', 'own');
  const totals = grant('totals', 'organization', { disclosure: { mode: 'aggregateOnly' } });
  const summary = grant('summary', 'organization', { disclosure: { mode: 'summaryOnly' } });

  refused([], 'noGrant');
  refused([grant('other', 'organization', { actorRef: 'desk' })], 'noGrant');
  refused([grant('elsewhere', 'organization', { entityRefs: ['Borrowing'] })], 'noGrant');
  refused([grant('bare')], 'noGrant');
  refused([grant('noScope', undefined, { dataScope: undefined })], 'noGrant');
  refused([totals], 'noGrant');
  refused([summary], 'noGrant');
  refused([own], 'restrictedScope');
  refused([whole, own], 'restrictedScope');
  refused([own, whole], 'restrictedScope');
  refused([grant('public', 'public')], 'restrictedScope');
  refused([whole, grant('public', 'public')], 'restrictedScope');

  // what does not count neither opens nor closes
  const ignored = [grant('bare'), { ...totals, dataScope: { mode: 'own' } }, { ...summary, dataScope: { mode: 'public' } }];
  for (const route of build([...ignored, whole, grant('more', 'organization')]).contract.routes) {
    assert.deepEqual(route.access, { actors: ['keeper'], grants: ['whole', 'more'], scope: 'organization' }, route.route);
  }
});

test('a page with a register without a grant keeps the one that has a grant', async () => {
  const files = moduleFiles();
  const access = JSON.parse(/export const data = (.*) as const;/u.exec(files['access.defs.ts'])![1]!);
  access.grants.find((grant: any) => grant.grantId === 'keeperBorrower').actorRef = 'desk';
  files['access.defs.ts'] = `export const data = ${JSON.stringify(access)} as const;\n`;
  const stor = store(files);
  await run(entryAgent());
  await run(inputAgent());
  const { status } = await run(pagesAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual((JSON.parse(stor.log_l2()).lines as Array<{ item: string; why: string }>).map(line => [line.item, line.why]), [['register:Borrower', 'pages50: noRegister']]);
  assert.deepEqual(Object.keys(parseD2Page11Definition(stor.content(PAGE11('desktop'))!).definition.organisms), ['registerImplement']);
});

test('a page whose registers all lack a grant gets no def', async () => {
  const files = moduleFiles();
  const access = JSON.parse(/export const data = (.*) as const;/u.exec(files['access.defs.ts'])![1]!);
  for (const grantId of ['keeperImplement', 'keeperBorrower']) access.grants.find((grant: any) => grant.grantId === grantId).actorRef = 'desk';
  files['access.defs.ts'] = `export const data = ${JSON.stringify(access)} as const;\n`;
  const stor = store(files);
  await run(entryAgent());
  await run(inputAgent());
  const { status } = await run(pagesAgent());
  assert.equal(status.status, 'completed', status.traceMsg);
  assert.deepEqual((JSON.parse(stor.log_l2()).lines as Array<{ item: string }>).map(line => line.item).sort(), ['register:Borrower', 'register:Implement']);
  for (const file of [PAGE11('desktop'), PAGE11('mobile'), SHARED, CONTRACT]) assert.equal(stor.content(file), undefined, file);
});
