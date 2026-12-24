/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.ts" enhancement="_102027_/l2/enhancementAgent"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_FINALIZE_AGENT_NAME, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { finalizeD2Pages, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';
import { dropRemovedPage } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';

export function createAgent(port: D2PagesFinalizePort = {}): IAgentAsync {
  return { agentName: D2_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/finalize80', agentDescription: 'Compile and close page11, shared and contract definitions', visibility: 'private',
    beforePromptStep: (_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string) =>
      beforePromptStep(port, context, parentStep, step, hookSequential, args) };
}
async function beforePromptStep(port: D2PagesFinalizePort, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const parsed = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  try {
    const { report, removed } = await finalizeD2Pages(parsed, port);
    if (report.status !== 'complete') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', report.pending.join('; '))];
    // d2_397: before the folder goes. A delete that fails throws: the step fails and the folder stays.
    if (parsed.scope === 'all') for (const pageId of removed) await dropRemovedPage(parsed, pageId);
    // d2_395: only a whole run that ended removes its folder. Notes that failed stay: the recorded answers are their only copy.
    const whole = parsed.scope === 'all' && !report.warnings?.some(warning => warning.code === 'D2_FINALIZE_NOTES_FAILED');
    const left = whole ? await cleanAgentPipeline(parsed, 'agentDefsL2') : '';
    // The report goes with the folder, and a status text is not kept in the task: the warnings also go in a result step.
    const warned = (report.warnings ?? []).map(warning => `${warning.code}: ${warning.message}`);
    return [
      ...(warned.length ? [addD2Step(context, parentStep.stepId, d2Result('Definition warnings', warned.join('\n'), 'finalize80-warnings'))] : []),
      updateD2Status(context, parentStep, step, hookSequential, 'completed',
        `finalize80 complete: ${report.artifactPaths.length} defs.${left ? ` Pipeline not cleaned: ${left}` : ''}${warned.length ? ` Warnings: ${warned.join('; ')}` : ''}`),
    ];
  } catch (error) {
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))];
  }
}
