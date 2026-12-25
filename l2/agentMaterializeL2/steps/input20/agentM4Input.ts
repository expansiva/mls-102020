/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/input20/agentM4Input.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_INPUT_AGENT_NAME, m4DoneId, m4ScopeLabel, markM4Step, parseM4StepInvocation, readM4Pipeline } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { openM4Log, stopM4LogOnFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4RunCommand } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { formatM4InputReport, runM4Input } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';

export function createAgent(): IAgentAsync {
  return stopM4LogOnFailure({ agentName: M4_INPUT_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/input20', agentDescription: 'Validate contract, shared and page11 defs without an LLM call', visibility: 'private', beforePromptStep });
}

/** The first line of a refusal, which is what the chat card shows. */
function refusalLine(module: string, missing: readonly string[]): string {
  if (!missing.length) return `Nothing generated: ${module} has no screen defs.`;
  const line = `Nothing generated: --page ${missing.join(', ')} not accepted.`;
  return line.length <= 100 ? line : `Nothing generated: ${missing.length} page(s) of --page not accepted.`;
}

/**
 * Completes when the module has a page, accepted or refused: with every page refused the next steps find nothing to do
 * and finalize70 closes the run with its pending items. Fails when there is no page at all or --page names one that does
 * not exist: that failure is the end of the run, and the run folder goes (d2_405).
 */
async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  // A restart of this step after a refusal: nothing is written, or the folder would come back.
  if (!await readM4Pipeline(identity)) return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', `This run has already ended and nothing was written. Ask again: ${m4RunCommand(identity.module, invocation.scope)}`)];
  try {
    const { snapshot, path } = await runM4Input(identity);
    // --page: every page named must exist; the gate itself always covers the whole module.
    const missing = (invocation.scope.pages ?? []).filter(pageId => !snapshot.pages.some(page => page.pageId === pageId));
    const scopeLine = missing.length
      ? `Scope refused: --page ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not a page of ${identity.module}. Accepted: ${snapshot.accepted.join(', ') || 'none'}.`
      : `Scope: ${m4ScopeLabel(invocation.scope)}.`;
    const approved = snapshot.pages.length > 0 && !missing.length;
    let report = [...(approved ? [] : [refusalLine(identity.module, missing)]), formatM4InputReport(snapshot), scopeLine].join('\n');
    await markM4Step(identity, 'input20', approved
      ? { status: 'approved', artifactPaths: [path], snapshotHash: snapshot.snapshotHash }
      : { status: 'failed', artifactPaths: [path], snapshotHash: snapshot.snapshotHash, diagnostic: report });
    // Only after the input is accepted: opened before, the log would call a working agentDefsL2 stopped.
    if (approved) {
      const logged = await openM4Log(identity, context.task?.PK || '', invocation.scope, snapshot);
      if (logged.held.length || logged.openBefore.length) await studioPagePort.writeJson(m4OwnedFile(identity, 'input'), { ...snapshot, ...logged });
    }
    const left = approved ? '' : await cleanAgentPipeline(identity, 'agentMaterializeL2');
    if (left) report = `${report}\nPipeline not cleaned: ${left}`;
    const intents: mls.msg.AgentIntent[] = [addAgentStep(context, parentStep.stepId, agentResult('Input report', '', approved ? m4DoneId('input20') : 'input20-report'))];
    intents.push(updateAgentStatus(context, parentStep, step, hookSequential, approved ? 'completed' : 'failed', report));
    return intents;
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'input20', { status: 'failed', diagnostic }); } catch { /* the pipeline itself is missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
