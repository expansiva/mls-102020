/// <mls fileReference="_102020_/l2/helpers/registers/pageSource.test.ts" enhancement="_blank"/>

/**
 * l2_d2_409 s4 and s5: the screen of one and of several registers, of the two devices, through the page gate and the compiler. Invented
 * kite club. No model. With REGISTER_EXAMPLE_DIR set, the files of the examples are written there.
 */

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { RegisterDescription, RegisterFieldDescription } from '/_102020_/l2/helpers/registers/describe.js';
import { registerSharedClassName, registerSharedSource } from '/_102020_/l2/helpers/registers/sharedSource.js';
import { registerPageMolecules, registerPagePath, registerPageSource } from '/_102020_/l2/helpers/registers/pageSource.js';
import { buildD2RegisterDefs, renderD2RegisterContract } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';
import { gateM4PageSource, m4MoleculeEvents } from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';

const PROJECT = 102020;
const MODULE = 'kiteClub';
const DEVICES = ['desktop', 'mobile'] as const;
const root = fileURLToPath(new URL('../../../../', import.meta.url));

const field = (key: string, widget: RegisterFieldDescription['widget'], type: string, extra: Partial<RegisterFieldDescription> = {}): RegisterFieldDescription =>
  ({ key, title: `The ${key}`, type, required: false, widget, ...extra });
const route = (page: string, entity: string, name: string) => ({ operationId: name, route: `${MODULE}.${page}.${name}${entity}` });
const operations = (page: string, entity: string, names: string[]) => Object.fromEntries(names.map(name => [name, route(page, entity, name)]));

/** Every type of field, filters of three kinds, search and deactivate. */
const kite: RegisterDescription = {
  entity: 'Kite', kind: 'crudDeactivate', step: 'settings.keepKite', title: 'Kites', singular: 'Kite', explain: 'The kites the club lends.',
  confirm: 'The kite stops being lent.', display: 'name',
  fields: [
    field('name', 'text', 'string', { required: true }),
    field('notes', 'multiline', 'text'),
    field('lines', 'integer', 'integer', { required: true, decimals: 0 }),
    field('weight', 'number', 'number', { decimals: 3 }),
    field('price', 'money', 'money'),
    field('fragile', 'boolean', 'boolean'),
    field('bought', 'date', 'date'),
    field('checked', 'datetime', 'timestamp'),
    field('size', 'select', 'enum', { values: [{ value: 'small', title: 'Small' }, { value: 'large', title: 'Large' }] }),
    field('uses', 'multiSelect', 'enum', { list: true, values: [{ value: 'sea', title: 'Sea' }, { value: 'hill', title: 'Hill' }] }),
    field('owner', 'reference', 'record', { refersTo: { entity: 'Member', display: 'name' } }),
    field('consent', 'group', 'object', { fields: [field('given', 'boolean', 'boolean', { required: true }), field('name', 'text', 'string')] }),
  ],
  readOnly: [field('flights', 'integer', 'integer', { decimals: 0 })],
  search: ['name'], filters: ['size', 'fragile', 'owner'],
  operations: operations('kites', 'Kite', ['list', 'options', 'create', 'update', 'deactivate', 'reactivate']),
  money: true,
};
/** Small: in the row on the desktop; delete. */
const spool: RegisterDescription = {
  entity: 'Spool', kind: 'crud', step: 'settings.keepSpool', title: 'Spools', singular: 'Spool', explain: 'The spools of line.',
  confirm: 'The spool is removed.', display: 'label',
  fields: [field('label', 'text', 'string', { required: true }), field('length', 'number', 'number', { decimals: 3 }), field('cost', 'money', 'money')],
  readOnly: [], search: [], filters: [],
  operations: operations('spools', 'Spool', ['list', 'create', 'update', 'delete']),
  money: true,
};
/** Copies of the spool under other names, for the pages with several registers. */
const named = (entity: string): RegisterDescription => ({
  ...spool, entity, step: `settings.keep${entity}`, title: `${entity}s`, singular: entity, explain: `The ${entity} records.`,
  operations: operations(`${entity.toLowerCase()}s`, entity, ['list', 'create', 'update', 'delete']),
});
const MANY = [kite, spool, named('Reel'), named('Dock'), named('Flag'), named('Knot')];
/** A person: the country, and the situation in the organization, only seen. */
const member: RegisterDescription = {
  entity: 'Member', kind: 'crud', step: 'settings.keepMember', title: 'Members', singular: 'Member', explain: '', confirm: 'Removed?', display: 'name',
  fields: [field('name', 'text', 'string', { required: true }), field('country', 'country', 'string', { required: true })],
  readOnly: [field('status', 'select', 'enum', { values: [{ value: 'Active', title: 'Active' }, { value: 'Inactive', title: 'Inactive' }] })],
  organizationStatus: 'status', search: [], filters: ['country'],
  operations: operations('members', 'Member', ['list', 'create', 'update', 'delete']),
  money: false,
};
const PAGES = [
  { pageId: 'members', registers: [member] },
  { pageId: 'kites', registers: [kite] }, { pageId: 'spools', registers: [spool] },
  { pageId: 'pair', registers: MANY.slice(0, 2) }, { pageId: 'four', registers: MANY.slice(0, 4) }, { pageId: 'six', registers: MANY },
];

