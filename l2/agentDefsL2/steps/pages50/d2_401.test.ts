/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_401.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2SelectedPage } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { organismSources } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { ORGANISM_PLAN_FIELDS_HOW, type OrganismPlanField } from '/_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.js';

const entity = {
  record: {
    fields: {
      when: { type: 'date', title: 'When', maxLength: 0 },
      choice: {
        type: 'enum', title: 'Choice', maxLength: 0,
        values: [{ value: 'a', title: 'One' }, { value: 'b', title: 'Two' }],
      },
      amount: { type: 'money', title: 'Amount', maxLength: 12 },
      place: {
        type: 'object', title: 'Place', maxLength: 0,
        fields: {
          line: { type: 'string', title: 'Line', maxLength: 40 },
          city: { type: 'string', title: 'City', maxLength: 0, required: true },
        },
      },
    },
  },
} as unknown as Ns5OntologyAnyEntity;

const entities = { Item: entity };

function page(plan: boolean): D2SelectedPage {
  const organisms = [{ kind: 'form', text: 'keep' }, { kind: 'list', text: 'open' }, { kind: 'actions', text: 'loose' }];
  if (!plan) return { organisms } as D2SelectedPage;
  return {
    organisms,
    plan: {
      pageId: 'item', label: '', icon: '', actors: [], explain: { short: '', more: '' }, contract: '',
      shows: [{ entity: 'Item', fields: ['Item.when', 'Item.choice', 'Item.amount', 'Item.place', 'Item.gone'] }, { entity: 'Other', fields: ['Other.name'] }],
      does: [
        { actionId: 'save', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [
          { field: 'Item.when', required: true },
          { field: 'Item.choice', required: true },
          { field: 'Item.amount', required: false },
          { field: 'Item.place', required: true },
          { field: 'Item.gone', required: true },
          { field: 'Item.when', required: false },
        ] },
        { actionId: 'open', kind: 'see', steps: ['j.s'], from: ['Item.read'], informs: [{ field: null, what: 'A period', required: false }] },
        { actionId: 'note', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [] },
      ],
    },
    blockActions: [['save'], ['open'], ['note']],
  } as D2SelectedPage;
}

void test('the group question shows the fields of a planned block and leaves a block without a plan unchanged', () => {
  const lines: string[] = [];
  const info = console.info;
  console.info = (message?: unknown) => { lines.push(String(message)); };
  let planned: ReturnType<typeof organismSources>;
  try { planned = organismSources(page(true), entities); }
  finally { console.info = info; }

  const form = planned[0] as typeof planned[0] & { asks: OrganismPlanField[]; how: string };
  assert.equal('shows' in form, false);
  assert.equal('finds' in form, false);
  assert.equal(form.how, ORGANISM_PLAN_FIELDS_HOW);
  assert.deepEqual(form.asks.map(field => field.path), ['Item.when', 'Item.choice', 'Item.amount', 'Item.place', 'Item.gone']);
  assert.equal(form.asks[0].required, true);
  assert.deepEqual(form.asks[1].values, ['One', 'Two']);
  assert.equal(form.asks[1].type, 'enum');
  assert.equal(form.asks[0].type, 'date');
  assert.equal(form.asks[2].type, 'money');
  assert.equal(form.asks[2].maxLength, 12);
  assert.equal(form.asks[2].required, false);
  assert.deepEqual(form.asks[3].parts?.map(part => ({ path: part.path, title: part.title, maxLength: part.maxLength, required: part.required })), [
    { path: 'Item.place.line', title: 'Line', maxLength: 40, required: undefined },
    { path: 'Item.place.city', title: 'City', maxLength: undefined, required: true },
  ]);
  assert.deepEqual(form.asks[4], { path: 'Item.gone' });
  assert.deepEqual(lines, ['pages50: ontology has no field Item.gone', 'pages50: ontology has no field Item.gone']);

  const list = planned[1] as typeof planned[1] & { shows: Array<{ entity: string; fields: OrganismPlanField[] }>; finds: Array<{ what?: string; path?: string }> };
  assert.deepEqual(list.shows.map(row => row.entity), ['Item']);
  assert.equal('required' in list.shows[0].fields[0], false);
  assert.deepEqual(list.finds, [{ what: 'A period' }]);
  assert.equal('shows' in planned[2] && 'finds' in planned[2] && 'asks' in planned[2], false);
  assert.deepEqual(organismSources(page(false), entities), [
    { id: 'organism1', kind: 'form', text: 'keep' },
    { id: 'organism2', kind: 'list', text: 'open' },
    { id: 'organism3', kind: 'actions', text: 'loose' },
  ]);
});

const platformEntity = {
  record: {
    fields: {
      details: {
        type: 'object',
        fields: {
          person: {
            type: 'object',
            fields: {
              privacyConsent: { type: 'object', of: 'PrivacyConsent', title: 'Consent' },
            },
          },
          base: {
            type: 'object',
            owner: 'platform',
            fields: {
              addresses: { type: 'object', of: 'Address', collection: true, required: true },
              contacts: { type: 'object', of: 'ContactSummary', collection: true, required: true, filledBy: 'platform' },
            },
          },
        },
      },
    },
  },
} as unknown as Ns5OntologyAnyEntity;

void test('a platform object shows its parts, a list keeps collection, and a platform-filled field stays closed', () => {
  const selected = {
    organisms: [{ kind: 'form', text: 'keep' }],
    plan: {
      pageId: 'item', label: '', icon: '', actors: [], explain: { short: '', more: '' }, contract: '',
      shows: [],
      does: [{
        actionId: 'save', kind: 'do', steps: ['j.s'], from: ['Item.update'], informs: [
          { field: 'Item.details.person.privacyConsent', required: true },
          { field: 'Item.details.base.addresses', required: true },
          { field: 'Item.details.base.contacts', required: true },
        ],
      }],
    },
    blockActions: [['save']],
  } as D2SelectedPage;
  const form = organismSources(selected, { Item: platformEntity })[0] as { asks: OrganismPlanField[] };
  const consent = form.asks[0];
  const when = consent.parts?.find(part => part.path.endsWith('.consentedAt'));
  assert.equal(when?.type, 'timestamp');
  assert.equal(when?.required, true);
  assert.equal(consent.parts?.some(part => 'description' in part), false);
  const addresses = form.asks[1];
  assert.equal(addresses.collection, true);
  assert.ok(addresses.parts?.some(part => part.path.endsWith('.line1') && part.required === true));
  assert.ok(addresses.parts?.some(part => part.path.endsWith('.geolocation') && part.parts?.some(child => child.path.endsWith('.lat'))));
  const contacts = form.asks[2];
  assert.equal(contacts.collection, true);
  assert.equal(contacts.parts, undefined);
});
