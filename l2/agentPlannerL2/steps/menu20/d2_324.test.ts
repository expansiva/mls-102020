/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_324.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuNode, MenuPageNode, MenuStampedNode, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';
import { P2_MENU_DEVICE } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import {
  actorAuthorityKey,
  P2_MENU_SCHEMA_VERSION,
  parseP2Grants,
  readP2Processes,
  splitMenuPagesByAccess,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { collectP2NeedsPages } from '/_102020_/l2/helpers/needs/build.js';
import {
  parseP2L4Sources,
  type P2L4Sources,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.resolve(HERE, '../../../../../mls-102047/l4');

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(`unreadable ${file}`);
  return parsed;
}

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'action') continue;
    out[key] = strip(item);
  }
  return out;
}

interface Loaded {
  draft: MenuV2;
  grants: P2GrantView[];
  sources: P2L4Sources;
  processes: ReturnType<typeof readP2Processes>;
}

function loadModule(moduleName: string): Loaded {
  const root = path.join(L4, moduleName);
  const access = defs(path.join(root, 'access.defs.ts'));
  const ontologyIndex = defs(path.join(root, 'ontology/index.defs.ts'));
  const ontologyEntities = readdirSync(path.join(root, 'ontology'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .map(name => defs(path.join(root, 'ontology', name)));
  const journeys = readdirSync(path.join(root, 'journeys'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .map(name => defs(path.join(root, 'journeys', name)));
  const menu = JSON.parse(readFileSync(path.join(root, 'pool/l2/web/menu.json'), 'utf8')) as Record<string, unknown>;
  const meta = strip(menu.meta) as MenuV2['meta'];
  delete (meta as { removed?: unknown }).removed;
  return {
    draft: {
      tree: strip(menu.tree) as MenuNode[],
      authorities: menu.authorities as MenuV2['authorities'],
      meta,
    },
    grants: parseP2Grants(access),
    sources: parseP2L4Sources({ journeys, access, ontologyIndex, ontologyEntities }),
    processes: readP2Processes(defs(path.join(root, 'workflows.defs.ts'))),
  };
}

function loadRealModules(): Loaded[] {
  const loaded: Loaded[] = [];
  for (const name of readdirSync(L4)) {
    const menu = path.join(L4, name, 'pool/l2/web/menu.json');
    if (!existsSync(menu)) continue;
    try {
      loaded.push(loadModule(name));
    } catch {
      continue;
    }
  }
  return loaded;
}

function findPage(nodes: readonly MenuNode[], id: string): MenuPageNode | undefined {
  for (const node of nodes) {
    if (node.kind === 'page' && node.id === id) return node;
    if (node.kind !== 'page') {
      const child = findPage(node.children, id);
      if (child) return child;
    }
  }
  return undefined;
}

function pageIds(nodes: readonly MenuNode[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    ids.push(node.id);
    if (node.kind !== 'page') ids.push(...pageIds(node.children));
  }
  return ids;
}

function reaches(tree: readonly MenuNode[], authorities: Record<string, string[]>, actor: string, pageId: string): boolean {
  const listed = authorities[actorAuthorityKey(actor)] ?? [];
  const seen = new Set<string>();
  const walk = (node: MenuNode | undefined) => {
    if (!node) return;
    seen.add(node.id);
    if (node.kind !== 'page') for (const child of node.children) walk(child);
  };
  const byId = new Map<string, MenuNode>();
  const index = (nodes: readonly MenuNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      if (node.kind !== 'page') index(node.children);
    }
  };
  index(tree);
  for (const id of listed) walk(byId.get(id));
  if (seen.has(pageId)) return true;
  return listed.some(id => id === pageId || id.startsWith(`${pageId}_`));
}

void test('d2_324: a real L4 journey actor gains the linked page, then a different access splits it', () => {
  const modules = loadRealModules();
  assert.ok(modules.length > 0);
  let gained = 0;
  let splitSeen = false;

  for (const loaded of modules) {
    const split = splitMenuPagesByAccess(loaded.draft, {
      grants: loaded.grants,
      journeys: loaded.sources.journeys,
      processes: loaded.processes,
      sources: loaded.sources,
    });
    for (const [journeyId, pages] of Object.entries(loaded.draft.meta.journeys)) {
      const actor = loaded.sources.journeys.find(journey => journey.journeyId === journeyId)?.actorRef;
      if (!actor) continue;
      for (const pageId of pages) {
        if (!findPage(loaded.draft.tree, pageId)) continue;
        assert.equal(reaches(split.tree, split.authorities, actor, pageId), true, journeyId);
        if (!reaches(loaded.draft.tree, loaded.draft.authorities, actor, pageId)) gained += 1;
      }
    }
    if (splitSeen) continue;
    splitSeen = dividedWhenAccessDiffers(loaded);
  }

  assert.ok(gained > 0 || modules.some(proveActorGained));
  assert.equal(splitSeen, true);
});

function proveActorGained(loaded: Loaded): boolean {
  for (const journey of loaded.sources.journeys) {
    const pages = loaded.draft.meta.journeys[journey.journeyId] ?? [];
    for (const pageId of pages) {
      if (!findPage(loaded.draft.tree, pageId)) continue;
      const authorities: Record<string, string[]> = {};
      for (const [key, ids] of Object.entries(loaded.draft.authorities)) {
        authorities[key] = ids.filter(id => !reaches(loaded.draft.tree, { [key]: [id] }, key.slice('actor:'.length), pageId));
      }
      const key = actorAuthorityKey(journey.actorRef);
      if (authorities[key]?.length === 0) delete authorities[key];
      if (reaches(loaded.draft.tree, authorities, journey.actorRef, pageId)) continue;
      const split = splitMenuPagesByAccess(
        { ...loaded.draft, authorities },
        {
          grants: loaded.grants,
          journeys: loaded.sources.journeys,
          processes: loaded.processes,
          sources: loaded.sources,
        },
      );
      if (reaches(split.tree, split.authorities, journey.actorRef, pageId)) return true;
    }
  }
  return false;
}

function dividedWhenAccessDiffers(loaded: Loaded): boolean {
  for (const journey of loaded.sources.journeys) {
    const own = loaded.grants.filter(grant => grant.actorRef === journey.actorRef);
    if (!own.length) continue;
    const pages = loaded.draft.meta.journeys[journey.journeyId] ?? [];
    for (const pageId of pages) {
      if (!findPage(loaded.draft.tree, pageId)) continue;
      const sibling = `${journey.actorRef}Two`;
      const otherMode = own[0].disclosure.mode === 'fullRecord' ? 'fieldsOnly' : 'fullRecord';
      const grants: P2GrantView[] = [
        ...loaded.grants,
        ...own.map(grant => ({
          ...grant,
          grantId: `${grant.grantId}Two`,
          actorRef: sibling,
          disclosure: { ...grant.disclosure, mode: otherMode },
        })),
      ];
      const authorities: Record<string, string[]> = {};
      for (const [key, ids] of Object.entries(loaded.draft.authorities)) authorities[key] = [...ids];
      const actorKey = actorAuthorityKey(journey.actorRef);
      authorities[actorKey] = (authorities[actorKey] ?? []).filter(id => id !== pageId);
      const siblingKey = actorAuthorityKey(sibling);
      authorities[siblingKey] = [...(authorities[siblingKey] ?? []), pageId];
      assert.equal(authorities[actorKey].includes(pageId), false);
      const divided = splitMenuPagesByAccess(
        { ...loaded.draft, authorities },
        { grants, journeys: loaded.sources.journeys, processes: [], sources: loaded.sources },
      );
      const ids = pageIds(divided.tree);
      if (ids.includes(pageId)) continue;
      if (!ids.some(id => id.startsWith(`${pageId}_`))) continue;
      if (!reaches(divided.tree, divided.authorities, journey.actorRef, pageId)) continue;
      return true;
    }
  }
  return false;
}

function stamp(nodes: readonly MenuNode[]): MenuStampedNode[] {
  return nodes.map((node): MenuStampedNode => {
    if (node.kind === 'page') return { ...node, action: 'new' };
    return { ...node, action: 'new', children: stamp(node.children) };
  });
}

function needsOf(loaded: Loaded, draft: MenuV2): PoolNeedsPage[] {
  return collectP2NeedsPages({
    menu: {
      schemaVersion: P2_MENU_SCHEMA_VERSION,
      moduleName: loaded.sources.moduleName,
      userLanguage: loaded.sources.userLanguage,
      device: P2_MENU_DEVICE,
      tree: stamp(draft.tree),
      authorities: draft.authorities,
      meta: {
        journeys: draft.meta.journeys,
        processes: draft.meta.processes,
        records: draft.meta.records,
        ...(draft.meta.placements !== undefined ? { placements: draft.meta.placements } : {}),
        removed: [],
      },
    },
    sources: loaded.sources,
    grants: loaded.grants,
    processes: loaded.processes,
    now: new Date(0),
  });
}

void test('d2_324: a split page keeps the journey for a by role already on it, and a by role gains no page', () => {
  const noticed: string[] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => { noticed.push(args.map(String).join(' ')); };
  const modules = loadRealModules();
  let pages: Array<{ loaded: Loaded; page: PoolNeedsPage & { writes: Array<PoolNeedsPage['writes'][number] & { actors?: string[] }> } }> = [];
  try {
    for (const loaded of modules) {
      const split = splitMenuPagesByAccess(loaded.draft, {
        grants: loaded.grants,
        journeys: loaded.sources.journeys,
        processes: loaded.processes,
        sources: loaded.sources,
      });
      for (const page of needsOf(loaded, split)) {
        pages.push({
          loaded,
          page: page as PoolNeedsPage & { writes: Array<PoolNeedsPage['writes'][number] & { actors?: string[] }> },
        });
      }
    }
  } finally {
    console.error = previous;
  }

  const kept = pages.filter(item => item.page.writes.some(write => {
    const actors = write.actors ?? [];
    if (!write.transitionRef || actors.length === 0) return false;
    return item.page.actors.some(actor => actors.includes(actor) && byOfOtherJourney(item.loaded, write, actor));
  }));
  assert.ok(kept.length > 0);
  for (const item of pages) {
    for (const write of item.page.writes) assert.ok((write.actors ?? []).length > 0, `${item.page.pageId} ${write.transitionRef}`);
  }
  for (const line of noticed) {
    if (!line.includes('P2_NEEDS_WRITE_ACTOR_OFF_PAGE')) continue;
    const actor = /leaves off the page \[([^\]]+)\]/.exec(line)?.[1] ?? '';
    const transition = /transition ([^ ]+)/.exec(line)?.[1] ?? '';
    const still = pages.some(item => item.page.actors.includes(actor) && item.page.writes.some(write => write.transitionRef === transition && (write.actors ?? []).includes(actor)));
    assert.equal(still, true, line);
  }
  const shown = kept.find(item => item.page.pageId.endsWith(`_${item.page.actors[0]}`) && item.page.writes.filter(write => (write.actors ?? []).includes(item.page.actors[0]) && write.transitionRef).length >= 2);
  assert.ok(shown, JSON.stringify(kept.map(item => ({ page: item.page.pageId, actors: item.page.actors, writes: item.page.writes.map(write => `${write.transitionRef}:${(write.actors ?? []).join(',')}`) }))));

  let placedOnByPage = 0;
  for (const loaded of modules) {
    const before = new Set(pageIds(loaded.draft.tree));
    const split = splitMenuPagesByAccess(loaded.draft, {
      grants: loaded.grants,
      journeys: loaded.sources.journeys,
      processes: loaded.processes,
      sources: loaded.sources,
    });
    const roles = new Set<string>();
    for (const key of [...Object.keys(loaded.draft.authorities), ...Object.keys(split.authorities)]) {
      const role = /^actor:(.+)$/.exec(key)?.[1];
      if (role) roles.add(role);
    }
    for (const id of pageIds(split.tree)) {
      if (before.has(id)) continue;
      const from = [...before].filter(pageId => id.startsWith(`${pageId}_`)).sort((left, right) => right.length - left.length)[0];
      assert.ok(from, id);
      const suffix = id.slice(from.length + 1).split('_');
      for (const role of suffix) assert.equal(reaches(loaded.draft.tree, loaded.draft.authorities, role, from), true, id);
    }
    for (const pageId of pageIds(loaded.draft.tree)) {
      if (!findPage(loaded.draft.tree, pageId)) continue;
      for (const role of roles) {
        if (reaches(loaded.draft.tree, loaded.draft.authorities, role, pageId)) continue;
        if (!reaches(split.tree, split.authorities, role, pageId)) continue;
        const linked = loaded.sources.journeys.filter(journey => (loaded.draft.meta.journeys[journey.journeyId] ?? []).includes(pageId));
        assert.equal(linked.some(journey => journey.actorRef === role), true, pageId);
      }
    }
    for (const journey of loaded.sources.journeys) {
      const linked = (loaded.draft.meta.journeys[journey.journeyId] ?? []).filter(pageId => findPage(loaded.draft.tree, pageId));
      for (const pageId of linked) {
        const after = (split.meta.journeys[journey.journeyId] ?? []).filter(id => id === pageId || id.startsWith(`${pageId}_`));
        if (after.length < 2) continue;
        for (const role of roles) {
          if (role === journey.actorRef) continue;
          if (!byWrites(loaded, journey, role).length) continue;
          if (!reaches(loaded.draft.tree, loaded.draft.authorities, role, pageId)) continue;
          const onSide = after.some(id => id.endsWith(`_${role}`) && reaches(split.tree, split.authorities, role, id));
          assert.equal(onSide, true, `${journey.journeyId} ${pageId}`);
          placedOnByPage += 1;
        }
      }
    }
  }
  assert.ok(placedOnByPage > 0);
});

function byWrites(
  loaded: Loaded,
  journey: P2L4Sources['journeys'][number],
  role: string,
): Array<{ entity: string; transitionId: string }> {
  if (role === journey.actorRef) return [];
  return actWrites(journey).filter(write => {
    const by = loaded.sources.entities.find(entity => entity.entityId === write.entity)?.transitions
      .find(row => row.transitionId === write.transitionId)?.by ?? [];
    return by.includes(role);
  });
}

function actWrites(journey: P2L4Sources['journeys'][number]): Array<{ entity: string; transitionId: string }> {
  const out: Array<{ entity: string; transitionId: string }> = [];
  for (const step of journey.steps) {
    if (step.kind === 'act' && step.effect === 'transition' && step.entity && step.transitionRef) {
      out.push({ entity: step.entity, transitionId: step.transitionRef });
    }
  }
  return out;
}

function byOfOtherJourney(loaded: Loaded, write: { entity: string; transitionRef: string }, actor: string): boolean {
  const by = loaded.sources.entities.find(entity => entity.entityId === write.entity)?.transitions.find(row => row.transitionId === write.transitionRef)?.by ?? [];
  if (!by.includes(actor)) return false;
  return loaded.sources.journeys.some(journey => journey.actorRef !== actor && journey.steps.some(step => step.entity === write.entity && step.transitionRef === write.transitionRef));
}
