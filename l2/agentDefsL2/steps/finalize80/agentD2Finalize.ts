/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/agentD2Finalize.ts" enhancement="_102027_/l2/enhancementAgent"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_FINALIZE_AGENT_NAME, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { finalizeD2Pages, type D2FinalizeOpenedPage, type D2FinalizeRegisterPage, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';
import { dropRemovedPage } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { dropD2Before, restoreD2Before } from '/_102020_/l2/agentDefsL2/helpers/d2Before.js';
import { closeD2Log, d2LogSummary, logD2Pages, stopD2Log, type D2LogPageFailure } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { finishTobePlan, readTobeFrontendPlan } from '/_102035_/l2/solution/plan/files.js';
import { planPageItem, type PlanTask } from '/_102035_/l2/solution/plan/types.js';

export function createAgent(port: D2PagesFinalizePort = {}): IAgentAsync {
  return { agentName: D2_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/finalize80', agentDescription: 'Compile and close page11, shared and contract definitions', visibility: 'private',
    beforePromptStep: (_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string) =>
      beforePromptStep(port, context, parentStep, step, hookSequential, args) };
}
async function beforePromptStep(port: D2PagesFinalizePort, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const parsed = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  try {
    const { report, removed, failures, registerPages, opened } = await finalizeD2Pages(parsed, port);
    const taskId = context.task?.PK || '';
    // A pipeline that never finished, or notes that did not land, leaves the list and the folder for the next try.
    const notesFailed = report.warnings?.some(warning => warning.code === 'D2_FINALIZE_NOTES_FAILED') ?? false;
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
    // The list shrinks before the folder goes. With the folder gone and every change still listed, the next run would pay again.
    const whole = parsed.scope === 'all' && !notesFailed;
    let left = '';
    if (whole) {
      await finishTobePlan(parsed.module, 'l2', await tasksToKeep(parsed.module, failures, registerPages, opened));
      left = await cleanAgentPipeline(parsed, 'agentDefsL2');
    }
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

/** One task per page that did not come out. A page already listed keeps its task; `register:` and `menu` do not. */
async function tasksToKeep(
  moduleName: string,
  failures: readonly D2LogPageFailure[],
  registerPages: readonly D2FinalizeRegisterPage[],
  opened: readonly D2FinalizeOpenedPage[],
): Promise<PlanTask[]> {
  const current = await readTobeFrontendPlan(moduleName);
  const byItem = new Map((current?.tasks ?? []).map(task => [task.item, task]));
  const pageIds: string[] = [];
  const add = (pageId: string): void => { if (pageId && !pageIds.includes(pageId)) pageIds.push(pageId); };
  for (const row of failures) add(row.pageId);
  for (const row of registerPages) add(row.pageId);
  return pageIds.map((pageId): PlanTask => {
    const item = planPageItem(pageId);
    const existing = byItem.get(item);
    if (existing) return existing;
    const page = opened.find(row => row.pageId === pageId);
    const failure = failures.find(row => row.pageId === pageId);
    const aside = registerPages.find(row => row.pageId === pageId);
    return { item, do: page?.status === 'toUpdate' ? 'change' : 'create', why: page?.why || failure?.diagnostics.join('; ') || aside?.diagnostic || '' };
  });
}
