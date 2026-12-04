/// <mls fileReference="_102020_/l2/aura/helpers/navigationGraph.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNavigationGraph,
  findNavigationCalls,
  layoutView,
  moduleView,
  parseTarget,
  routeMatches,
  type INavGraph,
} from '/_102020_/l2/aura/helpers/navigationGraph.js';
import type { IUsageSource } from '/_102020_/l2/aura/helpers/componentUsage.js';

// Shapes cut from mls-102047 (tarefas) and mls-102050 (page21 variations, `:id?` routes), 04/12/2026.
// Module, page and actor names below are fixtures only: the code under test knows none of them.

const P = 102047;

const page = (module: string, name: string, title: string, actors: string[], extra: Record<string, unknown> = {}) => ({
  pageId: name,
  route: `/${module}/${name}`,
  source: `l2/${module}/web/desktop/page11/${name}.ts`,
  title,
  actors,
  ...extra,
});

const pageFile = (module: string, device: string, name: string, body: string, variation = 'page11'): IUsageSource => ({
  project: P,
  folder: `${module}/web/${device}/${variation}`,
  shortName: name,
  content: `import { html } from 'lit';\nimport { Shared } from '/_${P}_/l2/${module}/web/shared/${name}.js';\nexport class X extends Shared {\n  render() {\n    return html\`${body}\`;\n  }\n}\n`,
});

const shared = (module: string, name: string, body: string): IUsageSource => ({
  project: P,
  folder: `${module}/web/shared`,
  shortName: name,
  content: `import { auraNavigate } from '/_102033_/l2/shared/layout/auraNavigate.js';\nexport class Shared {\n${body}\n}\n`,
});

function config(modules: unknown[]) {
  return { projects: { [String(P)]: { modules } } };
}

const tarefas = {
  moduleId: 'tarefas',
  navigation: [
    { id: 'inicio', label: 'Início', href: '/tarefas/inicio', actors: ['membro', 'gestor'], landing: true },
    { id: 'minhas', label: 'Minhas', href: '/tarefas/minhas', actors: ['membro'] },
    { id: 'painel', label: 'Painel', href: '/tarefas/painel', actors: ['gestor'] },
  ],
  landings: [
    { actorId: 'membro', pageId: 'inicio', route: '/tarefas/inicio' },
    { actorId: 'gestor', pageId: 'painel', route: '/tarefas/painel' },
  ],
  headerLinks: [{ id: 'h', label: 'Painel', href: '/tarefas/painel', actors: ['gestor'] }],
  frontend: {
    pages: [
      page('tarefas', 'inicio', 'Início', ['membro', 'gestor']),
      page('tarefas', 'minhas', 'Minhas tarefas', ['membro'], { route: '/tarefas/minhas/:tarefaId?' }),
      page('tarefas', 'painel', 'Painel', ['gestor']),
      page('tarefas', 'esquecida', 'Esquecida', ['gestor']),
      { pageId: 'inicio-page21', route: '/tarefas/inicio-page21', source: 'l2/tarefas/web/desktop/page21/inicio.ts' },
    ],
  },
};

const estoque = {
  moduleId: 'estoque',
  navigation: [{ id: 'itens', label: 'Itens', href: '/estoque/itens', actors: ['gestor'] }],
  landings: [{ actorId: 'gestor', pageId: 'itens', route: '/estoque/itens' }],
  frontend: { pages: [page('estoque', 'itens', 'Itens', ['gestor'])] },
};

const sources: IUsageSource[] = [
  shared('tarefas', 'inicio', [
    '  public abrirTarefa(tarefaId: string): void {',
    '    auraNavigate(`/tarefas/minhas?tarefaId=${encodeURIComponent(tarefaId)}`, { basePath: \'/tarefas\' });',
    '  }',
    '  public verEstoque(): void {',
    "    auraNavigate('/estoque/itens', { basePath: '/estoque' });",
    '  }',
    '  public quebrado(): void {',
    "    auraNavigate('/tarefas/nao_existe');",
    '  }',
    '  public dinamico(rota: string): void {',
    '    auraNavigate(rota);',
    '  }',
    '  public espelho(id: string): void {',
    '    const url = new URL(window.location.href);',
    "    window.history.replaceState(window.history.state, '', url.toString());",
    '  }',
  ].join('\n')),
  pageFile('tarefas', 'desktop', 'inicio', '<ul><li @row-click=${() => this.abrirTarefa(\'1\')}>x</li></ul><button @click=${() => this.verEstoque()}>e</button><button @click=${() => this.quebrado()}>q</button>'),
  pageFile('tarefas', 'mobile', 'inicio', '<button @click=${() => this.abrirTarefa(\'1\')}>x</button>'),
  pageFile('tarefas', 'desktop', 'inicio', '<button @click=${() => this.abrirTarefa(\'1\')}>x</button>', 'page21'),
  shared('tarefas', 'minhas', '  public voltar(): void {\n    window.location.href = \'/tarefas/inicio\';\n  }'),
  pageFile('tarefas', 'desktop', 'minhas', '<a href="/tarefas/painel">painel</a>'),
  shared('tarefas', 'painel', ''),
  pageFile('tarefas', 'desktop', 'painel', '<div></div>'),
  shared('tarefas', 'esquecida', ''),
  pageFile('tarefas', 'desktop', 'esquecida', '<div></div>'),
  shared('estoque', 'itens', ''),
  pageFile('estoque', 'desktop', 'itens', '<div></div>'),
];

