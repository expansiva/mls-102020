/// <mls fileReference="_102020_/l2/helpers/registers/sharedSource.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { RegisterDescription } from '/_102020_/l2/helpers/registers/describe.js';
import { registerSharedSource } from '/_102020_/l2/helpers/registers/sharedSource.js';
import { buildD2RegisterDefs, renderD2RegisterContract } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';

const route = (name: string) => ({ operationId: name, route: `toyShop.settings.${name}Kite` });
const kite: RegisterDescription = {
  entity: 'Kite', kind: 'crudDeactivate', step: 'settings.keepKite', title: 'Kites', singular: 'Kite', explain: '', confirm: 'Sure?',
  display: 'name',
  fields: [
    { key: 'name', title: 'Name', type: 'string', required: true, widget: 'text' },
    { key: 'price', title: 'Price', type: 'money', required: false, widget: 'money' },
    { key: 'colors', title: 'Colors', type: 'enum', required: false, list: true, widget: 'multiSelect' },
    { key: 'extra', title: 'Extra', type: 'object', required: false, widget: 'group', fields: [
      { key: 'note', title: 'Note', type: 'string', required: false, widget: 'text' },
    ] },
    { key: 'note', title: 'Note', type: 'record', required: false, refersTo: { entity: 'Kite', display: 'name' }, widget: 'reference' },
  ],
  readOnly: [{ key: 'seen', title: 'Seen', type: 'boolean', required: false, widget: 'boolean' }],
  search: ['name'], filters: ['seen'],
  operations: { list: route('list'), create: route('create'), update: route('update'), deactivate: route('deactivate'), reactivate: route('reactivate'), options: route('options') },
  money: true,
};
const source = registerSharedSource({ projectId: 102020, moduleName: 'toyShop', pageId: 'settings', registers: [kite] });

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const config = ts.parseJsonConfigFileContent(
  ts.readConfigFile(path.join(root, 'test/tsconfig.runtime.json'), ts.sys.readFile).config, ts.sys, path.join(root, 'test'),
);

type Call = { route: string; input: any; answer: (data: unknown) => void; fail: (code: string, details?: unknown) => void; crash: (error: Error) => void };

/** Runs the generated file with the platform replaced: every request waits for the test to answer it. */
function page(options: { confirm?: boolean; inline?: boolean; store?: Map<string, unknown>; rebuilt?: boolean; source?: string } = {}) {
  const store = options.store ?? new Map<string, unknown>();
  const calls: Call[] = [];
  const asked: string[] = [];
  const modules: Record<string, unknown> = {
    'lit/decorators.js': { property: () => () => undefined },
    '/_102029_/l2/stateLitElement.js': { StateLitElement: class { connectedCallback() {} disconnectedCallback() {} handleIcaStateChange() {} } },
    '/_102029_/l2/bffClient.js': {
      execBff: (to: string, input: unknown) => new Promise((resolve, reject) => calls.push({
        route: to.slice('toyShop.settings.'.length, -'Kite'.length), input,
        answer: data => resolve({ ok: true, data, error: null }),
        crash: error => reject(error),
        fail: (code, details) => resolve({ ok: false, data: null, error: { code, message: code, details } }),
      })),
    },
    '/_102029_/l2/collabState.js': { getState: (key: string) => store.get(key), setState: (key: string, value: unknown) => store.set(key, value), subscribe: () => undefined, unsubscribe: () => undefined },
    '/_102034_/l2/shared/money.js': { moneyScale: () => 2 },
    '/_102033_/l2/shared/elementSwapRegistry.js': { wasRebuiltByStudio: () => !!options.rebuilt },
  };
  const js = ts.transpileModule(options.source ?? source, { compilerOptions: { ...config.options, module: ts.ModuleKind.CommonJS, noEmit: false } }).outputText;
  const exported: any = {};
  const window = {
    addEventListener() {}, removeEventListener() {}, location: { pathname: '/' },
    confirm: (text: string) => { asked.push(text); return options.confirm ?? false; },
  };
  new Function('require', 'exports', 'window', js)((name: string) => modules[name], exported, window);
  const shared = new exported.ToyShopSettingsShared();
  if (options.inline) shared.inlineForm = () => true;
  shared.connectedCallback();
  return { shared, calls, asked, store };
}

