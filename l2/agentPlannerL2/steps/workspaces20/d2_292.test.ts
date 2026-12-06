/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/workspaces20/d2_292.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';

import { buildP2WorkspacesHumanPrompt } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/agentP2Workspaces.js';
import {
  collectP2WorkspaceCandidates,
  parseP2L4Sources,
  type P2L4Sources,
  type P2WorkspacesDraft,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { validateP2Workspaces } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/gate.js';

const access = { actors: [{ actorId: 'clerk', title: 'Clerk', kind: 'person' }] };
const ontologyIndex = { entities: [{ entityId: 'Order', kind: 'aggregate' }] };
const ontologyEntities = [{ entityId: 'Order', title: 'Order', kind: 'aggregate', capabilities: {} }];

function journey(journeyId: string, steps: unknown[]): unknown {
  return {
    journeyId,
    business: { actorRef: 'clerk', title: journeyId, goal: 'work the order', steps },
  };
}

const locate = { stepId: 'locateOrder', kind: 'locate', entity: 'Order' };
const inspect = { stepId: 'inspectOrder', kind: 'inspect', entity: 'Order' };
const explain = { stepId: 'tellWhy', kind: 'explain', entity: 'Order', title: 'Why', description: 'the intent' };

function load(journeys: unknown[]): P2L4Sources {
  return parseP2L4Sources({
    moduleName: 'sample',
    userLanguage: 'en',
    journeyIndex: { moduleName: 'sample', journeys: journeys.map(item => ({ journeyId: (item as { journeyId: string }).journeyId })) },
    journeys,
    access,
    ontologyIndex,
    ontologyEntities,
  });
}

function reuseKey(sources: P2L4Sources): string {
  return createHash('sha256').update(buildP2WorkspacesHumanPrompt({ sources })).digest('hex');
}

function draftFrom(sources: P2L4Sources): P2WorkspacesDraft {
  return {
    schemaVersion: '2026-09-18-p2-workspaces-v1',
    moduleName: sources.moduleName,
    workspaces: collectP2WorkspaceCandidates(sources).map(candidate => ({
      workspaceId: candidate.candidateId,
      title: candidate.candidateId,
      kind: candidate.kind,
      entityRef: candidate.entityRef,
      actorRefs: [candidate.actorRef],
      journeyRefs: [...candidate.journeyRefs],
      stepRefs: [...candidate.stepRefs],
    })),
  };
}

function shape(sources: P2L4Sources) {
  return {
    journeyIds: sources.journeys.map(item => item.journeyId),
    steps: sources.journeys.map(item => item.steps.map(step => step.stepId)),
    candidates: collectP2WorkspaceCandidates(sources),
    gate: validateP2Workspaces(draftFrom(sources), sources),
    reuseKey: reuseKey(sources),
  };
}

test('an explain-only journey is invisible to candidates, the gate and the prompt', () => {
  const plain = load([journey('openOrder', [locate, inspect])]);
  const withExplainJourney = load([
    journey('openOrder', [locate, inspect]),
    journey('whyOrder', [explain]),
  ]);
  assert.deepEqual(shape(withExplainJourney), shape(plain));
  assert.equal(withExplainJourney.journeys.some(item => item.journeyId === 'whyOrder'), false);
});

test('an explain step inside a normal journey does not change candidates', () => {
  const plain = load([journey('openOrder', [locate, inspect])]);
  const mixed = load([journey('openOrder', [locate, explain, inspect])]);
  assert.deepEqual(shape(mixed), shape(plain));
  assert.deepEqual(mixed.journeys[0].steps.map(step => step.stepId), ['locateOrder', 'inspectOrder']);
});

test('a fixture without explain keeps its operational steps and candidate', () => {
  const sources = load([journey('openOrder', [locate, inspect])]);
  assert.deepEqual(sources.journeys[0].steps.map(step => ({ stepId: step.stepId, kind: step.kind })), [
    { stepId: 'locateOrder', kind: 'locate' },
    { stepId: 'inspectOrder', kind: 'inspect' },
  ]);
  assert.deepEqual(collectP2WorkspaceCandidates(sources).map(candidate => candidate.candidateId), ['clerkOrderCatalogue']);
  assert.equal(shape(sources).gate.ok, true);
});

test('a journey that already had no steps stays, so a module without explain is unchanged', () => {
  const sources = load([journey('openOrder', [locate, inspect]), journey('emptyOne', [])]);
  assert.deepEqual(sources.journeys.map(item => item.journeyId), ['openOrder', 'emptyOne']);
});
