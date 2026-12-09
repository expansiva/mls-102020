/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_335_shared.test.ts" enhancement="_blank"/>

/**
 * A required record id on select: is remembered like a filter (d2_335). An optional select: stays in the URL.
 * required plus a url source still means the query needs the value. Names no module or page.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { D2BffDesign, D2BffLeaf, D2Menu, D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import { entryParamRequiresValue } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const menu: D2Menu = { tree: [], authorities: {} };

function leaf(name: string, path: string, optional?: boolean): D2BffLeaf {
  return { name, type: 'string', ...(optional ? { optional: true } : {}), origin: { kind: 'field', paths: [path] } };
}

/** The page opens one record. A sibling list navigates here, so the id is a select:. */
function opened(optional: boolean): D2SharedDeriveInput {
  const organisms = { body: { kind: 'detail', text: 'one record', intents: [] } };
  const needs: D2Page11Needs = { organisms: { body: { reads: ['Registro.name'], edits: [], selects: '', submits: [] } } };
  const design: D2BffDesign = {
    types: [],
    endpoints: [{
      id: 'abrir', kind: 'qry', when: 'onLoad', rules: [], jsdoc,
      input: [leaf('registroId', 'Registro.id', optional)],
      output: [{ name: 'row', type: 'string', origin: { kind: 'context', paths: [] } }],
    }],
    bindings: { organisms: [{ organism: 'body', reads: 'abrir.row' }], commands: [], selections: [], journeys: [], updates: [] },
  };
  const page = (rows: D2Page11Definition['organisms']): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: rows, molecules: {} });
  return {
    pageId: 'detail',
    page11: { desktop: page(organisms), mobile: page(organisms) },
    drafts: { desktop: needs, mobile: needs },
    need: { pageId: 'detail', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design,
    access: { actors: [], grants: [] },
    entities: {},
    siblings: [{
      pageId: 'list',
      page11: page({ list: { kind: 'list', text: 'rows', intents: [{ id: 'open', kind: 'navigate', to: 'detail' }] } }),
      drafts: [{ organisms: { list: { reads: ['Registro.id'], edits: [], selects: '', submits: [] } } }],
    }],
  };
}

void test('a required select: of a record id is url plus localStorage; an optional one stays url only', () => {
  const required = deriveD2Shared(opened(false)).entry.params.registroId;
  assert.equal(required?.effect, 'select:body');
  assert.equal(required?.required, true);
  assert.deepEqual(required?.sources, ['url', 'localStorage']);
  assert.equal(required?.persist, true);
  assert.equal(entryParamRequiresValue(required), true);

  const optional = deriveD2Shared(opened(true)).entry.params.registroId;
  assert.equal(optional?.effect, 'select:body');
  assert.equal(optional?.required, false);
  assert.deepEqual(optional?.sources, ['url']);
  assert.equal(optional?.persist, false);
  assert.equal(entryParamRequiresValue(optional), false);
});

void test('a required select: born from a selection on the page is remembered; an optional one is not', () => {
  const chosen = (optional: boolean): D2SharedDeriveInput => {
    const input = opened(optional);
    input.siblings = [];
    input.design.endpoints.push({
      id: 'pick', kind: 'qry', when: 'interaction', rules: [], jsdoc,
      input: [leaf('id', 'Registro.id')],
      output: [],
    });
    input.design.bindings.selections = [{ organism: 'body', via: { query: 'pick' } }];
    return input;
  };
  const required = deriveD2Shared(chosen(false)).entry.params.registroId;
  assert.equal(required?.effect, 'select:body');
  assert.deepEqual(required?.sources, ['url', 'localStorage']);
  assert.equal(required?.persist, true);
  assert.equal(entryParamRequiresValue(required), true);
  const optional = deriveD2Shared(chosen(true)).entry.params.registroId;
  assert.deepEqual(optional?.sources, ['url']);
  assert.equal(optional?.persist, false);
  assert.equal(entryParamRequiresValue(optional), false);
});
