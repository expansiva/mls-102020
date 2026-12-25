/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/agentM4Pages.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_PAGES_AGENT_NAME, M4_PAGES_PAGE_AGENT_NAME, m4ScopeDevices, m4ScopeGenomes, m4ScopeLabel, m4WorkPages, m4DoneId, markM4Step, parseM4StepInvocation, type M4RunIdentity, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { displayPath } from '/_102035_/l2/solution/fs.js';
import { L2_PRIMARY_GENOME, type L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import type { M4InputSnapshot } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { readM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { pageReceiptInfo, reusableM4Page, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { readM4Register } from '/_102020_/l2/agentMaterializeL2/helpers/registerPage.js';
import { m4SlotFailure } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { stopM4LogOnFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';

export function createAgent(): IAgentAsync {
  return stopM4LogOnFailure({ agentName: M4_PAGES_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/pages50', agentDescription: 'Dispatch one page worker per accepted page and device', visibility: 'private', beforePromptStep });
}

export interface M4PageWorkerArgs extends M4RunIdentity { pageId: string; device: L2Page11Device; genome?: string; attempt: number; diagnostic?: string; previous?: string; design?: unknown; scope?: M4RunScope; chain?: boolean }

export function pageWorkerStep(args: M4PageWorkerArgs): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 0, interaction: null, stepTitle: `Page ${args.chain ? '' : `${args.pageId} `}${args.device}${args.genome ? ` ${args.genome}` : ''}${args.attempt > 1 ? ` (repair ${args.attempt - 1})` : ''}`, status: 'waiting_human_input', nextSteps: [],
    agentName: M4_PAGES_PAGE_AGENT_NAME, prompt: JSON.stringify(args), rags: [],
    planning: { planId: `pages50-${args.pageId}-${args.device}${args.genome ? `-${args.genome}` : ''}-${args.attempt}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' },
  } as mls.msg.AIAgentStep;
}

/** One page to generate: a page × device × page folder (page11 or an accepted UX variant such as page21). */
export interface M4PageSlot { pageId: string; device: L2Page11Device; genome: string }

/** Every page × device × genome in scope: page11 and the accepted variants of each page, or only `--genome`. */
export function m4PageSlots(snapshot: M4InputSnapshot, pages: string[], devices: L2Page11Device[], scope: M4RunScope = {}): M4PageSlot[] {
  const slots: M4PageSlot[] = [];
  for (const pageId of pages) {
    const variants = snapshot.pages.find(item => item.pageId === pageId)?.variants;
    for (const genome of m4ScopeGenomes(variants, scope)) for (const device of devices) slots.push({ pageId, device, genome });
  }
  return slots;
}

/** Emits pages50-done once every page × device × genome in scope is on disk or failed in this run; null otherwise. */
export async function m4PagesDoneIntent(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, identity: M4RunIdentity, scope: M4RunScope = {}): Promise<mls.msg.AgentIntent | null> {
  const snapshot = await readM4Snapshot(identity, studioPagePort);
  const pages = m4WorkPages(snapshot, scope);
  const devices = m4ScopeDevices(scope);
  const slots = m4PageSlots(snapshot, pages, devices, scope);
  const made: M4PageSlot[] = [];
  for (const slot of slots) {
    if (await reusableM4Page(identity, slot.pageId, slot.device, studioPagePort, snapshot, slot.genome)) made.push(slot);
    else if (!await m4SlotFailure(identity, slot)) return null;
  }
  const receipts = made.map(slot => displayPath(pageReceiptInfo(identity, slot.pageId, slot.device, slot.genome)));
  if (made.length === slots.length) await markM4Step(identity, 'pages50', { status: 'approved', artifactPaths: receipts, snapshotHash: snapshot.snapshotHash });
  return addAgentStep(context, parentStep.stepId, agentResult('Pages ready', '', m4DoneId('pages50')));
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
    // --force was applied once by the chains of shared40; a sweeper never invalidates again.
    const slots = m4PageSlots(snapshot, pages, devices, scope);
    const pending: M4PageSlot[] = [];
    let failed = 0;
    for (const slot of slots) {
      if (await reusableM4Page(identity, slot.pageId, slot.device, studioPagePort, snapshot, slot.genome)) continue;
      if (await m4SlotFailure(identity, slot)) failed += 1; else pending.push(slot);
    }
    const total = slots.length;
    const notOut = failed ? ` ${failed} unit(s) did not come out in this run and are not asked again.` : '';
    if (!pending.length) {
      const done = await m4PagesDoneIntent(context, parentStep, identity, scope);
      return [...(done ? [done] : []), updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `pages50 reused ${total - failed} page(s) without an LLM call (${m4ScopeLabel(scope)}).${notOut}`)];
    }
    // one worker writes both screens of a register page
    const asked: M4PageSlot[] = [];
    for (const unit of pending) {
      const twin = unit.genome === L2_PRIMARY_GENOME && asked.some(item => item.pageId === unit.pageId && item.genome === L2_PRIMARY_GENOME);
      if (!twin || !await readM4Register(identity, unit.pageId, studioPagePort)) asked.push(unit);
    }
    const workers = asked.map(unit => addAgentStep(context, parentStep.stepId, pageWorkerStep({ ...identity, pageId: unit.pageId, device: unit.device, ...(unit.genome === L2_PRIMARY_GENOME ? {} : { genome: unit.genome }), attempt: 1, scope })));
    return [...workers, updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `Dispatched ${pending.length} page worker(s) [${pending.map(unit => `${unit.pageId}/${unit.device}${unit.genome === L2_PRIMARY_GENOME ? '' : `/${unit.genome}`}`).join(', ')}]; ${total - pending.length - failed} reused (${m4ScopeLabel(scope)}).${notOut}`)];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'pages50', { status: 'failed', diagnostic }); } catch { /* pipeline missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
