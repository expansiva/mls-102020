/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_326.test.ts" enhancement="_blank"/>

/**
 * d2_326: a command that writes an entity also refreshes the page's onLoad queries whose output originates
 * in that entity, when the query is not paged, the command does not already replace every output state,
 * and a form does not read that output. What the design already lists in refreshes stays.
 * The cases are the recorded designs of the sibling app. This file names none of them.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseD2BffType, type D2BffDesign, type D2BffEndpoint, type D2BffLeaf, type D2Menu, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APPS = path.join(HERE, '../../../../mls-102047/l2');
const menu: D2Menu = { tree: [], authorities: {} };
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const needs: D2Page11Needs = { organisms: {} };

interface RawDesign {
  types?: D2BffDesign['types'];
  endpoints?: D2BffEndpoint[];
  bindings?: Partial<D2BffDesign['bindings']>;
}

function page(organisms: D2Page11Definition['organisms']): D2Page11Definition {
  return { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} };
}

function kindsOf(file: string): Record<string, string> {
  const text = readFileSync(file, 'utf8');
  const at = text.indexOf('"organisms": {');
  if (at < 0) return {};
  const found: Record<string, string> = {};
  for (const match of text.slice(at).matchAll(/"([\w]+)": \{\s*"kind": "(\w+)"/gu)) found[match[1]] = match[2];
  return found;
}

function designOf(raw: RawDesign): D2BffDesign {
  const bindings = raw.bindings ?? {};
  return {
    types: raw.types ?? [],
    endpoints: (raw.endpoints ?? []).map(item => ({ ...item, input: item.input ?? [], output: item.output ?? [], rules: item.rules ?? [], jsdoc: item.jsdoc ?? jsdoc })),
    bindings: {
      organisms: bindings.organisms ?? [],
      commands: bindings.commands ?? [],
      selections: bindings.selections ?? [],
      journeys: bindings.journeys ?? [],
      updates: bindings.updates ?? [],
    },
  };
}

function inputFor(design: D2BffDesign, kinds: Record<string, string>): D2SharedDeriveInput {
  const organisms: D2Page11Definition['organisms'] = {};
  for (const [id, kind] of Object.entries(kinds)) organisms[id] = { kind, text: '', intents: [] };
  return {
    pageId: 'page',
    page11: { desktop: page(organisms), mobile: page({}) },
    drafts: { desktop: needs, mobile: needs },
    need: { pageId: 'page', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design,
    access: { actors: [], grants: [] },
    entities: {},
    siblings: [],
  };
}

function outputEntities(design: D2BffDesign, item: D2BffEndpoint): Set<string> {
  const entities = new Set<string>();
  const seen = new Set<string>();
  const walk = (leaf: D2BffLeaf): void => {
    for (const originPath of leaf.origin?.paths ?? []) {
      const entity = originPath.split('.')[0];
      if (entity) entities.add(entity);
    }
    const ref = parseD2BffType(leaf.type);
    if (ref?.base !== 'ref' || !ref.ref || seen.has(ref.ref)) return;
    seen.add(ref.ref);
    for (const field of design.types.find(row => row.name === ref.ref)?.fields ?? []) walk(field);
  };
  for (const leaf of item.output) walk(leaf);
  return entities;
}

function paged(item: D2BffEndpoint): boolean {
  return item.input.some(leaf => leaf.name === 'page' || leaf.name === 'pageSize');
}

function replaced(design: D2BffDesign, commandId: string, query: D2BffEndpoint): boolean {
  const keys = query.output.map(leaf => `${query.id}.${leaf.name}`);
  if (keys.length === 0) return false;
  const states = new Set(design.bindings.updates.filter(row => row.endpoint === commandId).map(row => row.state));
  return keys.every(key => states.has(key));
}

function formReads(design: D2BffDesign, kinds: Record<string, string>, queryId: string): boolean {
  return design.bindings.organisms.some(row => row.reads.split('.')[0] === queryId && kinds[row.organism] === 'form');
}

/** The query would be added: same rule as the derive, kept here so the recorded designs are the oracle. */
function wouldAdd(design: D2BffDesign, kinds: Record<string, string>, command: D2BffEndpoint, query: D2BffEndpoint): boolean {
  const entity = command.writes?.split('.')[0] ?? '';
  if (!entity || query.kind !== 'qry' || query.when !== 'onLoad' || paged(query)) return false;
  if (!outputEntities(design, query).has(entity)) return false;
  if (replaced(design, command.id, query)) return false;
  if (formReads(design, kinds, query.id)) return false;
  return true;
}

