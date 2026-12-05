/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_286_s1e.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { completeFormField, d2PageReadEntities, findUncoveredCreateFields } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';

// d2_286 s1e: a relation answered `form` reads its target as the needs of the page (`page.reads`) authorize it.
// An invented module (Ticket, Agent, Desk) stands for the cases: nothing here is read from a real module.
const entities = {
  Ticket: { record: { fields: {
    id: { type: 'string', required: true, derived: true },
    agentId: { type: 'record', required: true, to: ['Agent'], description: 'The agent that handles the ticket.' },
  } } },
  // The displayField is a path of the entity, here a nested one, as an L4 gives it.
  Agent: { displayField: 'details.identification.name', record: { fields: { details: { required: true, fields: { identification: { required: true, fields: { name: { type: 'string', required: true } } } } } } } },
  Desk: { record: { fields: { label: { type: 'string', required: true } } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;
const groups = [{ groupId: 'groupa', tags: ['groupa--ml-pick'] }];
const answer = { origin: 'form' as const, groupId: 'groupa', tag: 'groupa--ml-pick' };

const definition = (): D2Page11Definition => ({
  template: { category: 'c', experience: 'e' }, intent: 'i',
  sections: [{ id: 's', priority: 'primary', purpose: 'p', organisms: ['ticketForm'] }],
  organisms: { ticketForm: { kind: 'form', text: 't', intents: [{ id: 'createTicket', kind: 'submit' }] } },
  molecules: { ticketForm: [] },
});
const needs = (reads: string[] = []): D2Page11Needs => ({ organisms: {
  ticketForm: { reads, edits: [], selects: '', submits: [{ intentId: 'createTicket', write: 'Ticket.create' }] },
} });
const state = (reads: string[] = []) => ({ pageId: 'tickets', definitions: { desktop: definition(), mobile: definition() }, needs: { desktop: needs(reads), mobile: needs(reads) } });
const find = (reads: string[] = []) => findUncoveredCreateFields({ ...state(reads), entities, grants: [], ancestors: [], actors: ['clerk'] });

void test('d2_286 s1e (i): T in page.reads and the answer form: the form gains the field, T.id and T.<displayField>, in both devices', () => {
  const current = state(['Ticket.id']);
  const [field] = find(['Ticket.id']);
  assert.equal(field.path, 'Ticket.agentId');
  const done = completeFormField(current.definitions, current.needs, field, answer, groups, { readEntities: d2PageReadEntities([{ entity: 'Agent' }, { entity: 'Desk' }]), entities });
  for (const device of ['desktop', 'mobile'] as const) {
    const form = done.needs[device].organisms.ticketForm;
    assert.deepEqual(form.edits, ['Ticket.agentId']);
    assert.deepEqual(form.reads, ['Ticket.id', 'Ticket.agentId', 'Agent.id', 'Agent.details.identification.name']);
  }
  // Nothing is added twice when the form already reads them.
  const again = state(['Agent.id', 'Agent.details.identification.name']);
  const twice = completeFormField(again.definitions, again.needs, field, answer, groups, { readEntities: ['Agent'], entities });
  assert.deepEqual(twice.needs.desktop.organisms.ticketForm.reads, ['Agent.id', 'Agent.details.identification.name', 'Ticket.agentId']);
  // The inputs are not mutated.
  assert.deepEqual(current.needs.desktop.organisms.ticketForm.reads, ['Ticket.id']);
});

void test('d2_286 s1e (ii): T without a displayField in the L4 brings only T.id', () => {
  const current = state();
  const [field] = find();
  const plain = { ...entities, Agent: { record: (entities.Agent as unknown as { record: unknown }).record } } as unknown as Record<string, Ns5OntologyAnyEntity>;
  const done = completeFormField(current.definitions, current.needs, field, answer, groups, { readEntities: ['Agent'], entities: plain });
  assert.deepEqual(done.needs.mobile.organisms.ticketForm.reads, ['Ticket.agentId', 'Agent.id']);
});

void test('d2_286 s1e (iii): T outside page.reads stops the page with the cause, even if an organism of the draft reads T', () => {
  const current = state(['Agent.details.identification.name']);
  const [field] = find(['Agent.details.identification.name']);
  assert.throws(() => completeFormField(current.definitions, current.needs, field, answer, groups, { readEntities: d2PageReadEntities([{ entity: 'Desk' }, { notEntity: 1 }, null]), entities }),
    /D2_FIELD_ORIGIN_TARGET_NOT_READ: tickets\/Ticket\.agentId points to Agent/u);
});

void test('d2_286 s1e (iv): an answer other than form leaves the form as it is, whatever page.reads says', () => {
  const current = state();
  const [field] = find();
  const before = JSON.stringify([current.definitions, current.needs]);
  for (const origin of ['context', 'session', 'system'] as const) {
    const done = completeFormField(current.definitions, current.needs, field, { origin }, groups, { readEntities: [], entities });
    assert.equal(JSON.stringify([done.definitions, done.needs]), before);
  }
});
