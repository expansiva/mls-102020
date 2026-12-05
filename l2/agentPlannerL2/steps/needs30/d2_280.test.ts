/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/d2_280.test.ts" enhancement="_blank"/>

/**
 * Recorded copies, not the live tree:
 * - fixtures/d2_280/l4/mensalidadesAcademia from mls-102047 (read-only copy)
 * - fixtures/d2_280/menu_novo.json, menu_antes.json, needs_novo.json from
 *   todo/projetos/rebuildAll/evidencias/how_s0/d2_279/real/mensalidadesAcademia
 * needs_sem_selecao.pages.json is the needs30 page list for menu_antes (no selection page).
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { hubSelectionPages, parseP2Grants, parseP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile } from '/_102020_/l2/agentPlannerL2/steps/needs30/contracts.js';
import type { PoolMenuFile, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, 'fixtures/d2_280');
const AT = new Date(Date.UTC(2026, 11, 5, 4, 54, 33));

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(file);
  return parsed;
}

function load(menuName: string) {
  const root = path.join(ROOT, 'l4/mensalidadesAcademia');
  const names = (sub: string) => readdirSync(path.join(root, sub))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort();
  const access = defs(path.join(root, 'access.defs.ts'));
  const moduleArtifact = defs(path.join(root, 'module.defs.ts')) as { moduleName?: string; userLanguage?: string };
  const sources = parseP2L4Sources({
    moduleName: moduleArtifact.moduleName,
    userLanguage: moduleArtifact.userLanguage,
    journeyIndex: defs(path.join(root, 'journeys/index.defs.ts')),
    journeys: names('journeys').map(name => defs(path.join(root, 'journeys', name))),
    access,
    ontologyIndex: defs(path.join(root, 'ontology/index.defs.ts')),
    ontologyEntities: names('ontology').map(name => defs(path.join(root, 'ontology', name))),
  });
  const menu = JSON.parse(readFileSync(path.join(ROOT, menuName), 'utf8')) as PoolMenuFile;
  return {
    sources,
    menu,
    processes: parseP2Processes(defs(path.join(root, 'workflows.defs.ts'))),
    grants: parseP2Grants(access),
  };
}

function pageOf(pages: readonly PoolNeedsPage[], pageId: string): PoolNeedsPage {
  const page = pages.find(item => item.pageId === pageId);
  assert.ok(page, pageId);
  return page;
}

void test('planos_selecao reads Plan through the gerencia grant', () => {
  const loaded = load('menu_novo.json');
  const selections = hubSelectionPages(loaded.menu);
  assert.ok(selections.some(row => row.pageId === 'planos_selecao' && row.context === 'Plan'));
  const file = buildP2NeedsFile({ ...loaded, now: AT });
  const page = pageOf(file.pages, 'planos_selecao');
  const read = page.reads.find(item => item.entity === 'Plan');
  assert.ok(read, `reads: ${page.reads.map(item => item.entity).join(',')}`);
  assert.equal(read.family, 'tdm');
  assert.equal(read.scope, 'organization');
  assert.deepEqual(read.derived, []);
  assert.ok(read.from.includes('grant:gerenciaAdministracaoAcademia'));
  assert.equal(read.from.filter(item => item === 'grant:gerenciaAdministracaoAcademia').length, 1);
});

/** Same menu with selection ids renamed, so the selection read is the only difference. */
function withoutSelectionIds(menu: PoolMenuFile): PoolMenuFile {
  return JSON.parse(JSON.stringify(menu).replaceAll('_selecao', '_lista')) as PoolMenuFile;
}

void test('a selection that already reads its context only keeps the grant once', () => {
  const loaded = load('menu_novo.json');
  const built = buildP2NeedsFile({ ...loaded, now: AT });
  const plain = buildP2NeedsFile({ ...loaded, menu: withoutSelectionIds(loaded.menu), now: AT });
  const page = pageOf(built.pages, 'alunos_selecao');
  const before = pageOf(plain.pages, 'alunos_lista');
  const read = page.reads.find(item => item.entity === 'Student');
  const prior = before.reads.find(item => item.entity === 'Student');
  assert.ok(read && prior);
  assert.ok(prior.from.some(item => item.startsWith('journey:') && item.includes('locateStudent')));
  assert.deepEqual(read.from, prior.from);
  assert.equal(read.from.filter(item => item === 'grant:gerenciaAdministracaoAcademia').length, 1);
  assert.equal(read.from.filter(item => item === 'grant:recepcaoOperacaoAcademia').length, 1);
});

void test('a page that is not a selection stays as it was', () => {
  const loaded = load('menu_novo.json');
  const built = buildP2NeedsFile({ ...loaded, now: AT });
  const plain = buildP2NeedsFile({ ...loaded, menu: withoutSelectionIds(loaded.menu), now: AT });
  const selectionIds = new Set(hubSelectionPages(loaded.menu).map(row => row.pageId));
  assert.equal(selectionIds.has('plano_detalhe'), false);
  for (const page of plain.pages) {
    if (page.pageId.endsWith('_lista')) continue;
    assert.equal(selectionIds.has(page.pageId), false, page.pageId);
    assert.deepEqual(pageOf(built.pages, page.pageId), page, page.pageId);
  }
});

void test('a module without a selection page keeps the same needs pages', () => {
  const loaded = load('menu_antes.json');
  assert.deepEqual(hubSelectionPages(loaded.menu), []);
  const file = buildP2NeedsFile({ ...loaded, now: AT });
  const recorded = JSON.parse(readFileSync(path.join(ROOT, 'needs_sem_selecao.pages.json'), 'utf8')) as PoolNeedsPage[];
  assert.deepEqual(file.pages, recorded);
});
