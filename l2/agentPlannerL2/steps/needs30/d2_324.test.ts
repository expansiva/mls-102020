/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/d2_324.test.ts" enhancement="_blank"/>

/**
 * A form page without a journey takes write actors from grants, and only from the roles already on the page.
 * The scan uses the sibling app that holds the modules. It does not name a module, a page or a role.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuStampedNode, PoolMenuFile, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';
import { parseP2Grants, readP2Processes, type P2GrantView } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/agentPlannerL2/steps/needs30/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.join(HERE, '../../../../../mls-102047/l4');
const AT = new Date(Date.UTC(2026, 11, 8, 12, 0, 0));
const SKIP = new Set(['agendaClinica']);

interface Loaded extends P2BuildNeedsInput {
  moduleDir: string;
}

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(file);
  return parsed;
}

function names(root: string, sub: string): string[] {
  return readdirSync(path.join(root, sub))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort();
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
    moduleDir,
    sources,
    menu,
    processes: readP2Processes(defs(path.join(moduleDir, 'workflows.defs.ts'))),
    grants: parseP2Grants(access),
    now: AT,
  };
}

function moduleDirs(): string[] {
  return readdirSync(L4)
    .filter(name => !SKIP.has(name))
    .map(name => path.join(L4, name))
    .filter(dir => {
      try {
        return statSync(dir).isDirectory() && statSync(path.join(dir, 'access.defs.ts')).isFile();
      } catch {
        return false;
      }
    })
    .sort();
}

function pagesOf(nodes: readonly MenuStampedNode[]): { id: string; organisms: { kind: string }[] }[] {
  const out: { id: string; organisms: { kind: string }[] }[] = [];
  const walk = (list: readonly MenuStampedNode[]) => {
    for (const node of list) {
      if (node.kind === 'page') out.push({ id: node.id, organisms: node.organisms });
      else walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

function pagesNamed(map: Readonly<Record<string, readonly string[]>> | undefined, pageId: string): string[] {
  return Object.entries(map || {}).filter(([, pages]) => pages.includes(pageId)).map(([id]) => id);
}

function onPageHolders(entityId: string, pageActors: readonly string[], grants: readonly P2GrantView[]): string[] {
  return [...new Set(grants
    .filter(grant => grant.entityRefs.includes(entityId) && grant.disclosure.mode !== 'aggregateOnly' && pageActors.includes(grant.actorRef))
    .map(grant => grant.actorRef))]
    .sort((left, right) => left.localeCompare(right));
}

function offPageHolders(entityId: string, pageActors: readonly string[], grants: readonly P2GrantView[]): string[] {
  return [...new Set(grants
    .filter(grant => grant.entityRefs.includes(entityId) && grant.disclosure.mode !== 'aggregateOnly' && !pageActors.includes(grant.actorRef))
    .map(grant => grant.actorRef))];
}

void test('a form without a journey keeps only the grant holders who are already on the page', () => {
  const reported: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => { reported.push(args.map(item => String(item)).join(' ')); };
  const cases: { pageId: string; entity: string; actors: string[]; off: string[] }[] = [];
  try {
    for (const dir of moduleDirs()) {
      let loaded: Loaded;
      try {
        loaded = load(dir);
      } catch {
        continue;
      }
      let pages: PoolNeedsPage[];
      try {
        pages = buildP2NeedsFile(loaded).pages;
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (!message.includes('P2_NEEDS_WRITE_ACTORS_EMPTY')) throw error;
        continue;
      }
      for (const page of pages) {
        const node = pagesOf(loaded.menu.tree).find(item => item.id === page.pageId);
        if (!node?.organisms.some(item => item.kind === 'form')) continue;
        if (pagesNamed(loaded.menu.meta.journeys, page.pageId).length) continue;
        for (const entityId of pagesNamed(loaded.menu.meta.records, page.pageId)) {
          const off = offPageHolders(entityId, page.actors, loaded.grants);
          if (!off.length) continue;
          const write = page.writes.find(item => item.entity === entityId && item.from.includes('organism:form'));
          assert.ok(write, `${page.pageId} ${entityId}`);
          const actors = (write as { actors?: string[] }).actors;
          assert.ok(actors);
          assert.deepEqual(actors, onPageHolders(entityId, page.actors, loaded.grants));
          assert.ok(actors.length > 0);
          assert.ok(actors.every(actor => page.actors.includes(actor)));
          assert.ok(off.every(actor => !actors.includes(actor)));
          cases.push({ pageId: page.pageId, entity: entityId, actors, off });
        }
      }
    }
  } finally {
    console.error = original;
  }
  assert.ok(cases.length >= 2, `form pages with an off-page grant holder: ${cases.length}`);
  for (const item of cases) {
    const noise = reported.filter(line => line.includes('P2_NEEDS_WRITE_ACTOR_OFF_PAGE') && line.includes(item.pageId) && item.off.some(actor => line.includes(actor)));
    assert.deepEqual(noise, [], item.pageId);
  }
});
