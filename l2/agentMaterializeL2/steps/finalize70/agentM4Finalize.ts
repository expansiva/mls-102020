/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/agentM4Finalize.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_FINALIZE_AGENT_NAME, m4DoneId, markM4Step, parseM4StepInvocation, readM4Pipeline, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { formatM4FinalizeReport, m4HelpFailureLine, m4RunNotes, runM4Finalize, type M4FinalizeReceipt } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { m4ChainSettled } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { readM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';

export function createAgent(): IAgentAsync {
  return { agentName: M4_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/finalize70', agentDescription: 'Register the approved pages of the module in l5/config.json, without an LLM call', visibility: 'private', beforePromptStep };
}

/** d2_395: the whole module is in place, whatever the scope of this run. Only then the run folder goes. */
async function moduleIsWhole(identity: M4RunIdentity, receipt: M4FinalizeReceipt): Promise<boolean> {
  const pipeline = await readM4Pipeline(identity);
  if (pipeline?.steps.help65?.status === 'failed' || pipeline?.steps.nav67?.status === 'failed') return false;
  if (receipt.problems.some(problem => problem.startsWith('M4_ABOUT_'))) return false;
  if ((await readM4Snapshot(identity, studioPagePort)).refused.length) return false;
  return (await m4ChainSettled(identity, {}, studioPagePort)).settled;
}

/** Completes when at least one page is registered; fails when no page of the module has an approved desktop page. */
async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  try {
    const { receipt, path } = await runM4Finalize(identity);
    // help65 can have failed earlier in this run without stopping the module: its message stays in the last line.
    const report = formatM4FinalizeReport(receipt, m4HelpFailureLine(await readM4Pipeline(identity)));
    const approved = receipt.pages.length > 0;
    const notes = await m4RunNotes(identity);
    await markM4Step(identity, 'finalize70', approved
      ? { status: 'approved', artifactPaths: [path, receipt.configPath] }
      : { status: 'failed', artifactPaths: [path], diagnostic: report });
    const left = approved && await moduleIsWhole(identity, receipt) ? await cleanAgentPipeline(identity, 'agentMaterializeL2') : '';
    const text = left ? `${report}\nPipeline not cleaned: ${left}` : report;
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Pages registered', [text, ...notes].join('\n'), approved ? m4DoneId('finalize70') : 'finalize70-report')),
      updateAgentStatus(context, parentStep, step, hookSequential, approved ? 'completed' : 'failed', text),
    ];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'finalize70', { status: 'failed', diagnostic }); } catch { /* the pipeline itself is missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
