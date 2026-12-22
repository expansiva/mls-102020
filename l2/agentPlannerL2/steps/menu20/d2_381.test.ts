/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_381.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { composeM4ModuleEntry } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { parseP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import {
  buildP2MenuFile,
  hubSelectionIssues,
  parseP2Grants,
  type MenuV2,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { MenuHubNode, MenuNode, MenuPageNode, PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';
import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';

type ChosenPage = MenuPageNode & { actsOnChosen?: boolean };

const HUB_TEXT = 'Localize um pedido para fechar ou consulte os encerrados.';
const CLOSE_LOCATE = 'O operador localiza um pedido aberto para fechar.';
const PAST_LOCATE = 'O operador localiza um pedido já encerrado.';

const grants = parseP2Grants({
  grants: [{
    grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Pedido'],
    dataScope: { mode: 'organization' }, disclosure: { mode: 'full' },
  }],
});

function journey(journeyId: string, description: string, last: 'act' | 'inspect') {
  return {
    journeyId,
    business: {
      actorRef: 'operador', title: journeyId,
      steps: [
        { stepId: 'localizar', kind: 'locate', entity: 'Pedido', description },
        { stepId: 'depois', kind: last, entity: 'Pedido', description: 'Depois.' },
      ],
    },
  };
}

const journeys = parseP2L4Sources({
  moduleName: 'controle',
  journeys: [journey('fecharPedido', CLOSE_LOCATE, 'act'), journey('consultarEncerrados', PAST_LOCATE, 'inspect')],
  access: {},
  ontologyIndex: { entities: [] },
}).journeys;

function page(id: string, kinds: readonly ('list' | 'detail')[], actsOnChosen?: boolean): ChosenPage {
  const node: ChosenPage = { id, kind: 'page', label: id, organisms: kinds.map(kind => ({ kind, text: id })) };
  if (actsOnChosen !== undefined) node.actsOnChosen = actsOnChosen;
  return node;
}

/** A hub of the record with the closing page; `past` is the page of the second journey, inside or outside it. */
function draftOf(past: ChosenPage, where: 'inside' | 'outside'): MenuV2 {
  const hub: MenuHubNode = {
    id: 'pedidos', kind: 'hub', label: 'Pedidos', context: 'Pedido', text: HUB_TEXT,
    children: [page('conferencia', ['detail'], true), ...(where === 'inside' ? [past] : [])],
  };
  return {
    tree: where === 'inside' ? [hub] : [hub, past],
    authorities: { 'actor:operador': ['pedidos', ...(where === 'outside' ? [past.id] : [])] },
    meta: {
      journeys: { fecharPedido: ['conferencia'], consultarEncerrados: [past.id] },
      processes: {},
      records: {},
    },
  };
}

function build(draft: MenuV2): PoolMenuFile {
  assert.deepEqual(hubSelectionIssues(draft, grants, journeys), []);
  return buildP2MenuFile({ moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft });
}

function hubOf(file: PoolMenuFile): MenuHubNode {
  const hub = file.tree[0];
  assert.equal(hub.kind, 'hub');
  return hub as MenuHubNode;
}

function assertScreen(file: PoolMenuFile, text: string): void {
  const first = hubOf(file).children[0];
  assert.equal(first.id, 'pedidos_selecao');
  assert.deepEqual((first as MenuPageNode).organisms, [{ kind: 'list', text }]);
}

void test('d2_381: two journeys that act on a chosen record share one screen, with the hub text', () => {
  const file = build(draftOf(page('encerrados', ['detail'], true), 'inside'));
  assertScreen(file, HUB_TEXT);
  assert.equal(hubOf(file).children.filter(child => child.id.startsWith('pedidos_selecao')).length, 1);
  assert.deepEqual(file.meta.journeys.fecharPedido, ['pedidos_selecao', 'conferencia']);
  assert.deepEqual(file.meta.journeys.consultarEncerrados, ['pedidos_selecao', 'encerrados']);
});

void test('d2_381: a list of another journey outside the hub does not take the screen of the one without a list', () => {
  const file = build(draftOf(page('encerrados', ['list', 'detail']), 'outside'));
  assertScreen(file, HUB_TEXT);
  assert.deepEqual(file.meta.journeys.fecharPedido, ['pedidos_selecao', 'conferencia']);
  assert.deepEqual(file.meta.journeys.consultarEncerrados, ['encerrados']);
});

void test('d2_381: a list of another journey inside the hub leaves the screen to closing, with its locate text', () => {
  const file = build(draftOf(page('encerrados', ['list', 'detail']), 'inside'));
  assertScreen(file, CLOSE_LOCATE);
  assert.deepEqual(file.meta.journeys.fecharPedido, ['pedidos_selecao', 'conferencia']);
  assert.deepEqual(file.meta.journeys.consultarEncerrados, ['encerrados']);
});

void test('d2_381: a journey that cites a list of its own gains no screen', () => {
  const draft = draftOf(page('encerrados', ['list', 'detail']), 'outside');
  draft.meta.journeys.fecharPedido = ['encerrados', 'conferencia'];
  const file = build(draft);
  assert.deepEqual(hubOf(file).children.map(child => child.id), ['conferencia']);
  assert.deepEqual(file.meta.journeys.fecharPedido, ['encerrados', 'conferencia']);
});

void test('d2_381: the gate uses the same rule, so an actor the screen does not reach is refused', () => {
  const draft = draftOf(page('encerrados', ['list', 'detail']), 'outside');
  const hub = draft.tree[0] as MenuHubNode;
  draft.tree[0] = { ...hub, children: [{ id: 'sub', kind: 'group', label: 'Sub', text: '', children: hub.children }] };
  draft.authorities['actor:operador'] = ['sub', 'encerrados'];
  assert.deepEqual(hubSelectionIssues(draft, grants, journeys).map(issue => issue.code), ['P2_MENU_HUB_NO_SELECTION']);
});

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_279/repoHost');

function defs(name: string): unknown {
  return parseNs4ClassicDefsSource<unknown>(readFileSync(path.join(REPO, name), 'utf8'));
}

function unstamp(nodes: readonly Record<string, unknown>[]): MenuNode[] {
  return nodes.map(({ action: _action, children, ...node }) => ({
    ...node,
    ...(children ? { children: unstamp(children as Record<string, unknown>[]) } : {}),
  })) as unknown as MenuNode[];
}

void test('d2_381: repoHost, from the menu to finalize70, leaves every journey of the record page with a door', () => {
  const access = defs('access.defs.ts');
  const repoJourneys = parseP2L4Sources({
    moduleName: 'repoHost',
    journeys: readdirSync(path.join(REPO, 'journeys'))
      .filter(name => name !== 'index.defs.ts')
      .map(name => defs(`journeys/${name}`)),
    access,
    ontologyIndex: { entities: [] },
  }).journeys;
  const stored = JSON.parse(readFileSync(path.join(REPO, 'menu.json'), 'utf8')) as Record<string, any>;
  const { removed: _removed, ...meta } = stored.meta;
  const draft: MenuV2 = { tree: unstamp(stored.tree), authorities: stored.authorities, meta };
  const hub = draft.tree[0] as MenuHubNode;
  // The content page acts on a chosen repository: finalize70 keeps it off the menu.
  (hub.children.find(child => child.id === 'conteudo_repositorio') as ChosenPage).actsOnChosen = true;
  const menu = buildP2MenuFile({
    moduleName: 'repoHost', userLanguage: 'pt-BR', grants: parseP2Grants(access), journeys: repoJourneys, draft,
  });
  const built = menu.tree[0] as MenuHubNode;
  const { entry } = composeM4ModuleEntry({
    project: 102047,
    module: 'repoHost',
    menu,
    productLanguages: [],
    userLanguage: 'pt-BR',
    pages: built.children.map(child => ({
      pageId: child.id,
      intent: `${child.id}.`,
      sharedActors: [],
      // The mark does not reach menu.json: agentDefsL2 asks for the record on this page.
      needsRecord: child.id === 'conteudo_repositorio',
    })),
  });
  const onMenu = (entry.navigation as Array<{ id: string; actors: string[] }>)
    .filter(item => item.actors.includes('administrador'))
    .map(item => item.id);
  assert.equal(onMenu.includes('conteudo_repositorio'), false);
  // Its door is another screen of the actor that opens it: the hub's selection, which is on the menu.
  assert.ok(onMenu.includes('repositorio_selecao'));
  const behindSelection = Object.entries(menu.meta.journeys)
    .filter(([, pages]) => !pages.some(id => onMenu.includes(id)))
    .map(([journeyId]) => journeyId)
    .sort();
  assert.deepEqual(behindSelection, ['readFile', 'writeFile']);
  for (const journeyId of behindSelection) assert.deepEqual(menu.meta.journeys[journeyId], ['conteudo_repositorio']);
  assert.deepEqual(menu.meta.journeys.listRepositoryContent, ['repositorio_selecao', 'conteudo_repositorio']);
});