function graph(): INavGraph {
  return buildNavigationGraph({ project: P, config: config([tarefas, estoque]), sources });
}

const edge = (g: INavGraph, kind: string, from: string, to: string) =>
  g.edges.filter((e) => e.kind === kind && e.from === from && e.to === to);

// ─── Routes and targets ─────────────────────────────────────────────

test('routeMatches: optional and required parameters, fixed segments', () => {
  assert.equal(routeMatches('/m/p', '/m/p/:id?'), true);
  assert.equal(routeMatches('/m/p/7', '/m/p/:id?'), true);
  assert.equal(routeMatches('/m/p', '/m/p/:id'), false);
  assert.equal(routeMatches('/m/p/', '/m/p'), true);
  assert.equal(routeMatches('/m/q', '/m/p'), false);
  assert.equal(routeMatches('/m/p/x/y', '/m/p/:id?'), false);
});

test('parseTarget: fixed path, query params, segment built with ${…}', () => {
  assert.deepEqual(parseTarget('/m/p?tarefaId=${encodeURIComponent(id)}&b=1'), { path: '/m/p', params: ['tarefaId', 'b'], dynamic: false });
  assert.deepEqual(parseTarget('/m/${id}/p'), { path: '/m/:param/p', params: [], dynamic: true });
});

test('findNavigationCalls: method, line and the kinds of call', () => {
  const text = [
    'class A {',
    '  public ir(): void {',
    "    auraNavigate('/m/a');",
    '  }',
    '  sair = () => { openProgramUnified({ pageName: \'x\', url: `/m/b?x=${1}` }); };',
    '  public velho(): void { window.location.href = "/m/c"; history.pushState({}, \'\', u); }',
    '  public ler(): void { const u = new URL(window.location.href); window.history.replaceState(null, \'\', u); }',
    '}',
  ].join('\n');
  const calls = findNavigationCalls({ project: P, folder: 'm/web/shared', shortName: 'a' }, text);
  assert.deepEqual(calls.map((c) => [c.via, c.method, c.line, c.path]), [
    ['auraNavigate', 'ir', 3, '/m/a'],
    ['openProgramUnified', 'sair', 5, '/m/b'],
    ['location', 'velho', 6, '/m/c'],
    ['pushState', 'velho', 6, ''],
  ]);
});

// ─── The graph ──────────────────────────────────────────────────────

test('variations of one screen are one node: page21 entry and the undeclared mobile mirror', () => {
  const g = graph();
  const inicio = g.nodes.find((n) => n.id === 'page:tarefas:inicio')!;
  assert.deepEqual(inicio.page!.variations.map((v) => v.variation), ['desktop/page11', 'desktop/page21', 'mobile/page11']);
  assert.equal(inicio.label, 'Início');
  assert.equal(inicio.page!.route, '/tarefas/inicio');
  assert.equal(g.nodes.filter((n) => n.kind === 'page').length, 5);
});

test('config links: landing per actor, menu items with their actors, header', () => {
  const g = graph();
  assert.equal(edge(g, 'landing', 'actor:tarefas:membro', 'page:tarefas:inicio').length, 1);
  assert.equal(edge(g, 'landing', 'actor:tarefas:gestor', 'page:tarefas:painel').length, 1);
  const menu = edge(g, 'menu', 'menu:tarefas', 'page:tarefas:minhas')[0];
  assert.deepEqual(menu.actors, ['membro']);
  assert.equal(menu.label, 'Minhas');
  assert.equal(edge(g, 'menu', 'menu:tarefas', 'page:tarefas:inicio')[0].landing, true);
  assert.equal(edge(g, 'header', 'header:tarefas', 'page:tarefas:painel').length, 1);
});

