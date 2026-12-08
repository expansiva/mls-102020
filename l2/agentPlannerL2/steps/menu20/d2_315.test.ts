/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_315.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuNode, MenuPageNode, PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';
import { collectP2NeedsPages } from '/_102020_/l2/helpers/needs/build.js';
import {
  buildP2MenuFile,
  parseP2Grants,
  readP2Processes,
  splitMenuPagesByAccess,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import {
  parseP2L4Sources,
  type P2JourneyView,
  type P2L4Sources,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4 = path.resolve(HERE, '../../../../../mls-102047/l4');
const FROTA = path.join(L4, 'manutencaoFrota');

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

function loadModule(moduleName: string): { draft: MenuV2; grants: P2GrantView[]; sources: P2L4Sources; processes: ReturnType<typeof readP2Processes> } {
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
  const workflowFile = path.join(root, 'workflows.defs.ts');
  return {
    draft: {
      tree: strip(menu.tree) as MenuNode[],
      authorities: menu.authorities as MenuV2['authorities'],
      meta,
    },
    grants: parseP2Grants(access),
    sources: parseP2L4Sources({ journeys, access, ontologyIndex, ontologyEntities }),
    processes: readP2Processes(defs(workflowFile)),
  };
}

function loadFrota(): { draft: MenuV2; grants: P2GrantView[]; sources: P2L4Sources } {
  const loaded = loadModule('manutencaoFrota');
  return { draft: loaded.draft, grants: loaded.grants, sources: loaded.sources };
}

function pageIds(nodes: readonly MenuNode[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    ids.push(node.id);
    if (node.kind !== 'page') ids.push(...pageIds(node.children));
  }
  return ids;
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

void test('d2_315 s1: a real 102047 page with different access splits, and the same page with equal access does not', () => {
  const frota = loadFrota();
  const split = splitMenuPagesByAccess(frota.draft, {
    grants: frota.grants,
    journeys: frota.sources.journeys,
    processes: readP2Processes(defs(path.join(FROTA, 'workflows.defs.ts'))),
    sources: frota.sources,
  });
  assert.equal(findPage(split.tree, 'inicio'), undefined);
  assert.ok(findPage(split.tree, 'inicio_gestor'));
  assert.ok(findPage(split.tree, 'inicio_motorista'));
  assert.deepEqual(findPage(split.tree, 'inicio_gestor')?.label, findPage(split.tree, 'inicio_motorista')?.label);
  assert.deepEqual(findPage(split.tree, 'inicio_gestor')?.organisms, findPage(frota.draft.tree, 'inicio')?.organisms);
  assert.deepEqual(split.authorities['actor:gestor'], ['inicio_gestor', 'manutencao_por_veiculo', 'ordens_manutencao', 'cadastro_veiculos']);
  assert.deepEqual(split.authorities['actor:motorista'], ['inicio_motorista', 'meus_veiculos']);
  assert.equal(pageIds(split.tree).includes('inicio'), false);

  const equalGrants = frota.grants.flatMap(grant => (
    grant.actorRef === 'gestor'
      ? [grant, { ...grant, grantId: `${grant.grantId}Copy`, actorRef: 'motorista' }]
      : []
  ));
  const kept = splitMenuPagesByAccess(frota.draft, {
    grants: equalGrants,
    journeys: frota.sources.journeys,
    processes: [],
    sources: frota.sources,
  });
  assert.ok(findPage(kept.tree, 'inicio'));
  assert.equal(findPage(kept.tree, 'inicio_gestor'), undefined);
  assert.deepEqual(kept.authorities['actor:gestor'], frota.draft.authorities['actor:gestor']);
});

void test('d2_315 s1: meta follows the actor and the grant, and needs keeps no entity the page actor cannot see', () => {
  const grants: P2GrantView[] = [
    {
      grantId: 'clerkItem', actorRef: 'clerk', title: '', description: '', entityRefs: ['Item', 'Secret'],
      dataScope: { mode: 'organization', anchorEntity: '', description: '' },
      disclosure: { mode: 'fullRecord', description: '', allowedFields: [], deniedFields: [] },
    },
    {
      grantId: 'viewerItem', actorRef: 'viewer', title: '', description: '', entityRefs: ['Item'],
      dataScope: { mode: 'own', anchorEntity: 'Item', description: '' },
      disclosure: { mode: 'fieldsOnly', description: '', allowedFields: ['Item.name'], deniedFields: [] },
    },
  ];
  const journeys: P2JourneyView[] = [
    { journeyId: 'clerkSees', actorRef: 'clerk', title: '', steps: [{ stepId: 'look', kind: 'locate', entity: 'Item' }] },
    { journeyId: 'viewerSees', actorRef: 'viewer', title: '', steps: [{ stepId: 'look', kind: 'locate', entity: 'Item' }] },
  ];
  const page: MenuPageNode & { actsOnChosen?: boolean } = {
    id: 'both', kind: 'page', label: 'Both', actsOnChosen: true,
    organisms: [{ kind: 'list', text: 'The list.' }, { kind: 'form', text: 'The form.' }],
  };
  const draft: MenuV2 = {
    tree: [page],
    authorities: { 'actor:clerk': ['both'], 'actor:viewer': ['both'] },
    meta: {
      journeys: { clerkSees: ['both'], viewerSees: ['both'] },
      processes: {},
      records: { Item: ['both'], Secret: ['both'] },
      placements: [{ journeyId: 'clerkSees', actorRef: 'clerk', placement: 'menuItem', pageId: 'both', reason: 'because' }],
    },
  };
  const sources = { moduleName: 'm', userLanguage: 'pt-BR', journeys, actors: [], entities: [], ontologyEntities: [] } as P2L4Sources;
  const split = splitMenuPagesByAccess(draft, { grants, journeys, processes: [], sources });
  assert.deepEqual(pageIds(split.tree), ['both_clerk', 'both_viewer']);
  assert.equal(findPage(split.tree, 'both_clerk')?.actsOnChosen, true);
  assert.deepEqual(split.meta.journeys.clerkSees, ['both_clerk']);
  assert.deepEqual(split.meta.journeys.viewerSees, ['both_viewer']);
  assert.deepEqual(split.meta.records.Item, ['both_clerk', 'both_viewer']);
  assert.deepEqual(split.meta.records.Secret, ['both_clerk']);
  assert.equal(split.meta.placements?.[0].pageId, 'both_clerk');

  const same: P2GrantView[] = [
    grants[0],
    { ...grants[0], grantId: 'viewerSame', actorRef: 'viewer', entityRefs: ['Item', 'Secret'] },
  ];
  const together = splitMenuPagesByAccess(draft, { grants: same, journeys, processes: [], sources });
  assert.deepEqual(pageIds(together.tree), ['both']);

  const file = buildP2MenuFile({
    moduleName: 'm', userLanguage: 'pt-BR', draft, grants, journeys, sources, processes: [],
  });
  const needs = collectP2NeedsPages({
    menu: file as PoolMenuFile,
    sources,
    grants,
    processes: [],
    now: new Date('2026-12-08T00:00:00.000Z'),
  });
  const granted = (actor: string) => new Set(grants.filter(grant => grant.actorRef === actor).flatMap(grant => grant.entityRefs));
  for (const row of needs) {
    const [actor] = row.actors;
    const allowed = granted(actor);
    for (const read of row.reads) assert.ok(allowed.has(read.entity), `${row.pageId} reads ${read.entity}`);
    for (const write of row.writes) assert.ok(allowed.has(write.entity), `${row.pageId} writes ${write.entity}`);
  }
  const viewer = needs.find(row => row.pageId === 'both_viewer');
  assert.ok(viewer);
  assert.deepEqual(viewer?.reads.map(read => read.entity), ['Item']);
  assert.equal(viewer?.writes.some(write => write.entity === 'Secret'), false);
});

void test('d2_315 s1: a named actor with nothing leaves when another group still reads', () => {
  const grants: P2GrantView[] = [{
    grantId: 'only', actorRef: 'clerk', title: '', description: '', entityRefs: ['Item'],
    dataScope: { mode: 'organization', anchorEntity: '', description: '' },
    disclosure: { mode: 'fullRecord', description: '' },
  }];
  const journeys: P2JourneyView[] = [
    { journeyId: 'clerkSees', actorRef: 'clerk', title: '', steps: [{ stepId: 'look', kind: 'locate', entity: 'Item' }] },
  ];
  const draft: MenuV2 = {
    tree: [{ id: 'both', kind: 'page', label: 'Both', organisms: [{ kind: 'list', text: 'List.' }] }],
    authorities: { 'actor:clerk': ['both'], 'actor:viewer': ['both'] },
    meta: { journeys: { clerkSees: ['both'] }, processes: {}, records: { Item: ['both'] }, placements: [] },
  };
  const sources = { moduleName: 'm', userLanguage: 'pt-BR', journeys, actors: [], entities: [], ontologyEntities: [] } as P2L4Sources;
  const split = splitMenuPagesByAccess(draft, { grants, journeys, processes: [], sources });
  assert.deepEqual(pageIds(split.tree), ['both']);
  assert.deepEqual(split.authorities['actor:viewer'], []);
  assert.deepEqual(split.authorities['actor:clerk'], ['both']);
});

function needsAfter(loaded: ReturnType<typeof loadModule>) {
  const split = splitMenuPagesByAccess(loaded.draft, {
    grants: loaded.grants,
    journeys: loaded.sources.journeys,
    processes: loaded.processes,
    sources: loaded.sources,
  });
  const file = buildP2MenuFile({
    moduleName: loaded.sources.moduleName,
    userLanguage: loaded.sources.userLanguage,
    draft: loaded.draft,
    grants: loaded.grants,
    journeys: loaded.sources.journeys,
    sources: loaded.sources,
    processes: loaded.processes,
  });
  const needs = collectP2NeedsPages({
    menu: file as PoolMenuFile,
    sources: loaded.sources,
    grants: loaded.grants,
    processes: loaded.processes,
    now: new Date('2026-12-08T00:00:00.000Z'),
  });
  return { split, needs };
}

void test('d2_315 s1d: two groups with work split; one group keeps the page id and drops the passenger', () => {
  const ordenLoaded = loadModule('ordenServicio');
  const orden = needsAfter(ordenLoaded);
  assert.deepEqual(
    orden.needs.filter(row => row.pageId === 'orden' || row.pageId.startsWith('orden_')).map(row => row.pageId),
    ['orden_recepcionista', 'orden_tecnico'],
  );
  assert.equal(orden.needs.some(row => row.pageId === 'orden'), false);
  assert.deepEqual(orden.needs.find(row => row.pageId === 'ordenes_del_cliente')?.actors, ['recepcionista']);
  assert.deepEqual(orden.needs.find(row => row.pageId === 'mis_ordenes')?.actors, ['cliente']);
  assert.equal(orden.needs.some(row => row.pageId.startsWith('ordenes_del_cliente_')), false);
  assert.equal(orden.needs.some(row => row.pageId.startsWith('mis_ordenes_')), false);
  assert.equal(orden.split.authorities['actor:cliente']?.includes('ordenes_del_cliente'), false);
  assert.equal(orden.split.authorities['actor:recepcionista']?.includes('mis_ordenes'), false);
  assert.equal(orden.split.authorities['actor:recepcionista']?.includes('ordenes_del_cliente'), true);
  assert.equal(orden.split.authorities['actor:cliente']?.includes('mis_ordenes'), true);

  const agentsLoaded = loadModule('agents');
  const agents = needsAfter(agentsLoaded);
  for (const id of ['agent_overview', 'my_conduct']) {
    const pages = agents.needs.filter(row => row.pageId === id);
    assert.equal(pages.length, 1, id);
    assert.deepEqual(pages[0].actors, ['organizationMember']);
    assert.ok(pages[0].reads.length > 0, id);
    assert.equal(agents.needs.some(row => row.pageId.startsWith(`${id}_`)), false, id);
    assert.equal(agents.split.authorities['actor:companyAdmin']?.includes(id), false, id);
    assert.equal(agents.split.authorities['actor:organizationMember']?.includes(id), true, id);
  }
  const overview = agents.needs.find(row => row.pageId === 'agent_overview');
  const allowed = new Set(agentsLoaded.grants.filter(grant => grant.actorRef === 'organizationMember').flatMap(grant => grant.entityRefs));
  for (const read of overview?.reads ?? []) assert.ok(allowed.has(read.entity), read.entity);

  const compras = needsAfter(loadModule('compras'));
  const pedidos = compras.needs.filter(row => row.pageId === 'pedidos_compra' || row.pageId.startsWith('pedidos_compra_'));
  assert.deepEqual(pedidos.map(row => row.pageId), ['pedidos_compra_comprador', 'pedidos_compra_gerenteCompras']);
  const entitiesOf = (actor: string) => pedidos.find(row => row.actors.includes(actor))?.reads.map(read => read.entity) ?? [];
  assert.ok(entitiesOf('comprador').includes('ProdutoFornecedor'));
  assert.equal(entitiesOf('gerenteCompras').includes('ProdutoFornecedor'), false);
  for (const page of pedidos) assert.ok(page.reads.length > 0, page.pageId);
});
