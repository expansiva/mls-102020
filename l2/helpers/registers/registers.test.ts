/// <mls fileReference="_102020_/l2/helpers/registers/registers.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import { readRegisterPage } from '/_102020_/l2/helpers/registers/describe.js';
import { registerForm, registerLayout } from '/_102020_/l2/helpers/registers/layout.js';
import { registerScreenTexts, registerSingularInButton, registerTextsLanguage } from '/_102020_/l2/helpers/registers/texts.js';
import { REGISTER_MOLECULES, registerWidget } from '/_102020_/l2/helpers/registers/widgets.js';
import { planRegisters } from '/_102035_/l2/solution/plan/registers.js';
import type {
  PlanPageRegister, PlanRegister, PlanRegisterField, PlanRegisterOperationName,
} from '/_102035_/l2/solution/plan/types.js';

const field = (key: string, type: string, extra: Partial<PlanRegisterField> = {}): PlanRegisterField =>
  ({ key, field: `Room.details.${key}`, title: key.toUpperCase(), type, required: false, ...extra });

const operations = (entity: string, names: PlanRegisterOperationName[]): PlanRegister['operations'] =>
  names.map(name => ({ name, operationId: `web.settings.${name}${entity}`, route: `club.settings.${name}${entity}` }));

const options = [{ value: 'small', title: 'Pequena' }];

/** The two examples of the form, invented: a table of the module and a record of the organization. */
const room: PlanRegister = {
  entity: 'Room', kind: 'crudDeactivate', pageId: 'settings', step: 'settings.keepRoom',
  store: { in: 'module', table: 'club_room' }, display: 'name',
  fields: [field('name', 'string', { required: true, maxLength: 80 }), field('size', 'enum', { values: options }),
    field('price', 'money', { min: 0.01 })],
  readOnly: [], inUse: { field: 'Room.inUse', on: true, off: false, where: 'module' },
  unique: [], matchBy: [], pointedAtBy: [], search: ['name'], filters: ['size'], order: ['name'], rules: [],
  operations: operations('Room', ['list', 'create', 'update', 'deactivate', 'reactivate']),
};

const coach: PlanRegister = {
  ...room, entity: 'Coach', step: 'settings.keepCoach',
  store: { in: 'mdm', subtype: 'Person', roleTag: 'club.Coach' },
  fields: [field('name', 'string', { required: true }), field('docType', 'enum', { values: options }), field('docId', 'string')],
  matchBy: [['docType', 'docId']], search: ['name', 'docId'], filters: [],
  operations: operations('Coach', ['list', 'create', 'update', 'deactivate', 'reactivate']),
};

const texts = (entity: string): PlanPageRegister =>
  ({ entity, title: `${entity}s`, singular: entity, explain: 'What the club keeps.', confirm: 'Sure?' });

const read = (registers: PlanRegister[] | undefined, shown = (registers ?? []).map(row => texts(row.entity))) =>
  readRegisterPage({ registers }, {
    pages: [{ pageId: 'settings', registers: shown } as never],
  }, 'settings');

test('the two examples give the description, in the order of the screen', () => {
  const page = read([room, coach], [texts('Coach'), texts('Room')]);
  assert.deepEqual(page.misfits, []);
  assert.deepEqual(page.registers.map(row => row.entity), ['Coach', 'Room']);
  const [first, second] = page.registers;
  assert.equal(first.money, false);
  assert.deepEqual(first.fields.map(row => row.widget), ['text', 'select', 'text']);
  assert.equal(second.money, true);
  assert.equal(second.singular, 'Room');
  assert.equal(second.confirm, 'Sure?');
  assert.deepEqual(second.operations.list, { operationId: 'web.settings.listRoom', route: 'club.settings.listRoom' });
  assert.deepEqual(second.fields[2], { key: 'price', title: 'PRICE', type: 'money', required: false, min: 0.01, widget: 'money' });
  assert.equal(registerForm(first, 'desktop'), 'inline');
  assert.equal(registerForm(first, 'mobile'), 'record');
});

