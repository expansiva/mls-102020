/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_279.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import type { MenuHubNode, MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';
import {
  buildP2MenuFile,
  hubSelectionIssues,
  normalizeMenuV2,
  parseP2Grants,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { validateP2Menu } from '/_102020_/l2/agentPlannerL2/steps/menu20/gate.js';
import {
  parseP2L4Sources,
  type P2JourneyView,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(HERE, 'fixtures/d2_279');

function load(mod: string): { draft: MenuV2; grants: P2GrantView[]; journeys: P2JourneyView[] } {
  const dir = path.join(FIXTURES, mod);
  const access = parseNs4ClassicDefsSource<unknown>(readFileSync(path.join(dir, 'access.defs.ts'), 'utf8'));
  if (!access) throw new Error(`access unreadable: ${mod}`);
  const journeys = readdirSync(path.join(dir, 'journeys'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .map(name => {
      const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(path.join(dir, 'journeys', name), 'utf8'));
      if (!parsed) throw new Error(`journey unreadable: ${mod}/${name}`);
      return parsed;
    });
  const menu = JSON.parse(readFileSync(path.join(dir, 'menu.json'), 'utf8')) as Record<string, unknown>;
  const meta = strip(menu.meta) as MenuV2['meta'];
  delete (meta as { removed?: unknown }).removed;
  return {
    draft: {
      tree: strip(menu.tree) as MenuNode[],
      authorities: menu.authorities as MenuV2['authorities'],
      meta,
    },
    grants: parseP2Grants(access),
    journeys: parseP2L4Sources({ journeys, access, ontologyIndex: { entities: [] } }).journeys,
  };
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

function mark(nodes: readonly MenuNode[], flags: Readonly<Record<string, boolean>>): void {
  for (const node of nodes) {
    if (node.kind === 'page') {
      if (Object.prototype.hasOwnProperty.call(flags, node.id)) {
        (node as MenuPageNode & { actsOnChosen?: boolean }).actsOnChosen = flags[node.id];
      }
    } else mark(node.children, flags);
  }
}

function built(mod: string, flags: Readonly<Record<string, boolean>> = {}) {
  const loaded = load(mod);
  mark(loaded.draft.tree, flags);
  return buildP2MenuFile({
    moduleName: mod,
    userLanguage: 'pt-BR',
    draft: loaded.draft,
    grants: loaded.grants,
    journeys: loaded.journeys,
  });
}

function hubs(nodes: readonly MenuNode[]): MenuHubNode[] {
  const out: MenuHubNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'hub') out.push(node);
    if (node.kind !== 'page') out.push(...hubs(node.children));
  }
  return out;
}

function selection(hub: MenuHubNode): MenuPageNode | undefined {
  const first = hub.children[0];
  return first && first.kind === 'page' && first.id.startsWith(`${hub.id}_selecao`) ? first : undefined;
}

void test('comanda gains a selection on mesas and on comandas', () => {
  const file = built('comandaRestaurante', { comanda: true, fechar_comanda: true });
  const byId = new Map(hubs(file.tree).map(hub => [hub.id, hub]));
  const mesas = selection(byId.get('mesas')!);
  const comandas = selection(byId.get('comandas')!);
  assert.equal(mesas?.id, 'mesas_selecao');
  assert.equal(comandas?.id, 'comandas_selecao');
  assert.equal(mesas?.organisms[0]?.kind, 'list');
  assert.equal(mesas?.label, 'Mesas');
  assert.deepEqual(file.meta.journeys.openTabAndAddItems[0], 'mesas_selecao');
  assert.deepEqual(file.meta.journeys.garcomVerMesasEAbrirComanda[0], 'mesas_selecao');
  assert.deepEqual(file.meta.journeys.closeTab[0], 'comandas_selecao');
  assert.deepEqual(file.meta.journeys.gerenteCadastraEditaMesas, ['mesas_gerente']);
});

void test('controleEstoque creates none: produtos_lista creates Product', () => {
  const file = built('controleEstoque', { produto_estoque: true });
  const ids = hubs(file.tree).flatMap(hub => hub.children.map(child => child.id));
  assert.equal(ids.some(id => id.includes('_selecao')), false);
  assert.ok(ids.includes('produtos_lista'));
});

void test('financeiro: extrato_pagador gains one; portal_pagador is own and gains none', () => {
  const file = built('financeiro', { extrato: true });
  const byId = new Map(hubs(file.tree).map(hub => [hub.id, hub]));
  assert.equal(selection(byId.get('extrato_pagador')!)?.id, 'extrato_pagador_selecao');
  assert.equal(selection(byId.get('portal_pagador')!), undefined);
  assert.equal(file.meta.journeys.emitirExtrato[0], 'extrato_pagador_selecao');
  assert.equal(file.meta.journeys.consultarMeusTitulos.includes('portal_pagador_selecao'), false);
});

void test('ordenServicio clientes is mixed and still gains a selection', () => {
  const file = built('ordenServicio', { ordenes_del_cliente: true, orden: true });
  const byId = new Map(hubs(file.tree).map(hub => [hub.id, hub]));
  assert.equal(selection(byId.get('clientes')!)?.id, 'clientes_selecao');
  assert.equal(file.meta.journeys.abrirOrden[0], 'clientes_selecao');
  assert.equal(file.meta.journeys.verOrdenes[0], 'mis_ordenes');
});

void test('repoHost repository hub gains a selection', () => {
  const file = built('repoHost', { conteudo_repositorio: true });
  const hub = hubs(file.tree).find(item => item.id === 'repositorio');
  assert.ok(hub);
  assert.equal(selection(hub)?.id, 'repositorio_selecao');
  assert.equal(file.meta.journeys.configureRepository[0], 'repositorio_selecao');
  assert.equal(file.meta.journeys.listRepositoryContent[0], 'repositorio_selecao');
  assert.equal(file.meta.journeys.readFile[0], 'conteudo_repositorio');
});

function page(id: string, actsOnChosen?: boolean): MenuPageNode {
  const node: MenuPageNode & { actsOnChosen?: boolean } = {
    id, kind: 'page', label: id, organisms: [{ kind: 'list', text: id }],
  };
  if (actsOnChosen !== undefined) node.actsOnChosen = actsOnChosen;
  return node;
}

function draftOf(hub: MenuHubNode, actor: string, journeyId: string, pages: string[]): MenuV2 {
  return {
    tree: [hub],
    authorities: { [`actor:${actor}`]: [hub.id] },
    meta: { journeys: { [journeyId]: pages }, processes: {}, records: {} },
  };
}

void test('a hub with no locate step still gains a selection and does not retarget journeys', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle',
    userLanguage: 'pt-BR',
    grants: parseP2Grants({
      grants: [{ grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization', anchorEntity: '' }, disclosure: { mode: 'full' } }],
    }),
    journeys: [{
      journeyId: 'verSala', actorRef: 'operador', title: 'ver', steps: [
        { stepId: 'ver', kind: 'inspect', entity: 'Room' },
      ],
    }],
    draft: draftOf({
      id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
      children: [page('detalhe', true)],
    }, 'operador', 'verSala', ['detalhe']),
  });
  const hub = hubs(file.tree)[0];
  assert.equal(selection(hub)?.id, 'sala_selecao');
  assert.deepEqual(file.meta.journeys.verSala, ['detalhe']);
});

void test('a taken selection id gains the _2 suffix', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle',
    userLanguage: 'pt-BR',
    grants: parseP2Grants({
      grants: [{ grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'full' } }],
    }),
    journeys: [{
      journeyId: 'verSala', actorRef: 'operador', title: 'ver', steps: [
        { stepId: 'escolher', kind: 'locate', entity: 'Room' },
      ],
    }],
    draft: draftOf({
      id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
      children: [page('sala_selecao', true)],
    }, 'operador', 'verSala', ['sala_selecao']),
  });
  assert.equal(hubs(file.tree)[0].children[0].id, 'sala_selecao_2');
  assert.equal(file.meta.journeys.verSala[0], 'sala_selecao_2');
});

