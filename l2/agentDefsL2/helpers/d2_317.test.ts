/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_317.test.ts" enhancement="_blank"/>

/**
 * A create that registers a person asks for the platform identification fields and drops the foreign key.
 * The scan uses the sibling app's L4 and names no module, page or entity. One pair passes the five
 * conditions; one pair fails because something else creates the role.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf, type D2ModuleRegistration } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { createRegistersPerson, requiredRecordFieldsTo } from '/_102020_/l2/helpers/createRegistersPerson.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.join(HERE, '../../../../mls-102047/l4');
const SKIP = new Set(['agendaClinica']);
const PERSON_FIELDS = ['name', 'docType', 'docId', 'countryCode'];
const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };

interface PageWrite { entity?: string; operation?: string }
interface Loaded {
  entities: Record<string, Ns5OntologyAnyEntity>;
  registration: D2ModuleRegistration;
}

function parse(file: string): unknown {
  const text = readFileSync(file, 'utf8');
  const start = text.indexOf('= {');
  if (start < 0) return undefined;
  return JSON.parse(text.slice(start + 2, text.lastIndexOf('}') + 1));
}

function load(dir: string): Loaded {
  const entities: Record<string, Ns5OntologyAnyEntity> = {};
  for (const name of readdirSync(path.join(dir, 'ontology'))) {
    if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
    const row = parse(path.join(dir, 'ontology', name)) as { entityId?: string } | undefined;
    if (row?.entityId) entities[row.entityId] = row as Ns5OntologyAnyEntity;
  }
  const journeys: unknown[] = [];
  const journeyDir = path.join(dir, 'journeys');
  if (statSync(journeyDir, { throwIfNoEntry: false })?.isDirectory()) {
    for (const name of readdirSync(journeyDir)) {
      if (!name.endsWith('.defs.ts') || name === 'index.defs.ts') continue;
      const row = parse(path.join(journeyDir, name));
      if (row) journeys.push(row);
    }
  }
  const needsFile = path.join(dir, 'pool/l2/needs30-draft.json');
  const pages = statSync(needsFile, { throwIfNoEntry: false })?.isFile()
    ? ((JSON.parse(readFileSync(needsFile, 'utf8')) as { needs?: { pages?: { pageId: string; writes?: PageWrite[] }[] } }).needs?.pages ?? [])
    : [];
  return { entities, registration: { journeys, pages } };
}

function modules(): Loaded[] {
  return readdirSync(L4).filter(name => !SKIP.has(name)).map(name => path.join(L4, name)).filter(dir => {
    try { return statSync(dir).isDirectory() && statSync(path.join(dir, 'ontology')).isDirectory(); } catch { return false; }
  }).sort().map(load);
}

function leaf(entityId: string, field: string): D2BffLeaf {
  return { name: field, type: 'string', origin: { kind: 'field', paths: [`${entityId}.${field}`] } };
}

function design(entityId: string, input: D2BffLeaf[]): D2BffDesign {
  return {
    types: [],
    endpoints: [{ id: 'criar', kind: 'cmd', when: 'criar', writes: `${entityId}.create`, input, output: [], rules: [], jsdoc }],
    bindings,
  };
}

function shaped(loaded: Loaded, entityId: string, input: D2BffLeaf[], registration = true): D2BffDesign {
  const facts = registration ? { registration: { ...loaded.registration, pageId: '' } } : {};
  return normalizeD2BffDesign(design(entityId, input), loaded.entities, '', facts);
}

function namesOf(loaded: Loaded, entityId: string, input: D2BffLeaf[], registration = true): string[] {
  return shaped(loaded, entityId, input, registration).endpoints[0].input.map(item => item.name);
}

function hasContact(entity: unknown): boolean {
  const capabilities = (entity as { capabilities?: unknown } | undefined)?.capabilities;
  return Boolean(capabilities && typeof capabilities === 'object' && !Array.isArray(capabilities) && Object.prototype.hasOwnProperty.call(capabilities, 'link.contact'));
}

const loaded = modules();

void test('a real create that registers a person asks for the identification and drops the foreign key', () => {
  assert.ok(loaded.length > 0);
  let passed = 0;
  let blocked = 0;
  for (const module of loaded) {
    for (const [entityId, written] of Object.entries(module.entities)) {
      for (const [roleId, role] of Object.entries(module.entities)) {
        const fkNames = requiredRecordFieldsTo(written, roleId);
        if (!fkNames.length || roleId === entityId) continue;
        const input = [leaf(entityId, fkNames[0]), leaf(entityId, 'version')];
        const plain = namesOf(module, entityId, input, false);
        const fkStays = plain.some(name => name === fkNames[0] || name.endsWith(`.${fkNames[0]}`));
        const registers = createRegistersPerson({
          written, role, roleId,
          journeys: module.registration.journeys,
          pages: module.registration.pages,
          routeReceivesFk: fkStays,
        });
        const names = namesOf(module, entityId, input);
        if (registers) {
          passed += 1;
          const out = shaped(module, entityId, input);
          const byName = new Map(out.endpoints[0].input.map(item => [item.name, item]));
          for (const field of PERSON_FIELDS) assert.ok(byName.has(field), field);
          assert.equal(byName.get('name')?.optional, undefined);
          assert.equal(byName.get('countryCode')?.type, 'string');
          assert.equal(byName.get('docId')?.optional, true);
          assert.match(byName.get('docType')?.type ?? '', /'CPF'/u);
          if (hasContact(role)) {
            assert.equal(byName.get('contacts')?.type, 'ContactChannelInput[]');
            assert.equal(byName.get('contacts')?.optional, true);
            assert.ok(out.types.some(type => type.name === 'ContactChannelInput'));
          }
          for (const name of plain) if (name !== 'version') assert.equal(names.includes(name), false);
          assert.equal(names.includes('contacts'), hasContact(role));
          const bare = namesOf(module, entityId, [leaf(entityId, 'version')]);
          for (const field of PERSON_FIELDS) assert.equal(bare.includes(field), false);
        } else {
          blocked += 1;
          for (const field of PERSON_FIELDS) assert.equal(names.includes(field), false);
          for (const name of plain) assert.ok(names.includes(name));
        }
      }
    }
  }
  assert.ok(passed >= 1, `pairs ${passed}`);
  assert.ok(blocked >= 1, `blocked ${blocked}`);
});
