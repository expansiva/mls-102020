/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.ts" enhancement="_102027_/l2/enhancementAgent"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_FINALIZE_AGENT_NAME, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { finalizeD2Pages, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';
import { dropRemovedPage } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { dropD2Before, restoreD2Before } from '/_102020_/l2/agentDefsL2/helpers/d2Before.js';
import { closeD2Log, d2LogSummary, logD2Pages, stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';

export function createAgent(port: D2PagesFinalizePort = {}): IAgentAsync {
  return { agentName: D2_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/finalize80', agentDescription: 'Compile and close page11, shared and contract definitions', visibility: 'private',
    beforePromptStep: (_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string) =>
      beforePromptStep(port, context, parentStep, step, hookSequential, args) };
}
async function beforePromptStep(port: D2PagesFinalizePort, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const parsed = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  try {
    const { report, removed, failures } = await finalizeD2Pages(parsed, port);
    const taskId = context.task?.PK || '';
    if (report.status !== 'complete') {
      await stopD2Log(parsed, taskId, report.pending.join('; '));
      return [updateD2Status(context, parentStep, step, hookSequential, 'failed', report.pending.join('; '))];
    }
    await logD2Pages(parsed, taskId, failures);
    // l2_d2_410 s1b: a page that changed and failed goes back to what it was; a restore that fails stops here.
    if (parsed.scope === 'all') {
      for (const { pageId } of failures) if (pageId) await restoreD2Before(parsed, pageId);
      await dropD2Before(parsed);
    }
    // d2_397: before the folder goes. A delete that fails throws: the step fails and the folder stays.
    if (parsed.scope === 'all') for (const pageId of removed) await dropRemovedPage(parsed, pageId);
    // d2_395: only a whole run that ended removes its folder. Notes that failed stay: the recorded answers are their only copy.
    const whole = parsed.scope === 'all' && !report.warnings?.some(warning => warning.code === 'D2_FINALIZE_NOTES_FAILED');
    const left = whole ? await cleanAgentPipeline(parsed, 'agentDefsL2') : '';
    // The report goes with the folder, and a status text is not kept in the task: the warnings also go in a result step.
    const warned = (report.warnings ?? []).map(warning => `${warning.code}: ${warning.message}`);
    // l2_d2_410: the only result step with text; its first line is the one the task card shows.
    const summary = await d2LogSummary(parsed);
    await closeD2Log(parsed, taskId);
    return [
      addD2Step(context, parentStep.stepId, d2Result('Definitions', [summary, ...warned].join('\n'), 'finalize80-result')),
      updateD2Status(context, parentStep, step, hookSequential, 'completed',
        `finalize80 complete: ${report.artifactPaths.length} defs.${report.pending.length ? ` Pending: ${report.pending.join('; ')}.` : ''}${left ? ` Pipeline not cleaned: ${left}` : ''}${warned.length ? ` Warnings: ${warned.join('; ')}` : ''}`),
    ];
  } catch (error) {
    await stopD2Log(parsed, context.task?.PK || '', error instanceof Error ? error.message : String(error));
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))];
  }
}
