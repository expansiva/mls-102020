/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/d2_314.test.ts" enhancement="_blank"/>

/**
 * Write actors come from a real L4 (the sibling app that holds the modules), not from a copied fixture.
 * The scan picks the first module that builds and has an act write, a decide write and a form write.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { parseP2Grants, readP2Processes, type P2GrantView } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources, type P2JourneyView, type P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/agentPlannerL2/steps/needs30/contracts.js';
import type { MenuStampedNode, PoolMenuFile, PoolNeedsPage, PoolNeedsWrite } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.join(HERE, '../../../../../mls-102047/l4');
const AT = new Date(Date.UTC(2026, 11, 8, 12, 0, 0));
const SKIP = new Set(['agendaClinica']);

type Write = PoolNeedsWrite & { actors?: string[] };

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

function tryLoad(moduleDir: string): Loaded | undefined {
  try {
    return load(moduleDir);
  } catch {
    return undefined;
  }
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

function journeyOf(menu: PoolMenuFile, pageId: string): string[] {
  return Object.entries(menu.meta.journeys).filter(([, pages]) => pages.includes(pageId)).map(([id]) => id);
}

function actorsOf(write: Write): string[] {
  assert.ok(write.actors, `${write.entity}.${write.operation} has no actors`);
  return write.actors;
}

function sortedUnique(values: readonly string[]): boolean {
  return values.every((value, index) => value && (index === 0 || value > values[index - 1]) && values.indexOf(value) === index);
}

function stepFrom(journey: P2JourneyView, stepId: string): string {
  return `journey:${journey.journeyId}/${stepId}`;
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

function builtModules(): { loaded: Loaded; pages: PoolNeedsPage[] }[] {
  const out: { loaded: Loaded; pages: PoolNeedsPage[] }[] = [];
  for (const dir of moduleDirs()) {
    const loaded = tryLoad(dir);
    if (!loaded) continue;
    try {
      out.push({ loaded, pages: buildP2NeedsFile(loaded).pages });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!message.includes('P2_NEEDS_WRITE_ACTORS_EMPTY')) throw error;
    }
  }
  return out;
}

function writeFromKind(loaded: Loaded, write: PoolNeedsWrite, kind: string): boolean {
  return write.from.some(token => {
    const match = /^journey:([^/]+)\/(.+)$/.exec(token);
    if (!match) return false;
    const journey = loaded.sources.journeys.find(item => item.journeyId === match[1]);
    return journey?.steps.some(step => step.stepId === match[2] && step.kind === kind) ?? false;
  });
}

function formWrite(loaded: Loaded, page: PoolNeedsPage): Write | undefined {
  const node = pagesOf(loaded.menu.tree).find(item => item.id === page.pageId);
  if (!node?.organisms.some(item => item.kind === 'form')) return undefined;
  if (journeyOf(loaded.menu, page.pageId).length) return undefined;
  return page.writes.find(write => write.from.includes('organism:form')) as Write | undefined;
}

const modules = builtModules();

void test('an act write keeps the journey actor and the declared by, on the page only', () => {
  const found = modules.find(item => item.pages.some(page => page.writes.some(write => writeFromKind(item.loaded, write, 'act'))));
  assert.ok(found);
  const { loaded, pages } = found;
  let seen = 0;
  for (const page of pages) {
    for (const write of page.writes) {
      if (!writeFromKind(loaded, write, 'act')) continue;
      const actors = actorsOf(write);
      assert.ok(sortedUnique(actors), actors.join(','));
      assert.ok(actors.every(actor => page.actors.includes(actor)));
      for (const token of write.from) {
        const match = /^journey:([^/]+)\/(.+)$/.exec(token);
        if (!match) continue;
        const journey = loaded.sources.journeys.find(item => item.journeyId === match[1]);
        const step = journey?.steps.find(item => item.stepId === match[2] && item.kind === 'act');
        if (!journey || !step) continue;
        if (page.actors.includes(journey.actorRef)) assert.ok(actors.includes(journey.actorRef));
        const by = byOf(loaded.sources, step.entity, step.transitionRef || '');
        for (const actor of by) if (page.actors.includes(actor)) assert.ok(actors.includes(actor));
        seen += 1;
      }
    }
  }
  assert.ok(seen > 0);
});

void test('a decide write keeps the journey actor and the declared by', () => {
  const found = modules.find(item => item.pages.some(page => page.writes.some(write => write.operation === 'transition' && writeFromKind(item.loaded, write, 'decide'))));
  assert.ok(found);
  const { loaded, pages } = found;
  let seen = 0;
  for (const page of pages) {
    for (const write of page.writes) {
      if (write.operation !== 'transition' || !writeFromKind(loaded, write, 'decide')) continue;
      const actors = actorsOf(write);
      assert.ok(sortedUnique(actors));
      assert.ok(actors.every(actor => page.actors.includes(actor)));
      const journey = loaded.sources.journeys.find(item => write.from.includes(stepFrom(item, item.steps.find(step => step.kind === 'decide')?.stepId || '')));
      if (!journey) continue;
      if (page.actors.includes(journey.actorRef)) assert.ok(actors.includes(journey.actorRef));
      for (const actor of byOf(loaded.sources, write.entity, write.transitionRef)) {
        if (page.actors.includes(actor)) assert.ok(actors.includes(actor));
      }
      seen += 1;
    }
  }
  assert.ok(seen > 0);
});

void test('a form without a journey keeps the page actors that the grants do not bar', () => {
  const found = modules.find(item => item.pages.some(page => formWrite(item.loaded, page)));
  assert.ok(found);
  const { loaded, pages } = found;
  const page = pages.find(item => formWrite(loaded, item));
  assert.ok(page);
  const write = formWrite(loaded, page);
  assert.ok(write);
  const actors = actorsOf(write);
  assert.deepEqual(actors, expectedFormActors(write.entity, page.actors, loaded.grants));
});

void test('a role with the action that is not on the page stays out, and the case is reported', () => {
  const found = modules.find(item => item.loaded.sources.journeys.some(journey => journey.steps.some(step => step.kind === 'act' && step.effect)));
  assert.ok(found);
  const { loaded } = found;
  const journey = loaded.sources.journeys.find(item => item.steps.some(step => step.kind === 'act' && step.effect));
  assert.ok(journey);
  const outsider = 'foraDaPagina';
  const sources: P2L4Sources = {
    ...loaded.sources,
    journeys: loaded.sources.journeys.map(item => item.journeyId === journey.journeyId ? { ...item, actorRef: outsider } : item),
  };
  const reported: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => { reported.push(args.map(item => String(item)).join(' ')); };
  try {
    buildP2NeedsFile({ ...loaded, sources });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    assert.ok(message.includes('P2_NEEDS_WRITE_ACTORS_EMPTY'));
  } finally {
    console.error = original;
  }
  assert.ok(reported.some(line => line.includes('P2_NEEDS_WRITE_ACTOR_OFF_PAGE') && line.includes(outsider)));
});

void test('a write with no actor on the page does not produce needs', () => {
  const found = modules.find(item => item.pages.some(page => page.writes.length > 0));
  assert.ok(found);
  const { loaded } = found;
  const menu: PoolMenuFile = { ...loaded.menu, authorities: {} };
  assert.throws(
    () => buildP2NeedsFile({ ...loaded, menu }),
    (error: unknown) => error instanceof Error && error.message.includes('P2_NEEDS_WRITE_ACTORS_EMPTY'),
  );
});

function byOf(sources: P2L4Sources, entityId: string, transitionRef: string): string[] {
  if (!transitionRef) return [];
  return sources.entities.find(item => item.entityId === entityId)?.transitions
    .find(item => item.transitionId === transitionRef)?.by ?? [];
}

function expectedFormActors(entityId: string, pageActors: readonly string[], grants: readonly P2GrantView[]): string[] {
  const holders = [...new Set(grants
    .filter(grant => grant.entityRefs.includes(entityId) && grant.disclosure.mode !== 'aggregateOnly')
    .map(grant => grant.actorRef))]
    .filter(actor => pageActors.includes(actor))
    .sort((left, right) => left.localeCompare(right));
  if (grants.some(grant => grant.entityRefs.includes(entityId) && grant.disclosure.mode !== 'aggregateOnly')) return holders;
  return pageActors.filter(actorRef => {
    const modes = grants
      .filter(grant => grant.actorRef === actorRef && grant.entityRefs.includes(entityId))
      .map(grant => grant.disclosure.mode);
    return !(modes.length > 0 && modes.every(mode => mode === 'aggregateOnly'));
  }).sort((left, right) => left.localeCompare(right));
}
