/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_368.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { NS5_ONTOLOGY_SCHEMA_VERSION_V31 } from '/_102035_/l2/solution/types.js';
import { buildL4Module, renderL4Slice } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { collectD2EntityFields } from '/_102020_/l2/agentDefsL2/steps/contracts30/contracts.js';
import { buildD2ContractFromBff, type D2BffAccess } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { d2BffL4Slice, d2WriteRequiredInput, normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { systemFilledPath } from '/_102020_/l2/agentDefsL2/helpers/d2SystemFilled.js';
import { formChoicesFor } from '/_102020_/l2/agentDefsL2/helpers/formChoices.js';
import { transitionAllowedFor } from '/_102020_/l2/agentPlannerL2/helpers/p2Transitions.js';
import { resolveD2OperationBindings } from '/_102020_/l2/helpers/defsInput/operationSemantics.js';

const MARKS = ['system', 'platform', 'module'] as const;
const NAMES = { system: 'bySystem', platform: 'byPlatform', module: 'byModule' } as const;
const OPEN = 'open';

/** One entity, three required record fields the person does not type, and one required record field they do. */
function entity(): Ns5OntologyAnyEntity {
  const field = (filledBy?: typeof MARKS[number]) => ({
    type: 'record', required: true, title: filledBy ?? OPEN, to: 'Other', ...(filledBy ? { filledBy } : {}),
  });
  return {
    entityId: 'Item', title: 'Item', description: 'a record',
    record: { fields: { bySystem: field('system'), byPlatform: field('platform'), byModule: field('module'), [OPEN]: field() } },
  } as Ns5OntologyAnyEntity;
}

const entities = { Item: entity() };
const paths = [...MARKS.map(mark => `Item.${NAMES[mark]}`), `Item.${OPEN}`];
const jsdoc = { purpose: '', input: '', processing: '', output: '' };
const access: D2BffAccess = { actors: ['clerk'], grants: ['see'], scope: 'organization' };

function leaf(name: string): D2BffLeaf {
  return { name, type: 'string', origin: { kind: 'field', paths: [`Item.${name}`] } };
}

function design(input: D2BffLeaf[], output: D2BffLeaf[]): D2BffDesign {
  return {
    types: [],
    endpoints: [{ id: 'save', kind: 'cmd', when: 'save', writes: 'Item.create', input, output, rules: [], jsdoc }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
}

test('the three marks stay out of what the person types and the unmarked field stays editable', () => {
  for (const mark of MARKS) assert.equal(systemFilledPath(entities, `Item.${NAMES[mark]}`), true, mark);
  assert.equal(systemFilledPath(entities, `Item.${OPEN}`), false);

  const asked = d2WriteRequiredInput({ entity: 'Item', operation: 'create' }, entities, undefined, paths);
  assert.deepEqual(asked, [`Item.${OPEN}`]);

  const cut = normalizeD2BffDesign(design(paths.map(path => leaf(path.split('.')[1])), []), entities);
  assert.deepEqual(cut.endpoints[0].input.map(item => item.name), [OPEN]);

  const choices = formChoicesFor(
    { writes: [{ entity: 'Item', operation: 'create', from: ['organism:form'] }], actors: ['clerk'], ancestors: [] },
    entities,
    [{ actorRef: 'clerk', entityRefs: ['Item'], disclosure: { mode: 'fullRecord' } }],
  );
  assert.deepEqual(choices.map(item => item.path), [`Item.${OPEN}`]);

  const contract = buildD2ContractFromBff({
    module: 'alpha', pageId: 'edit', design: design([], paths.map(path => leaf(path.split('.')[1]))), access, entities, userLanguage: 'en',
  });
  const output = contract.routes[0].output;
  for (const mark of MARKS) assert.match(output, new RegExp(`readonly ${NAMES[mark]}`));
  assert.equal(output.includes(`readonly ${OPEN}`), false);

  const digests = ['ontology/Item.defs.ts', 'access.defs.ts', 'rules.defs.ts'].map(rel => ({ path: `l4/alpha/${rel}`, sha256: 'x', bytes: 1, schemaVersion: '' }));
  const bindings = resolveD2OperationBindings(
    { module: 'alpha', entities, access: { grants: [] }, rules: { rules: {} }, digests },
    'edit',
    [{ route: '/c', usecaseRef: 'createItem' }],
    [{ usecaseId: 'createItem', entity: 'Item', operation: 'create' }],
    ['clerk'],
  );
  assert.deepEqual(bindings[0].inputFields.map(field => field.path), [`Item.${OPEN}`]);

  const slice = d2BffL4Slice(entities, {}, { pageId: 'edit', actors: ['clerk'], reads: [{ entity: 'Item' }], writes: [], journeyRefs: [], authorityRefs: [], ancestors: [], organisms: [], label: '' } as never, []);
  const fields = (slice.entities.Item as { fields: Array<{ path: string; filledBy?: string }> }).fields;
  for (const mark of MARKS) assert.equal(fields.find(field => field.path === `Item.${NAMES[mark]}`)?.filledBy, mark);
  assert.equal(fields.find(field => field.path === `Item.${OPEN}`)?.filledBy, undefined);

  const text = renderL4Slice({ ...buildL4Module(null, [entity() as unknown as Record<string, unknown>], null, [], null), journeys: [], actors: [], wide: false });
  for (const mark of MARKS) {
    assert.match(text, new RegExp(`\`${NAMES[mark]}\` \\(record, filled by the (system|platform|module flow), never in a form, required\\)`));
  }
  assert.equal(text.includes(`\`${OPEN}\` (record, required)`), true);
  assert.equal(text.split('never in a form').length - 1, 3);

  const frozen = collectD2EntityFields({ ...entity(), schemaVersion: NS5_ONTOLOGY_SCHEMA_VERSION_V31 });
  for (const mark of MARKS) assert.equal(frozen.find(field => field.name === NAMES[mark])?.derived, true, mark);
  assert.equal(frozen.find(field => field.name === OPEN)?.derived, false);
});

test('a group mark does not hide its children and an object-of leaf still covers the path under it', () => {
  const rows = {
    Item: {
      entityId: 'Item', title: 'Item', description: 'a record',
      record: {
        fields: {
          details: {
            filledBy: 'module',
            fields: {
              openChild: { type: 'string' },
              markedChild: { filledBy: 'module', type: 'string' },
            },
          },
          summary: { filledBy: 'system', type: 'object' },
        },
      },
    },
  };
  assert.equal(systemFilledPath(rows, 'Item.details.openChild'), false);
  assert.equal(systemFilledPath(rows, 'Item.details.markedChild'), true);
  assert.equal(systemFilledPath(rows, 'Item.summary.inner'), true);
});

test('an empty by is a process move: nobody may fire it, and a page that writes it is refused', () => {
  const empty = { transitionId: 'move', from: ['a'], to: 'b', by: [] as string[] };
  assert.equal(transitionAllowedFor(empty, 'x'), false);
  assert.equal(transitionAllowedFor(empty, ''), false);
  const named = { ...empty, by: ['x'] };
  assert.equal(transitionAllowedFor(named, 'x'), true);
  assert.equal(transitionAllowedFor(named, 'y'), false);

  const moved = {
    Item: {
      entityId: 'Item', title: 'Item', description: 'a record',
      record: { fields: {} },
      transitions: [{ transitionId: 'move', from: ['a'], to: 'b', by: [] }],
    },
  };
  const digests = ['ontology/Item.defs.ts', 'access.defs.ts', 'rules.defs.ts'].map(rel => ({ path: `l4/alpha/${rel}`, sha256: 'x', bytes: 1, schemaVersion: '' }));
  assert.throws(() => resolveD2OperationBindings(
    { module: 'alpha', entities: moved, access: { grants: [] }, rules: { rules: {} }, digests },
    'edit',
    [{ route: '/m', usecaseRef: 'move' }],
    [{ usecaseId: 'move', entity: 'Item', operation: 'transition' }],
    ['clerk'],
  ), /a process moves this transition; no page fires it/);
});
