/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_363.test.ts" enhancement="_blank"/>

/**
 * An update command accepts null on an optional input leaf, which clears the stored value.
 * The same leaf on a create, on the output, and on a required field stays without null.
 * A named type used only on update inputs follows the same rule; one also used on an output does not.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2BffDesign, D2BffEndpoint, D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff, d2ContractUpdateNullTypes } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { renderD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };

function leaf(name: string, type: string, optional = false): D2BffLeaf {
  return { name, type, ...(optional ? { optional: true } : {}), origin: { kind: 'field', paths: [`Rec.${name}`] } };
}

function endpoint(id: string, kind: 'cmd' | 'qry', writes: string | undefined, input: D2BffLeaf[], output: D2BffLeaf[]): D2BffEndpoint {
  return { id, kind, when: 'interaction', ...(writes ? { writes } : {}), input, output, rules: [], jsdoc: { ...jsdoc } };
}

const design: D2BffDesign = {
  types: [
    { name: 'OnlyPatch', description: '', fields: [leaf('note', 'string', true), leaf('title', 'string'), leaf('id', 'string'), leaf('version', 'number', true)] },
    { name: 'SharedRow', description: '', fields: [leaf('note', 'string', true)] },
  ],
  endpoints: [
    endpoint('change', 'cmd', 'Rec.update', [leaf('note', 'string', true), leaf('title', 'string'), leaf('id', 'string'), leaf('version', 'number'), leaf('items', 'OnlyPatch[]'), leaf('rows', 'SharedRow[]')], [leaf('note', 'string', true)]),
    endpoint('open', 'cmd', 'Rec.create', [leaf('note', 'string', true), leaf('title', 'string')], []),
    endpoint('move', 'cmd', 'Rec.ship', [leaf('note', 'string', true)], []),
    endpoint('list', 'qry', undefined, [leaf('note', 'string', true)], [leaf('rows', 'SharedRow[]')]),
  ],
  bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
};

const source = renderD2ContractV2(
  { project: 102047, module: 'sample', pageId: 'record' },
  buildD2ContractFromBff({
    module: 'sample', pageId: 'record', design, entities: {} as Record<string, Ns5OntologyAnyEntity>,
    access: { actors: ['clerk'], grants: ['manage'], scope: 'organization' }, userLanguage: 'en',
  }),
);

function route(id: string): string {
  const start = source.indexOf(`'sample.record.${id}':`);
  const end = source.indexOf('\n  \'', start + 1);
  return source.slice(start, end === -1 ? source.length : end);
}

test('an optional leaf on an update command input is null', () => {
  assert.match(route('change'), /input: \{[^}]*note\?: string \| null/u);
});

test('the same leaf on a create command stays without null', () => {
  const input = /input: ([^;]+);/u.exec(route('open'))?.[1] ?? '';
  assert.match(input, /note\?: string/u);
  assert.equal(input.includes('null'), false);
});

test('the output of the same update route stays without null', () => {
  const output = /output: ([^;]+);/u.exec(route('change'))?.[1] ?? '';
  assert.match(output, /note\?: string/u);
  assert.equal(output.includes('null'), false);
});

test('a named type used only on update inputs gains null; one shared with an output does not', () => {
  assert.deepEqual(d2ContractUpdateNullTypes(design), { only: ['OnlyPatch'], shared: ['SharedRow'] });
  assert.match(source, /export interface OnlyPatch \{\n  note\?: string \| null;\n  title: string;\n  id: string;\n  version\?: number;\n\}/u);
  assert.match(source, /export interface SharedRow \{\n  note\?: string;\n\}/u);
});

test('a required leaf stays as written, and a transition or a query does not gain null', () => {
  assert.match(route('change'), /input: \{[^}]*title: string/u);
  assert.equal(/title: string \| null/u.test(route('change')), false);
  for (const id of ['move', 'list']) {
    const body = route(id);
    assert.equal(body.includes('null'), false, id);
  }
});