void test('a chooser who already locates outside still receives the selection when another chooser does not', () => {
  const fora: MenuPageNode = page('lista_fora');
  const grants = parseP2Grants({
    grants: [
      { grantId: 'a', actorRef: 'operador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'full' } },
      { grantId: 'b', actorRef: 'gerente', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'full' } },
    ],
  });
  const journeys = [{
    journeyId: 'verSala', actorRef: 'operador', title: 'ver', steps: [
      { stepId: 'escolher', kind: 'locate', entity: 'Room' },
    ],
  }];
  const draft: MenuV2 = {
    tree: [
      fora,
      {
        id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
        children: [page('detalhe', true)],
      },
    ],
    authorities: { 'actor:operador': ['lista_fora', 'detalhe'], 'actor:gerente': ['detalhe'] },
    meta: { journeys: { verSala: ['lista_fora', 'detalhe'] }, processes: {}, records: {} },
  };
  const file = buildP2MenuFile({ moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft });
  const hub = hubs(file.tree).find(item => item.id === 'sala');
  assert.equal(selection(hub)?.id, 'sala_selecao');
  assert.equal(file.authorities['actor:operador'].includes('sala_selecao'), true);
  assert.equal(file.authorities['actor:gerente'].includes('sala_selecao'), true);
});

