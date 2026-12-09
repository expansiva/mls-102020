/// <mls fileReference="_102020_/l2/helpers/needs/d2_343.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { PoolMenuFile, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';
import { parseP2Grants, readP2Processes, type P2GrantView } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources, type P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/helpers/needs/build.js';
import { derivedPathStays, grantShowsPath, isIdentity, isMdmPlatformPath } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';
import { d2BffL4Slice, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.join(HERE, '../../../../mls-102047/l4');
const AT = new Date(Date.UTC(2026, 11, 9, 12, 0, 0));

interface Loaded extends P2BuildNeedsInput {
  sources: P2L4Sources;
  grants: P2GrantView[];
}

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(file);
  return parsed;
}

function names(root: string, sub: string): string[] {
  return readdirSync(path.join(root, sub)).filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts').sort();
}

function load(moduleDir: string): Loaded {
  const access = defs(path.join(moduleDir, 'access.defs.ts'));
  const moduleArtifact = defs(path.join(moduleDir, 'module.defs.ts')) as { moduleName?: string; userLanguage?: string };
  const sources = parseP2L4Sources({
    moduleName: moduleArtifact.moduleName,
    userLanguage: moduleArtifact.userLanguage,
    journeyIndex: defs(path.join(moduleDir, 'journeys/index.defs.ts')),
    journeys: names(moduleDir, 'journeys').map(name => defs(path.join(moduleDir, 'journeys', name))),
    access,
    ontologyIndex: defs(path.join(moduleDir, 'ontology/index.defs.ts')),
    ontologyEntities: names(moduleDir, 'ontology').map(name => defs(path.join(moduleDir, 'ontology', name))),
  });
  const menu = JSON.parse(readFileSync(path.join(moduleDir, 'pool/l2/web/menu.json'), 'utf8')) as PoolMenuFile;
  return {
    sources,
    menu,
    processes: readP2Processes(defs(path.join(moduleDir, 'workflows.defs.ts'))),
    grants: parseP2Grants(access),
    now: AT,
  };
}

function moduleDirs(): string[] {
  return readdirSync(L4).map(name => path.join(L4, name)).filter(dir => {
    try { return statSync(dir).isDirectory() && statSync(path.join(dir, 'access.defs.ts')).isFile(); } catch { return false; }
  }).sort();
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown): string { return typeof value === 'string' ? value : ''; }

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function spared(pathName: string): boolean {
  return isIdentity(pathName) || isMdmPlatformPath(pathName);
}

/** Derived leaves the needs walk keeps before the grant filter: not platform, not id or version, not a container. */
function derivedNames(entity: Ns5OntologyAnyEntity): string[] {
  const names: string[] = [];
  const walk = (fields: Record<string, unknown>, platform: boolean, prefix: string): void => {
    for (const [id, raw] of Object.entries(fields)) {
      const field = record(raw);
      const nextPlatform = platform || text(field.owner) === 'platform';
      const next = prefix ? `${prefix}.${id}` : id;
      const nested = field.fields;
      const container = isRecord(nested) && Object.keys(nested).length > 0;
      if (!nextPlatform && field.derived === true && id !== 'id' && id !== 'version' && !container) names.push(next);
      if (isRecord(nested)) walk(nested, nextPlatform, next);
    }
  };
  walk(record(record(entity.record).fields), false, '');
  return names;
}

function onEntity(grants: readonly P2GrantView[], actor: string, entityId: string): P2GrantView[] {
  return grants.filter(grant => grant.actorRef === actor && grant.entityRefs.includes(entityId));
}

/** Grant rule without the identity and platform exemption. */
function grantKeeps(pathName: string, actors: readonly string[], grants: readonly P2GrantView[]): boolean {
  const entityId = pathName.split('.')[0];
  return actors.every(actor => {
    const rows = onEntity(grants, actor, entityId);
    if (rows.length > 0 && rows.every(grant => grant.disclosure.mode === 'aggregateOnly')) return true;
    return rows.some(grant => grantShowsPath(grant.disclosure, pathName));
  });
}

/** Same rule as the needs filter: identity and MDM platform paths stay; otherwise every actor sees the path. */
function kept(pathName: string, actors: readonly string[], grants: readonly P2GrantView[]): boolean {
  return spared(pathName) || grantKeeps(pathName, actors, grants);
}

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

function derivedLeaf(entities: Record<string, Ns5OntologyAnyEntity>, fullPath: string): boolean {
  const [entityId, ...parts] = fullPath.split('.');
  let fields: Record<string, unknown> | undefined = record(record(entities[entityId]).record).fields as Record<string, unknown> | undefined;
  let field: Record<string, unknown> | undefined;
  for (const part of parts) {
    field = record(fields?.[part]);
    if (!fields?.[part]) return false;
    fields = isRecord(field.fields) ? field.fields : undefined;
  }
  return field?.derived === true && !isRecord(field?.fields);
}

function slicePaths(entities: Record<string, Ns5OntologyAnyEntity>, page: PoolNeedsPage, grants: readonly P2GrantView[] | undefined): string[] {
  const need: D2NeedPage = {
    pageId: page.pageId,
    actors: page.actors,
    reads: page.reads.map(read => ({ entity: read.entity, derived: [...read.derived], from: read.from })),
    writes: page.writes.map(write => ({ entity: write.entity, operation: write.operation, ...(write.transitionRef ? { transitionRef: write.transitionRef } : {}) })),
  };
  const slice = d2BffL4Slice(entities, {}, need, [], grants);
  return Object.values(slice.entities).flatMap(entity => ((entity as { fields?: Array<{ path: string }> }).fields ?? []).map(field => field.path));
}

