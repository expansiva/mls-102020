/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/agentD2Pages.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { readD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { D2_PAGES_AGENT_NAME, D2_PAGES_PAGE_AGENT_NAME, d2PagesNextStep, markD2StepApproved, markD2StepFailed, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { d2RegisterPageIds, readD2RegisterDescription, writeD2RegisterPage11 } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { approvedPageSeed, reusableD2Page } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { writeD2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { logD2Pages, logD2RegisterActions, logD2Registers, stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';

export function createAgent(): IAgentAsync { return { agentName: D2_PAGES_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/pages50', agentDescription: 'Dispatch one page11 v2 worker per selected page', visibility: 'private', beforePromptStep }; }

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const parsed = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  try {
    const snapshot = await readD2Input(parsed);
    if (!snapshot) throw new Error('D2_PAGES_INPUT_MISSING');
    const ids = [...snapshot.selection.writePageIds].sort();
    const reusable = new Set<string>();
    // l2_d2_409: a page with registers is written here, by code, and gets no worker.
    const registerIds = d2RegisterPageIds(snapshot.selection.pages);
    const taskId = context.task?.PK || '';
    const refused = new Set<string>();
    // l2_d2_410: a page that fails gets its lines and is left without definitions; the others go on.
    const giveUp = async (pageId: string, error: unknown): Promise<void> => {
      const diagnostic = error instanceof Error ? error.message : String(error);
      if (diagnostic.startsWith('D2_DROP_TS_FAILED')) throw error;
      // The lines per register are only of what does not fit; a register that fits and was not written is the page's.
      const description = registerIds.has(pageId) ? await readD2RegisterDescription(parsed, pageId).catch(() => null) : null;
      const onlyRegisters = !!description && !description.registers.length;
      await writeD2PagesRefusal(parsed, pageId, taskId, diagnostic, onlyRegisters);
      if (description) await logD2Registers(parsed, taskId, pageId, description, registersOf(pageId), diagnostic);
      if (!onlyRegisters) await logD2Pages(parsed, taskId, [{ pageId, stage: 'pages50', diagnostics: [diagnostic] }]);
      refused.add(pageId);
    };
    const registersOf = (pageId: string) => snapshot.selection.pages.find(page => page.pageId === pageId)?.plan?.registers?.map(register => register.entity) ?? [];
    for (const pageId of ids) {
      try {
        if (registerIds.has(pageId)) {
          const made = await writeD2RegisterPage11(parsed, pageId);
          if (made.misfits.length) await logD2Registers(parsed, taskId, pageId, await readD2RegisterDescription(parsed, pageId), registersOf(pageId));
          const page = snapshot.selection.pages.find(item => item.pageId === pageId)!;
          await logD2RegisterActions(parsed, taskId, pageId, page.label || pageId, page.plan?.does.map(action => action.actionId) ?? []);
          reusable.add(pageId);
        } else if (await reusableD2Page(parsed, pageId)) reusable.add(pageId);
      } catch (error) { await giveUp(pageId, error); }
    }
    let pending = ids.filter(pageId => !reusable.has(pageId) && !refused.has(pageId));
    const seeds = new Map<string, Awaited<ReturnType<typeof approvedPageSeed>>>();
    // d2_71: an approved page is regenerated from itself: its judged groups go straight to the decision.
    for (const pageId of pending) {
      try { seeds.set(pageId, await approvedPageSeed(parsed, pageId)); }
      catch (error) { await giveUp(pageId, error); }
    }
    pending = pending.filter(pageId => !refused.has(pageId));
    if (!pending.length) {
      await markD2StepApproved(parsed, 'pages50', ids.map(pageId => `l2/${parsed.module}/pipeline/agentDefsL2/pages50/${pageId}.json`), snapshot.snapshotHash);
      return [addD2Step(context, parentStep.stepId, d2Result('Pages ready', '', 'pages50-done')),
        updateD2Status(context, parentStep, step, hookSequential, 'completed', `pages50 reused ${ids.length - refused.size} page11 unit(s)${refused.size ? `, ${refused.size} left out` : ''}; next ${d2PagesNextStep(parsed.scope)}.`)];
    }
    const workers = pending.map(pageId => addD2Step(context, parentStep.stepId, {
      type: 'agent', stepId: 0, interaction: null, stepTitle: `Page11 ${pageId}`, status: 'waiting_human_input', nextSteps: [],
      agentName: D2_PAGES_PAGE_AGENT_NAME, prompt: JSON.stringify(seeds.get(pageId)
        ? { project: parsed.project, module: parsed.module, scope: parsed.scope, pageId, stage: 'decision', attempt: 1, ...seeds.get(pageId) }
        : { project: parsed.project, module: parsed.module, scope: parsed.scope, pageId, stage: 'groups', attempt: 1 }),
      rags: [], planning: { planId: `pages50-${pageId}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' },
    } as mls.msg.AIAgentStep));
    return [...workers, updateD2Status(context, parentStep, step, hookSequential, 'completed', `Dispatched ${workers.length} page11 v2 worker(s); ${reusable.size} reused.`)];
  } catch (error) { const diagnostic = error instanceof Error ? error.message : String(error); await markD2StepFailed(parsed, 'pages50', diagnostic); await stopD2Log(parsed, context.task?.PK || '', diagnostic); return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)]; }
}