void test('a hub whose only actor is own creates no selection', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle',
    userLanguage: 'pt-BR',
    grants: parseP2Grants({
      grants: [{ grantId: 'g', actorRef: 'pagador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'own', anchorEntity: 'Room' }, disclosure: { mode: 'full' } }],
    }),
    journeys: [{
      journeyId: 'ver', actorRef: 'pagador', title: 'ver', steps: [
        { stepId: 'escolher', kind: 'locate', entity: 'Room' },
      ],
    }],
    draft: draftOf({
      id: 'portal', kind: 'hub', label: 'Portal', context: 'Room', text: 'O seu.',
      children: [page('meu', true)],
    }, 'pagador', 'ver', ['meu']),
  });
  assert.equal(hubs(file.tree)[0].children.map(child => child.id).join(','), 'meu');
});

void test('a hub with no marked child creates nothing', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle',
    userLanguage: 'pt-BR',
    grants: parseP2Grants({
      grants: [{ grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'full' } }],
    }),
    journeys: [{
      journeyId: 'verSala', actorRef: 'operador', title: 'ver', steps: [
        { stepId: 'escolher', kind: 'locate', entity: 'Room' },
      ],
    }],
    draft: draftOf({
      id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
      children: [page('detalhe', false)],
    }, 'operador', 'verSala', ['detalhe']),
  });
  assert.equal(hubs(file.tree)[0].children.map(child => child.id).join(','), 'detalhe');
  assert.deepEqual(file.meta.journeys.verSala, ['detalhe']);
});

void test('P2_MENU_HUB_NO_SELECTION is a gate issue when the creating page is not reachable by the chooser', () => {
  const grants = parseP2Grants({
    grants: [{ grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Room'], dataScope: { mode: 'organization' }, disclosure: { mode: 'full' } }],
  });
  const journeys = [{
    journeyId: 'criar', actorRef: 'outro', title: 'criar', steps: [
      { stepId: 'criar', kind: 'act', entity: 'Room', effect: 'create' as const },
    ],
  }];
  const draft: MenuV2 = {
    tree: [{
      id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
      children: [page('cria'), page('outro', true)],
    }],
    authorities: { 'actor:operador': ['outro'] },
    meta: { journeys: { criar: ['cria'] }, processes: {}, records: {} },
  };
  const builtFile = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft,
  });
  assert.equal(hubs(builtFile.tree)[0].children.some(child => child.id.includes('_selecao')), false);
  const gate = validateP2Menu(draft, {
    sources: {
      moduleName: 'controle',
      userLanguage: 'pt-BR',
      journeys,
      actors: [{ actorId: 'operador', title: '', kind: 'human' }],
      entities: [{ entityId: 'Room', title: '', kind: 'record', capabilities: [] }],
      ontologyEntities: [],
    },
    grants,
    processes: [],
  });
  assert.ok(gate.issues.some(issue => issue.severity === 'error' && issue.code === 'P2_MENU_HUB_NO_SELECTION'));
  assert.equal(gate.ok, false);
  assert.ok(hubSelectionIssues(draft, grants, journeys).some(issue => issue.code === 'P2_MENU_HUB_NO_SELECTION'));
});

void test('manutencaoFrota and mensalidades planos stay without a selection when unmarked', () => {
  const frota = built('manutencaoFrota', { veiculo_atribuido: false, preventiva_veiculo: false });
  const frotaIds = hubs(frota.tree).flatMap(hub => hub.children.map(child => child.id));
  assert.equal(frotaIds.includes('meus_veiculos_selecao'), false);
  assert.equal(frotaIds.includes('manutencao_por_veiculo_selecao'), false);
  const mensal = built('mensalidadesAcademia', { plano_detalhe: false });
  const planos = hubs(mensal.tree).find(hub => hub.id === 'planos');
  assert.ok(planos);
  assert.equal(selection(planos), undefined);
});