test('a plan or a page without registers gives nothing', () => {
  const empty = { pageId: 'settings', registers: [], misfits: [] };
  assert.deepEqual(read(undefined), empty);
  assert.deepEqual(readRegisterPage(null, null, 'settings'), empty);
  assert.deepEqual(readRegisterPage({ registers: [room] }, { pages: [{ pageId: 'settings' } as never] }, 'settings'), empty);
});

test('1 to 7 registers, on the two devices', () => {
  const on = (device: 'desktop' | 'mobile') => [0, 1, 2, 3, 4, 5, 6, 7].map(count => registerLayout(count, device));
  assert.deepEqual(on('desktop'), ['none', 'single', 'tabs', 'tabs', 'tabs', 'tabs', 'list', 'list']);
  assert.deepEqual(on('mobile'), ['none', 'single', 'tabs', 'tabs', 'list', 'list', 'list', 'list']);
});

test('in the row: desktop, up to 4 fields, none long, list or object', () => {
  const four = ['a', 'b', 'c', 'd'].map(key => field(key, 'string'));
  assert.equal(registerForm({ fields: four }, 'desktop'), 'inline');
  assert.equal(registerForm({ fields: four }, 'mobile'), 'record');
  assert.equal(registerForm({ fields: [...four, field('e', 'string')] }, 'desktop'), 'record');
  for (const other of [field('t', 'text'), field('l', 'enum', { list: true }), field('j', 'json'),
    field('o', 'object', { fields: [field('x', 'string')] })]) {
    assert.equal(registerForm({ fields: [other] }, 'desktop'), 'record', other.key);
  }
});

test('each type has its molecule', () => {
  const refersTo = { entity: 'Room', display: 'name' };
  const cases: [PlanRegisterField, string][] = [
    [field('a', 'string'), 'ml-enter-text'], [field('a', 'text'), 'ml-multiline-text'],
    [field('a', 'integer'), 'ml-number-input'], [field('a', 'number'), 'ml-number-input'],
    [field('a', 'money'), 'ml-currency-input'], [field('a', 'boolean'), 'ml-toggle-switch'],
    [field('a', 'date'), 'ml-date-picker'], [field('a', 'timestamp'), 'ml-datetime-picker'],
    [field('a', 'enum', { values: options }), 'ml-select-dropdown'],
    [field('a', 'string', { field: 'Kite.details.identification.countryCode', pattern: '^[A-Z]{2}$' }), 'ml-combobox'],
    // with values, whatever the type: a choice
    [field('a', 'string', { values: options }), 'ml-select-dropdown'],
    [field('a', 'integer', { values: options }), 'ml-select-dropdown'],
    [field('a', 'string', { values: options, list: true }), 'ml-multi-select-dropdown'],
    [field('a', 'enum', { values: options, list: true }), 'ml-multi-select-dropdown'],
    [field('a', 'record', { refersTo }), 'ml-combobox'],
    [field('a', 'record', { refersTo, list: true }), 'ml-multi-select-dropdown'],
  ];
  for (const [input, molecule] of cases) {
    const found = registerWidget(input);
    assert.ok('widget' in found && found.widget !== 'group', input.type);
    assert.equal(REGISTER_MOLECULES[found.widget].name, molecule, input.type);
  }
  const numbers = read([{ ...room, fields: [field('name', 'string'), field('size', 'integer'), field('w', 'number')], filters: [] }]);
  assert.deepEqual(numbers.registers[0].fields.map(row => row.decimals), [undefined, 0, 3]);
});

