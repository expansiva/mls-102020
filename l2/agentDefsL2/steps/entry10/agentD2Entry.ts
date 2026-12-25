/// <mls fileReference="_102020_/l2/agentDefsL2/steps/entry10/agentD2Entry.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_ENTRY_AGENT_NAME, createD2Pipeline, d2PipelineFile, initializeD2Pipeline, parseD2StepInvocation, readD2Pipeline, type D2RunIdentity } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { displayPath, writeJson } from '/_102035_/l2/solution/fs.js';
import { getAllSteps } from '/_102027_/l2/aiAgentHelper.js';
import { openD2Log, stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';

export function createAgent(): IAgentAsync {
  return { agentName: D2_ENTRY_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/entry10', agentDescription: 'Initialize a page11 run without an LLM call', visibility: 'private', beforePromptStep };
}

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (invocation.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  try {
    // A new pipeline.json here would stay open with nothing to re-emit and hold the materializer.
    if (invocation.scope === 'contracts' && !await readD2Pipeline(invocation)) {
      return [updateD2Status(context, parentStep, step, hookSequential, 'failed', `Nothing recorded to rederive; run @@agentDefsL2 ${invocation.module}.`)];
    }
    const { force } = invocation;
    if (force) await restartFromNothing(invocation);
    else await initializeD2Pipeline(invocation);
    // l2_d2_410: an entry10 started again after it ended opens no run; nothing would close it.
    const entered = getAllSteps(context.task?.iaCompressed?.nextSteps).some(item => item.planning?.planId === 'entry10-done');
    if (!entered) await openD2Log(invocation, context.task?.PK || '', force ? 'all' : []);
    return [
      addD2Step(context, parentStep.stepId, d2Result('Entry ready', '', 'entry10-done')),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `entry10 initialized ${invocation.project}/${invocation.module}`),
    ];
  } catch (error) {
    await stopD2Log(invocation, context.task?.PK || '', error instanceof Error ? error.message : String(error));
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))];
  }
}

const DEFS_FOLDERS = ['web/contracts', 'web/shared', 'web/desktop/page11', 'web/mobile/page11'];

/** /force. The new pipeline.json comes first: an absent agent folder means "finished", so it never goes away here. */
async function restartFromNothing(identity: D2RunIdentity): Promise<void> {
  await writeJson(d2PipelineFile(identity), createD2Pipeline(identity, new Date()));
  const left = await deleteDefs(identity) || await cleanAgentPipeline(identity, 'agentDefsL2', { keepState: true });
  if (left) throw new Error(`D2_FORCE_DELETE_FAILED: ${left}. Run @@agentDefsL2 ${identity.module} /force again.`);
}

/** Empty when every definition is gone; otherwise the one that could not be deleted, and why. */
async function deleteDefs(identity: D2RunIdentity): Promise<string> {
  const folders = new Set(DEFS_FOLDERS.map(folder => `${identity.module}/${folder}`));
  const files = Object.values(mls.stor.files).filter(file => !!file && file.project === identity.project && file.level === 2
    && file.status !== 'deleted' && file.extension === '.defs.ts' && folders.has(file.folder));
  const { deleteFile } = await import('/_102027_/l2/libStor.js');
  for (const file of files) {
    try { await deleteFile(file); }
    catch (error) { return `${displayPath(file)}: ${error instanceof Error ? error.message : String(error)}`; }
  }
  return '';
}