void test('agents creates no selection: the page agents outside the hub already locates Agent', () => {
  const loaded = load('agents');
  mark(loaded.draft.tree, { agent_overview: true, agent_activity: true });
  const file = buildP2MenuFile({
    moduleName: 'agents', userLanguage: 'pt-BR', draft: loaded.draft, grants: loaded.grants, journeys: loaded.journeys,
  });
  const hub = hubs(file.tree).find(item => item.id === 'agent');
  assert.ok(hub);
  assert.equal(selection(hub), undefined);
  assert.equal(file.authorities['actor:organizationMember'].includes('agent_selecao'), false);
  assert.equal(hubSelectionIssues(loaded.draft, loaded.grants, loaded.journeys).length, 0);
});

void test('compras creates no selection: fornecedores outside the hub already locates Fornecedor', () => {
  const loaded = load('compras');
  mark(loaded.draft.tree, { produtos_precos_fornecedor: true });
  const file = buildP2MenuFile({
    moduleName: 'compras', userLanguage: 'pt-BR', draft: loaded.draft, grants: loaded.grants, journeys: loaded.journeys,
  });
  const hub = hubs(file.tree).find(item => item.id === 'catalogo_fornecedor');
  assert.ok(hub);
  assert.equal(selection(hub), undefined);
  assert.equal(hubSelectionIssues(loaded.draft, loaded.grants, loaded.journeys).length, 0);
});

void test('ordenServicio ordenes_servicio still gains a selection: mis_ordenes is the cliente page', () => {
  const file = built('ordenServicio', { orden: true, ordenes_del_cliente: true });
  const byId = new Map(hubs(file.tree).map(hub => [hub.id, hub]));
  assert.equal(selection(byId.get('ordenes_servicio')!)?.id, 'ordenes_servicio_selecao');
  assert.equal(selection(byId.get('clientes')!)?.id, 'clientes_selecao');
  // Both choosers already list the hub, so the new child id is not repeated on the authority.
  assert.equal(file.authorities['actor:recepcionista'].includes('ordenes_servicio'), true);
  assert.equal(file.authorities['actor:tecnico'].includes('ordenes_servicio'), true);
  assert.equal(file.authorities['actor:recepcionista'].includes('ordenes_servicio_selecao'), false);
  assert.equal(file.authorities['actor:tecnico'].includes('ordenes_servicio_selecao'), false);
  assert.equal(file.authorities['actor:cliente'].includes('ordenes_servicio_selecao'), false);
});

void test('mensalidades alunos and mensalidades still gain a selection', () => {
  const file = built('mensalidadesAcademia', { aluno_detalhe: true, mensalidade_detalhe: true, plano_detalhe: false });
  const byId = new Map(hubs(file.tree).map(hub => [hub.id, hub]));
  assert.equal(selection(byId.get('alunos')!)?.id, 'alunos_selecao');
  assert.equal(selection(byId.get('mensalidades')!)?.id, 'mensalidades_selecao');
  assert.equal(selection(byId.get('planos')!), undefined);
});

void test('normalize keeps actsOnChosen and the menu file drops it', () => {
  const draft = normalizeMenuV2({
    tree: [{
      id: 'sala', kind: 'hub', label: 'Sala', context: 'Room', text: 'A sala.',
      children: [{
        id: 'detalhe', kind: 'page', label: 'Detalhe', icon: '',
        organisms: [{ kind: 'detail', text: 'Um registro.' }],
        actsOnChosen: true,
      }],
    }],
    authorities: [{ actorRef: 'operador', nodes: ['sala'] }],
    meta: { journeys: {}, processes: {}, records: {}, placements: [] },
  });
  const child = hubs(draft.tree)[0].children[0];
  assert.equal(child.kind === 'page' && (child as MenuPageNode & { actsOnChosen?: boolean }).actsOnChosen, true);
  const file = buildP2MenuFile({ moduleName: 'controle', userLanguage: 'pt-BR', draft });
  assert.equal(JSON.stringify(file).includes('actsOnChosen'), false);
});
