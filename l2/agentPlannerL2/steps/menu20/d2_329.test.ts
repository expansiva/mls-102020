/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_329.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';
import { collectP2NeedsPages } from '/_102020_/l2/helpers/needs/build.js';
import {
  dropTimelinesWithoutEventRead,
  normalizeMenuV2,
  P2_MENU_DEVICE,
  P2_MENU_SCHEMA_VERSION,
  parseP2Grants,
  readP2Processes,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import {
  parseP2L4Sources,
  type P2L4Sources,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.resolve(HERE, '../../../../../mls-102047/l4');

const LOSES_TIMELINE = [
  'agents/tool_catalog',
  'hiringPipeline/job_positions',
  'hiringPipeline/applications',
  'hiringPipeline/assigned_positions',
  'tarefas/task',
];

const COMPRAS_KEEPS = ['solicitacoes_comprador', 'solicitacoes_gerente', 'pedidos_compra'];

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(`unreadable ${file}`);
  return parsed;
}

interface Loaded {
  moduleName: string;
  draft: MenuV2;
  grants: P2GrantView[];
  sources: P2L4Sources;
  processes: ReturnType<typeof readP2Processes>;
}

function loadDraft(moduleName: string): Loaded {
  const root = path.join(L4, moduleName);
  const access = defs(path.join(root, 'access.defs.ts'));
  const ontologyIndex = defs(path.join(root, 'ontology/index.defs.ts'));
  const ontologyEntities = readdirSync(path.join(root, 'ontology'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .map(name => defs(path.join(root, 'ontology', name)));
  const journeys = readdirSync(path.join(root, 'journeys'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .map(name => defs(path.join(root, 'journeys', name)));
  const draft = normalizeMenuV2(JSON.parse(readFileSync(path.join(root, 'pool/l2/menu20-draft.json'), 'utf8')));
  const workflowFile = path.join(root, 'workflows.defs.ts');
  return {
    moduleName,
    draft,
    grants: parseP2Grants(access),
    sources: parseP2L4Sources({ journeys, access, ontologyIndex, ontologyEntities }),
    processes: existsSync(workflowFile) ? readP2Processes(defs(workflowFile)) : [],
  };
}

function inputOf(loaded: Loaded) {
  return {
    grants: loaded.grants,
    journeys: loaded.sources.journeys,
    processes: loaded.processes,
    sources: loaded.sources,
  };
}

function pagesOf(nodes: readonly MenuNode[]): MenuPageNode[] {
  const pages: MenuPageNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'page') pages.push(node);
    else pages.push(...pagesOf(node.children));
  }
  return pages;
}

function needsOf(loaded: Loaded, draft: MenuV2) {
  return collectP2NeedsPages({
    menu: {
      schemaVersion: P2_MENU_SCHEMA_VERSION,
      moduleName: loaded.sources.moduleName,
      userLanguage: loaded.sources.userLanguage,
      device: P2_MENU_DEVICE,
      tree: draft.tree.map(node => ({ ...node, action: 'new' as const })),
      authorities: draft.authorities,
      meta: { ...draft.meta, removed: [] },
    },
    sources: loaded.sources,
    grants: loaded.grants,
    processes: loaded.processes,
    now: new Date(0),
  });
}

void test('d2_329 s1b: hiring L4 drops a timeline with no event read and keeps one that reads an event', () => {
  const hiring = loadDraft('hiringPipeline');
  const before = pagesOf(hiring.draft.tree);
  const without = before.find(page => page.id === 'job_positions');
  assert.ok(without?.organisms.some(item => item.kind === 'timeline'));
  const dropped = dropTimelinesWithoutEventRead(hiring.draft, inputOf(hiring));
  assert.equal(pagesOf(dropped.tree).find(page => page.id === 'job_positions')?.organisms.some(item => item.kind === 'timeline'), false);
  assert.deepEqual(dropped.authorities, hiring.draft.authorities);
  assert.deepEqual(dropped.meta, hiring.draft.meta);

  const sources: P2L4Sources = {
    ...hiring.sources,
    entities: hiring.sources.entities.map(entity => ({ ...entity, class: 'event' })),
  };
  const withBare: MenuV2 = {
    ...hiring.draft,
    tree: [
      ...hiring.draft.tree,
      { id: 'sem_fonte', kind: 'page', label: 'Sem fonte', organisms: [{ kind: 'timeline', text: 'Linha.' }] },
    ],
  };
  const kept = dropTimelinesWithoutEventRead(withBare, { ...inputOf(hiring), sources });
  assert.deepEqual(pagesOf(kept.tree).find(page => page.id === 'job_positions')?.organisms, without?.organisms);
  assert.equal(pagesOf(kept.tree).find(page => page.id === 'sem_fonte')?.organisms.some(item => item.kind === 'timeline'), false);
});

void test('d2_329 s1b: replay drops a timeline only when the page reads no event', () => {
  const lost: string[] = [];
  for (const moduleName of readdirSync(L4)) {
    if (moduleName === 'agendaClinica') continue;
    const draftPath = path.join(L4, moduleName, 'pool/l2/menu20-draft.json');
    if (!existsSync(draftPath)) continue;
    const loaded = loadDraft(moduleName);
    const next = dropTimelinesWithoutEventRead(loaded.draft, inputOf(loaded));
    if (moduleName === 'compras') {
      for (const pageId of COMPRAS_KEEPS) {
        const page = pagesOf(next.tree).find(item => item.id === pageId);
        assert.equal(page?.organisms.some(item => item.kind === 'timeline'), true, pageId);
        const readsEvent = needsOf(loaded, loaded.draft).find(item => item.pageId === pageId)?.reads.some(read => read.entity === 'Recebimento');
        assert.equal(readsEvent, true, pageId);
      }
    }
    assert.deepEqual(next.authorities, loaded.draft.authorities, moduleName);
    assert.deepEqual(next.meta, loaded.draft.meta, moduleName);
    const after = new Map(pagesOf(next.tree).map(page => [page.id, page]));
    for (const page of pagesOf(loaded.draft.tree)) {
      const kept = after.get(page.id);
      assert.ok(kept);
      const had = page.organisms.some(item => item.kind === 'timeline');
      const has = kept.organisms.some(item => item.kind === 'timeline');
      if (had && !has) lost.push(`${moduleName}/${page.id}`);
      assert.deepEqual(
        { ...kept, organisms: kept.organisms.filter(item => item.kind !== 'timeline') },
        { ...page, organisms: page.organisms.filter(item => item.kind !== 'timeline') },
        `${moduleName}/${page.id}`,
      );
    }
  }
  assert.deepEqual(lost.sort(), [...LOSES_TIMELINE].sort());
});