const settle = () => new Promise(resolve => setImmediate(resolve));
const row = (id: string, name: string, version = 1, inUse = true) =>
  ({ id, version, inUse, values: { name, price: '10.50', colors: null, extra: null, note: null } });
const list = (...items: unknown[]) => ({ items, page: 1, pageSize: 20, total: items.length });

async function loaded(options: Parameters<typeof page>[0] = {}) {
  const context = page(options);
  context.calls[0]!.answer(list(row('1', 'Red')));
  await settle();
  context.calls.length = 0;
  return context;
}

/** The contract the s2 writes for the same description. */
const contract = renderD2RegisterContract({ project: 102020, module: 'toyShop', pageId: 'settings' }, buildD2RegisterDefs({
  module: 'toyShop', pageId: 'settings', userLanguage: 'en',
  description: { pageId: 'settings', registers: [kite], misfits: [] },
  registers: [], grants: [{ grantId: 'keeperKite', actorRef: 'keeper', entityRefs: ['Kite'], dataScope: { mode: 'organization' } }],
  journeys: [{ journeyId: 'settings', business: { actorRef: 'keeper', steps: [{ stepId: 'keepKite' }] } }] as never,
}).contract);

function compile(contractSource: string): string[] {
  const web = path.join(root, 'mls-102020/l2/toyShop/web');
  const files = new Map([[path.join(web, 'shared/settings.ts'), source], [path.join(web, 'contracts/settings.defs.ts'), contractSource]]);
  const host = ts.createCompilerHost(config.options);
  const { fileExists, readFile, getSourceFile, directoryExists } = host;
  host.fileExists = name => files.has(name) || fileExists.call(host, name);
  host.readFile = name => files.get(name) ?? readFile.call(host, name);
  host.directoryExists = name => [...files.keys()].some(file => file.startsWith(`${name}/`)) || directoryExists!.call(host, name);
  host.getSourceFile = (name, version, ...rest) => files.has(name)
    ? ts.createSourceFile(name, files.get(name)!, version, true) : getSourceFile.call(host, name, version, ...rest);
  const program = ts.createProgram([...files.keys()], config.options, host);
  return [...files.keys()].flatMap(file => {
    const own = program.getSourceFile(file)!;
    return [...program.getSyntacticDiagnostics(own), ...program.getSemanticDiagnostics(own)];
  }).map(item => ts.flattenDiagnosticMessageText(item.messageText, ' '));
}

test('the generated shared part compiles with the contract of the page, and not when a route parts from it', () => {
  assert.deepEqual(compile(contract), []);
  const renamed = contract.replaceAll('toyShop.settings.deactivateKite', 'toyShop.settings.retireKite');
  assert.match(compile(renamed).join(' '), /deactivateKite/);
});

test('a late answer of the list does not erase the newer one', async () => {
  const { shared, calls } = await loaded();
  shared.search('Kite', 'a');
  shared.search('Kite', 'ab');
  calls[1]!.answer(list(row('2', 'New')));
  await settle();
  calls[0]!.answer(list(row('3', 'Old')));
  await settle();
  assert.deepEqual(shared.table('Kite').items.map((item: any) => item.id), ['2']);
});

test('a list asked before a save does not bring the old row back', async () => {
  const { shared, calls } = await loaded();
  shared.edit('Kite', '1');
  shared.setValue('Kite', 'name', 'Blue');
  void shared.load('Kite');
  void shared.save('Kite');
  calls[1]!.answer({ item: row('1', 'Blue', 2) });
  await settle();
  calls[0]!.answer(list(row('1', 'Red')));
  calls[2]!.answer(list(row('1', 'Blue', 2)));
  await settle();
  assert.equal(shared.table('Kite').items[0].values.name, 'Blue');
});