function defsOf(pageId: string, registers: RegisterDescription[]) {
  return buildD2RegisterDefs({
    module: MODULE, pageId, userLanguage: 'en',
    description: { pageId, registers, misfits: [] },
    registers: [],
    grants: [{ grantId: 'keeperAll', actorRef: 'keeper', entityRefs: registers.map(register => register.entity), dataScope: { mode: 'organization' } }],
    journeys: [{ journeyId: 'settings', business: { actorRef: 'keeper', steps: registers.map(register => ({ stepId: `keep${register.entity}` })) } }] as never,
  });
}

/** The files of one example page, by path under `l2/`. */
function filesOf({ pageId, registers, tokens }: (typeof PAGES)[number] & { tokens?: string[] }): Map<string, string> {
  const base = { projectId: PROJECT, moduleName: MODULE, pageId, registers };
  return new Map([
    [`${MODULE}/web/shared/${pageId}.ts`, registerSharedSource(base)],
    [`${MODULE}/web/contracts/${pageId}.defs.ts`,
      renderD2RegisterContract({ project: PROJECT, module: MODULE, pageId }, defsOf(pageId, registers).contract)],
    ...DEVICES.map((device): [string, string] => [registerPagePath({ ...base, device }),
      registerPageSource({ ...base, device, userLanguage: 'en', locales: ['en', 'pt-BR', 'es'], tokens })]),
  ]);
}

function moleculeEvents(tags: string[]): Record<string, string[]> {
  return Object.fromEntries(tags.map(tag => {
    const [group, name] = tag.split('--');
    return [tag, m4MoleculeEvents(readFileSync(path.join(root, `mls-102040/l2/molecules/${group}/${name}.ts`), 'utf8'))];
  }));
}

test('the screens pass the page gate, with the events the molecules really send', () => {
  for (const { pageId, registers } of PAGES) {
    for (const tokens of [['border-default'], []]) {
    const files = filesOf({ pageId, registers, tokens });
    for (const device of DEVICES) {
      const molecules = registers.flatMap(register => registerPageMolecules(register, device));
      // as the s2 writes it, nothing replaced
      const page11 = defsOf(pageId, registers).page11[device];
      const issues = gateM4PageSource(files.get(`${MODULE}/web/${device}/page11/${pageId}.ts`)!, {
        project: PROJECT, module: MODULE, pageId, device, page11: page11 as never,
        sharedClassName: registerSharedClassName(MODULE, pageId), locales: ['en', 'pt-br', 'es'], tokens,
        sharedSource: files.get(`${MODULE}/web/shared/${pageId}.ts`)!,
        moleculeEvents: moleculeEvents(molecules.map(item => item.preferred)),
      });
      assert.deepEqual(issues, [], `${pageId} ${device}`);
    }
    }
  }
});

test('in the row or in the record form, by the count of the code', () => {
  const tableOf = (register: RegisterDescription, device: 'desktop' | 'mobile') => registerPageMolecules(register, device)[0]!.preferred;
  assert.equal(tableOf(spool, 'desktop'), 'groupviewtable--ml-inline-edit-table');
  assert.equal(tableOf(spool, 'mobile'), 'groupviewtable--ml-record-form-table');
  assert.equal(tableOf(kite, 'desktop'), 'groupviewtable--ml-record-form-table');
});

test('the files of the examples compile together', () => {
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(root, 'test/tsconfig.runtime.json'), ts.sys.readFile).config, ts.sys, path.join(root, 'test'),
  );
  const l2 = path.join(root, `mls-${PROJECT}/l2`);
  const files = new Map(PAGES.flatMap(page => [...filesOf(page)].map(([name, text]): [string, string] => [path.join(l2, name), text])));
  const host = ts.createCompilerHost(config.options);
  const { fileExists, readFile, getSourceFile, directoryExists } = host;
  host.fileExists = name => files.has(name) || fileExists.call(host, name);
  host.readFile = name => files.get(name) ?? readFile.call(host, name);
  host.directoryExists = name => [...files.keys()].some(file => file.startsWith(`${name}/`)) || directoryExists!.call(host, name);
  host.getSourceFile = (name, version, ...rest) => files.has(name)
    ? ts.createSourceFile(name, files.get(name)!, version, true) : getSourceFile.call(host, name, version, ...rest);
  const program = ts.createProgram([...files.keys()], config.options, host);
  const found = [...files.keys()].flatMap(name => {
    const own = program.getSourceFile(name)!;
    return [...program.getSyntacticDiagnostics(own), ...program.getSemanticDiagnostics(own)]
      .map(item => `${path.basename(name)}:${own.getLineAndCharacterOfPosition(item.start ?? 0).line + 1} ${ts.flattenDiagnosticMessageText(item.messageText, ' ')}`);
  });
  assert.deepEqual(found, []);
});

