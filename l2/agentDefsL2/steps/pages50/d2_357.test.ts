/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_357.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { l4AddedFieldLines, parseL4AddedFields, readL4AddedFields, type L4AddedField } from '/_102020_/l2/agentDefsL2/helpers/l4AddedFields.js';
import { d2RegenerationReason, pageUnitInputHash, type D2ApprovedPage11, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

const KEEP = 'the generator or the page inputs changed; keep the approved page11 unless a gate refuses it';

function entity(fields: Record<string, unknown>): Ns5OntologyAnyEntity {
  return { record: { fields } } as unknown as Ns5OntologyAnyEntity;
}

const note = { type: 'integer', title: 'Note', derived: false };
const stamp = { type: 'string', filledBy: 'system', title: 'Stamp' };
const total = { type: 'integer', derived: true, title: 'Total' };

function added(fieldId: string, title: string, derived = false, name = 'Item'): L4AddedField {
  return { entity: name, fieldId, title, derived };
}

function page(): D2PagesContext['page'] {
  return {
    pageId: 'register', label: 'register', actors: ['clerk'], authorityRefs: [], ancestors: [], journeyRefs: [],
    organisms: [{ kind: 'form', text: 'Keep the record.' }], reads: [{ entity: 'Item' }], writes: [],
    endpoints: [], usecases: [], destinations: [], status: 'toCreate',
  };
}

function context(fields: Record<string, unknown>, grants: unknown[], items?: L4AddedField[], entityId = 'Item'): D2PagesContext {
  return {
    identity: { project: 102047, module: 'sample' },
    snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: {
      menu: { userLanguage: 'en', tree: [] },
      needs: { pages: [] },
      entities: { [entityId]: entity(fields) },
      access: { grants },
      journeys: {},
    } as unknown as D2PagesContext['artifacts'],
    page: { ...page(), actors: ['clerk'] },
    groups: [], selectedGroups: {},
    template: { categories: [], catalog: '', templatePaths: new Set<string>() },
    ...(items ? { l4AddedFields: items } : {}),
  } as D2PagesContext;
}

function approved(edits: string[], reads: string[]): D2ApprovedPage11 {
  const organisms = {
    formItem: { kind: 'form', text: 'Keep the record.', intents: [] },
    detailItem: { kind: 'detail', text: 'Show the record.', intents: [] },
  };
  const needs = {
    organisms: {
      formItem: { reads: [], edits, selects: '', submits: [] },
      detailItem: { reads, edits: [], selects: '', submits: [] },
    },
  };
  const definition = {
    template: { category: 'bespoke', experience: 'none' }, intent: 'Keep the record.',
    sections: [{ id: 'main', priority: 'main' as const, purpose: 'Keep it.', organisms: ['formItem', 'detailItem'] }],
    organisms, molecules: {},
  };
  return { definitions: { desktop: definition, mobile: structuredClone(definition) }, needs: { desktop: needs, mobile: structuredClone(needs) } };
}

const full = [{ actorRef: 'clerk', entityRefs: ['Item'], disclosure: { mode: 'fullRecord' } }];
const hidden = [{ actorRef: 'clerk', entityRefs: ['Item'], disclosure: { mode: 'fieldsOnly', allowedFields: ['Item.label'] } }];

void test('an optional field added to an edited record is named for the form and for the detail', () => {
  const data = context({ note, label: { type: 'string' } }, full, [added('note', 'Note')]);
  const reason = d2RegenerationReason(data, approved(['Item.label'], ['Item.label']));
  assert.ok(reason.includes('L4 added Item.note ("Note") to the Item record that this form edits; include it in its edits'), reason.join(' | '));
  assert.ok(reason.includes('L4 added Item.note ("Note") to the Item record that this organism shows; include it in its reads'));
  assert.equal(reason.includes(KEEP), false);
  assert.equal(reason.some(line => /molecule|position|label|layout/i.test(line) && line.startsWith('L4 added')), false);
});

void test('a field the approved form and detail already include adds no line', () => {
  const data = context({ note }, full, [added('note', 'Note')]);
  const reason = d2RegenerationReason(data, approved(['Item.note'], ['Item.note']));
  assert.equal(reason.some(line => line.startsWith('L4 added')), false);
});

void test('a new derived field is named only for the organism that shows the record', () => {
  const data = context({ total }, full, [added('total', 'Total', true)]);
  const reason = d2RegenerationReason(data, approved(['Item.label'], ['Item.label']));
  assert.equal(reason.some(line => line.includes('its edits')), false);
  assert.ok(reason.includes('L4 added Item.total ("Total") to the Item record that this organism shows; include it in its reads'));
});

void test('a field of a record the page does not touch adds nothing', () => {
  const data = context({ note }, full, [added('note', 'Note', false, 'Other')]);
  const lines = l4AddedFieldLines(data, approved(['Item.label'], ['Item.label']));
  assert.deepEqual(lines, []);
});

void test('a missing diff changes nothing and an unreadable diff names the file', () => {
  const kept = approved(['Item.label'], ['Item.label']);
  const plain = d2RegenerationReason(context({ note }, full), kept);
  const empty = d2RegenerationReason(context({ note }, full, []), kept);
  assert.deepEqual(plain, empty);
  assert.equal(plain.some(line => line.startsWith('L4 added')), false);
  assert.throws(() => parseL4AddedFields('{', 'sample'), /l4\/sample\/pool\/l2\/web\/l4diff.json/);
  assert.deepEqual(parseL4AddedFields(JSON.stringify({ items: [] }), 'sample'), []);
  const hiddenReason = d2RegenerationReason(context({ note, label: { type: 'string' } }, hidden, [added('note', 'Note')]), kept);
  assert.equal(hiddenReason.some(line => line.startsWith('L4 added')), false);
  const systemReason = d2RegenerationReason(context({ stamp }, full, [added('stamp', 'Stamp')]), approved(['Item.label'], ['Item.label']));
  assert.equal(systemReason.some(line => line.includes('its edits')), false);
});

void test('the page hash is the same with and without the diff', async () => {
  const plain = context({ note }, full);
  const withDiff = context({ note }, full, [added('note', 'Note')]);
  assert.equal(await pageUnitInputHash(plain), await pageUnitInputHash(withDiff));
});

void test('a text field copied from another module is named the same way', () => {
  // Copied from mls-102020 helpers/fixtures/controleEstoque/ontology/Produto.json, field `name` (type string).
  const name = {
    type: 'string', required: true, indexed: true, maxLength: 0,
    description: 'Nome usado pelo estoquista para localizar e reconhecer o produto controlado.',
    title: 'Nome do produto', min: 0, max: 0,
  };
  const data = context({ name }, [{ actorRef: 'clerk', entityRefs: ['Produto'], disclosure: { mode: 'fullRecord' } }], [added('name', name.title, false, 'Produto')], 'Produto');
  const kept = approved(['Produto.status'], ['Produto.status']);
  kept.needs.desktop.organisms.formItem.edits = ['Produto.status'];
  const reason = d2RegenerationReason(data, kept);
  assert.ok(reason.includes('L4 added Produto.name ("Nome do produto") to the Produto record that this form edits; include it in its edits'));
  assert.ok(reason.includes('L4 added Produto.name ("Nome do produto") to the Produto record that this organism shows; include it in its reads'));
});

void test('readL4AddedFields reads the diff of the project it is given', async () => {
  const previousFiles = mls.stor.files;
  const previousKey = mls.stor.getKeyToFile;
  const seen: number[] = [];
  const project = 102099;
  mls.stor.getKeyToFile = info => {
    seen.push(info.project);
    return `${info.project}|${info.level}|${info.folder}|${info.shortName}${info.extension}`;
  };
  const payload = JSON.stringify({
    items: [{ kind: 'field', op: 'added', entity: 'Item', after: { fieldId: 'note', title: 'Note', derived: false } }],
  });
  const key = `${project}|4|sample/pool/l2/web|l4diff.json`;
  try {
    mls.stor.files = {} as typeof mls.stor.files;
    assert.deepEqual(await readL4AddedFields(project, 'sample'), []);
    mls.stor.files = {
      [key]: { status: 'active', getContent: async () => payload },
    } as unknown as typeof mls.stor.files;
    assert.deepEqual(await readL4AddedFields(project, 'sample'), [{ entity: 'Item', fieldId: 'note', title: 'Note', derived: false }]);
    assert.deepEqual(seen, [project, project]);
  } finally {
    mls.stor.files = previousFiles;
    mls.stor.getKeyToFile = previousKey;
  }
});

void test('the fleet diff parses the added field and nothing else', () => {
  const raw = readFileSync(new URL('../../helpers/fixtures/l4diff/addedField.json', import.meta.url), 'utf8');
  assert.deepEqual(parseL4AddedFields(raw, 'sample'), [{
    entity: 'PlanoManutencao', fieldId: 'details.kmProximaPreventiva', title: 'Km da próxima preventiva', derived: false,
  }]);
});
