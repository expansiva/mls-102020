/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_291_s1.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2Page11Definition, D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { completeFormField, findUncoveredCreateFields, type D2FieldOriginAnswer } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';

// d2_291 s1: the form field the 286 completes is named by its path in the molecule role, and the derived shared has a
// state that feeds the form with it. The case is a recorded page (fixtures/d2_291): nothing here names it.
type Devices<T> = Record<D2Page11Device, T>;
interface Fixture {
  pageId: string; actors: string[]; ancestors: Array<{ kind: string; context: string }>; pageReads: string[]; grants: unknown[];
  entities: Record<string, Ns5OntologyAnyEntity>;
  fieldOrigins: Array<{ pageField: string; origin: 'form' } & D2FieldOriginAnswer>;
  groups: Array<{ groupId: string; tags: string[] }>;
  recorded: { page11: Devices<D2Page11Definition>; needs: Devices<D2Page11Needs>; sharedStates: Record<string, { organisms: string[] }>; access: { actors: string[]; grants: string[] } };
  design: D2BffDesign;
}
const DEVICES: readonly D2Page11Device[] = ['desktop', 'mobile'];
const fixture = JSON.parse(readFileSync(new URL('./fixtures/d2_291/job_positions.json', import.meta.url), 'utf8')) as Fixture;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The display read of a relation target, as the L4 gives it. */
const displayOf = (entityId: string): string[] => {
  const display = (fixture.entities[entityId] as { displayField?: string }).displayField;
  return display ? [`${entityId}.${display}`] : [];
};
const relationTargets = (path: string): string[] => {
  const [entityId, key] = path.split('.');
  return ((fixture.entities[entityId] as { record: { fields: Record<string, { to?: string[] }> } }).record.fields[key]?.to ?? []);
};

/** The draft before the completion: the recorded page without what the recorded fieldOrigins added. */
function draftBefore(): { definitions: Devices<D2Page11Definition>; needs: Devices<D2Page11Needs> } {
  const definitions = clone(fixture.recorded.page11);
  const needs = clone(fixture.recorded.needs);
  for (const origin of fixture.fieldOrigins) {
    const added = [origin.pageField, ...relationTargets(origin.pageField).filter(item => fixture.pageReads.includes(item)).slice(0, 1).flatMap(target => [`${target}.id`, ...displayOf(target)])];
    for (const device of DEVICES) {
      for (const [organismId, organism] of Object.entries(needs[device].organisms)) {
        if (!organism.edits.includes(origin.pageField)) continue;
        organism.edits = organism.edits.filter(item => item !== origin.pageField);
        organism.reads = organism.reads.filter(item => !added.includes(item));
        const roles = definitions[device].molecules[organismId];
        assert.equal(roles.at(-1)?.preferred, origin.tag);
        definitions[device].molecules[organismId] = roles.slice(0, -1);
      }
    }
  }
  return { definitions, needs };
}

const page = { readEntities: fixture.pageReads, entities: fixture.entities };

function completed() {
  const before = draftBefore();
  const fields = findUncoveredCreateFields({ pageId: fixture.pageId, ...before, entities: fixture.entities, grants: fixture.grants, ancestors: fixture.ancestors, actors: fixture.actors });
  let { definitions, needs } = before;
  for (const field of fields) {
    const answer = fixture.fieldOrigins.find(item => item.pageField === field.path);
    assert.ok(answer, `no recorded answer for ${field.path}`);
    ({ definitions, needs } = completeFormField(definitions, needs, field, answer, fixture.groups, page));
  }
  return { fields, definitions, needs };
}

void test('d2_291 s1 (i): the recorded form field is found again and its molecule role is the field path, not its description', () => {
  const { fields, definitions, needs } = completed();
  assert.deepEqual(fields.map(item => item.path), fixture.fieldOrigins.map(item => item.pageField));
  assert.equal(fields.length, 1);
  const [field] = fields;
  for (const device of DEVICES) {
    const roles = definitions[device].molecules[field.organismId];
    assert.deepEqual(roles.at(-1), { role: field.path, preferred: fixture.fieldOrigins[0].tag });
    assert.notEqual(roles.at(-1)?.role, field.description);
    // the needs come back exactly as recorded, and the page differs from the recorded one only in that role
    assert.deepEqual(needs[device], fixture.recorded.needs[device]);
    const expected = clone(fixture.recorded.page11[device]);
    expected.molecules[field.organismId].at(-1)!.role = field.path;
    assert.deepEqual(definitions[device], expected);
  }
});

void test('d2_291 s1 (ii): each completed form field has a state of the derived shared that feeds the form organism', () => {
  const { fields, definitions, needs } = completed();
  const shared = deriveD2Shared({
    pageId: fixture.pageId, page11: definitions, drafts: needs, design: fixture.design, access: fixture.recorded.access, entities: fixture.entities, siblings: [],
    need: {} as D2SharedDeriveInput['need'], menu: {} as D2SharedDeriveInput['menu'],
  });
  // d2_320: the id chosen inside the form is the draft, so `selected<T>` and its URL param are not derived.
  // The list state that feeds the form, and every other recorded state, stay.
  const formFields = fields.filter(item => fixture.fieldOrigins.some(origin => origin.pageField === item.path && origin.origin === 'form'));
  const expected = clone(fixture.recorded.sharedStates);
  for (const field of formFields) {
    assert.ok(field.relationTargets.length, `${field.path} is not a relation: the derived shared has no state for it`);
    for (const target of field.relationTargets) delete expected[`selected${target}`];
  }
  assert.deepEqual(shared.states, expected);
  for (const field of formFields) {
    for (const target of field.relationTargets) {
      const stateId = `selected${target}`;
      const param = `${target[0].toLowerCase()}${target.slice(1)}Id`;
      assert.equal(shared.states[stateId], undefined, stateId);
      assert.equal(shared.entry.params[param], undefined, param);
    }
    const feeding = Object.entries(shared.states).filter(([, state]) => state.organisms.includes(field.organismId));
    assert.ok(feeding.length, `${field.path}: no derived state feeds ${field.organismId}`);
  }
  for (const [stateId, state] of Object.entries(expected)) {
    if (!stateId.startsWith('selected') || !state.source.startsWith('entry.params.')) continue;
    const param = state.source.slice('entry.params.'.length);
    assert.ok(shared.entry.params[param], param);
  }
});
