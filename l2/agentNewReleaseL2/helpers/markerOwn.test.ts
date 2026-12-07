/// <mls fileReference="_102020_/l2/agentNewReleaseL2/helpers/markerOwn.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildM4PlannedSteps } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { D2_FLOW_STEP_IDS } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';

/** The host unlocks a waiting step when every `dependsOn` is the planId of a completed step of the whole task (collab-messages tasks.ts `unlockWaitingDependencySteps`). */
const unlocked = (step: mls.msg.AIAgentStep, completed: ReadonlySet<string>): boolean => (step.planning?.dependsOn ?? []).every(planId => completed.has(planId));

// d2_245: the "Regenerate" path of agentNewReleaseL2 runs agentDefsL2 and agentMaterializeL2 in one task, so the markers the defs agent
// already left (entry10-done, input20-done, pages50-done...) are completed planIds when the materialize steps wait.
const defsMarkers = new Set<string>(D2_FLOW_STEP_IDS.map(stepId => `${stepId}-done`));
const identity = { project: 102047, module: 'x' };

void test('d2_245: no marker of agentDefsL2 releases a step of agentMaterializeL2 in the same task', () => {
  for (const scope of [{}, { review: true }]) {
    const waiting = buildM4PlannedSteps(identity, scope).filter(step => (step.planning?.dependsOn ?? []).length);
    const released = waiting.filter(step => unlocked(step, defsMarkers)).map(step => step.planning?.planId);
    assert.deepEqual(released, [], `released by the defs markers: ${released.join(', ')}`);
  }
});

void test('d2_245: the materialize steps still go one after another by their own markers', () => {
  const steps = buildM4PlannedSteps(identity, {});
  const byId = new Map(steps.map(step => [String(step.planning?.planId), step]));
  const completed = new Set(defsMarkers);
  // the marker that unlocks a step is what it depends on; finalize70 waits on the pages marker
  const chain: [string, string][] = [['entry10', 'input20'], ['input20', 'shared40'], ['shared40', 'pages50'], ['pages50', 'help65'], ['help65', 'nav67'], ['nav67', 'finalize70']];
  for (const [done, next] of chain) {
    const nextStep = byId.get(next)!;
    assert.equal(unlocked(nextStep, completed), false, `${next} waits for ${done}`);
    for (const planId of byId.get(next)!.planning?.dependsOn ?? []) completed.add(planId);
    assert.equal(unlocked(nextStep, completed), true, `${next} is released by its own marker`);
  }
});
