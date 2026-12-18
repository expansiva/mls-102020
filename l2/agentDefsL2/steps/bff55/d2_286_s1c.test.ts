/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_286_s1c.test.ts" enhancement="_blank"/>

/**
 * d2_286 s1c (bff55): the origins the pages50 receipt recorded reach the model only through the unit input, and only
 * when there are some. A field the form edits is carried by some command of that form; one it does not edit is not.
 * An empty entity has no required create field, so the command minimum does not ask for either path.
 * Synthetic entities and fields; no module of the pool.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { bffUnitInputHash, buildD2BffPrompt, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const blank = { template: { category: 'list', experience: 'consultar' }, intent: 'consultar', sections: [{ id: 's', priority: 1, purpose: 'p', organisms: [] }], organisms: {} };
const context = {
  identity: { project: 102020, module: 'mod' }, inputHash: 'h', pageId: 'pageA', userLanguage: 'en',
  page11: { desktop: blank, mobile: blank }, page11Text: { desktop: '', mobile: '' },
  drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } }, draftText: { desktop: '{}', mobile: '{}' },
  need: { pageId: 'pageA', actors: [], reads: [], writes: [] }, menu: { tree: [], authorities: {} },
  entities: {}, grants: [], rules: {}, journeys: [], prompt: 'prompt', approved: null,
} as unknown as D2BffContext;

/** The hash and the human prompt of the context above, as the code before d2_286 produced them. */
const HASH_BEFORE = 'sha256:07c98cebace29e8a18589fa7d031f7895305a5945bea7426ce751d6d2200f979';

function humanOf(value: D2BffContext): Record<string, unknown> { return JSON.parse(buildD2BffPrompt(value).humanPrompt) as Record<string, unknown>; }

void test('d2_286 s1c: a receipt with a session origin puts fieldOrigins in the unit input and changes the hash', async () => {
  const withOrigin = { ...context, fieldOrigins: [{ pageField: 'Item.ownerId', origin: 'session' as const, reason: 'the signed-in actor owns it' }] };
  const body = humanOf(withOrigin);
  assert.deepEqual(body.fieldOrigins, [{ pageField: 'Item.ownerId', origin: 'session', reason: 'the signed-in actor owns it' }]);
  assert.notEqual(await bffUnitInputHash(withOrigin), await bffUnitInputHash(context));
});

void test('d2_286 s1c: without origins the unit input, its hash and the prompt are what they were (no key, not even an empty one)', async () => {
  assert.equal(await bffUnitInputHash(context), HASH_BEFORE);
  for (const same of [context, { ...context, fieldOrigins: [] }, { ...context, fieldOrigins: undefined }] as D2BffContext[]) {
    assert.equal(await bffUnitInputHash(same), HASH_BEFORE);
    assert.equal(buildD2BffPrompt(same).humanPrompt, buildD2BffPrompt(context).humanPrompt);
    assert.ok(!('fieldOrigins' in humanOf(same)));
    assert.ok(!buildD2BffPrompt(same).humanPrompt.includes('fieldOrigins'));
  }
});

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const leaf = (path: string): D2BffLeaf => ({ name: path.split('.').pop() ?? path, type: 'string', origin: { kind: 'field', paths: [path] } });
const design = (input: string[]): D2BffDesign => ({
  types: [],
  endpoints: [
    { id: 'list', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
    { id: 'createItem', kind: 'cmd', when: 'newItem', writes: 'Item.create', input: input.map(leaf), output: [], rules: [], jsdoc },
  ],
  bindings: { organisms: [], commands: [{ endpoint: 'createItem', refreshes: ['list'] }], selections: [], journeys: [], updates: [] },
});
const pageOf = (): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: { newItem: { kind: 'form', text: 'newItem', intents: [{ id: 'newItem', kind: 'submit' }] } }, molecules: {} });
const needsOf = (edits: string[]): D2Page11Needs => ({ organisms: { newItem: { reads: [], edits, selects: '', submits: [{ intentId: 'newItem', write: 'Item.create' }] } } });
const checkContext = (edits: string[]): D2BffCheckContext => ({
  menu: { tree: [], authorities: {} }, entities: { Item: {} as Ns5OntologyAnyEntity }, grants: [], rules: {},
  page11: { desktop: pageOf(), mobile: pageOf() }, drafts: { desktop: needsOf(edits), mobile: needsOf(edits) },
  need: { pageId: 'p', actors: [], reads: [], writes: [{ entity: 'Item', operation: 'create' }] },
});
const gateIssues = (edits: string[], input: string[], code: string): string[] => checkD2Bff(design(input), checkContext(edits)).filter(item => item.code === code).map(item => item.message);

void test('d2_286 s1c: a field the form took in (origin form) is asked of the form; one it did not (session, context, system) is not', () => {
  const command = gateIssues(['Item.name', 'Item.parentId'], ['Item.name'], 'D2_BFF_COMMAND_INPUT');
  const form = gateIssues(['Item.name', 'Item.parentId'], ['Item.name'], 'D2_BFF_FORM_FIELD_UNSENT');
  assert.deepEqual(command, []);
  assert.ok(form.length >= 1);
  for (const line of form) {
    assert.match(line, /Item\.parentId/u);
    assert.doesNotMatch(line, /Item\.name/u);
  }
  assert.deepEqual(gateIssues(['Item.name', 'Item.parentId'], ['Item.name', 'Item.parentId'], 'D2_BFF_COMMAND_INPUT'), []);
  assert.deepEqual(gateIssues(['Item.name', 'Item.parentId'], ['Item.name', 'Item.parentId'], 'D2_BFF_FORM_FIELD_UNSENT'), []);
  // The form of an origin that is not `form` does not carry the field: the gate has nothing new to ask.
  assert.deepEqual(gateIssues(['Item.name'], ['Item.name'], 'D2_BFF_COMMAND_INPUT'), []);
  assert.deepEqual(gateIssues(['Item.name'], ['Item.name'], 'D2_BFF_FORM_FIELD_UNSENT'), []);
});
