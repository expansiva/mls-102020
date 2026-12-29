/// <mls fileReference="_102020_/l2/agentDefsL2/steps/d2_419_s3.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePageL4Changes, type D2L4Change } from '/_102020_/l2/agentDefsL2/helpers/l4Changes.js';
import { buildD2PagesDecisionPrompt, pageUnitInputHash, type D2PagesContext, type D2PreviousPage11 } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { bffUnitInputHash, buildD2BffPrompt, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const CHANGES: D2L4Change[] = [{ change: 'rule:sample', before: 'keep the old text', after: 'keep the new text' }];
const DIFF = JSON.stringify({ items: [
  { op: 'changed', changeId: 'rule:sample', before: 'keep the old text', after: 'keep the new text' },
  { op: 'added', changeId: 'rule:other', after: 'somewhere else' },
] });

const blank = { template: { category: 'list', experience: 'consultar' }, intent: 'consultar', sections: [], organisms: {}, molecules: {} };
const bff = {
  identity: { project: 102020, module: 'mod' }, inputHash: 'h', pageId: 'pageA', userLanguage: 'en',
  page11: { desktop: blank, mobile: blank }, page11Text: { desktop: '', mobile: '' },
  drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } }, draftText: { desktop: '{}', mobile: '{}' },
  need: { pageId: 'pageA', actors: [], reads: [], writes: [] }, menu: { tree: [], authorities: {} },
  entities: {}, grants: [], rules: {}, journeys: [], prompt: 'prompt', approved: null,
} as unknown as D2BffContext;

function pages(changes?: D2L4Change[]): D2PagesContext {
  const page = { pageId: 'items', label: 'items', actors: [], authorityRefs: [], ancestors: [], journeyRefs: [], organisms: [], reads: [], writes: [],
    endpoints: [], usecases: [], destinations: [], status: 'toUpdate' as const, why: 'changed rule:sample' };
  return { identity: { project: 102020, module: 'mod' }, snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu: { userLanguage: 'en', tree: [], authorities: {} }, needs: { pages: [] }, entities: {}, access: { grants: [] }, journeys: {}, module: {} } as unknown as D2PagesContext['artifacts'],
    page, template: { categories: [], catalog: '{}', catalogHash: 'sha256:catalog', templatePaths: new Set<string>(), select: async () => { throw new Error('unused'); } },
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:inventory' },
    selectedGroups: {}, groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt', ...(changes?.length ? { l4Changes: changes } : {}) };
}

const approved = { definitions: { desktop: blank, mobile: blank } } as D2PreviousPage11;

void test('a change puts changes and changesHow on both prompts, and the repair keeps them', () => {
  const drawn = JSON.parse(buildD2PagesDecisionPrompt(pages(CHANGES), undefined, approved).prompt) as { regeneration: { changes?: D2L4Change[]; changesHow?: string } };
  assert.deepEqual(drawn.regeneration.changes, CHANGES);
  assert.match(drawn.regeneration.changesHow ?? '', /Rewrite in approved every sentence/u);
  assert.match(drawn.regeneration.changesHow ?? '', /An added rule goes into the text of each organism/u);

  const routes = JSON.parse(buildD2BffPrompt({ ...bff, l4Changes: CHANGES, previousContract: 'contract' }).humanPrompt) as { changes?: D2L4Change[]; changesHow?: string; previousContract?: string };
  assert.deepEqual(routes.changes, CHANGES);
  assert.match(routes.changesHow ?? '', /Add an added rule/u);
  assert.equal(routes.previousContract, 'contract');

  const repair = JSON.parse(buildD2BffPrompt({ ...bff, l4Changes: CHANGES, previousContract: 'contract' }, { diagnostic: 'D2_BFF_FORMAT', previous: {} }).humanPrompt) as { changes?: unknown; repair: unknown };
  assert.deepEqual(repair.changes, CHANGES);
  assert.ok(repair.repair);
});

void test('a new page, a missing def and a change with no item carry neither key', () => {
  const drawn = (page: { status: string; why?: string }) => {
    const found = parsePageL4Changes(DIFF, 'mod', page);
    const data = pages(found);
    data.page = { ...data.page, status: page.status as 'toUpdate', why: page.why };
    return JSON.parse(buildD2PagesDecisionPrompt(data, undefined, approved).prompt) as { regeneration: Record<string, unknown> };
  };
  for (const page of [
    { status: 'toCreate', why: 'changed rule:sample' },
    { status: 'toUpdate', why: 'mudou no plano' },
  ]) {
    assert.equal('changes' in drawn(page).regeneration, false, JSON.stringify(page));
  }
  const routes = JSON.parse(buildD2BffPrompt(bff).humanPrompt) as Record<string, unknown>;
  assert.equal('changes' in routes, false);
  // /force deletes the defs first: no approved page and no previous contract, so neither key.
  const forcedRoutes = JSON.parse(buildD2BffPrompt({ ...bff, l4Changes: CHANGES }).humanPrompt) as Record<string, unknown>;
  assert.equal('changes' in forcedRoutes, false);
  assert.equal('changesHow' in forcedRoutes, false);
  const fresh = JSON.parse(buildD2PagesDecisionPrompt(pages(CHANGES)).prompt) as Record<string, unknown>;
  assert.equal(fresh.regeneration, null);
  assert.equal('changes' in fresh, false);
});

void test('the unit hash ignores changes', async () => {
  assert.equal(await pageUnitInputHash(pages(CHANGES)), await pageUnitInputHash(pages()));
  assert.equal(await bffUnitInputHash({ ...bff, l4Changes: CHANGES }), await bffUnitInputHash(bff));
});
