/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_398_s2.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { PlanAction, PlanPage } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffEndpoint, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';

const entities = {
  Client: {
    capabilities: { 'link.contact': 'adds a channel' },
    record: { fields: {
      id: { type: 'string' }, version: { type: 'number' },
      details: { fields: { base: { fields: { contacts: { type: 'object', of: 'ContactSummary', collection: true, filledBy: 'platform' } } } } },
    } },
  },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const contacts = 'Client.details.base.contacts';
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const noBindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };
const leaf = (name: string, path: string, type = 'string', optional = false): D2BffLeaf => ({ name, type, ...(optional ? { optional: true } : {}), origin: { kind: 'field', paths: [path] } });
const id = leaf('id', 'Client.id');

const act = (actionId: string, ...from: string[]): PlanAction => ({ actionId, kind: 'do', steps: [], from, informs: [] });
const plan: Pick<PlanPage, 'does'> = { does: [
  act('addChannel', 'Client.link.contact'),
  act('closeChannel', 'Client.unlink'),
  act('register', 'Client.register.createOrAttach'),
] };

function normalized(writes: string, input: D2BffLeaf[], planned: boolean): D2BffEndpoint {
  const command: D2BffEndpoint = { id: 'save', kind: 'cmd', when: 'save', writes, input, output: [], rules: [], jsdoc };
  return normalizeD2BffDesign({ types: [], endpoints: [command], bindings: noBindings }, entities, '', planned ? { plan } : {}).endpoints[0];
}
const contactsOf = (endpoint: D2BffEndpoint): D2BffLeaf | undefined => endpoint.input.find(item => item.name === 'contacts');

void test('d2_398: an act that links a contact keeps the required or optional of the answer', () => {
  for (const writes of ['Client.update', 'Client.update+addChannel']) {
    const required = normalized(writes, [id, leaf('phone', contacts)], true);
    assert.deepEqual(contactsOf(required), { name: 'contacts', type: 'ContactChannelInput[]', origin: { kind: 'field', paths: [contacts] } });
    assert.match(required.jsdoc.input, / contacts: the Client's contact channels/u);
    const optional = normalized(writes, [id, leaf('phone', contacts, 'string', true)], true);
    assert.equal(contactsOf(optional)?.optional, true);
    assert.match(optional.jsdoc.input, /contacts \(optional\):/u);
  }
  // The answer did not use that origin: the input stays as it came.
  assert.deepEqual(normalized('Client.update', [id], true).input.map(item => item.name), ['id']);
});

void test('d2_398: an act that does not link a contact keeps the text leaf, with no origin and no contacts', () => {
  const closed = normalized('Client.update+closeChannel', [id, leaf('phoneToClose', contacts)], true);
  assert.deepEqual(closed.input.find(item => item.name === 'phoneToClose'), { name: 'phoneToClose', type: 'string' });
  assert.equal(contactsOf(closed), undefined);
  assert.equal(closed.jsdoc.input, 'i');
  // The create gains none either, with or without a leaf of that origin.
  assert.equal(contactsOf(normalized('Client.create', [], true)), undefined);
  assert.equal(contactsOf(normalized('Client.create', [leaf('phone', contacts)], true)), undefined);
});

void test('d2_398: a page without plan gains the optional contacts as before', () => {
  for (const writes of ['Client.create', 'Client.update']) {
    const endpoint = normalized(writes, [id], false);
    assert.deepEqual(contactsOf(endpoint), { name: 'contacts', type: 'ContactChannelInput[]', optional: true, origin: { kind: 'field', paths: [contacts] } });
    assert.match(endpoint.jsdoc.input, /contacts \(optional\):/u);
  }
});

function removal(updates: D2BffDesign['bindings']['updates'], declared: string[] = []): string[] {
  const query = (queryId: string, paged = false): D2BffEndpoint => ({
    id: queryId, kind: 'qry', when: 'interaction', input: paged ? [{ name: 'page', type: 'number' }] : [], output: [], rules: [], jsdoc,
  });
  const command: D2BffEndpoint = { id: 'drop', kind: 'cmd', when: 'drop', writes: 'Client.update', input: [], output: [], rules: [], jsdoc };
  const empty = { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} };
  const input: D2SharedDeriveInput = {
    pageId: 'p', page11: { desktop: empty, mobile: empty }, drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
    need: { pageId: 'p', actors: [], reads: [], writes: [] }, menu: { tree: [], authorities: {} },
    design: { types: [], endpoints: [query('load', true), query('search'), query('paged', true), command], bindings: { ...noBindings, commands: [{ endpoint: 'drop', refreshes: declared }], updates } },
    access: { actors: [], grants: [] }, entities: {}, siblings: [],
  };
  return deriveD2Shared(input).requests.drop.refreshes ?? [];
}

void test('d2_398: a remove from a state reloads the unpaged query that replaces it, else its source', () => {
  const remove = { endpoint: 'drop', state: 'load.rows', mode: 'remove' as const };
  assert.deepEqual(removal([{ endpoint: 'search', state: 'load.rows', mode: 'replace' }, remove]), ['search']);
  assert.deepEqual(removal([{ endpoint: 'paged', state: 'load.rows', mode: 'replace' }, remove]), ['load']);
  assert.deepEqual(removal([remove]), ['load']);
  assert.deepEqual(removal([{ endpoint: 'search', state: 'load.rows', mode: 'replace' }, remove], ['search']), ['search']);
  assert.deepEqual(removal([{ endpoint: 'drop', state: 'load.rows', mode: 'upsert' }]), []);
});