const dir = process.env.REGISTER_EXAMPLE_DIR;
test('writes the examples', { skip: !dir }, () => {
  for (const page of PAGES) {
    for (const [name, text] of filesOf(page)) {
      const target = path.join(dir!, 'l2', name);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, text);
    }
  }
});

// ---- the screen running: the platform replaced, `html` kept as strings and values ----

type Template = { strings: readonly string[]; values: unknown[] };

function textOf(node: unknown): string {
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object') {
    const { strings, values } = node as Template;
    return strings ? strings.map((part, index) => part + (index < values.length ? textOf(values[index]) : '')).join('') : '';
  }
  return typeof node === 'string' || typeof node === 'number' ? String(node) : '';
}

function screen(pageId: string, register: RegisterDescription, device: 'desktop' | 'mobile' = 'desktop') {
  return run(filesOf({ pageId, registers: [register] }), pageId, device);
}

/** The page of the example running. */
function run(files: Map<string, string>, pageId: string, device: 'desktop' | 'mobile') {
  const answers: Array<(data: unknown) => void> = [];
  const failures: Array<(code: string) => void> = [];
  const sent: any[] = [];
  const modules: Record<string, unknown> = {
    lit: { html: (strings: readonly string[], ...values: unknown[]) => ({ strings, values }), nothing: null },
    'lit/decorators.js': { property: () => () => undefined, customElement: () => () => undefined },
    '/_102029_/l2/stateLitElement.js': { StateLitElement: class { connectedCallback() {} disconnectedCallback() {} handleIcaStateChange() {} requestUpdate() {} getMessageKey() { return 'en'; } } },
    '/_102029_/l2/bffClient.js': {
      execBff: (_route: unknown, input: unknown) => new Promise(resolve => {
        sent.push(input);
        answers.push(data => resolve({ ok: true, data, error: null }));
        failures.push(code => resolve({ ok: false, data: null, error: { code, message: code } }));
      }),
    },
    '/_102029_/l2/collabState.js': { getState: () => undefined, setState: () => undefined, subscribe: () => undefined, unsubscribe: () => undefined },
    '/_102033_/l2/shared/elementSwapRegistry.js': { wasRebuiltByStudio: () => false },
    '/_102034_/l2/shared/money.js': { moneyScale: () => 2 },
  };
  const load = (name: string): any => {
    const exported: any = {};
    const js = ts.transpileModule(files.get(name)!, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true, useDefineForClassFields: false } }).outputText;
    new Function('require', 'exports', 'window', js)((id: string) => modules[id] ?? {}, exported,
      { addEventListener() {}, removeEventListener() {}, location: { pathname: '/' }, confirm: () => true });
    return exported;
  };
  modules[`/_${PROJECT}_/l2/${MODULE}/web/shared/${pageId}.js`] = load(`${MODULE}/web/shared/${pageId}.ts`);
  const exported = load(`${MODULE}/web/${device}/page11/${pageId}.ts`);
  const page = new (Object.values(exported)[0] as new () => any)();
  page.connectedCallback();
  return { page, answers, failures, sent, shown: () => textOf(page.render()) };
}

const settle = () => new Promise(resolve => setImmediate(resolve));
const list = (...items: unknown[]) => ({ items, page: 1, pageSize: 20, total: items.length, currency: 'BRL' });
const spoolRow = { id: '1', version: 1, values: { label: 'Red', length: 1.5, cost: '10.50' } };

test('changed by someone else is said with the record open, and also after it left the list', async () => {
  const { page, answers, failures, shown } = screen('spools', spool);
  answers[0]!(list(spoolRow));
  await settle();
  assert.doesNotMatch(shown(), /Changed by someone else/);
  page.edit('Spool', '1');
  page.setValue('Spool', 'label', 'Blue');
  void page.save('Spool');
  failures[1]!('REGISTER_CHANGED');
  await settle();
  assert.match(shown(), /Changed by someone else[\s\S]*Load the current record/);
  void page.reloadRecord('Spool');
  answers[2]!(list());
  await settle();
  assert.equal(page.table('Spool').editing, '');
  assert.match(shown(), /Changed by someone else/);
  assert.doesNotMatch(shown(), /Load the current record/);
});

test('money without currency has no symbol, and a number shows only the places it has', async () => {
  const { answers, shown } = screen('spools', spool);
  answers[0]!({ ...list(spoolRow), currency: undefined });
  await settle();
  assert.match(shown(), />10\.50</);
  assert.match(shown(), />1\.5</);
  const withCurrency = screen('spools', spool);
  withCurrency.answers[0]!(list(spoolRow));
  await settle();
  assert.match(withCurrency.shown(), />R\$\s?10\.50</);
});