test('an object opens with its inside fields', () => {
  const consent = field('consent', 'object', { fields: [field('given', 'boolean'), field('at', 'date')] });
  const [register] = read([{ ...room, fields: [...room.fields, consent] }]).registers;
  assert.equal(register.fields[3].widget, 'group');
  assert.deepEqual(register.fields[3].fields?.map(row => row.widget), ['boolean', 'date']);
  assert.equal(registerForm(register, 'desktop'), 'record');
});

test('what does not fit is named and only its field leaves; search and filters lose the key', () => {
  const bad = [
    field('extra', 'json'),
    field('lines', 'object', { list: true, fields: [field('x', 'string')] }),
    field('code', 'uuid'),
    field('nick', 'string', { list: true }),
    field('box', 'object', { fields: [field('deep', 'json')] }),
  ];
  const reasons = ['json', 'objectList', 'noMolecule', 'noMolecule', 'json'];
  bad.forEach((input, index) => {
    const withIt = { ...room, fields: [...room.fields, input], search: ['name', input.key], filters: ['size', input.key] };
    const page = read([withIt, coach]);
    assert.deepEqual(page.registers.map(row => row.entity), ['Room', 'Coach'], input.key);
    assert.deepEqual(page.registers[0].fields.map(row => row.key), ['name', 'size', 'price'], input.key);
    assert.deepEqual([page.registers[0].search, page.registers[0].filters], [['name'], ['size']], input.key);
    assert.deepEqual(page.misfits.map(row => [row.entity, row.reason]), [['Room', reasons[index]]], input.key);
    assert.ok(page.misfits[0].field && page.misfits[0].title, input.key);
  });
});

test('the register stays out when the field is required, is the display or nothing is left to fill in', () => {
  const out = (register: PlanRegister) => {
    const page = read([register, coach]);
    assert.deepEqual(page.registers.map(row => row.entity), ['Coach']);
    assert.ok(page.misfits.length);
  };
  out({ ...room, fields: [...room.fields, field('extra', 'json', { required: true })] });
  out({ ...room, display: 'extra', fields: [...room.fields, field('extra', 'json')] });
  out({ ...room, fields: [field('name', 'json')], filters: [] });
  out({ ...room, fields: [...room.fields, field('box', 'object', { required: true, fields: [field('deep', 'json', { required: true })] })] });
  const optional = read([{ ...room, fields: [...room.fields, field('box', 'object', { fields: [field('deep', 'json', { required: true }), field('at', 'date')] })] }]);
  assert.deepEqual(optional.registers[0].fields.map(row => row.key), ['name', 'size', 'price']);
});

test('an object to fill in goes whole when an inside field does not fit; only seen, it loses the field', () => {
  const box = (required: boolean) => field('box', 'object', { required, fields: [field('at', 'date'), field('deep', 'json')] });
  const optional = read([{ ...room, fields: [...room.fields, box(false)] }]);
  assert.deepEqual(optional.registers[0].fields.map(row => row.key), ['name', 'size', 'price']);
  assert.deepEqual(optional.misfits.map(row => row.reason), ['json']);
  assert.deepEqual(read([{ ...room, fields: [...room.fields, box(true)] }]).registers, []);
  const seen = read([{ ...room, readOnly: [box(true)] }]);
  assert.deepEqual(seen.registers[0].readOnly[0].fields?.map(row => row.key), ['at']);
});

test('only seen: no molecule needed; what does not show leaves alone and never takes the register', () => {
  const seen = read([{ ...room, readOnly: [field('code', 'uuid'), field('owner', 'record'), field('note', 'object'),
    field('seen', 'timestamp'), field('raw', 'json', { required: true })] }]);
  assert.deepEqual(seen.registers[0].readOnly.map(row => [row.key, row.widget]), [['seen', 'datetime']]);
  assert.deepEqual(seen.misfits.map(row => [row.reason, row.title]), [['noMolecule', 'NOTE'], ['json', 'RAW']]);
});

