/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_324.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';
import {
  actorAuthorityKey,
  parseP2Grants,
  readP2Processes,
  splitMenuPagesByAccess,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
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