/** The bindings of the first `tag` of a template tree: `name` → value, for `.name=` and `@name=`. */
function bindingsOf(node: unknown, tag: string): Record<string, any> | undefined {
  if (Array.isArray(node)) return node.map(item => bindingsOf(item, tag)).find(Boolean);
  const { strings, values } = (node ?? {}) as Template;
  if (!strings) return undefined;
  const at = strings.findIndex(part => part.includes(`<${tag}`));
  if (at < 0) return values.map(value => bindingsOf(value, tag)).find(Boolean);
  const out: Record<string, any> = {};
  for (let index = at; index < values.length; index += 1) {
    const name = /[.@]([A-Za-z]+)=$/u.exec(strings[index]!)?.[1];
    if (!name) break;
    out[name] = values[index];
  }
  return out;
}

test('a refused filter puts the control back', async () => {
  const { page, answers } = screen('kites', kite);
  answers[0]!({ items: [{ id: '1', version: 1, inUse: true, values: { name: 'Red' } }], page: 1, pageSize: 20, total: 1 });
  await settle();
  page.edit('Kite', '1');
  page.setValue('Kite', 'name', 'Blue');
  page.askLeave = () => false;
  const element = { value: 'large' };
  bindingsOf(page.render(), 'groupselectone--ml-select-dropdown')!.change({ detail: { value: 'large' }, currentTarget: element });
  assert.deepEqual([element.value, page.table('Kite').filters], ['', {}]);
});

/** The templates from the root down to the table: Lit builds a new element when one of them changes. */
function templatesToTable(node: unknown): Array<readonly string[]> | undefined {
  if (Array.isArray(node)) return node.map(templatesToTable).find(Boolean);
  const { strings, values } = (node ?? {}) as Template;
  if (!strings) return undefined;
  if (strings.some(part => part.includes('.editingRows='))) return [strings];
  const below = values.map(templatesToTable).find(Boolean);
  return below && [strings, ...below];
}

test('two records included in a row go into the same table, whose new row is idle before each save', async () => {
  for (const device of DEVICES) {
    const { page, answers, shown } = screen('spools', spool, device);
    const newRow = () => /<NewRecordRow key="new" save-status=(\w+)>/u.exec(shown())![1];
    answers[0]!(list(spoolRow));
    await settle();
    const first = templatesToTable(page.render())!;
    for (const id of ['2', '3']) {
      page.beginNew('Spool');
      assert.equal(newRow(), 'idle', `${device} ${id}: opened`);
      page.setValue('Spool', 'label', `Green ${id}`);
      const sent = answers.length;
      void page.save('Spool');
      // answered before any render: the table never sees the save going out
      answers[sent]!({ item: { ...spoolRow, id }, reused: false });
      await settle();
      assert.equal(newRow(), 'success', `${device} ${id}: included`);
      const after = templatesToTable(page.render())!;
      assert.equal(after.length, first.length, device);
      after.forEach((strings, index) => assert.equal(strings, first[index], `${device} ${id}: same table`));
      answers.at(-1)!(list(spoolRow));
      await settle();
    }
  }
});

test('"include" is only at the top of the table, without the title again', () => {
  for (const device of DEVICES) {
    const source = filesOf(PAGES.find(page => page.pageId === 'pair')!).get(`${MODULE}/web/${device}/page11/pair.ts`)!;
    const tables = source.split('.editingRows=').length - 1;
    assert.equal(source.split('<TableCaption><RowAction action="new">').length - 1, tables, device);
    assert.equal(source.split('action="new"').length - 1, tables, device);
    // the tables page without a footer: an empty one is only a grey strip
    assert.doesNotMatch(source, /TableFooter/u, device);
    assert.doesNotMatch(source, /<\/RowAction><\/TableCaption>[^\n]*title|<TableCaption>(?!<RowAction)/u);
  }
});

test('leaving the register with "yes": the record form leaves the record; a row and a new record stay open', async () => {
  for (const [device, id, editing] of [['mobile', '1', ''], ['desktop', '1', '1'], ['mobile', 'new', 'new']] as const) {
    const { page, answers } = run(filesOf(PAGES.find(item => item.pageId === 'six')!), 'six', device);
    page.setScenario('Spool');
    answers[0]!(list(spoolRow));
    await settle();
    if (id === 'new') page.beginNew('Spool');
    else page.edit('Spool', id);
    page.setValue('Spool', 'label', 'Blue');
    page.askLeave = () => true;
    assert.equal(page.setScenario(''), true);
    assert.equal(page.table('Spool').editing, editing, `${device} ${id}`);
    assert.notEqual(page.table('Spool').draft?.label, 'Blue', `${device} ${id}: what was typed is gone`);
  }
});