test('two saves in a row send one, with every field and empty as null', async () => {
  const { shared, calls } = await loaded();
  shared.beginNew('Kite');
  assert.equal(shared.canSave('Kite'), false);
  shared.setValue('Kite', 'name', 'Blue');
  shared.setValue('Kite', 'price', 3.5);
  shared.setValue('Kite', 'colors', 'a,b');
  shared.setValue('Kite', 'extra.note', '');
  void shared.save('Kite');
  void shared.save('Kite');
  assert.deepEqual(calls.map(call => call.input), [{ values: { name: 'Blue', price: '3.5', colors: ['a', 'b'], extra: null, note: null } }]);
  calls[0]!.answer({ item: row('2', 'Blue'), reused: true });
  await settle();
  const state = shared.table('Kite');
  assert.deepEqual([state.editing, state.saveStatus, state.reused, calls[1]!.route], ['', 'success', true, 'list']);
});

test('a failure keeps the draft; changed by someone else is offered a reload', async () => {
  const { shared, calls } = await loaded();
  shared.edit('Kite', '1');
  shared.setValue('Kite', 'price', 10.5);
  assert.equal(shared.isDirty('Kite'), false);
  shared.setValue('Kite', 'name', 'Blue');
  void shared.save('Kite');
  calls[0]!.fail('REGISTER_CHANGED', { key: 'name' });
  await settle();
  let state = shared.table('Kite');
  assert.deepEqual([state.editing, state.saveStatus, state.draft.name, state.changed, state.saveError.key], ['1', 'error', 'Blue', true, 'name']);
  void shared.reloadRecord('Kite');
  calls[1]!.answer(list(row('1', 'Green', 2)));
  await settle();
  state = shared.table('Kite');
  assert.deepEqual([state.draft.name, state.version, state.changed], ['Green', 2, false]);
});

test('leaving with something typed asks; no holds; a save out holds without asking', async () => {
  const { shared, calls, asked } = await loaded();
  shared.edit('Kite', '1');
  shared.setValue('Kite', 'name', 'Blue');
  assert.deepEqual(
    [shared.setScenario(''), shared.changePage('Kite', 2), shared.search('Kite', 'x'), shared.beginNew('Kite'), shared.cancel('Kite')],
    [false, false, false, false, false],
  );
  assert.deepEqual([asked.length, calls.length, shared.table('Kite').draft.name], [5, 0, 'Blue']);
  void shared.save('Kite');
  assert.equal(shared.cancel('Kite'), false);
  assert.equal(asked.length, 5);
});

test('the new row of the inline table: no other record opens, the list may change, cancel does not ask', async () => {
  const { shared, asked } = await loaded({ inline: true });
  shared.beginNew('Kite');
  shared.setValue('Kite', 'name', 'Blue');
  assert.equal(shared.edit('Kite', '1'), false);
  assert.equal(shared.changePage('Kite', 2), true);
  assert.equal(shared.table('Kite').draft.name, 'Blue');
  assert.equal(shared.cancel('Kite'), true);
  assert.deepEqual([shared.table('Kite').editing, asked.length], ['', 0]);
});

test('already here and out of use: asks with the save still out, then reactivates', async () => {
  const { shared, calls } = await loaded({ confirm: true });
  shared.beginNew('Kite');
  shared.setValue('Kite', 'name', 'Red');
  void shared.save('Kite');
  calls[0]!.fail('REGISTER_ALREADY_HERE', { item: row('9', 'Red', 4, false) });
  await settle();
  assert.deepEqual([calls[1]!.route, calls[1]!.input, shared.table('Kite').saveStatus], ['reactivate', { id: '9', version: 4 }, 'loading']);
  calls[1]!.answer({ item: row('9', 'Red', 5) });
  await settle();
  assert.deepEqual([shared.table('Kite').saveStatus, shared.table('Kite').editing], ['success', '']);
});

test('one row action at a time; the row changes in place', async () => {
  const { shared, calls } = await loaded();
  void shared.deactivate('Kite', '1');
  void shared.deactivate('Kite', '1');
  assert.deepEqual([calls.length, shared.table('Kite').acting], [1, '1']);
  calls[0]!.answer({ item: row('1', 'Red', 2, false) });
  await settle();
  assert.deepEqual([shared.table('Kite').items[0].inUse, shared.table('Kite').acting, calls.length], [false, '', 1]);
});

