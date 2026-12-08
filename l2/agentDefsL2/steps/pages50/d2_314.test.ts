/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_314.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { d2PagesPromptPage, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

function context(writes: unknown[]): D2PagesContext {
  const page = {
    pageId: 'rows', label: 'Rows', actors: ['clerk', 'viewer'], authorityRefs: [], ancestors: [],
    journeyRefs: [], organisms: [], reads: [{ entity: 'Item' }], writes, endpoints: [], usecases: [],
    destinations: [], status: 'toCreate' as const,
  };
  return {
    identity: { project: 1, module: 'alpha' },
    snapshot: { snapshotHash: 'fixture' },
    artifacts: {
      menu: { userLanguage: 'en' },
      needs: { pages: [{ pageId: 'rows', actors: page.actors, reads: page.reads, writes }] },
      access: { grants: [] },
      journeys: {},
      entities: {},
    },
    page,
    template: { categories: [] },
    inventory: { molecules: [] },
    selectedGroups: {},
    groups: [],
    moleculeHashes: {},
    skill: '',
    prompt: '',
  } as unknown as D2PagesContext;
}

const plain = [{ entity: 'Item', operation: 'create', from: ['journey'] }];
const marked = [{ entity: 'Item', operation: 'create', from: ['journey'], actors: ['clerk'] }];

void test('d2_314 the pages50 page object ignores write actors', async () => {
  assert.equal(JSON.stringify(d2PagesPromptPage(context(marked))), JSON.stringify(d2PagesPromptPage(context(plain))));
  assert.equal(await pageUnitInputHash(context(marked)), await pageUnitInputHash(context(plain)));
});