test('the record form offers only "open", named as to correct; the row keeps "edit"', async () => {
  for (const [device, offered, absent] of [['desktop', 'edit', 'open'], ['mobile', 'open', 'edit']] as const) {
    const { answers, shown } = screen('spools', spool, device);
    answers[0]!(list(spoolRow));
    await settle();
    const row = shown().split('<TableRow key=1')[1]!.split('</TableRow>')[0]!;
    assert.match(row, new RegExp(`<RowAction action="${offered}"><span><[^>]*><Label>Edit<`, 'u'), device);
    assert.doesNotMatch(row, new RegExp(`action="${absent}"`, 'u'), device);
  }
});

test('a refused search puts the box back to what was searched', async () => {
  (globalThis as { KeyboardEvent?: unknown }).KeyboardEvent ??= class extends Event {
    key: string;
    constructor(type: string, init: { key: string }) { super(type); this.key = init.key; }
  };
  const { page, answers, shown } = screen('kites', kite);
  answers[0]!({ items: [{ id: '1', version: 1, inUse: true, values: { name: 'Red' } }], page: 1, pageSize: 20, total: 1 });
  await settle();
  assert.match(shown(), /ml-search-bar/);
  page.search('Kite', 'Red');
  page.edit('Kite', '1');
  page.setValue('Kite', 'name', 'Blue');
  page.askLeave = () => false;
  const sent: string[] = [];
  const input = { value: 'Blu', dispatchEvent: (event: Event & { key?: string }) => sent.push(event.key ?? event.type) };
  const element = { querySelector: () => input };
  bindingsOf(page.render(), 'groupsearchcontent--ml-search-bar')!.search({ detail: { query: 'Blu' }, currentTarget: element });
  assert.deepEqual([input.value, sent, page.table('Kite').search], ['Red', ['input', 'Escape'], 'Red']);
});

// ---- the seven corrections of the reading of the s4 ----

const kiteRow = {
  id: '1', version: 1, inUse: true,
  values: { name: 'Red', lines: 2, checked: '2026-03-01T15:00:00.000Z' },
};

async function kites(device: 'desktop' | 'mobile' = 'desktop') {
  const made = screen('kites', kite, device);
  made.answers[0]!({ items: [kiteRow], page: 1, pageSize: 20, total: 1 });
  await settle();
  return made;
}

test('an optional object with a required yes-or-no inside stays empty until something is filled in', async () => {
  const strict = { ...kite, fields: kite.fields.map(item => item.key === 'consent'
    ? { ...item, fields: [item.fields![0]!, { ...item.fields![1]!, required: true }] } : item) };
  const { page, answers } = screen('kites', strict);
  answers[0]!({ items: [], page: 1, pageSize: 20, total: 0 });
  await settle();
  page.beginNew('Kite');
  page.setValue('Kite', 'name', 'Blue');
  page.setValue('Kite', 'lines', 1);
  assert.equal(page.canSave('Kite'), true);
});

