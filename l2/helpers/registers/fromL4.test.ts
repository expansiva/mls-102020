/// <mls fileReference="_102020_/l2/helpers/registers/fromL4.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { FRONTEND_PLAN_FILE, FRONTEND_PLAN_SCHEMA_VERSION } from '/_102035_/l2/solution/plan/types.js';
import { buildD2RegisterDefs, type D2RegisterInput } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';
import { readM4Register } from '/_102020_/l2/agentMaterializeL2/helpers/registerPage.js';
import { readRegisterPage } from '/_102020_/l2/helpers/registers/describe.js';
import { registersFromL4, type RegistersFromL4Input } from '/_102020_/l2/helpers/registers/fromL4.js';
import { registerPageSource } from '/_102020_/l2/helpers/registers/pageSource.js';
import { registerSharedSource } from '/_102020_/l2/helpers/registers/sharedSource.js';

function invented(): RegistersFromL4Input {
  const entity = {
    entityId: 'Room', kind: 'entity', displayField: 'name', relationships: {},
    storage: { target: 'moduleDatabase', table: 'sample_room' },
    record: { fields: { name: { type: 'string', title: 'Name', required: true } } },
  };
  const journey = (journeyId: string, stepId: string) => ({
    journeyId, group: 'settings', business: { actorRef: 'keeper', steps: [{ stepId, kind: 'crud', entity: 'Room', title: 'Rooms', description: 'x' }] },
  });
  return {
    moduleName: 'sample',
    frontend: { frontend: 'web', pages: [{ pageId: 'settings', label: 'Settings', icon: 'settings', actors: ['keeper'], explain: { short: '', more: '' }, shows: [], does: [], contract: '' }] },
    access: {
      actors: [{ actorId: 'keeper', title: 'Keeper' }],
      grants: [{ grantId: 'keep', actorRef: 'keeper', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' } }],
    } as RegistersFromL4Input['access'],
    journeyIndex: { journeys: [{ journeyId: 'zeta' }, { journeyId: 'alpha' }] },
    journeys: { zeta: journey('zeta', 'keepZ') as never, alpha: journey('alpha', 'keepA') as never },
    ontologyIndex: { entities: [{ entityId: 'Room' }] },
    entities: { Room: entity as never },
  };
}

test('index order wins over the alphabetical order of the journey id', () => {
  assert.equal(registersFromL4(invented())[0]?.step, 'zeta.keepZ');
});

test('a missing file is an error that names the path, and a page without registers does not read the L4', async () => {
  const input = invented();
  assert.throws(
    () => registersFromL4({ ...input, journeys: { ...input.journeys, zeta: null } }),
    /L4_REGISTER_UNREADABLE: l4\/sample\/journeys\/zeta\.defs\.ts/u,
  );
  const plan = {
    schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, frontend: 'web', moduleName: 'sample', withoutScreen: [],
    pages: [{ pageId: 'home', registers: [] }, { pageId: 'settings', registers: [{ entity: 'Room' }] }],
  };
  let reads = 0;
  const port = {
    exists: (info: Ns5FileInfo) => info.shortName === FRONTEND_PLAN_FILE,
    readJson: async (info: Ns5FileInfo) => info.shortName === FRONTEND_PLAN_FILE ? plan : null,
    read: async () => { reads += 1; return ''; },
  };
  assert.equal(await readM4Register({ project: 1, module: 'sample' }, 'home', port), null);
  assert.equal(reads, 0);
  await assert.rejects(() => readM4Register({ project: 1, module: 'sample' }, 'settings', port), /L4_REGISTER_UNREADABLE: l4\/sample\/access\.defs\.ts/u);
});

/** One page, two registers: an object inside, a reference, `crud` with delete, and `crudDeactivate`. */
function cadastro(): RegistersFromL4Input {
  const grant = (grantId: string, entity: string) => ({
    grantId, actorRef: 'keeper', entityRefs: [entity], dataScope: { mode: 'organization' }, disclosure: { mode: 'fullRecord' },
  });
  const shelf = {
    entityId: 'Shelf', kind: 'entity', displayField: 'details.name',
    relationships: { bin: { mode: 'fk', direction: 'from', to: 'Bin', via: 'Shelf.details.bin' } },
    storage: { target: 'moduleDatabase', table: 'sample_shelf' },
    record: { fields: {
      id: { type: 'uuid', required: true, title: 'Id', derived: true },
      details: { type: 'object', required: true, title: 'Details', fields: {
        name: { type: 'string', title: 'Name', required: true },
        note: { type: 'object', title: 'Note', required: true, fields: {
          text: { type: 'string', title: 'Text', required: true },
        } },
        bin: { type: 'record', title: 'Bin', required: true, to: ['Bin'] },
      } },
    } },
  };
  const bin = {
    entityId: 'Bin', kind: 'entity', displayField: 'details.code', relationships: {},
    storage: { target: 'moduleDatabase', table: 'sample_bin' },
    record: { fields: {
      id: { type: 'uuid', required: true, title: 'Id', derived: true },
      details: { type: 'object', required: true, title: 'Details', fields: {
        code: { type: 'string', title: 'Code', required: true },
      } },
    } },
  };
  const keep = {
    journeyId: 'keep', group: 'settings',
    business: { actorRef: 'keeper', steps: [
      { stepId: 'shelves', kind: 'crud', entity: 'Shelf', title: 'Shelves', description: 'Keeps shelves.' },
      { stepId: 'bins', kind: 'crudDeactivate', entity: 'Bin', title: 'Bins', description: 'Keeps bins.' },
    ] },
  };
  const texts = (entity: string, title: string) => ({ entity, title, singular: entity, explain: `About ${entity}.`, confirm: `Remove ${entity}?` });
  return {
    moduleName: 'sample',
    frontend: { frontend: 'web', pages: [{
      pageId: 'settings', label: 'Settings', icon: 'settings', actors: ['keeper'],
      explain: { short: '', more: '' }, shows: [], does: [], contract: '',
      registers: [texts('Shelf', 'Shelves'), texts('Bin', 'Bins')],
    }] },
    access: { actors: [{ actorId: 'keeper', title: 'Keeper' }], grants: [grant('keepShelf', 'Shelf'), grant('keepBin', 'Bin')] } as RegistersFromL4Input['access'],
    journeyIndex: { journeys: [{ journeyId: 'keep' }] },
    journeys: { keep: keep as never },
    ontologyIndex: { entities: [{ entityId: 'Shelf' }, { entityId: 'Bin' }] },
    entities: { Shelf: shelf as never, Bin: bin as never },
  };
}

test('an invented L4 reaches the description, the defs and both screens', () => {
  const input = cadastro();
  const planned = registersFromL4(input);
  const shelf = planned.find(row => row.entity === 'Shelf');
  const bin = planned.find(row => row.entity === 'Bin');
  assert.equal(shelf?.kind, 'crud');
  assert.equal(bin?.kind, 'crudDeactivate');
  assert.deepEqual(shelf?.operations.map(row => row.name).sort(), ['create', 'delete', 'list', 'options', 'update']);
  assert.deepEqual(bin?.operations.map(row => row.name).sort(), ['create', 'deactivate', 'list', 'reactivate', 'update']);
  const note = shelf?.fields.find(field => field.key === 'note');
  assert.deepEqual(note?.fields?.map(field => field.key), ['text']);
  assert.equal(shelf?.fields.find(field => field.key === 'bin')?.refersTo?.entity, 'Bin');

  const description = readRegisterPage(planned, input.frontend, 'settings');
  assert.deepEqual(description.misfits, []);
  assert.deepEqual(description.registers.map(row => [row.entity, row.kind, row.title, row.step]), [
    ['Shelf', 'crud', 'Shelves', 'keep.shelves'],
    ['Bin', 'crudDeactivate', 'Bins', 'keep.bins'],
  ]);
  assert.equal(description.registers[0]?.fields.find(field => field.key === 'note')?.fields?.[0]?.title, 'Text');

  const defs = buildD2RegisterDefs({
    module: 'sample', pageId: 'settings', userLanguage: 'en', description,
    journeys: [input.journeys.keep] as unknown as D2RegisterInput['journeys'],
    grants: input.access!.grants as unknown as D2RegisterInput['grants'],
  });
  assert.deepEqual(defs.shared.rules, []);
  assert.deepEqual(defs.contract.routes.map(route => route.rules), defs.contract.routes.map(() => []));
  assert.ok(defs.contract.routes.some(route => route.route === 'sample.settings.deleteShelf' && route.writes === 'Shelf.delete'));
  assert.ok(defs.contract.routes.some(route => route.route === 'sample.settings.deactivateBin' && route.writes === 'Bin.deactivate'));
  assert.deepEqual(Object.keys(defs.page11.desktop.organisms), ['registerShelf', 'registerBin']);
  assert.deepEqual(Object.keys(defs.page11.mobile.organisms), ['registerShelf', 'registerBin']);

  const shared = registerSharedSource({ projectId: 1, moduleName: 'sample', pageId: 'settings', registers: description.registers });
  assert.match(shared, /"key": "note"/u);
  assert.match(shared, /"key": "text"/u);
  assert.match(shared, /sample\.settings\.deleteShelf/u);
  assert.match(shared, /sample\.settings\.deactivateBin/u);
  assert.doesNotMatch(shared, /sample\.settings\.deleteBin/u);

  for (const device of ['desktop', 'mobile'] as const) {
    const page = registerPageSource({
      projectId: 1, moduleName: 'sample', pageId: 'settings', device,
      registers: description.registers, userLanguage: 'en', title: description.label,
    });
    assert.match(page, new RegExp(`Sample${device === 'desktop' ? 'Desktop' : 'Mobile'}Page11SettingsPage`));
    assert.match(page, /Shelves/u);
    assert.match(page, /Bins/u);
    assert.match(page, /About Shelf/u);
  }
});
