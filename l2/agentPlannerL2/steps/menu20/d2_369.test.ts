/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_369.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { MenuHubNode, MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';
import {
  buildP2MenuFile,
  hubSelectionIssues,
  parseP2Grants,
  type MenuV2,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { P2JourneyView } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

function page(id: string, actsOnChosen?: boolean): MenuPageNode {
  const node: MenuPageNode & { actsOnChosen?: boolean } = {
    id, kind: 'page', label: id, organisms: [{ kind: 'list', text: id }],
  };
  if (actsOnChosen !== undefined) node.actsOnChosen = actsOnChosen;
  return node;
}

const grants = parseP2Grants({
  grants: [{
    grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Item'],
    dataScope: { mode: 'organization' }, disclosure: { mode: 'full' },
  }],
});

const journeys: P2JourneyView[] = [{
  journeyId: 'escolherItem', actorRef: 'operador', title: 'escolher', steps: [
    { stepId: 'escolher', kind: 'locate', entity: 'Item' },
  ],
}];

function draftOf(hubId: string, listId: string, listed: string[]): MenuV2 {
  const hub: MenuHubNode = {
    id: hubId, kind: 'hub', label: 'Itens', context: 'Item', text: 'Os itens.',
    children: [page(listId), page('detalhe', true)],
  };
  return {
    tree: [hub],
    authorities: { 'actor:operador': [hubId] },
    meta: { journeys: { escolherItem: listed }, processes: {}, records: {} },
  };
}

function childIds(tree: readonly MenuNode[]): string[] {
  const hub = tree[0];
  if (!hub || hub.kind !== 'hub') return [];
  return hub.children.map(child => child.id);
}

void test('a list child that a locate journey points at is the selection, so nothing is inserted', () => {
  const draft = draftOf('item', 'lista', ['lista', 'detalhe']);
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft,
  });
  assert.deepEqual(childIds(file.tree), ['lista', 'detalhe']);
  assert.deepEqual(hubSelectionIssues(draft, grants, journeys), []);
});

void test('the same list stays the selection after the hub is renamed', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys,
    draft: draftOf('peca', 'item_selecao', ['item_selecao', 'detalhe']),
  });
  assert.deepEqual(childIds(file.tree), ['item_selecao', 'detalhe']);
});

void test('without that list child the hub still gains <hub>_selecao', () => {
  const hub: MenuHubNode = {
    id: 'item', kind: 'hub', label: 'Itens', context: 'Item', text: 'Os itens.',
    children: [page('detalhe', true)],
  };
  const draft: MenuV2 = {
    tree: [hub],
    authorities: { 'actor:operador': ['item'] },
    meta: { journeys: { escolherItem: ['detalhe'] }, processes: {}, records: {} },
  };
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft,
  });
  assert.deepEqual(childIds(file.tree), ['item_selecao', 'detalhe']);
});