test('date and time go out as ISO and open as the time of the person', async () => {
  const zone = process.env.TZ;
  process.env.TZ = 'America/Sao_Paulo';
  try {
    const { page } = await kites();
    const sent: any[] = [];
    page.edit('Kite', '1');
    assert.equal(page.inputValue('Kite', 'checked'), '2026-03-01T12:00:00');
    assert.equal(page.isDirty('Kite'), false);
    page.setValue('Kite', 'checked', '2026-03-01T13:30:00');
    sent.push(page.table('Kite').draft.checked);
    assert.deepEqual(sent, ['2026-03-01T16:30:00.000Z']);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('a refusal of the row is said inside the row', async () => {
  const { page, answers, failures, shown } = screen('spools', spool);
  answers[0]!(list(spoolRow));
  await settle();
  page.edit('Spool', '1');
  page.setValue('Spool', 'label', 'Blue');
  void page.save('Spool');
  failures[1]!('REGISTER_RULE');
  await settle();
  const row = shown().split('<TableRow key=1')[1]!.split('</TableRow>')[0]!;
  assert.match(row.split('</TableCell>')[0]!, /REGISTER_RULE/);
  assert.equal(shown().split('REGISTER_RULE').length, 2);
});

test('delete is discreet in the row and red only in the window', () => {
  const source = filesOf({ pageId: 'spools', registers: [spool] }).get(`${MODULE}/web/desktop/page11/spools.ts`)!;
  assert.match(source, /<Trigger><grouptriggeraction--ml-button-standard data-variant="ghost"/);
  assert.match(source, /data-variant="danger" @action/);
  assert.doesNotMatch(source, /<Trigger><grouptriggeraction--ml-button-standard data-variant="danger"/);
});

test('the open record form hides search and filters', async () => {
  const { page, shown } = await kites();
  assert.doesNotMatch(shown(), /<div class=hidden>/);
  page.edit('Kite', '1');
  assert.match(shown(), /<div class=hidden>/);
});

test('with the record form the list has the name first and few columns, no object nor long text', async () => {
  const columns = (text: string) => [...text.matchAll(/<TableHead key="?([A-Za-z]+)/gu)].map(found => found[1]);
  assert.deepEqual(columns((await kites()).shown()), ['name', 'lines', 'weight', 'price', 'fragile', 'bought', 'registerInUse']);
  assert.deepEqual(columns((await kites('mobile')).shown()), ['name', 'lines', 'weight', 'registerInUse']);
});

test('borders take the tone of the others; out of use dims the cells, not the buttons; the badge does not break', async () => {
  const { page, answers, shown } = screen('kites', kite);
  answers[0]!({ items: [{ ...kiteRow, inUse: false }], page: 1, pageSize: 20, total: 1 });
  await settle();
  assert.doesNotMatch(shown(), /<TableRow key=1 data-class=opacity-60/);
  assert.match(shown(), /<TableCell data-class=opacity-60>/);
  assert.match(shown(), /whitespace-nowrap[^>]*border-\[var\(--border-default/);
  page.edit('Kite', '1');
  assert.match(shown(), /<fieldset[^>]*border-\[var\(--border-default/);
});

// ---- several registers (s5) ----

test('tabs or a list of tables, by the count of the registers and the device', () => {
  const sourceOf = (pageId: string, device: string) => filesOf(PAGES.find(page => page.pageId === pageId)!).get(`${MODULE}/web/${device}/page11/${pageId}.ts`)!;
  for (const [pageId, device, expected] of [
    ['spools', 'desktop', 'single'], ['pair', 'desktop', 'tabs'], ['pair', 'mobile', 'tabs'],
    ['four', 'desktop', 'tabs'], ['four', 'mobile', 'list'], ['six', 'desktop', 'list'], ['six', 'mobile', 'list'],
  ] as const) {
    const source = sourceOf(pageId, device);
    const found = !source.includes('ml-scenary') ? 'single' : source.includes('mode="tabs"') ? 'tabs' : 'list';
    assert.equal(found, expected, `${pageId} ${device}`);
  }
});

test('the list of tables is what the page arrives on; choosing one reads it', async () => {
  const { page, answers, shown } = run(filesOf(PAGES.find(item => item.pageId === 'six')!), 'six', 'desktop');
  assert.deepEqual([page.scenary, answers.length], ['', 0]);
  assert.match(shown(), /\.value=registerList|value=registerList/);
  page.setScenario('Spool');
  assert.deepEqual([page.scenary, answers.length], ['Spool', 1]);
  answers[0]!(list(spoolRow));
  await settle();
  assert.equal(page.table('Spool').items.length, 1);
});

test('changing table with something typed asks; yes gives up what was typed and nothing else', async () => {
  for (const device of DEVICES) {
    const { page, answers } = run(filesOf(PAGES.find(item => item.pageId === 'pair')!), 'pair', device);
    page.setScenario('Spool');
    answers[1]!(list(spoolRow));
    await settle();
    page.beginNew('Spool');
    page.setValue('Spool', 'label', 'Green');
    let answer = false;
    page.askLeave = () => answer;
    assert.deepEqual([page.setScenario('Kite'), page.scenary, page.table('Spool').draft.label], [false, 'Spool', 'Green'], device);
    answer = true;
    // the new record stays open, blank: the page cannot close its row nor its form from outside
    assert.deepEqual([page.setScenario('Kite'), page.table('Spool').editing, page.table('Spool').draft.label], [true, 'new', null], device);
    assert.equal(page.isDirty('Spool'), false);
  }
});

// ---- s6: the corrections of the screen ----

test('a refusal is said exactly once, whatever key it names', async () => {
  for (const [pageId, register, id, values] of [['kites', kite, '1', kiteRow], ['spools', spool, '1', spoolRow]] as const) {
    const paths = (fields: readonly RegisterFieldDescription[], prefix = ''): string[] =>
      fields.flatMap(item => [prefix + item.key, ...paths(item.fields ?? [], `${prefix}${item.key}.`)]);
    for (const key of [...paths(register.fields), ...paths(register.readOnly), 'nope', '']) {
      for (const device of DEVICES) {
        const { page, answers, shown } = screen(pageId, register, device);
        answers[0]!({ items: [values], page: 1, pageSize: 20, total: 1 });
        await settle();
        page.edit(register.entity, id);
        page.table(register.entity).saveError = { code: 'REGISTER_RULE', message: 'Refused here', ...(key ? { key } : {}) };
        assert.equal(shown().split('Refused here').length - 1, 1, `${pageId} ${device} '${key}'`);
      }
    }
  }
});

test('the text molecules take the longest text the field accepts', async () => {
  const limited = { ...kite, fields: kite.fields.map(item => (item.key === 'name' ? { ...item, maxLength: 40 } : item.key === 'notes' ? { ...item, maxLength: 300 } : item)) };
  const { page, answers } = screen('kites', limited);
  answers[0]!({ items: [kiteRow], page: 1, pageSize: 20, total: 1 });
  await settle();
  page.edit('Kite', '1');
  assert.equal(bindingsOf(page.render(), 'groupentertext--ml-enter-text')!.maxLength, 40);
  assert.equal(bindingsOf(page.render(), 'groupentertext--ml-multiline-text')!.maxLength, 300);
});

test('several registers are under the name of the page; on the phone the button of the list is wide and tall', () => {
  const sourceOf = (device: 'desktop' | 'mobile') => registerPageSource({
    projectId: PROJECT, moduleName: MODULE, pageId: 'six', device, registers: MANY, userLanguage: 'pt-BR', title: 'Configurações',
  });
  for (const device of DEVICES) {
    assert.match(sourceOf(device), /"pageTitle": "Configurações"/u);
    assert.doesNotMatch(sourceOf(device), /Cadastros/u);
  }
  assert.match(sourceOf('mobile'), /class="block w-full" data-class="w-full min-h-11" data-variant="secondary"/u);
  assert.doesNotMatch(sourceOf('desktop'), /w-full/u);
});

test('on the phone the scene shows no "back" while a record form is being edited, and shows it again after', async () => {
  const { page, answers, shown } = run(filesOf(PAGES.find(item => item.pageId === 'six')!), 'six', 'mobile');
  page.setScenario('Spool');
  answers[0]!(list(spoolRow));
  await settle();
  const nav = () => /<Scene value="Spool"[^>]*? nav=(\w*) /u.exec(shown())?.[1];
  assert.equal(nav(), 'back');
  page.edit('Spool', '1');
  assert.equal(nav(), '');
  page.cancel('Spool');
  assert.equal(nav(), 'back');
});

test('a design system without the border token gets the text color faded, never the full one', () => {
  const sourceOf = (tokens: string[]) => registerPageSource({ projectId: PROJECT, moduleName: MODULE, pageId: 'spools', device: 'desktop', registers: [spool], userLanguage: 'en', tokens });
  assert.match(sourceOf(['border-default']), /border-\[var\(--border-default/u);
  assert.match(sourceOf(['text-default']), /'border-current\/25'/u);
  assert.doesNotMatch(sourceOf(['text-default']), /border-default/u);
});

test('a required field and a required group are marked in their label; a yes or no and an optional one are not', () => {
  const required = { ...kite, fields: kite.fields.map(item => (item.key === 'consent' || item.key === 'price' || item.key === 'checked' ? { ...item, required: true } : item)) };
  const { page, shown } = screen('kites', required);
  page.beginNew('Kite');
  const form = shown();
  for (const marked of ['The name *', 'The lines *', 'The price *']) assert.ok(form.includes(`<Label>${marked}</Label>`), marked);
  assert.match(form, />The consent \*<\/legend>/u);
  for (const plain of ['The notes', 'The weight', 'The fragile', 'The consent.given']) assert.ok(!form.includes(`${plain} *`), plain);
  // these molecules draw the mark of `required` themselves
  assert.ok(form.includes('<Label>The checked</Label>'));
  // a list that only shows has no mark in its headers
  assert.ok(form.includes('>The name</TableHead>'));
});

test('in the row the mark is in the header of the column', () => {
  const { page, shown } = screen('spools', { ...spool, fields: spool.fields.map(item => (item.key === 'label' ? item : { ...item, required: false })) });
  page.beginNew('Spool');
  assert.ok(shown().includes('>The label *</TableHead>'));
  assert.ok(shown().includes('>The cost</TableHead>'));
});

test('an optional consent with date and time inside: saved without it, never half filled, and the time goes out as ISO', async () => {
  const consent = field('consent', 'group', 'object', { fields: [
    field('consentedAt', 'datetime', 'timestamp', { required: true }), field('version', 'text', 'string', { required: true }), field('channel', 'text', 'string'),
  ] });
  const member = { ...spool, fields: [spool.fields[0]!, consent] };
  const without = screen('spools', member);
  without.page.beginNew('Spool');
  without.page.setValue('Spool', 'label', 'Ana');
  assert.equal(without.page.canSave('Spool'), true);
  void without.page.save('Spool');
  assert.deepEqual(without.sent.at(-1).values, { label: 'Ana', consent: null });

  const { page, sent } = screen('spools', member);
  page.beginNew('Spool');
  page.setValue('Spool', 'label', 'Bia');
  page.setValue('Spool', 'consent.version', '2');
  assert.equal(page.canSave('Spool'), false);
  page.setValue('Spool', 'consent.consentedAt', '2026-12-25T10:30:00');
  assert.equal(page.canSave('Spool'), true);
  void page.save('Spool');
  const iso = new Date('2026-12-25T10:30:00').toISOString();
  assert.deepEqual(sent.at(-1).values, { label: 'Bia', consent: { consentedAt: iso, version: '2', channel: null } });
  // and back: what the server sends opens as the person's own time
  const back = screen('spools', member);
  back.answers[0]!(list({ id: '1', version: 1, values: { label: 'Bia', consent: { consentedAt: iso, version: '2', channel: null } } }));
  await settle();
  back.page.edit('Spool', '1');
  assert.equal(back.page.inputValue('Spool', 'consent.consentedAt'), '2026-12-25T10:30:00');
});

test('a choice shows a value that left the list, as it came, and does not lose it', async () => {
  const { page, answers, shown } = screen('kites', kite);
  answers[0]!({ items: [{ ...kiteRow, values: { name: 'Red', lines: 2, size: 'huge', uses: ['sea', 'sky'] } }], page: 1, pageSize: 20, total: 1 });
  await settle();
  page.edit('Kite', '1');
  assert.match(shown(), /<Item value=huge>huge<\/Item>/);
  assert.match(shown(), /<Item value=sky>sky<\/Item>/);
});

// ---- the country and the record inactive in the organization (s5b) ----

const person = (id: string, country: string, status = 'Active') => ({ id, version: 1, values: { name: `P${id}`, country, status } });
const INACTIVE = /This record is inactive in the organization/g;

async function members(device: 'desktop' | 'mobile', ...rows: unknown[]) {
  const made = screen('members', member, device);
  made.answers[0]!(list(...rows));
  await settle();
  return made;
}

test('the country is chosen by name and saved by code; a screen without country brings no list', async () => {
  const { page, answers, sent, shown } = await members('mobile', person('1', 'PT'), person('2', 'Brasil'));
  assert.match(shown(), />Portugal</);
  assert.match(shown(), />Brasil</);
  page.beginNew('Member');
  assert.match(shown(), /<Item value=BR>Brazil<\/Item>/);
  assert.ok(shown().indexOf('<Item value=BR>') < shown().indexOf('<Item value=PT>'));
  page.getMessageKey = () => 'pt-br';
  assert.match(shown(), /<Item value=BR>Brasil<\/Item>/);
  page.setValue('Member', 'name', 'Ana');
  page.setValue('Member', 'country', 'BR');
  void page.save('Member');
  assert.equal((sent.at(-1) as any).values.country, 'BR');
  answers.at(-1)!({ item: person('3', 'BR'), reused: false });
  const source = filesOf(PAGES.find(item => item.pageId === 'spools')!).get(`${MODULE}/web/desktop/page11/spools.ts`)!;
  assert.doesNotMatch(source, /COUNTRY_CODES|inactiveInOrganization'\]|"inactiveInOrganization"/);
});

test('inactive in the organization: said over the table after a save, gone on opening another; no column nor line', async () => {
  for (const device of DEVICES) {
    for (const status of ['Inactive', 'Active']) {
      const { page, answers, shown } = await members(device, person('1', 'BR'));
      page.beginNew('Member');
      page.setValue('Member', 'name', 'Ana');
      page.setValue('Member', 'country', 'BR');
      void page.save('Member');
      answers.at(-1)!({ item: person('2', 'BR', status), reused: true });
      await settle();
      answers.at(-1)!(list(person('1', 'BR')));
      await settle();
      assert.equal(shown().match(INACTIVE)?.length ?? 0, status === 'Active' ? 0 : 1, `${device} ${status}`);
      assert.doesNotMatch(shown(), /Member\.field\.status|The status|>Inactive</);
      page.edit('Member', '1');
      assert.doesNotMatch(shown(), INACTIVE, `${device} ${status}`);
    }
  }
});

test('opening an inactive record says so: inside the form, and over the table when edited in the row', async () => {
  for (const device of DEVICES) {
    const { page, shown } = await members(device, person('1', 'BR', 'Inactive'));
    assert.doesNotMatch(shown(), INACTIVE);
    page.edit('Member', '1');
    assert.equal(shown().match(INACTIVE)?.length, 1, device);
    const [above, table] = shown().split('.editingRows=');
    assert.equal((device === 'desktop' ? above! : table!).match(INACTIVE)?.length, 1, device);
  }
});

test('a country only seen shows its name, with no list of codes on the screen', async () => {
  const seen: RegisterDescription = { ...spool, readOnly: [field('country', 'country', 'string')], filters: ['country'] };
  for (const device of DEVICES) {
    const { answers, shown } = screen('spools', seen, device);
    answers[0]!(list({ ...spoolRow, values: { ...spoolRow.values, country: 'PT' } }));
    await settle();
    if (device === 'desktop') assert.match(shown(), />Portugal</, device);
    const source = filesOf({ pageId: 'spools', registers: [seen] }).get(`${MODULE}/web/${device}/page11/spools.ts`)!;
    assert.doesNotMatch(source, /COUNTRY_CODES|ml-combobox/, device);
  }
});