test('the singular goes lower case inside the button, except an acronym', () => {
  assert.deepEqual(['Plano', 'CNPJ', 'Área', 'plano', 'A'].map(registerSingularInButton), ['plano', 'CNPJ', 'área', 'plano', 'a']);
});

test('the form is checked', () => {
  const detail = (register: PlanRegister, shown = texts('Room')) => read([register], [shown]).misfits[0]?.detail;
  assert.match(detail({ ...room, display: 'nope' })!, /display/);
  assert.match(detail({ ...room, inUse: null })!, /inUse/);
  assert.match(detail({ ...room, operations: operations('Room', ['list', 'create', 'update']) })!, /deactivate/);
  assert.match(detail({ ...room, fields: [...room.fields, field('name', 'string')] })!, /repeats/);
  assert.match(detail({ ...room, filters: ['ghost'] })!, /ghost/);
  assert.match(detail({ ...room, fields: [...room.fields, field('c', 'record', { refersTo: { entity: 'Coach', display: 'name' } })] })!, /options/);
  assert.match(detail(room, { ...texts('Room'), singular: '' })!, /singular/);
  assert.deepEqual(read([], [texts('Room')]).misfits, [{ entity: 'Room', reason: 'noRegister' }]);
});

test('fixed sentences in three languages; another one is to translate', () => {
  assert.equal(registerScreenTexts('pt-BR').save, 'Salvar');
  assert.equal(registerScreenTexts('es').outOfUse, 'Fuera de uso');
  assert.equal(registerTextsLanguage('fr-FR'), null);
  assert.equal(registerScreenTexts('fr-FR').save, 'Save');
  const keys = Object.keys(registerScreenTexts('en'));
  for (const language of ['pt', 'es']) assert.deepEqual(Object.keys(registerScreenTexts(language)), keys);
});

test('what planRegisters writes is read whole', () => {
  const root = { id: { type: 'uuid', filledBy: 'platform' }, version: { type: 'integer', filledBy: 'platform' } };
  const entity = {
    entityId: 'Room', kind: 'entity', displayField: 'name', relationships: {},
    storage: { target: 'moduleDatabase', table: 'club_room' },
    record: { fields: { ...root, name: { type: 'string', title: 'Nome', required: true }, price: { type: 'money', title: 'Preço' } } },
  };
  const journey = {
    journeyId: 'setup', group: 'settings', business: { actorRef: 'manager', steps: [
      { stepId: 'keepRoom', kind: 'crud', entity: 'Room', title: 'Salas', description: 'x' }] },
  };
  const made = planRegisters({
    moduleName: 'club',
    sources: {
      access: {
        actors: [{ actorId: 'manager', title: 'Gerência' }],
        grants: [{ grantId: 'keepRoom', actorRef: 'manager', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' } }],
      },
      journeys: [journey], entities: [entity],
    } as never,
  });
  const pageId = made.registers[0].pageId;
  const page = readRegisterPage(made, { pages: [{ pageId, registers: [texts('Room')] } as never] }, pageId);
  assert.deepEqual(page.misfits, []);
  assert.deepEqual(page.registers[0].fields.map(row => row.widget), ['text', 'money']);
  assert.ok(page.registers[0].operations.delete);
});

test('the country, filled in or only seen; the situation in the organization is kept for the contract and named', () => {
  const country = field('country', 'string', { field: 'Coach.details.identification.countryCode' });
  const status = field('status', 'enum', { field: 'Coach.details.identification.status', values: options });
  const [register] = read([{ ...coach, fields: [...coach.fields, country], readOnly: [status], filters: ['country'] }]).registers;
  assert.equal(register.fields.at(-1)!.widget, 'country');
  assert.equal(register.organizationStatus, 'status');
  assert.deepEqual(register.readOnly.map(row => row.key), ['status']);
  const [seen] = read([{ ...coach, readOnly: [country] }]).registers;
  assert.deepEqual([seen.readOnly[0]!.widget, seen.organizationStatus], ['country', undefined]);
});
