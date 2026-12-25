/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/review55/agentM4Review.ts" enhancement="_blank"/>

// review55 dispatcher: one review worker per page × device in scope. Planned only with --review.

import { readM4Register } from '/_102020_/l2/agentMaterializeL2/helpers/registerPage.js';
import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import {
  M4_REVIEW_AGENT_NAME, M4_REVIEW_PAGE_AGENT_NAME, m4DoneId, m4ScopeDevices, m4ScopeLabel, m4WorkPages, markM4Step, parseM4StepInvocation, type M4RunIdentity, type M4RunScope,
} from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { displayPath } from '/_102035_/l2/solution/fs.js';
import type { L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { readM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { reusableM4Page, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { dropFailedM4Review, m4ReviewState, reviewReceiptInfo, type M4ReviewReceipt } from '/_102020_/l2/agentMaterializeL2/steps/review55/run.js';
import { stopM4LogOnFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';

export function createAgent(): IAgentAsync {
  return stopM4LogOnFailure({ agentName: M4_REVIEW_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/review55', agentDescription: 'Dispatch one review worker per generated page and device', visibility: 'private', beforePromptStep });
}

export interface M4ReviewWorkerArgs extends M4RunIdentity { pageId: string; device: L2Page11Device; scope?: M4RunScope; chain?: boolean }

export function reviewWorkerStep(args: M4ReviewWorkerArgs): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 0, interaction: null, stepTitle: `Review ${args.chain ? '' : `${args.pageId} `}${args.device}`, status: 'waiting_human_input', nextSteps: [],
    agentName: M4_REVIEW_PAGE_AGENT_NAME, prompt: JSON.stringify(args), rags: [],
    planning: { planId: `review55-${args.pageId}-${args.device}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' },
  } as mls.msg.AIAgentStep;
}

/** Only the pages on disk are reviewed: one that did not come out in this run has no file (d2_405). */
async function reviewUnits(identity: M4RunIdentity, pages: string[], devices: L2Page11Device[]): Promise<Array<{ pageId: string; device: L2Page11Device }>> {
  const units: Array<{ pageId: string; device: L2Page11Device }> = [];
  for (const pageId of pages) {
    // a register page is written by code: no review
    if (await readM4Register(identity, pageId)) continue;
    for (const device of devices) if (await reusableM4Page(identity, pageId, device)) units.push({ pageId, device });
  }
  return units;
}

/** Emits review55-done once every unit in scope has a review of its current page (done or failed); null otherwise. */
export async function m4ReviewDoneIntent(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, identity: M4RunIdentity, scope: M4RunScope = {}): Promise<mls.msg.AgentIntent | null> {
  const snapshot = await readM4Snapshot(identity, studioPagePort);
  const pages = m4WorkPages(snapshot, scope);
  const devices = m4ScopeDevices(scope);
  const units = await reviewUnits(identity, pages, devices);
  for (const { pageId, device } of units) if (!(await m4ReviewState(identity, pageId, device, studioPagePort, snapshot)).settled) return null;
  const receipts = units.map(({ pageId, device }) => displayPath(reviewReceiptInfo(identity, pageId, device)));
  await markM4Step(identity, 'review55', { status: 'approved', artifactPaths: receipts, snapshotHash: snapshot.snapshotHash });
  return addAgentStep(context, parentStep.stepId, agentResult('Review ready', '', m4DoneId('review55')));
}


async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  const scope = invocation.scope;
  try {
    const snapshot = await readM4Snapshot(identity, studioPagePort);
    const pages = m4WorkPages(snapshot, scope);
    const devices = m4ScopeDevices(scope);
    const pending: Array<{ pageId: string; device: L2Page11Device }> = [];
    const units = await reviewUnits(identity, pages, devices);
    for (const { pageId, device } of units) {
      if ((await m4ReviewState(identity, pageId, device, studioPagePort, snapshot)).reusable) continue;
      await dropFailedM4Review(identity, pageId, device, studioPagePort);
      pending.push({ pageId, device });
    }
    const total = units.length;
    if (!pending.length) {
      const done = await m4ReviewDoneIntent(context, parentStep, identity, scope);
      return [...(done ? [done] : []), updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `review55 reused ${total} review(s) without an LLM call (${m4ScopeLabel(scope)}).`)];
    }
    const workers = pending.map(unit => addAgentStep(context, parentStep.stepId, reviewWorkerStep({ ...identity, ...unit, scope })));
    return [...workers, updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `Dispatched ${pending.length} review worker(s) [${pending.map(unit => `${unit.pageId}/${unit.device}`).join(', ')}]; ${total - pending.length} reused (${m4ScopeLabel(scope)}).`)];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'review55', { status: 'failed', diagnostic }); } catch { /* pipeline missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
