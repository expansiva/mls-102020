/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_311.test.ts" enhancement="_blank"/>

/**
 * Consumers read automatic tasks through every entityEffects entry, and a human task
 * through the act steps of its journey. Fixtures are the L4 of mls-102047@6875784e.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import {
  collectBeyondJourneys,
  mechanicalWriteRows,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { validateP2Menu } from '/_102020_/l2/agentPlannerL2/steps/menu20/gate.js';
import { parseP2L4Sources, type P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { readP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { MenuV2 } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_311');

function defs(mod: string, rel: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(readFileSync(path.join(ROOT, mod, rel), 'utf8'));
  if (!parsed) throw new Error(`${mod}/${rel}`);
  return parsed;
}

function load(mod: string): { sources: P2L4Sources; processes: ReturnType<typeof readP2Processes> } {
  const journeys = readdirSync(path.join(ROOT, mod, 'journeys'))
    .filter(name => name.endsWith('.defs.ts'))
    .sort()
    .map(name => defs(mod, `journeys/${name}`));
  return {
    sources: parseP2L4Sources({
      moduleName: mod,
      journeys,
      access: { actors: [] },
      ontologyIndex: { entities: [] },
    }),
    processes: readP2Processes(defs(mod, 'workflows.defs.ts')),
  };
}

function grant(entityRefs: string[]): P2GrantView {
  return {
    grantId: 'g',
    actorRef: 'reader',
    title: '',
    description: '',
    entityRefs,
    dataScope: { mode: 'organization', anchorEntity: '', description: '' },
    disclosure: { mode: 'full', description: '' },
  };
}

function effectsOf(mod: string, taskId: string): string[] {
  const { sources, processes } = load(mod);
  const task = processes.flatMap(process => process.tasks).find(item => item.taskId === taskId);
  assert.ok(task, taskId);
  const rows = mechanicalWriteRows(task);
  const entities = [...new Set(rows.map(row => row.entityRef))];
  const seen = collectBeyondJourneys(sources, [grant(entities)], processes)
    .flatMap(row => row.mechanicalEffects)
    .filter(item => item.taskId === taskId)
    .map(item => `${item.entityRef}:${item.effect}`);
  return seen.sort();
}

void test('applySuggestedTools lists both written entities', () => {
  assert.deepEqual(effectsOf('agents', 'applySuggestedTools'), [
    'AgentConfigurationMark:create',
    'AgentTool:update',
  ]);
});

void test('pesquisarOpcoes lists both written entities', () => {
  assert.deepEqual(effectsOf('compras', 'pesquisarOpcoes'), [
    'OpcaoFornecedor:create',
    'SolicitacaoCompra:update',
  ]);
});

void test('relayIncomingMessage lists create and update of the same entity', () => {
  assert.deepEqual(effectsOf('slack', 'relayIncomingMessage'), [
    'SlackConversation:create',
    'SlackConversation:update',
  ]);
});

void test('a compras human task takes the act entity of its journey', () => {
  const { sources, processes } = load('compras');
  const human = collectBeyondJourneys(sources, [], processes)
    .flatMap(row => row.human)
    .filter(task => task.taskId === 'abrirSolicitacao');
  assert.deepEqual(human.map(task => task.entityRef), ['SolicitacaoCompra']);
});

void test('an alert task cites no entity', () => {
  const { sources, processes } = load('compras');
  const alerts = collectBeyondJourneys(sources, [], processes)
    .flatMap(row => row.alerts)
    .filter(task => task.taskId === 'lembrarAlmoxarifeEntrega');
  assert.equal(alerts.length, 1);
  assert.equal('entityRef' in alerts[0], false);
});

void test('a human task whose journey has no act step has no entity and logs the reason', () => {
  const { sources, processes } = load('compras');
  const journey = sources.journeys.find(item => item.journeyId === 'abrirSolicitacaoCompra');
  assert.ok(journey);
  journey.steps = journey.steps.filter(step => step.kind !== 'act');
  const lines: string[] = [];
  const info = console.info;
  console.info = (...args: unknown[]) => { lines.push(args.map(String).join(' ')); };
  try {
    const human = collectBeyondJourneys(sources, [], processes)
      .flatMap(row => row.human)
      .filter(task => task.taskId === 'abrirSolicitacao');
    assert.equal(human.length, 1);
    assert.equal(human[0].entityRef, undefined);
  } finally {
    console.info = info;
  }
  assert.deepEqual(lines, [
    'P2_HUMAN_TASK_NO_ENTITY: fluxoSolicitacaoCompra/abrirSolicitacao: journey abrirSolicitacaoCompra has no act step',
  ]);
});

void test('the menu gate warns once per written entity', () => {
  const { sources, processes } = load('agents');
  const task = processes.flatMap(process => process.tasks).find(item => item.taskId === 'applySuggestedTools');
  assert.ok(task);
  const entities = [...new Set(mechanicalWriteRows(task).map(row => row.entityRef))];
  const draft: MenuV2 = {
    tree: [{ id: 'home', kind: 'page', label: 'Home', organisms: [] }],
    authorities: { 'actor:reader': ['home'] },
    meta: { journeys: {}, processes: {}, records: {}, placements: [] },
  };
  const gate = validateP2Menu(draft, { sources, grants: [grant(entities)], processes });
  const warnings = gate.issues
    .filter(issue => issue.code === 'P2_MENU_MECHANICAL_NO_TIMELINE' && issue.message.includes('applySuggestedTools'))
    .map(issue => issue.message)
    .sort();
  assert.deepEqual(warnings, [
    'Mechanical effect applySuggestedTools of virtualEmployeeCreation on AgentConfigurationMark has no timeline.',
    'Mechanical effect applySuggestedTools of virtualEmployeeCreation on AgentTool has no timeline.',
  ]);
});
