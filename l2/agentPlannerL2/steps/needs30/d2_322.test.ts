/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/d2_322.test.ts" enhancement="_blank"/>

/**
 * A page that creates or updates a record gains a read of each record the form chooses on that write.
 * The scan uses the sibling app's L4. It names no module, page or entity: the two shapes the rule has to
 * cover are a chosen record that is neither the hub context nor the session anchor, and a chosen record
 * nested under the written entity.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { parseP2Grants, readP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources, type P2L4Sources, type P2OntologyEntityView } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile, type P2BuildNeedsInput } from '/_102020_/l2/agentPlannerL2/steps/needs30/contracts.js';
import type { MenuStampedNode, PoolMenuFile, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.join(HERE, '../../../../../mls-102047/l4');
const AT = new Date(Date.UTC(2026, 11, 8, 12, 0, 0));
const SKIP = new Set(['agendaClinica']);

interface Loaded extends P2BuildNeedsInput {
  moduleDir: string;
}

interface Choice { target: string; required: boolean; nested: boolean }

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
    moduleDir,
    sources,
    menu,
    processes: readP2Processes(defs(path.join(moduleDir, 'workflows.defs.ts'))),
    grants: parseP2Grants(access),
    now: AT,
  };
}

function moduleDirs(): string[] {
  return readdirSync(L4).filter(name => !SKIP.has(name)).map(name => path.join(L4, name)).filter(dir => {
    try { return statSync(dir).isDirectory() && statSync(path.join(dir, 'access.defs.ts')).isFile(); } catch { return false; }
  }).sort();
}

function built(): { loaded: Loaded; pages: PoolNeedsPage[] }[] {
  const out: { loaded: Loaded; pages: PoolNeedsPage[] }[] = [];
  for (const dir of moduleDirs()) {
    try {
      const loaded = load(dir);
      out.push({ loaded, pages: buildP2NeedsFile(loaded).pages });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!message.includes('P2_NEEDS_WRITE_ACTORS_EMPTY') && !message.includes('ENOENT')) throw error;
    }
  }
  return out;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function choices(entityId: string, sources: P2L4Sources): Choice[] {
  const raw = sources.ontologyEntities.find(item => item.entityId === entityId);
  const out: Choice[] = [];
  const walk = (fields: Record<string, unknown>, nested: boolean) => {
    for (const [id, value] of Object.entries(fields)) {
      if (id === 'id' || id === 'version') continue;
      const field = asRecord(value);
      const inner = field.fields ?? field.groups;
      if (inner && typeof inner === 'object' && !Array.isArray(inner)) walk(inner as Record<string, unknown>, true);
      if (text(field.type) !== 'record' || field.derived === true || text(field.filledBy) === 'system') continue;
      const to = Array.isArray(field.to) ? field.to.map(item => text(item)).filter(Boolean) : text(field.to) ? [text(field.to)] : [];
      for (const target of to) out.push({ target, required: field.required === true, nested });
    }
  };
  walk(asRecord(asRecord(asRecord(raw).record).fields), false);
  return out;
}

function hubContext(menu: PoolMenuFile): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (nodes: readonly MenuStampedNode[], context: string) => {
    for (const node of nodes) {
      if (node.kind === 'page') { if (context) out.set(node.id, context); continue; }
      walk(node.children, node.kind === 'hub' && node.context ? node.context : context);
    }
  };
  walk(menu.tree, '');
  return out;
}

function registersPerson(
  target: string,
  required: boolean,
  sources: P2L4Sources,
  entities: Map<string, P2OntologyEntityView>,
  menu: PoolMenuFile,
): boolean {
  if (!required) return false;
  const capabilities = entities.get(target)?.capabilities ?? [];
  if (!capabilities.includes('register.createOrAttach') || !capabilities.includes('link.contact')) return false;
  if (sources.journeys.some(journey => journey.steps.some(step => step.kind === 'act' && step.entity === target && step.effect === 'create'))) return false;
  for (const [entityId, pages] of Object.entries(menu.meta.records || {})) {
    if (entityId !== target) continue;
    for (const pageId of pages) {
      const journeys = Object.entries(menu.meta.journeys).filter(([, ids]) => ids.includes(pageId));
      if (journeys.length) continue;
      if (capabilities.includes('create') || capabilities.some(item => item.startsWith('register.'))) return false;
    }
  }
  return true;
}

const modules = built();

void test('d2_322: a create or update reads the record the form chooses', () => {
  assert.ok(modules.length > 0);
  let plain = 0;
  let nested = 0;
  for (const { loaded, pages } of modules) {
    const context = hubContext(loaded.menu);
    const entities = new Map(loaded.sources.entities.map(entity => [entity.entityId, entity]));
    for (const page of pages) {
      const actors = new Set(page.actors);
      const session = new Set(loaded.grants.filter(grant => actors.has(grant.actorRef)).map(grant => grant.dataScope.anchorEntity).filter(Boolean));
      const hub = context.get(page.pageId) || '';
      for (const write of page.writes) {
        if (write.operation !== 'create' && write.operation !== 'update') continue;
        for (const choice of choices(write.entity, loaded.sources)) {
          if (choice.target === hub || session.has(choice.target)) continue;
          if (registersPerson(choice.target, choice.required, loaded.sources, entities, loaded.menu)) continue;
          const granted = loaded.grants.some(grant => actors.has(grant.actorRef) && grant.entityRefs.includes(choice.target));
          if (!granted) continue;
          const read = page.reads.find(item => item.entity === choice.target);
          assert.ok(read, `${page.pageId} ${write.entity}.${write.operation} -> ${choice.target}`);
          if (choice.nested) nested += 1;
          else plain += 1;
        }
      }
    }
  }
  assert.ok(plain >= 2, `plain choices ${plain}`);
  assert.ok(nested >= 1, `nested choices ${nested}`);
});
