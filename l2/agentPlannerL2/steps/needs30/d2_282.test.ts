/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/d2_282.test.ts" enhancement="_blank"/>

/**
 * Recorded copies, not the live tree:
 * - fixtures/d2_282/l4/conteudo from mls-102047/l4/conteudo
 * - fixtures/d2_282/l4/repoHost from mls-102047/l4/repoHost (no form page without a journey)
 * - conteudo.needs.json and repoHost.needs.json are needs30 before this change (fixed clock)
 * menu_controle.json is the conteudo menu plus a form page without a journey for ContentFile (capabilities {}).
 * manutencaoFrota and mensalidadesAcademia are a form page without a journey plus the real ontology file
 * (Veiculo.defs.ts, Plan.defs.ts). The other files of those two modules are only enough to parse.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { parseP2Grants, parseP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources, type P2JourneyView } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { buildP2NeedsFile } from '/_102020_/l2/agentPlannerL2/steps/needs30/contracts.js';
import type { PoolMenuFile, PoolNeedsFile, PoolNeedsPage } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, 'fixtures/d2_282');
const AT = new Date(Date.UTC(2026, 11, 5, 12, 0, 0));

function defs(file: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(file, 'utf8'));
  if (!parsed) throw new Error(file);
  return parsed;
}

function load(mod: string, menuFile?: string) {
  const root = path.join(ROOT, 'l4', mod);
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
  const menu = JSON.parse(readFileSync(menuFile ?? path.join(root, 'pool/l2/web/menu.json'), 'utf8')) as PoolMenuFile;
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

function recorded(name: string): PoolNeedsFile {
  return JSON.parse(readFileSync(path.join(ROOT, name), 'utf8')) as PoolNeedsFile;
}

void test('editores keeps only the Editor read', () => {
  const loaded = load('conteudo');
  const transitionOnly: P2JourneyView = {
    journeyId: 'soTransicao',
    actorRef: 'editor',
    title: 'So transicao',
    steps: [{ stepId: 'mover', kind: 'act', entity: 'Editor', effect: 'transition', transitionRef: 'ativar' }],
  };
  const file = buildP2NeedsFile({
    ...loaded,
    sources: { ...loaded.sources, journeys: [...loaded.sources.journeys, transitionOnly] },
    now: AT,
  });
  const page = pageOf(file.pages, 'editores');
  assert.deepEqual(page.reads.map(item => item.entity), ['Editor']);
  assert.ok(page.reads[0].from.includes('organism:form'));
  assert.deepEqual(page.writes, []);
});

void test('Veiculo and Plan keep create and update from their capabilities', () => {
  for (const [mod, pageId, entity] of [
    ['manutencaoFrota', 'cadastro_veiculos', 'Veiculo'],
    ['mensalidadesAcademia', 'plano_detalhe', 'Plan'],
  ] as const) {
    const file = buildP2NeedsFile({ ...load(mod), now: AT });
    const page = pageOf(file.pages, pageId);
    assert.deepEqual(page.reads.map(item => item.entity), [entity], mod);
    assert.deepEqual(page.writes.map(item => [item.entity, item.operation, item.from]), [
      [entity, 'create', ['organism:form']],
      [entity, 'update', ['organism:form']],
    ], mod);
  }
});

void test('an entity without create or register.* does not get create', () => {
  const loaded = load('conteudo', path.join(ROOT, 'menu_controle.json'));
  const file = buildP2NeedsFile({ ...loaded, now: AT });
  const page = pageOf(file.pages, 'manter_arquivo');
  assert.ok(page.reads.some(item => item.entity === 'ContentFile'));
  assert.deepEqual(page.writes, []);
  assert.deepEqual(pageOf(file.pages, 'editores').writes, []);
});

void test('a page that has a journey stays as it was', () => {
  const loaded = load('conteudo');
  const file = buildP2NeedsFile({ ...loaded, now: AT });
  const before = recorded('conteudo.needs.json');
  for (const page of before.pages) {
    if (page.pageId === 'editores') continue;
    assert.deepEqual(pageOf(file.pages, page.pageId), page, page.pageId);
  }
  const editores = pageOf(before.pages, 'editores');
  assert.deepEqual(editores.writes.map(item => item.operation), ['create', 'update']);
});

void test('a module without a form page that lacks a journey keeps the same needs.json', () => {
  const loaded = load('repoHost');
  const file = buildP2NeedsFile({ ...loaded, now: AT });
  assert.equal(JSON.stringify(file), readFileSync(path.join(ROOT, 'repoHost.needs.json'), 'utf8'));
});