test('auraNavigate in a shared: edge from the screen that imports it, params, triggers on every variation', () => {
  const g = graph();
  const [e] = edge(g, 'action', 'page:tarefas:inicio', 'page:tarefas:minhas');
  assert.ok(e, 'a template target matches the `:tarefaId?` route');
  assert.equal(e.label, 'abrirTarefa');
  assert.deepEqual(e.call!.params, ['tarefaId']);
  assert.equal(e.call!.line, 4);
  assert.deepEqual(e.triggers.map((t) => `${t.ref.folder}:${t.hint}`).sort(), [
    'tarefas/web/desktop/page11:<li> @row-click',
    'tarefas/web/desktop/page21:<button> @click',
    'tarefas/web/mobile/page11:<button> @click',
  ]);
  assert.deepEqual(e.warnings, []);
});

test('a link to another module is marked cross-module', () => {
  const g = graph();
  const [e] = edge(g, 'action', 'page:tarefas:inicio', 'page:estoque:itens');
  assert.equal(e.crossModule, true);
});

test('broken link, unresolved target, call nobody fires, navigation outside the pattern', () => {
  const g = graph();
  const broken = g.edges.find((e) => e.label === 'quebrado')!;
  assert.equal(broken.to, 'unknown:tarefas:/tarefas/nao_existe');
  assert.deepEqual(broken.warnings, ['broken']);
  const dynamic = g.edges.find((e) => e.label === 'dinamico')!;
  assert.deepEqual(dynamic.warnings, ['unresolved', 'noTrigger']);
  const outside = g.edges.find((e) => e.label === 'voltar')!;
  assert.equal(outside.to, 'page:tarefas:inicio');
  assert.ok(outside.warnings.includes('outsidePattern'));
  // Reading location.href and replaceState (the URL mirroring a selection) is not navigation.
  assert.equal(g.edges.some((e) => e.label === 'espelho'), false);
});

test('href in a page template is an action edge fired by that page', () => {
  const g = graph();
  const [e] = edge(g, 'action', 'page:tarefas:minhas', 'page:tarefas:painel');
  assert.equal(e.call!.via, 'href');
  assert.equal(e.triggers.length, 1);
  assert.deepEqual(e.warnings, []);
});

test('node warnings: page nobody reaches, actor without landing', () => {
  const withoutLanding = { ...estoque, landings: [] };
  const g = buildNavigationGraph({ project: P, config: config([tarefas, withoutLanding]), sources });
  assert.deepEqual(g.nodes.find((n) => n.id === 'page:tarefas:esquecida')!.warnings, ['noEntry']);
  assert.deepEqual(g.nodes.find((n) => n.id === 'page:tarefas:inicio')!.warnings, []);
  assert.deepEqual(g.nodes.find((n) => n.id === 'actor:estoque:gestor')!.warnings, ['noLanding']);
});

// ─── One module ─────────────────────────────────────────────────────

test('moduleView: own nodes plus the other module screens it links to, never their menus', () => {
  const view = moduleView(graph(), 'tarefas');
  assert.deepEqual([...view.external].sort(), ['page:estoque:itens', 'unknown:tarefas:/tarefas/nao_existe', 'unknown:tarefas:?'].sort());
  assert.equal(view.nodes.some((n) => n.id === 'menu:estoque' || n.id === 'actor:estoque:gestor'), false);
});

test('moduleView with an actor: their landing, their menu items and the pages they can see', () => {
  const view = moduleView(graph(), 'tarefas', 'membro');
  const ids = view.nodes.map((n) => n.id);
  assert.ok(ids.includes('actor:tarefas:membro'));
  assert.ok(!ids.includes('actor:tarefas:gestor'));
  assert.ok(!ids.includes('page:tarefas:painel'));
  assert.ok(!ids.includes('header:tarefas'), 'a header with no item for this actor is left out');
  assert.equal(view.edges.some((e) => e.kind === 'menu' && e.to === 'page:tarefas:painel'), false);
});

test('layout: actors, then menu, then pages by distance from the landings, external last', () => {
  const view = moduleView(graph(), 'tarefas');
  const { boxes, width, height } = layoutView(view);
  const col = (id: string) => boxes.get(id)!.column;
  assert.equal(col('actor:tarefas:membro'), 0);
  assert.equal(col('menu:tarefas'), 1);
  assert.equal(col('page:tarefas:inicio'), 2);
  assert.equal(col('page:tarefas:painel'), 2);
  assert.equal(col('page:tarefas:minhas'), 3, 'reached from inicio by an action, even though the menu also opens it');
  assert.ok(col('page:estoque:itens') > col('page:tarefas:minhas'));
  assert.ok(width > 0 && height > 0);
  for (const a of boxes.values()) for (const b of boxes.values()) {
    if (a !== b && a.column === b.column) assert.notEqual(a.y, b.y, 'no two boxes overlap');
  }
});