test('a field inside an object goes by its dotted path, apart from one of the same name outside', async () => {
  const { shared, calls } = await loaded();
  shared.edit('Kite', '1');
  shared.setValue('Kite', 'note', 'outer');
  shared.setValue('Kite', 'extra.note', 'inner');
  void shared.loadOptions('Kite', 'extra.note', 'x');
  void shared.loadOptions('Kite', 'note');
  assert.deepEqual(calls.map(call => call.input), [{ key: 'extra.note', search: 'x' }, { key: 'note' }]);
  calls[0]!.answer({ items: [{ id: '1', label: 'inside' }] });
  calls[1]!.answer({ items: [{ id: '2', label: 'outside' }] });
  await settle();
  assert.deepEqual(Object.entries(shared.table('Kite').options).map(([key, items]: any) => [key, items[0].label]),
    [['extra.note', 'inside'], ['note', 'outside']]);
  void shared.save('Kite');
  assert.deepEqual([calls[2]!.input.values.note, calls[2]!.input.values.extra], ['outer', { note: 'inner' }]);
  calls[2]!.fail('REGISTER_INVALID', { key: 'extra.note' });
  await settle();
  shared.setValue('Kite', 'note', 'other');
  assert.equal(shared.table('Kite').saveError.key, 'extra.note');
  shared.setValue('Kite', 'extra.note', 'other');
  assert.equal(shared.table('Kite').saveError.key, undefined);
});

test('a filter goes as the type of its field', async () => {
  const { shared, calls } = await loaded();
  shared.filter('Kite', 'seen', 'false');
  shared.filter('Kite', 'seen', 'true');
  shared.filter('Kite', 'seen', '');
  assert.deepEqual(calls.map(call => call.input.filters), [{ seen: false }, { seen: true }, undefined]);
});

test('swapped by the Studio: the screen keeps what it had and asks again what was out', async () => {
  const first = await loaded();
  first.shared.edit('Kite', '1');
  first.shared.setValue('Kite', 'name', 'Blue');
  const still = page({ store: first.store, rebuilt: true });
  assert.deepEqual([still.calls.length, still.shared.scenary, still.shared.table('Kite').draft.name, still.shared.table('Kite').items.length], [0, 'Kite', 'Blue', 1]);
  void still.shared.save('Kite');
  const again = page({ store: first.store, rebuilt: true });
  assert.deepEqual([again.calls.map(call => call.route), again.shared.table('Kite').saveStatus, again.shared.table('Kite').draft.name], [['list'], 'idle', 'Blue']);
});

test('an error of the client keeps the name of its cause', async () => {
  const { shared, calls } = await loaded();
  shared.beginNew('Kite');
  shared.setValue('Kite', 'name', 'Blue');
  void shared.save('Kite');
  calls[0]!.crash(new TypeError('boom'));
  await settle();
  assert.deepEqual(shared.table('Kite').saveError, { code: 'client.unexpected', message: '', details: { name: 'TypeError' } });
  void shared.deactivate('Kite', '1');
  calls[1]!.answer(null);
  await settle();
  assert.deepEqual(shared.table('Kite').actionError.details, { name: 'emptyResponse' });
});

test('the current record left the page of the list: the form closes and says it changed', async () => {
  const { shared, calls } = await loaded();
  shared.edit('Kite', '1');
  void shared.reloadRecord('Kite');
  calls[0]!.answer(list(row('2', 'Other')));
  await settle();
  assert.deepEqual([shared.table('Kite').editing, shared.table('Kite').changed], ['', true]);
});

// an object, with another one inside it
const text = (key: string) => ({ key, title: key, type: 'string', required: false, widget: 'text' as const });
const nested = (required: boolean) => registerSharedSource({ projectId: 102020, moduleName: 'toyShop', pageId: 'settings', registers: [{ ...kite, fields: [
  text('name'),
  { key: 'extra', title: 'Extra', type: 'object', required: false, widget: 'group', fields: [
    text('note'),
    { key: 'agreed', title: 'Agreed', type: 'boolean', required, widget: 'boolean' },
    { key: 'deep', title: 'Deep', type: 'object', required: false, widget: 'group', fields: [text('code'), text('by')] },
  ] },
] }] });
const nestedSource = nested(true);
const emptied = { note: null, agreed: null, deep: { code: null, by: null } };

