/// <mls fileReference="_102020_/l2/agentDefsL2/steps/contracts70/d2_286_s1c.test.ts" enhancement="_blank"/>

/**
 * d2_286 s1c (contract): an origin `system` or `session` of a required create field becomes one line in the input of
 * the JSDoc of that create. Synthetic page; no module of the pool.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { renderD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';
import { D2_SHARED_VERSION, type D2SharedReceipt } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { contractSourceFor, type D2Contracts70Page } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';

/** The hash of the contract of the page below, as the code before d2_286 rendered it. */
const CONTRACT_BEFORE = 'sha256:3bf1f7d4a9318650dc48c57e2e2684bdfc099d99454d95210414b0fcb0cbcb00';

const identity = { project: 102047, module: 'alphaModule' };
const design: D2BffDesign = {
  types: [{ name: 'Row', fields: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Item.id'] } }] }],
  endpoints: [
    { id: 'load', kind: 'qry', when: 'onLoad', input: [], output: [{ name: 'rows', type: 'Row[]' }], rules: [],
      jsdoc: { purpose: 'Open the list.', input: 'None.', processing: 'Every row.', output: 'rows.' } },
    { id: 'saveRow', kind: 'cmd', when: 'saveRow', writes: 'Item.create', input: [{ name: 'label', type: 'string', origin: { kind: 'field', paths: ['Item.label'] } }],
      output: [{ name: 'row', type: 'Row' }], rules: [], jsdoc: { purpose: 'Add a row.', input: 'label.', processing: 'Creates it.', output: 'the new row.' } },
    { id: 'saveOther', kind: 'cmd', when: 'saveOther', writes: 'Other.create', input: [{ name: 'label', type: 'string', origin: { kind: 'field', paths: ['Other.label'] } }],
      output: [{ name: 'row', type: 'Row' }], rules: [], jsdoc: { purpose: 'Add another.', input: 'label.', processing: 'Creates it.', output: 'the new one.' } },
  ],
  bindings: { organisms: [{ organism: 'rowList', reads: 'load.rows' }], commands: [{ endpoint: 'saveRow', refreshes: ['load'] }, { endpoint: 'saveOther', refreshes: ['load'] }], selections: [], journeys: [], updates: [] },
};

async function pageOf(fieldOrigins?: D2Contracts70Page['fieldOrigins']): Promise<D2Contracts70Page> {
  const definition: D2SharedV2Definition = {
    entry: { params: {} },
    requests: Object.fromEntries(design.endpoints.map(item => [item.id, { kind: item.kind, trigger: item.when, ...(item.writes ? { writes: item.writes } : {}), returns: item.output.map(leaf => leaf.name) }])),
    states: {}, journeys: [], rules: [], access: { actors: ['clerk'], grants: ['manage'] },
  };
  const sharedSource = renderD2SharedV2({ ...identity, pageId: 'rows' }, definition);
  const sharedReceipt = { schemaVersion: D2_SHARED_VERSION, ...identity, pageId: 'rows', sourceHash: await sha256Text(sharedSource), designHash: await sha256Text(JSON.stringify(design)) } as D2SharedReceipt;
  return { identity, pageId: 'rows', userLanguage: 'en', design, access: { actors: ['clerk'], grants: ['manage'], scope: 'organization' }, entities: {}, sharedSource, sharedReceipt, ...(fieldOrigins ? { fieldOrigins } : {}) };
}

void test('d2_286 s1c: a system or session origin adds one line to the input of the create of its entity, and only there', async () => {
  const source = await contractSourceFor(await pageOf([
    { pageField: 'Item.createdBy', origin: 'system' },
    { pageField: 'Item.ownerId', origin: 'session' },
    { pageField: 'Item.parentId', origin: 'context' },
    { pageField: 'Item.label', origin: 'form' },
    { pageField: 'Third.stamp', origin: 'system' },
  ]));
  assert.match(source, /\* Input: label\. Item\.createdBy: origin answered by the model: system\. Item\.ownerId: origin answered by the model: session\.\n/u);
  assert.equal([...source.matchAll(/origin answered by the model/gu)].length, 2);
  assert.doesNotMatch(source, /Item\.parentId|Third\.stamp/u);
  assert.match(source, /\* Input: None\.\n/u);
  assert.match(source, /\* Input: label\.\n[^\n]*\* Processing: Creates it\.\n[^\n]*\* Output: the new one\./u);
});

void test('d2_286 s1c: without origins, or with only context/form ones, the contract is byte for byte the same', async () => {
  const plain = await contractSourceFor(await pageOf());
  assert.equal(await contractSourceFor(await pageOf([])), plain);
  assert.equal(await contractSourceFor(await pageOf([{ pageField: 'Item.parentId', origin: 'context' }, { pageField: 'Item.label', origin: 'form' }])), plain);
  assert.doesNotMatch(plain, /origin answered by the model/u);
  assert.equal(await sha256Text(plain), CONTRACT_BEFORE);
});