function pages(): Array<{ design: D2BffDesign; kinds: Record<string, string> }> {
  const out: Array<{ design: D2BffDesign; kinds: Record<string, string> }> = [];
  for (const moduleName of readdirSync(APPS)) {
    const bffDir = path.join(APPS, moduleName, 'pipeline/agentDefsL2/bff');
    if (!statSync(bffDir, { throwIfNoEntry: false })?.isDirectory()) continue;
    for (const file of readdirSync(bffDir)) {
      if (!file.endsWith('.json')) continue;
      const pageId = file.slice(0, -5);
      const defs = path.join(APPS, moduleName, 'web/desktop/page11', `${pageId}.defs.ts`);
      if (!statSync(defs, { throwIfNoEntry: false })?.isFile()) continue;
      const design = designOf(JSON.parse(readFileSync(path.join(bffDir, file), 'utf8')) as RawDesign);
      out.push({ design, kinds: kindsOf(defs) });
    }
  }
  return out;
}

void test('d2_326: a non-paged onLoad query is reloaded, a paged one is not, a replaced or form-read one is not, and a declared refresh stays', () => {
  const found = { clean: 0, replaced: 0, form: 0, paged: 0, declared: 0 };
  const recorded = pages();
  assert.ok(recorded.length > 0);
  for (const { design, kinds } of recorded) {
    const shared = deriveD2Shared(inputFor(design, kinds));
    const onLoad = design.endpoints.filter(item => item.kind === 'qry' && item.when === 'onLoad');
    for (const command of design.endpoints.filter(item => item.kind === 'cmd' && item.writes)) {
      const declared = design.bindings.commands.find(row => row.endpoint === command.id)?.refreshes ?? [];
      const got = shared.requests[command.id].refreshes ?? [];
      for (const id of declared) {
        assert.ok(got.includes(id), id);
        found.declared += 1;
      }
      // d2_398: a remove from a state reloads the query that replaces it, else its source, even a paged or replaced one.
      const emptied = design.bindings.updates.filter(row => row.endpoint === command.id && row.mode === 'remove').map(row => row.state);
      for (const query of onLoad) {
        if (design.bindings.updates.some(row => row.endpoint === query.id && row.mode === 'replace' && emptied.includes(row.state)) || emptied.some(state => state.startsWith(`${query.id}.`))) continue;
        const entity = command.writes?.split('.')[0] ?? '';
        const touches = Boolean(entity) && outputEntities(design, query).has(entity);
        if (paged(query) && touches && !declared.includes(query.id)) {
          assert.equal(got.includes(query.id), false);
          found.paged += 1;
        }
        if (touches && !paged(query) && replaced(design, command.id, query) && !declared.includes(query.id)) {
          assert.equal(got.includes(query.id), false);
          found.replaced += 1;
        }
        if (touches && !paged(query) && !replaced(design, command.id, query) && formReads(design, kinds, query.id) && !declared.includes(query.id)) {
          assert.equal(got.includes(query.id), false);
          found.form += 1;
        }
        if (wouldAdd(design, kinds, command, query)) {
          assert.ok(got.includes(query.id));
          found.clean += 1;
        }
      }
    }
  }
  assert.ok(found.clean > 0);
  assert.ok(found.replaced > 0);
  assert.ok(found.form > 0);
  assert.ok(found.paged > 0);
  assert.ok(found.declared > 0);
});
