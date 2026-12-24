/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_328.test.ts" enhancement="_blank"/>

/**
 * A form that edits a record foreign key gains list<R> when the page has no query of R (d2_328).
 * The scan uses the sibling app's L4 and approved designs and names no module, page or entity.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import {
  d2FormChoiceSkips, normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf, type D2BffNormalizeFacts, type D2Grant, type D2NeedPage,
} from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, '../../../../mls-102047');
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };

function parse(file: string): unknown {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('= {');
  if (start < 0) return undefined;
  return JSON.parse(text.slice(start + 2, text.lastIndexOf('}') + 1));
}

function entitiesOf(dir: string): Record<string, Ns5OntologyAnyEntity> {
  const entities: Record<string, Ns5OntologyAnyEntity> = {};
  for (const name of readdirSync(path.join(dir, 'ontology'))) {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
    const row = parse(path.join(dir, 'ontology', name)) as { entityId?: string } | undefined;
    if (row?.entityId) entities[row.entityId] = row as Ns5OntologyAnyEntity;
  }
  return entities;
}

function grantsOf(dir: string): D2Grant[] {
  const access = parse(path.join(dir, 'access.defs.ts')) as { grants?: D2Grant[] } | undefined;
  return access?.grants ?? [];
}

function pagesOf(moduleDir: string): D2NeedPage[] {
  const file = path.join(moduleDir, 'pool/l2/needs30-draft.json');
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return [];
  return (JSON.parse(readFileSync(file, 'utf8')) as { needs?: { pages?: D2NeedPage[] } }).needs?.pages ?? [];
}

function journeysOf(dir: string): unknown[] {
  const journeyDir = path.join(dir, 'journeys');
  if (!statSync(journeyDir, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(journeyDir).flatMap(name => {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') return [];
    const row = parse(path.join(journeyDir, name));
    return row ? [row] : [];
  });
}

function formsOf(pipeline: string, pageId: string): NonNullable<D2BffNormalizeFacts['forms']> {
  const forms: NonNullable<D2BffNormalizeFacts['forms']> = [];
  for (const device of ['Desktop', 'Mobile']) {
    const file = path.join(pipeline, 'page11Needs', `${pageId}${device}.json`);
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) continue;
    const needs = JSON.parse(readFileSync(file, 'utf8')) as D2Page11Needs;
    for (const [organism, row] of Object.entries(needs.organisms ?? {})) {
      forms.push({ organism, edits: row.edits, writes: row.submits.map(submit => submit.write) });
    }
  }
  return forms;
}

function readsRole(design: D2BffDesign, roleId: string): boolean {
  const visit = (rows: readonly D2BffLeaf[], seen: Set<string>): boolean => rows.some(leaf => {
    if (leaf.origin?.kind === 'field' && leaf.origin.paths.some(item => item.split('.')[0] === roleId)) return true;
    const ref = /^([A-Z][A-Za-z0-9]*)\[\]$/u.exec(leaf.type)?.[1];
    if (!ref || seen.has(ref)) return false;
    const type = design.types.find(item => item.name === ref);
    return Boolean(type && visit(type.fields, new Set([...seen, ref])));
  });
  return design.endpoints.some(endpoint => endpoint.kind === 'qry' && visit(endpoint.output, new Set()));
}

void test('a form that chooses a role gains list<R>', () => {
  let added = 0;
  let already = 0;
  const gainedIds: string[] = [];
  const modules = readdirSync(path.join(APP, 'l4')).map(name => path.join(APP, 'l4', name)).filter(dir => {
    try { return statSync(dir).isDirectory() && statSync(path.join(dir, 'ontology')).isDirectory(); } catch { return false; }
  });
  assert.ok(modules.length > 0);
  for (const dir of modules) {
    const moduleName = path.basename(dir);
    const pipeline = path.join(APP, 'l2', moduleName, 'pipeline/agentDefsL2');
    const bffDir = path.join(pipeline, 'bff');
    if (!statSync(bffDir, { throwIfNoEntry: false })?.isDirectory()) continue;
    const entities = entitiesOf(dir);
    const grants = grantsOf(dir);
    const pages = pagesOf(dir);
    const journeys = journeysOf(dir);
    for (const file of readdirSync(bffDir)) {
      if (!file.endsWith('.json')) continue;
      const pageId = file.slice(0, -'.json'.length);
      const page = pages.find(item => item.pageId === pageId);
      if (!page) continue;
      const stored = JSON.parse(readFileSync(path.join(bffDir, file), 'utf8')) as D2BffDesign;
      const facts: D2BffNormalizeFacts = {
        writes: page.writes,
        registration: { journeys, pages: pages.map(item => ({ pageId: item.pageId, writes: item.writes })), pageId },
        forms: formsOf(pipeline, pageId),
        actors: page.actors,
        grants,
      };
      const before = new Set(stored.endpoints.map(endpoint => endpoint.id));
      const out = normalizeD2BffDesign(stored, entities, '', facts);
      const again = normalizeD2BffDesign(out, entities, '', facts);
      assert.deepEqual(again.endpoints.map(endpoint => endpoint.id), out.endpoints.map(endpoint => endpoint.id));
      const gained = out.endpoints.filter(endpoint => !before.has(endpoint.id));
      assert.deepEqual(again.endpoints.filter(endpoint => !before.has(endpoint.id)), gained);
      const coveredBefore = new Set<string>();
      for (const roleId of Object.keys(entities)) if (readsRole(stored, roleId)) coveredBefore.add(roleId);
      for (const endpoint of gained) {
        added += 1;
        gainedIds.push(endpoint.id);
        assert.equal(endpoint.kind, 'qry');
        assert.equal(endpoint.when, 'onLoad');
        assert.deepEqual(endpoint.input, []);
        assert.deepEqual(endpoint.rules, []);
        assert.equal(endpoint.output.length, 1);
        assert.equal(endpoint.output[0].name, 'options');
        assert.equal(endpoint.output[0].origin, undefined);
        const typeName = endpoint.output[0].type.replace(/\[\]$/u, '');
        assert.equal(endpoint.output[0].type, `${typeName}[]`);
        const type = out.types.find(item => item.name === typeName);
        assert.ok(type);
        assert.equal(type.fields.length, 2);
        assert.equal(type.fields[0].name, 'id');
        assert.equal(type.fields[0].origin?.kind, 'field');
        const roleId = type.fields[0].origin?.paths[0]?.split('.')[0] ?? '';
        assert.equal(endpoint.id, `list${roleId}`);
        // d2_335 adds list<R> for an onLoad record id even when another query reads a field of R.
        const display = (entities[roleId] as { displayField?: string } | undefined)?.displayField ?? '';
        assert.equal(type.fields[1].name, display);
        assert.deepEqual(type.fields[1].origin, { kind: 'field', paths: [`${roleId}.${display}`] });
        assert.ok(endpoint.jsdoc.purpose && endpoint.jsdoc.input && endpoint.jsdoc.processing && endpoint.jsdoc.output);
        const reads = out.bindings.organisms.filter(row => row.reads === `${endpoint.id}.options`);
        assert.ok(reads.length >= 1);
      }
      if (coveredBefore.size) already += 1;
    }
  }
  assert.equal(added, 15, `added ${added}: ${gainedIds.join(',')}`);
  assert.ok(already >= 1, `already ${already}`);
});

function leaf(path: string, kind: 'field' | 'context' = 'field'): D2BffLeaf {
  return { name: path.split('.').slice(1).join('.') || 'id', type: 'string', origin: { kind, paths: kind === 'field' ? [path] : [] } };
}

function parentDesign(input: D2BffLeaf[], query: D2BffLeaf[] = []): D2BffDesign {
  return {
    types: [],
    endpoints: [
      { id: 'criar', kind: 'cmd', when: 'criar', writes: 'Parent.create', input, output: [], rules: [], jsdoc },
      ...(query.length ? [{ id: 'ler', kind: 'qry' as const, when: 'onLoad', input: [], output: query, rules: [], jsdoc }] : []),
    ],
    bindings,
  };
}

const choice = { displayField: 'label', record: { fields: { id: { type: 'string', required: true }, label: { type: 'string', required: true } } } } as unknown as Ns5OntologyAnyEntity;
const parent = { record: { fields: { choiceId: { type: 'record', required: true, to: 'Choice' } } } } as unknown as Ns5OntologyAnyEntity;
const entities = { Parent: parent, Choice: choice };
const formFacts = (grants: D2Grant[]): D2BffNormalizeFacts => ({
  forms: [{ organism: 'editor', edits: ['Parent.choiceId'], writes: ['Parent.create'] }],
  actors: ['actor'],
  grants,
});

void test('a display field the page actor cannot read is recorded and adds no query', () => {
  const hidden: D2Grant[] = [{ grantId: 'g', actorRef: 'actor', entityRefs: ['Choice'], disclosure: { mode: 'fieldsOnly', allowedFields: ['Choice.id'] } }];
  const out = normalizeD2BffDesign(parentDesign([leaf('Parent.choiceId')]), entities, '', formFacts(hidden));
  assert.equal(out.endpoints.some(endpoint => endpoint.id === 'listChoice'), false);
  assert.deepEqual(d2FormChoiceSkips(out), [{ entity: 'Choice', field: 'label' }]);
  const open: D2Grant[] = [{ grantId: 'g', actorRef: 'actor', entityRefs: ['Choice'], disclosure: { mode: 'fullRecord' } }];
  const listed = normalizeD2BffDesign(parentDesign([leaf('Parent.choiceId')]), entities, '', formFacts(open));
  assert.equal(listed.endpoints.some(endpoint => endpoint.id === 'listChoice'), true);
  assert.deepEqual(listed.bindings.organisms, [{ organism: 'editor', reads: 'listChoice.options' }]);
  const context = normalizeD2BffDesign(parentDesign([leaf('Parent.choiceId', 'context')]), entities, '', formFacts(open));
  assert.equal(context.endpoints.some(endpoint => endpoint.id === 'listChoice'), false);
  const present = normalizeD2BffDesign(parentDesign([leaf('Parent.choiceId')], [leaf('Choice.id'), leaf('Choice.label')]), entities, '', formFacts(open));
  assert.equal(present.endpoints.some(endpoint => endpoint.id === 'listChoice'), false);
});

void test('d2_396 s3: a key split by its act keeps the choice list of the bare key', () => {
  const open: D2Grant[] = [{ grantId: 'g', actorRef: 'actor', entityRefs: ['Choice'], disclosure: { mode: 'fullRecord' } }];
  const listed = (writes: string) => {
    const design = parentDesign([leaf('Parent.choiceId')]);
    const out = normalizeD2BffDesign({ ...design, endpoints: design.endpoints.map(endpoint => ({ ...endpoint, writes })) }, entities, '', {
      ...formFacts(open), forms: [{ organism: 'editor', edits: ['Parent.choiceId'], writes: [writes] }],
    });
    return { list: out.endpoints.find(endpoint => endpoint.id === 'listChoice'), organisms: out.bindings.organisms };
  };
  const bare = listed('Parent.update');
  assert.ok(bare.list);
  assert.deepEqual(listed('Parent.update+reassignParent'), bare);
});
