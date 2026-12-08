/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_320.test.ts" enhancement="_blank"/>

/**
 * d2_320: a list selection the organism makes alone, whose list entity is a record fk that organism edits,
 * is the form draft. It is not an entry param. A navigation selection, and an edit that is not that fk, stay in the URL.
 * The cases are the recorded designs of the sibling app. This file names none of them.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { d2BffTypeRoot, parseD2BffType, type D2BffDesign, type D2BffEndpoint, type D2Menu, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../../../..');
const APPS = path.join(ROOT, 'mls-102047/l2');
const L4 = path.join(ROOT, 'mls-102047/l4');
const menu: D2Menu = { tree: [], authorities: {} };
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const emptyNeeds: D2Page11Needs = { organisms: {} };

interface RawDesign {
  types?: D2BffDesign['types'];
  endpoints?: D2BffEndpoint[];
  bindings?: Partial<D2BffDesign['bindings']>;
}

interface Field { type?: string; to?: readonly string[] }

function page(organisms: D2Page11Definition['organisms']): D2Page11Definition {
  return { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} };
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

function readJson<T>(file: string, fallback: T): T {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return fallback;
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

function organismIds(file: string): string[] {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return [];
  const text = readFileSync(file, 'utf8');
  const at = text.indexOf('"organisms": {');
  if (at < 0) return [];
  return [...text.slice(at).matchAll(/"([\w]+)": \{\s*"kind":/gu)].map(match => match[1]);
}

function entityOf(file: string): Ns5OntologyAnyEntity | null {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('= {');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try { return JSON.parse(text.slice(start + 2, end + 1)) as Ns5OntologyAnyEntity; } catch { return null; }
}

function entitiesOf(moduleName: string): Record<string, Ns5OntologyAnyEntity> {
  const dir = path.join(L4, moduleName, 'ontology');
  const out: Record<string, Ns5OntologyAnyEntity> = {};
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return out;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.defs.ts') || file === 'index.defs.ts') continue;
    const entity = entityOf(path.join(dir, file));
    const id = entity && 'entityId' in entity ? entity.entityId : '';
    if (id) out[id] = entity;
  }
  return out;
}

function listEntity(ref: string, design: D2BffDesign): string {
  const [endpointId, key] = ref.split('.');
  const leaf = design.endpoints.find(item => item.id === endpointId)?.output.find(row => row.name === key);
  const type = leaf ? parseD2BffType(leaf.type) : null;
  return type?.base === 'ref' ? d2BffTypeRoot(type.ref, design) : '';
}

function recordFk(pathName: string, target: string, entities: Record<string, Ns5OntologyAnyEntity>): boolean {
  const parts = pathName.split('.');
  if (parts.length !== 2 || !target) return false;
  const field = (entities[parts[0]] as { record?: { fields?: Record<string, Field> } } | undefined)?.record?.fields?.[parts[1]];
  return field?.type === 'record' && (field.to ?? []).includes(target);
}

interface Recorded {
  design: D2BffDesign;
  needs: { desktop: D2Page11Needs; mobile: D2Page11Needs };
  ids: string[];
  entities: Record<string, Ns5OntologyAnyEntity>;
}

function recorded(): Recorded[] {
  const out: Recorded[] = [];
  for (const moduleName of readdirSync(APPS)) {
    const bffDir = path.join(APPS, moduleName, 'pipeline/agentDefsL2/bff');
    if (!statSync(bffDir, { throwIfNoEntry: false })?.isDirectory()) continue;
    const entities = entitiesOf(moduleName);
    for (const file of readdirSync(bffDir)) {
      if (!file.endsWith('.json')) continue;
      const pageId = file.slice(0, -5);
      const base = path.join(APPS, moduleName);
      const ids = organismIds(path.join(base, 'web/desktop/page11', `${pageId}.defs.ts`));
      if (ids.length === 0) continue;
      const needsDir = path.join(base, 'pipeline/agentDefsL2/page11Needs');
      out.push({
        design: designOf(JSON.parse(readFileSync(path.join(bffDir, file), 'utf8')) as RawDesign),
        needs: {
          desktop: readJson(path.join(needsDir, `${pageId}Desktop.json`), emptyNeeds),
          mobile: readJson(path.join(needsDir, `${pageId}Mobile.json`), emptyNeeds),
        },
        ids,
        entities,
      });
    }
  }
  return out;
}

function inputFor(row: Recorded): D2SharedDeriveInput {
  const organisms: D2Page11Definition['organisms'] = {};
  for (const id of row.ids) organisms[id] = { kind: 'detail', text: '', intents: [] };
  return {
    pageId: 'page',
    page11: { desktop: page(organisms), mobile: page(organisms) },
    drafts: row.needs,
    need: { pageId: 'page', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design: row.design,
    access: { actors: [], grants: [] },
    entities: row.entities,
    siblings: [],
  };
}

function editsOf(needs: Recorded['needs'], organism: string): { edits: string[]; selects: string } {
  const desktop = needs.desktop.organisms[organism];
  const mobile = needs.mobile.organisms[organism];
  return {
    edits: [...new Set([...(desktop?.edits ?? []), ...(mobile?.edits ?? [])])],
    selects: desktop?.selects || mobile?.selects || '',
  };
}

void test('d2_320: a form choice of its own record fk is not a URL param; a list selection and an edit without that fk stay', () => {
  const found = { draft: 0, navigation: 0, editWithoutFk: 0 };
  const rows = recorded();
  assert.ok(rows.length > 0);
  for (const row of rows) {
    const shared = deriveD2Shared(inputFor(row));
    for (const selection of row.design.bindings.selections) {
      if (!('list' in selection.via)) continue;
      const entity = listEntity(selection.via.list, row.design);
      if (!entity) continue;
      const param = `${entity[0].toLowerCase()}${entity.slice(1)}Id`;
      const { edits, selects } = editsOf(row.needs, selection.organism);
      const fk = edits.find(pathName => recordFk(pathName, entity, row.entities));
      const draft = selects === '' && Boolean(fk);
      const effect = shared.entry.params[param]?.effect ?? '';
      if (draft) {
        assert.equal(shared.entry.params[param], undefined, param);
        assert.equal(shared.states[`selected${entity}`], undefined);
        const field = fk!.split('.').pop() ?? '';
        assert.equal(shared.entry.params[field], undefined, field);
        found.draft += 1;
      } else if (selects !== '') {
        assert.ok(effect.startsWith('select:'), param);
        found.navigation += 1;
      } else if (edits.length > 0) {
        assert.ok(effect.startsWith('select:'), param);
        found.editWithoutFk += 1;
      } else {
        assert.ok(effect.startsWith('select:'), param);
      }
    }
  }
  assert.equal(found.draft, 3);
  assert.ok(found.navigation > 0);
  assert.ok(found.editWithoutFk > 0);
});