void test('a derived field stays on a page only when every role sees it, and a full record stays whole', () => {
  let dropped = 0;
  let keptOnFullRecord = 0;
  let aggregateKept = 0;
  let sliceDroppedDerived = 0;
  let sliceKeptHiddenPlain = 0;
  for (const dir of moduleDirs()) {
    let loaded: Loaded;
    try { loaded = load(dir); } catch { continue; }
    const entities = Object.fromEntries(loaded.sources.ontologyEntities.map(entity => [entity.entityId, entity])) as Record<string, Ns5OntologyAnyEntity>;
    let pages: PoolNeedsPage[];
    try { pages = buildP2NeedsFile(loaded).pages; } catch { continue; }
    for (const page of pages) {
      for (const read of page.reads) {
        const entity = entities[read.entity];
        if (!entity) continue;
        const names = derivedNames(entity);
        const expected = names.filter(name => kept(`${read.entity}.${name}`, page.actors, loaded.grants));
        assert.deepEqual(sorted(read.derived), sorted(expected), page.pageId);
        const hidden = names.filter(name => !expected.includes(name));
        dropped += hidden.length;
        const full = page.actors.length > 0 && page.actors.every(actor => onEntity(loaded.grants, actor, read.entity).some(grant => grant.disclosure.mode === 'fullRecord' && !(grant.disclosure.deniedFields ?? []).length));
        if (full && names.length) {
          assert.deepEqual(sorted(read.derived), sorted(names), page.pageId);
          if (hidden.length === 0) keptOnFullRecord += names.length;
        }
        const aggregateOnly = page.actors.length > 0 && page.actors.every(actor => {
          const rows = onEntity(loaded.grants, actor, read.entity);
          return rows.length > 0 && rows.every(grant => grant.disclosure.mode === 'aggregateOnly');
        });
        if (aggregateOnly && names.length) {
          assert.deepEqual(sorted(read.derived), sorted(names), page.pageId);
          aggregateKept += names.length;
        }
        if (!hidden.length) continue;
        const withGrants = slicePaths(entities, page, loaded.grants);
        const plain = slicePaths(entities, page, undefined);
        for (const name of hidden) {
          const fullPath = `${read.entity}.${name}`;
          assert.equal(plain.includes(fullPath), true, fullPath);
          assert.equal(withGrants.includes(fullPath), false, fullPath);
          sliceDroppedDerived += 1;
        }
        const plainOnly = plain.filter(item => !withGrants.includes(item));
        assert.ok(plainOnly.every(item => derivedLeaf(entities, item)));
        const hiddenPlain = plain.filter(item => item.startsWith(`${read.entity}.`) && !derivedLeaf(entities, item) && !kept(item, page.actors, loaded.grants));
        if (hiddenPlain.length) {
          assert.ok(hiddenPlain.every(item => withGrants.includes(item)));
          sliceKeptHiddenPlain += hiddenPlain.length;
        }
      }
    }
  }
  assert.ok(dropped > 0);
  assert.ok(keptOnFullRecord > 0);
  assert.ok(aggregateKept > 0);
  assert.ok(sliceDroppedDerived > 0);
  assert.ok(sliceKeptHiddenPlain > 0);
});

void test('a fieldsOnly role keeps identity and platform paths on an mdm entity', () => {
  let seen = 0;
  for (const dir of moduleDirs()) {
    let loaded: Loaded;
    try { loaded = load(dir); } catch { continue; }
    const entities = Object.fromEntries(loaded.sources.ontologyEntities.map(entity => [entity.entityId, entity])) as Record<string, Ns5OntologyAnyEntity>;
    let pages: PoolNeedsPage[];
    try { pages = buildP2NeedsFile(loaded).pages; } catch { continue; }
    for (const page of pages) {
      for (const read of page.reads) {
        if (read.family !== 'mdm') continue;
        const entity = entities[read.entity];
        if (!entity) continue;
        const idPath = `${read.entity}.id`;
        if (grantKeeps(idPath, page.actors, loaded.grants)) continue;
        const fieldsOnly = page.actors.some(actor => onEntity(loaded.grants, actor, read.entity).some(grant => grant.disclosure.mode === 'fieldsOnly'));
        if (!fieldsOnly) continue;
        const plain = slicePaths(entities, page, undefined);
        const platform = plain.filter(item => item.startsWith(`${read.entity}.details.identification.`) || item.startsWith(`${read.entity}.details.base.`));
        if (!platform.length || !plain.includes(idPath) || !plain.includes(`${read.entity}.version`)) continue;
        const slice = slicePaths(entities, page, loaded.grants);
        for (const path of [idPath, `${read.entity}.version`, ...platform]) {
          assert.equal(slice.includes(path), true, path);
          assert.equal(derivedPathStays(path, page.actors, loaded.grants), true, path);
        }
        for (const name of ['id', 'version', ...platform.map(item => item.slice(read.entity.length + 1))]) {
          assert.equal(read.derived.includes(name), derivedNames(entity).includes(name), `${read.entity}.${name}`);
        }
        seen += 1;
      }
    }
  }
  assert.ok(seen > 0);
});
