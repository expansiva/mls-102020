/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_356.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { formChoicesFor } from '/_102020_/l2/agentDefsL2/helpers/formChoices.js';
import { buildD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { buildD2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2PagesPromptPage, d2RegenerationReason, pageUnitInputHash, type D2ApprovedPage11, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

const fixtureRoot = new URL('../../helpers/fixtures/controleEstoque/', import.meta.url);
const json = (name: string) => JSON.parse(readFileSync(new URL(name, fixtureRoot), 'utf8'));

function itemEntity(extra: Record<string, unknown> = {}): Ns5OntologyAnyEntity {
  return { record: { fields: {
    label: { type: 'string' },
    ownerId: { type: 'record', to: ['Owner'], ...extra },
    stampId: { type: 'record', to: ['Stamp'], filledBy: 'system' },
    totalId: { type: 'record', to: ['Total'], derived: true },
  } } } as unknown as Ns5OntologyAnyEntity;
}

function grant(actorRef: string, disclosure: Record<string, unknown>, anchorEntity?: string): unknown {
  return { actorRef, entityRefs: ['Item'], disclosure, ...(anchorEntity ? { dataScope: { mode: 'assigned', anchorEntity } } : {}) };
}

function pageOf(writes: unknown[], ancestors: Array<{ kind: string; context: string }> = []): D2PagesContext['page'] {
  return {
    pageId: 'register', label: 'register', actors: ['clerk'], authorityRefs: [], ancestors, journeyRefs: [],
    organisms: [{ kind: 'form', text: 'Keep the record.' }], reads: [{ entity: 'Item' }], writes,
    endpoints: [], usecases: [], destinations: [], status: 'toCreate',
  };
}

const formWrite = { entity: 'Item', operation: 'create', transitionRef: '', from: ['organism:form'] };
const formUpdate = { entity: 'Item', operation: 'update', transitionRef: '', from: ['organism:form'] };
const full = { mode: 'fullRecord' };

function contextOf(page: D2PagesContext['page'], entity: Ns5OntologyAnyEntity, grants: unknown[]): D2PagesContext {
  return {
    identity: { project: 102047, module: 'sample' },
    snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu: { userLanguage: 'en', tree: [{ id: page.pageId, kind: 'page', organisms: page.organisms }], authorities: { 'actor:clerk': [page.pageId] } }, needs: { pages: [{ pageId: page.pageId, actors: page.actors, writes: page.writes, reads: page.reads }] }, entities: { Item: entity }, access: { grants }, journeys: {} } as unknown as D2PagesContext['artifacts'],
    page, groups: [], selectedGroups: {},
    template: { categories: [], catalog: '', templatePaths: new Set<string>() },
  } as D2PagesContext;
}

function approved(edits: string[], reads: string[] = []): D2ApprovedPage11 {
  const organism = { kind: 'form', text: 'Keep the record.', intents: [] };
  const needs = { organisms: { formItem: { reads, edits, selects: '', submits: [{ intentId: 'save', write: 'Item.create' }] } } };
  const definition = { template: { category: 'bespoke', experience: 'none' }, intent: 'Keep the record.', sections: [{ id: 'main', priority: 'main' as const, purpose: 'Keep it.', organisms: ['formItem'] }], organisms: { formItem: organism }, molecules: {} };
  return { definitions: { desktop: definition, mobile: structuredClone(definition) }, needs: { desktop: needs, mobile: structuredClone(needs) } };
}

void test('an optional relation of a record the form maintains is listed and named in the regeneration reason', () => {
  const page = pageOf([formWrite]);
  const choices = formChoicesFor(page, { Item: itemEntity() }, [grant('clerk', full)]);
  assert.deepEqual(choices, [{ entity: 'Item', path: 'Item.ownerId', to: 'Owner' }]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  const reason = d2RegenerationReason(data, approved([]));
  assert.ok(reason.includes('the form that maintains Item chooses a Owner by Item.ownerId; include that path in its edits'), reason.join(' | '));
  assert.deepEqual(d2PagesPromptPage(data).formChoices, choices);
});

void test('a form that also updates the record asks for the relation in the edits and in the reads', () => {
  const page = pageOf([formWrite, formUpdate]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  const reason = d2RegenerationReason(data, approved([]));
  assert.ok(reason.includes('the form that maintains Item chooses a Owner by Item.ownerId; include that path in its edits and in its reads'), reason.join(' | '));
});

void test('a relation already in the edits of an update asks only for the reads', () => {
  const page = pageOf([formUpdate]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  const reason = d2RegenerationReason(data, approved(['Item.ownerId']));
  assert.ok(reason.includes('the form that maintains Item chooses a Owner by Item.ownerId; include that path in its reads'), reason.join(' | '));
  assert.equal(reason.some(line => line.includes('its edits and')), false);
});

void test('a relation in the edits and the reads of an update adds nothing', () => {
  const page = pageOf([formUpdate]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  const reason = d2RegenerationReason(data, approved(['Item.ownerId'], ['Item.ownerId']));
  assert.equal(reason.some(line => line.includes('chooses a')), false);
});

void test('a relation already in the approved edits adds nothing to the reason', () => {
  const page = pageOf([formWrite]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  const reason = d2RegenerationReason(data, approved(['Item.ownerId']));
  assert.equal(reason.some(line => line.includes('chooses a')), false);
});

void test('a write that comes only from a journey informs nothing', () => {
  const page = pageOf([{ entity: 'Item', operation: 'create', transitionRef: '', from: ['journey:open/save'] }]);
  const data = contextOf(page, itemEntity(), [grant('clerk', full)]);
  assert.deepEqual(formChoicesFor(page, { Item: itemEntity() }, [grant('clerk', full)]), []);
  assert.equal('formChoices' in d2PagesPromptPage(data), false);
});

void test('a system field, a derived field, the hub context, a session anchor and a hidden field stay out', () => {
  const entity = itemEntity();
  const sees = [grant('clerk', full)];
  assert.deepEqual(formChoicesFor(pageOf([formWrite]), { Item: entity }, sees).map(item => item.path), ['Item.ownerId']);
  assert.deepEqual(formChoicesFor(pageOf([formWrite], [{ kind: 'hub', context: 'Owner' }]), { Item: entity }, sees), []);
  assert.deepEqual(formChoicesFor(pageOf([formWrite]), { Item: entity }, [grant('clerk', full, 'Owner')]), []);
  assert.deepEqual(formChoicesFor(pageOf([formWrite]), { Item: entity }, [grant('clerk', { mode: 'fieldsOnly', allowedFields: ['Item.label'] })]), []);
});

void test('the page hash is the same with and without the choice list', async () => {
  const data = contextOf(pageOf([formWrite]), itemEntity(), [grant('clerk', full)]);
  assert.ok(d2PagesPromptPage(data).formChoices);
  const source = readFileSync(new URL('./run.ts', import.meta.url), 'utf8');
  assert.match(source, /delete promptPage\.formChoices/);
  assert.equal(await pageUnitInputHash(data), await pageUnitInputHash(data));
});

void test('a real registration form without a relation keeps the prompt and the reason', () => {
  const menu = json('menu.json');
  const needs = json('needs.json');
  const pageId = 'produtos';
  const found = menu.tree.find((item: { id: string }) => item.id === pageId);
  const need = needs.pages.find((item: { pageId: string }) => item.pageId === pageId);
  const page = {
    pageId, label: pageId, actors: need.actors, authorityRefs: [], ancestors: [], journeyRefs: [],
    organisms: found.organisms, reads: need.reads, writes: need.writes, endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const,
  };
  const categories = JSON.parse(readFileSync(new URL('../../../../l4/collabux/templates/categoryList.json', import.meta.url), 'utf8')).categories;
  const data = {
    identity: { project: 102047, module: 'controleEstoque' },
    snapshot: { snapshotHash: 'sha256:fixture' },
    artifacts: { menu, needs, entities: { Produto: json('ontology/Produto.json') }, access: json('access.json'), journeys: {}, module: {} },
    page,
    template: { categories, catalog: '', catalogHash: '', templatePaths: new Set<string>(), select: async () => ({}) },
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: '' },
    selectedGroups: {}, groups: [], moleculeHashes: {}, skill: '', prompt: '',
  } as unknown as D2PagesContext;
  const desktop = buildD2Page11Definition(parseNs4ClassicDefsSource(readFileSync(new URL('page11/desktop/produtos.defs.ts', fixtureRoot), 'utf8')));
  const mobile = buildD2Page11Definition(parseNs4ClassicDefsSource(readFileSync(new URL('page11/mobile/produtos.defs.ts', fixtureRoot), 'utf8')));
  const kept: D2ApprovedPage11 = {
    definitions: { desktop, mobile },
    needs: { desktop: buildD2Page11Needs(json('page11Needs/produtosDesktop.json')), mobile: buildD2Page11Needs(json('page11Needs/produtosMobile.json')) },
  };
  const before = json('produtosPromptReason.json') as { prompt: unknown; reason: string[] };
  assert.deepEqual(d2PagesPromptPage(data), before.prompt);
  assert.deepEqual(d2RegenerationReason(data, kept), before.reason);
});
