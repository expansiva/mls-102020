/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_415.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2SelectedPage } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { d2BffL4Slice } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { organismSources } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { buildL4Module, renderL4Slice } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import type { OrganismPlanField } from '/_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.js';

const limited = {
  qty: { type: 'number', title: 'Qty', min: 0, max: 9 },
  name: { type: 'string', title: 'Name', maxLength: 12 },
  note: { type: 'string', title: 'Note' },
};
const entity = { entityId: 'Item', title: 'Item', description: 'a record', record: { fields: limited } };

void test('d2_415 s4: min 0, max and maxLength reach the three slices; a field without a limit is unchanged', () => {
  const slice = d2BffL4Slice(
    { Item: entity } as unknown as Record<string, Ns5OntologyAnyEntity>,
    {},
    { pageId: 'item', actors: [], reads: [{ entity: 'Item', derived: [], from: [] }], writes: [] } as never,
    [],
  );
  const fields = (slice.entities.Item as { fields: Array<Record<string, unknown>> }).fields;
  const byPath = Object.fromEntries(fields.map(field => [field.path, field]));
  assert.equal(byPath['Item.qty'].min, 0);
  assert.equal(byPath['Item.qty'].max, 9);
  assert.equal(Object.hasOwn(byPath['Item.qty'], 'maxLength'), false);
  assert.equal(byPath['Item.name'].maxLength, 12);
  assert.equal(Object.hasOwn(byPath['Item.name'], 'min'), false);
  assert.deepEqual(byPath['Item.note'], { path: 'Item.note', type: 'string', title: 'Note' });

  const page = {
    organisms: [{ kind: 'form', text: 'keep' }],
    plan: {
      pageId: 'item', label: '', icon: '', actors: [], explain: { short: '', more: '' }, contract: '',
      shows: [],
      does: [{ actionId: 'save', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [
        { field: 'Item.qty', required: true },
        { field: 'Item.name', required: true },
        { field: 'Item.note', required: false },
      ] }],
    },
    blockActions: [['save']],
  } as unknown as D2SelectedPage;
  const form = organismSources(page, { Item: entity as unknown as Ns5OntologyAnyEntity })[0] as { asks: OrganismPlanField[] };
  assert.equal(form.asks[0].min, 0);
  assert.equal(form.asks[0].max, 9);
  assert.equal(form.asks[1].maxLength, 12);
  assert.equal(form.asks[1].min, undefined);
  assert.deepEqual(form.asks[2], { path: 'Item.note', title: 'Note', type: 'string', required: false });

  const text = (fields: Record<string, unknown>) => renderL4Slice({
    ...buildL4Module(null, [{ ...entity, record: { fields } }], null, [], null),
    journeys: [], actors: [], wide: false,
  });
  const marked = text(limited);
  assert.match(marked, /`qty` \(number, min 0, max 9\) — Qty/);
  assert.match(marked, /`name` \(string, max length 12\) — Name/);
  assert.match(marked, /`note` \(string\) — Note/);
  const plain = text({ qty: { type: 'number', title: 'Qty' }, name: { type: 'string', title: 'Name' }, note: { type: 'string', title: 'Note' } });
  assert.equal(plain.includes('min '), false);
  assert.equal(plain.includes('max'), false);
  assert.equal(marked.replace(', min 0, max 9', '').replace(', max length 12', ''), plain);
});