/** Opens the record with this object in it, or a new one, and returns what the save sends. */
async function sent(id: string, extra: unknown, typed: { [path: string]: unknown }, source = nestedSource) {
  const context = page({ source });
  context.calls[0]!.answer(list({ ...row('1', 'Red'), values: { name: 'Red', extra } }));
  await settle();
  context.calls.length = 0;
  if (id === 'new') context.shared.beginNew('Kite');
  else context.shared.edit('Kite', id);
  for (const [path, value] of Object.entries(typed)) context.shared.setValue('Kite', path, value);
  void context.shared.save('Kite');
  return context.calls[0]!.input.values;
}

test('correcting never sends an object as null: each key the screen knows goes null, inside objects too', async () => {
  assert.deepEqual((await sent('1', null, { name: 'Blue' })).extra, emptied);
  // the person emptied the rest: the "no" the server has stays "no"
  assert.deepEqual((await sent('1', { note: 'a', agreed: false, deep: { code: 'x' } }, { 'extra.note': '', 'extra.deep.code': '' })).extra,
    { ...emptied, agreed: false });
  // only the inner one is empty
  assert.deepEqual((await sent('1', { note: 'a', agreed: false, deep: { code: 'x' } }, { 'extra.deep.code': '' })).extra,
    { note: 'a', agreed: false, deep: { code: null, by: null } });
});

test('correcting keeps a stored "no", and makes none up where the server had nothing', async () => {
  assert.deepEqual((await sent('1', { agreed: false }, { name: 'Blue' })).extra, { ...emptied, agreed: false });
  assert.deepEqual((await sent('1', null, { name: 'Blue' })).extra, emptied);
});

test('a stored "no" of an optional yes-or-no stays "no" too', async () => {
  const optional = nested(false);
  assert.deepEqual((await sent('1', { agreed: false }, { name: 'Blue' }, optional)).extra, { ...emptied, agreed: false });
  assert.deepEqual((await sent('1', null, { name: 'Blue' }, optional)).extra, emptied);
});

const yesNo = (key: string) => ({ key, title: key, type: 'boolean', required: false, widget: 'boolean' as const });
const needed = (key: string) => ({ ...text(key), required: true });
const object = (key: string, fields: RegisterDescription['fields'], required = false) =>
  ({ key, title: key, type: 'object', required, widget: 'group' as const, fields });
const withExtra = (extra: RegisterDescription['fields'][number]) => registerSharedSource({ projectId: 102020, moduleName: 'toyShop', pageId: 'settings',
  registers: [{ ...kite, fields: [text('name'), extra] }] });

test('emptying the required field of an optional object empties it, the "no" too; untouched it goes as it is', async () => {
  const source = withExtra(object('extra', [needed('street'), yesNo('main')]));
  const stored = { street: 'X', main: false };
  assert.deepEqual((await sent('1', stored, { 'extra.street': '' }, source)).extra, { street: null, main: null });
  assert.deepEqual((await sent('1', stored, { name: 'Blue' }, source)).extra, stored);
  // stored already without the street, and not touched: it goes as it came, "" being the same as nothing
  assert.deepEqual((await sent('1', { street: null, main: false }, { name: 'Blue' }, source)).extra, { street: null, main: false });
  assert.deepEqual((await sent('1', { street: null, main: false }, { name: 'Blue', 'extra.street': '' }, source)).extra, { street: null, main: false });
  // a required object is not emptied this way
  const kept = withExtra(object('extra', [needed('street'), yesNo('main')], true));
  assert.deepEqual((await sent('1', stored, { name: 'Blue' }, kept)).extra, stored);
});

test('with only optional fields beside it the stored "no" stays', async () => {
  const source = withExtra(object('extra', [text('street'), { ...yesNo('main'), required: true }]));
  assert.deepEqual((await sent('1', { street: 'X', main: false }, { 'extra.street': '' }, source)).extra, { street: null, main: false });
});

