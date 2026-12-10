/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_347_s1.test.ts" enhancement="_blank"/>

/**
 * d2_347 s1: the bff55 unit input names the L4 leaves the page actors cannot see.
 * A derived leaf carries its description as the calculation. A stored leaf does not. An empty list adds no key.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { D2_BFF_UNSEEN_NOTE, d2BffL4Slice, type D2Grant, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { bffSchemaFor, bffUnitInputHash, buildD2BffPrompt, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const blank = { template: { category: 'list', experience: 'consultar' }, intent: 'consultar', sections: [{ id: 's', priority: 1, purpose: 'p', organisms: [] }], organisms: {} };
const ruleText = 'The figure is the last reading plus the interval.';
const entity = {
  title: 'Item', description: '', displayField: 'id',
  record: { fields: {
    id: { type: 'uuid', derived: true, description: 'stable id' },
    version: { type: 'integer', derived: true },
    details: { type: 'object', fields: { base: { type: 'object', fields: { name: { type: 'string', description: 'platform name' } } } } },
    shown: { type: 'integer', derived: true, description: 'The reading the role may see.' },
    general: { type: 'object', open: true, description: 'Open organization group with no declared field.' },
    hidden: { type: 'integer', derived: true, description: 'The figure the role may not see.' },
    stored: { type: 'string', description: 'A stored value the role may not see.' },
  } },
} as unknown as Ns5OntologyAnyEntity;

const need = (actors: string[]): D2NeedPage => ({ pageId: 'pageA', actors, reads: [{ entity: 'Item', derived: [], from: [] }], writes: [] });
const grant = (mode: string, allowed: string[]): D2Grant => ({
  grantId: 'g', actorRef: 'roleA', entityRefs: ['Item'], disclosure: { mode, ...(allowed.length ? { allowedFields: allowed } : {}) },
});

function contextOf(actors: string[], grants: D2Grant[], approved: D2BffContext['approved'] = null): D2BffContext {
  return {
    identity: { project: 102020, module: 'mod' }, inputHash: 'h', pageId: 'pageA', userLanguage: 'en',
    page11: { desktop: blank, mobile: blank }, page11Text: { desktop: '', mobile: '' },
    drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } }, draftText: { desktop: '{}', mobile: '{}' },
    need: need(actors), menu: { tree: [], authorities: {} },
    entities: { Item: entity }, grants, rules: { figureFromInterval: ruleText }, journeys: [], prompt: 'prompt', approved,
  } as D2BffContext;
}

function humanOf(value: D2BffContext, repair?: { diagnostic: string; previous: unknown }): Record<string, unknown> {
  return JSON.parse(buildD2BffPrompt(value, repair).humanPrompt) as Record<string, unknown>;
}

function originEnum(value: D2BffContext): string[] {
  const text = JSON.stringify(bffSchemaFor(value));
  const marker = '"paths":{"type":"array","items":{"type":"string","enum":';
  const at = text.indexOf(marker);
  assert.ok(at > 0);
  const slice = text.slice(at + marker.length);
  const end = slice.indexOf(']}');
  return JSON.parse(slice.slice(0, end + 1)) as string[];
}

void test('d2_347 s1: a restricted role gets the hidden leaves, and only a derived leaf is a calculation', () => {
  const body = humanOf(contextOf(['roleA'], [grant('fieldsOnly', ['Item.shown'])]));
  assert.deepEqual(body.unseenByRole, {
    note: D2_BFF_UNSEEN_NOTE,
    fields: [
      { path: 'Item.hidden', calculation: 'The figure the role may not see.' },
      { path: 'Item.stored' },
    ],
  });
  const text = JSON.stringify(body.unseenByRole);
  assert.match(text, /filtered subset/u);
  assert.match(text, /highlight/u);
  assert.equal(text.includes(ruleText), false);
  assert.equal(text.includes('ruleRefs'), false);
  assert.ok(!text.includes('Item.shown'));
  assert.ok(!text.includes('Item.id'));
  assert.ok(!text.includes('details.base.name'));
  assert.ok(!text.includes('Item.general'));
  assert.ok(!text.includes('A stored value'));
});

void test('d2_347 s1: the same section is in the first prompt and in the repair prompt, and the approved design stays beside it', () => {
  const approved = { types: [], endpoints: [], bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] } };
  const value = contextOf(['roleA'], [grant('fieldsOnly', ['Item.shown'])], approved);
  const repair = humanOf(value, { diagnostic: 'fix the output', previous: approved });
  assert.deepEqual(repair.unseenByRole, humanOf(value).unseenByRole);
  assert.equal((repair.repair as { diagnostic: string }).diagnostic, 'fix the output');
  assert.deepEqual(repair.approved, approved);
});

void test('d2_347 s1: a role that sees every leaf adds no key; a restricted role changes the reuse hash', async () => {
  const open = contextOf(['roleA'], [grant('fullRecord', [])]);
  const none = contextOf(['roleA'], [grant('fullRecord', [])]);
  assert.equal('unseenByRole' in humanOf(open), false);
  assert.equal(buildD2BffPrompt(open).humanPrompt.includes('unseenByRole'), false);
  assert.equal(await bffUnitInputHash(open), await bffUnitInputHash(none));
  const restricted = contextOf(['roleA'], [grant('fieldsOnly', ['Item.shown'])]);
  assert.notEqual(await bffUnitInputHash(restricted), await bffUnitInputHash(open));
});

void test('d2_347 s1: the origin enum stays the slice paths and does not gain the hidden list', () => {
  const restricted = contextOf(['roleA'], [grant('fieldsOnly', ['Item.shown'])]);
  const slice = d2BffL4Slice(restricted.entities, restricted.rules, restricted.need, [restricted.drafts.desktop, restricted.drafts.mobile], restricted.grants);
  const slicePaths = (slice.entities.Item as { fields: Array<{ path: string }> }).fields.map(field => field.path);
  const allowed = originEnum(restricted);
  for (const path of slicePaths) assert.ok(allowed.includes(path), path);
  assert.equal(allowed.includes('Item.hidden'), false);
  assert.equal(JSON.stringify(bffSchemaFor(restricted)).includes('unseenByRole'), false);
  assert.equal(JSON.stringify(bffSchemaFor(restricted)).includes(D2_BFF_UNSEEN_NOTE), false);
});
