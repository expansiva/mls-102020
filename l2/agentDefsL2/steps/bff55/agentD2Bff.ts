/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/agentD2Bff.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { readD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { D2_BFF_AGENT_NAME, D2_BFF_PAGE_AGENT_NAME, markD2StepApproved, markD2StepFailed, parseD2StepInvocation, readD2Pipeline } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { d2RegisterPageIds } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { readD2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { reusableD2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { loadD2BffContext, readApprovedD2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { checkD2Bff, type D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

export interface D2BffDispatchPort {
  readInput: typeof readD2Input;
  reusable: typeof reusableD2Bff;
  readApproved: typeof readApprovedD2Bff;
  readPipeline: typeof readD2Pipeline;
  markApproved: typeof markD2StepApproved;
  markFailed: typeof markD2StepFailed;
  /** l2_d2_410: whether pages50 gave up on the page. */
  pageRefused?(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
  /** d2_231: whether the kept design still passes the current gate on the current context. Absent: kept as before. */
  stillServes?(identity: { project: number; module: string }, pageId: string, design: unknown): Promise<boolean>;
}

/** A context that cannot be read counts as not serving: the page goes to its worker, which says why. */
async function approvedStillServes(identity: { project: number; module: string }, pageId: string, design: unknown): Promise<boolean> {
  try {
    const context = await loadD2BffContext(identity, pageId);
    return checkD2Bff(design as D2BffDesign, context).length === 0;
  } catch {
    return false;
  }
}

const dispatchPort: D2BffDispatchPort = {
  readInput: readD2Input,
  reusable: reusableD2Bff,
  readApproved: readApprovedD2Bff,
  readPipeline: readD2Pipeline,
  markApproved: markD2StepApproved,
  markFailed: markD2StepFailed,
  stillServes: approvedStillServes,
  pageRefused: async (identity, pageId) => await readD2PagesRefusal(identity, pageId) !== null,
};

export function createAgent(): IAgentAsync {
  return { agentName: D2_BFF_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/bff55', agentDescription: 'Dispatch one BFF design worker per selected page', visibility: 'private', beforePromptStep };
}

export function bffWorkerSteps(identity: { project: number; module: string }, pending: string[]): mls.msg.AIAgentStep[] {
  return pending.map(pageId => ({
    type: 'agent', stepId: 0, interaction: null, stepTitle: `BFF ${pageId}`, status: 'waiting_human_input', nextSteps: [],
    agentName: D2_BFF_PAGE_AGENT_NAME, prompt: JSON.stringify({ ...identity, pageId, attempt: 1 }),
    rags: [], planning: { planId: `bff55-${pageId}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' },
  } as mls.msg.AIAgentStep));
}

function bffDispatchTrace(workers: number, reused: number, contractKept: string[], missingDesign: string[], listed: boolean, notServing: string[] = []): string {
  if (!listed) return `Dispatched ${workers} BFF worker(s); ${reused} reused.`;
  const missing = missingDesign.length ? ` Ran for missing approved design: ${missingDesign.join(', ')}.` : '';
  const refused = notServing.length ? ` Ran because the kept design no longer passes the gate: ${notServing.join(', ')}.` : '';
  return `Dispatched ${workers} BFF worker(s); ${reused} reused; ${contractKept.length} skipped, contract kept.${missing}${refused}`;
}

export async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, argsOrPort?: string | D2BffDispatchPort): Promise<mls.msg.AgentIntent[]> {
  const port = typeof argsOrPort === 'object' ? argsOrPort : dispatchPort;
  const parsed = parseD2StepInvocation(typeof argsOrPort === 'string' ? argsOrPort : step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  const identity = { project: parsed.project, module: parsed.module };
  const listed = parsed.bffPages ? new Set(parsed.bffPages) : null;
  try {
    const snapshot = await port.readInput(identity);
    if (!snapshot) throw new Error('D2_BFF_INPUT_MISSING');
    // l2_d2_409: a page with registers has no design to ask: its contract comes from the L4.
    const registerIds = d2RegisterPageIds(snapshot.selection.pages);
    const ids = snapshot.selection.writePageIds.filter(pageId => !registerIds.has(pageId)).sort();
    const reusable = new Set<string>();
    const contractKept: string[] = [];
    const missingDesign: string[] = [];
    const notServing: string[] = [];
    const pending: string[] = [];
    const leftOut = new Set<string>();
    for (const pageId of ids) if (await port.pageRefused?.(identity, pageId)) leftOut.add(pageId);
    for (const pageId of ids.filter(id => !leftOut.has(id))) {
      if (await port.reusable(identity, pageId)) { reusable.add(pageId); continue; }
      if (listed && !listed.has(pageId)) {
        const approved = await port.readApproved(identity, pageId);
        if (approved && (!port.stillServes || await port.stillServes(identity, pageId, approved))) { reusable.add(pageId); contractKept.push(pageId); continue; }
        if (!approved) missingDesign.push(pageId); else notServing.push(pageId);
      }
      pending.push(pageId);
    }
    if (!pending.length) {
      if (await port.readPipeline(identity)) await port.markApproved(identity, 'bff55', ids.filter(pageId => !leftOut.has(pageId)).map(pageId => `l2/${identity.module}/pipeline/agentDefsL2/bff/${pageId}.json`), snapshot.snapshotHash);
      const kept = listed ? `; ${contractKept.length} skipped, contract kept` : '';
      return [addD2Step(context, parentStep.stepId, d2Result('BFF ready', '', 'bff55-done')),
        updateD2Status(context, parentStep, step, hookSequential, 'completed', `bff55 reused ${ids.length} page design(s)${kept}.`)];
    }
    const workers = bffWorkerSteps(identity, pending).map(worker => addD2Step(context, parentStep.stepId, worker));
    return [...workers, updateD2Status(context, parentStep, step, hookSequential, 'completed', bffDispatchTrace(workers.length, reusable.size, contractKept, missingDesign, listed !== null, notServing))];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    await port.markFailed(identity, 'bff55', diagnostic);
    await stopD2Log(identity, context.task?.PK || '', diagnostic);
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