test('the same for an object inside an object', async () => {
  const inner = object('deep', [needed('code'), yesNo('on')]);
  const stored = { note: 'a', flag: false, deep: { code: 'x', on: false } };
  const source = withExtra(object('extra', [text('note'), yesNo('flag'), inner]));
  assert.deepEqual((await sent('1', stored, { 'extra.note': '', 'extra.deep.code': '' }, source)).extra,
    { note: null, flag: false, deep: { code: null, on: null } });
  // the inner one stored without its required field and not touched stays, though the outer one changed
  assert.deepEqual((await sent('1', { note: 'a', flag: false, deep: { on: false } }, { 'extra.note': '' }, source)).extra,
    { note: null, flag: false, deep: { code: null, on: false } });
  // a required field of the outer one left empty takes everything with it
  const outer = withExtra(object('extra', [needed('note'), yesNo('flag'), inner]));
  assert.deepEqual((await sent('1', stored, { 'extra.note': '', 'extra.deep.code': '' }, outer)).extra,
    { note: null, flag: null, deep: { code: null, on: null } });
});

/** May this be saved, after typing that on the record with this object in it (or on a new one)? */
async function savable(source: string, extra: unknown, typed: { [path: string]: unknown }, id = '1') {
  const context = page({ source });
  context.calls[0]!.answer(list({ ...row('1', 'Red'), values: { name: 'Red', extra } }));
  await settle();
  if (id === 'new') context.shared.beginNew('Kite');
  else context.shared.edit('Kite', id);
  for (const [path, value] of Object.entries(typed)) context.shared.setValue('Kite', path, value);
  return context.shared.canSave('Kite');
}

test('correcting is not held by what was stored without a required field and was not touched', async () => {
  const leaf = withExtra(needed('extra'));
  assert.equal(await savable(leaf, null, { name: 'Blue' }), true);
  assert.equal(await savable(leaf, 'x', { extra: '' }), false);
  assert.equal(await savable(leaf, null, { name: 'Blue' }, 'new'), false);
  const half = withExtra(object('extra', [needed('street'), text('zip'), { ...yesNo('main'), required: true }]));
  assert.equal(await savable(half, { street: null, zip: '1' }, { name: 'Blue' }), true);
  // touched, and left without the required field with another one filled in
  assert.equal(await savable(half, { street: null, zip: '1' }, { 'extra.zip': '2' }), false);
  assert.equal(await savable(half, { street: 'X', zip: '1' }, { 'extra.street': '' }), false);
  assert.equal(await savable(withExtra(object('extra', [needed('street'), text('zip')], true)), null, { name: 'Blue' }), true);
  // the object inside, not touched, does not hold the outer one that changed
  const nestedHalf = withExtra(object('extra', [text('note'), object('deep', [needed('code'), text('by')])]));
  assert.equal(await savable(nestedHalf, { note: 'a', deep: { by: 'me' } }, { 'extra.note': 'b' }), true);
  assert.equal(await savable(nestedHalf, { note: 'a', deep: { by: 'me' } }, { 'extra.deep.by': 'you' }), false);
});

test('including sends an empty object as null, inside objects too', async () => {
  assert.equal((await sent('new', null, { name: 'Blue' })).extra, null);
  assert.deepEqual((await sent('new', null, { name: 'Blue', 'extra.note': 'a' })).extra, { note: 'a', agreed: false, deep: null });
});

test('correcting only the name keeps a key the server does not show, inside the object and inside the inner one', async () => {
  type Stored = { [key: string]: any };
  // null as a whole clears; an object is merged key by key
  const merge = (kept: Stored | null, values: Stored): Stored => Object.fromEntries(Object.entries({ ...kept, ...values })
    .map(([key, value]) => [key, value && typeof value === 'object' && key in values ? merge(kept?.[key] ?? null, value) : value]));
  const stored = { name: 'Red', extra: { secret: 's', deep: { pin: 'p' } } };
  const after = merge(stored, await sent('1', {}, { name: 'Blue' }));
  assert.deepEqual([after.name, after.extra?.secret, after.extra?.deep?.pin], ['Blue', 's', 'p']);
});

// ---- consent of a person (s5c) ----

const consent = (required: boolean) => registerSharedSource({ projectId: 102020, moduleName: 'toyShop', pageId: 'settings', registers: [{ ...kite, fields: [
  text('name'),
  { key: 'born', title: 'Born', type: 'date', required: false, default: 'now', widget: 'date' },
  { key: 'size', title: 'Size', type: 'integer', required: false, widget: 'select', values: [{ value: '1', title: 'One' }, { value: '2', title: 'Two' }] },
  { key: 'consent', title: 'Consent', type: 'object', required, widget: 'group', fields: [
    { key: 'at', title: 'At', type: 'timestamp', required: true, default: 'now', widget: 'datetime' },
    { key: 'version', title: 'Version', type: 'string', required: true, widget: 'text' },
    { key: 'channel', title: 'Channel', type: 'string', required: true, widget: 'select', values: [{ value: 'paper', title: 'Paper' }] },
  ] },
] }] });

async function opened(source: string) {
  const context = page({ source });
  context.calls[0]!.answer(list());
  await settle();
  context.calls.length = 0;
  context.shared.beginNew('Kite');
  return context;
}

test('"include" opens with the moment of now; correcting fills nothing in', async () => {
  const before = Date.now();
  const { shared } = await opened(consent(false));
  const at = Date.parse(shared.table('Kite').draft.consent.at);
  assert.ok(at > before - 120_000 && at <= Date.now());
  assert.match(shared.table('Kite').draft.born, /^\d{4}-\d\d-\d\d$/);
  const context = page({ source: consent(false) });
  context.calls[0]!.answer(list(row('1', 'Red')));
  await settle();
  context.shared.edit('Kite', '1');
  assert.deepEqual([context.shared.table('Kite').draft.consent, context.shared.table('Kite').draft.born], [undefined, undefined]);
});

test('an optional object the person did not touch goes as null, with its filled date; half filled holds the save', async () => {
  const { shared, calls } = await opened(consent(false));
  shared.setValue('Kite', 'name', 'Blue');
  assert.equal(shared.canSave('Kite'), true);
  shared.setValue('Kite', 'consent.version', 'v1');
  assert.equal(shared.canSave('Kite'), false);
  shared.setValue('Kite', 'consent.version', '');
  shared.setValue('Kite', 'size', '2');
  void shared.save('Kite');
  const { values } = calls[0]!.input;
  assert.deepEqual([values.consent, values.size], [null, 2]);
});

test('a touched consent goes whole; a required one holds the save until filled; only the date is not a consent', async () => {
  const { shared, calls } = await opened(consent(false));
  shared.setValue('Kite', 'name', 'Blue');
  shared.setValue('Kite', 'consent.at', '2026-03-01T10:00:00');
  assert.equal(shared.canSave('Kite'), false);
  shared.setValue('Kite', 'consent.at', '');
  assert.equal(shared.canSave('Kite'), true);
  shared.setValue('Kite', 'consent.version', 'v1');
  shared.setValue('Kite', 'consent.channel', 'paper');
  shared.setValue('Kite', 'consent.at', '2026-03-01T10:00:00');
  void shared.save('Kite');
  assert.deepEqual(calls[0]!.input.values.consent, { at: new Date('2026-03-01T10:00:00').toISOString(), version: 'v1', channel: 'paper' });
  const strict = await opened(consent(true));
  strict.shared.setValue('Kite', 'name', 'Blue');
  assert.equal(strict.shared.canSave('Kite'), false);
});

test('correcting a consent: the form of the version refused, the date erased, a value that left the list', async () => {
  const stored = { at: '2026-03-01T13:00:00.000Z', version: 'v1', channel: 'fax' };
  const context = page({ source: consent(false) });
  context.calls[0]!.answer(list({ ...row('1', 'Red'), values: { name: 'Red', born: null, size: null, consent: stored } }));
  await settle();
  context.calls.length = 0;
  context.shared.edit('Kite', '1');
  context.shared.setValue('Kite', 'name', 'Blue');
  void context.shared.save('Kite');
  assert.deepEqual(context.calls[0]!.input.values.consent, stored);
  context.calls[0]!.fail('REGISTER_INVALID', { key: 'consent.version' });
  await settle();
  assert.equal(context.shared.table('Kite').saveError.key, 'consent.version');
  context.shared.setValue('Kite', 'consent.at', '');
  assert.equal(context.shared.canSave('Kite'), false);
});
