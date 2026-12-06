/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/agentM4Help.ts" enhancement="_blank"/>

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_HELP_AGENT_NAME, m4DoneId, markM4Step, parseM4StepInvocation, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { menuInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { collectExplainSteps, linkExplainSteps, type HelpJourney, type HelpJourneyStep } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';

export function createAgent(): IAgentAsync {
  return { agentName: M4_HELP_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/help65', agentDescription: 'Bind explain steps to pages. The model text is a later step.', visibility: 'private', beforePromptStep };
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function journeysFromRows(rows: Array<Record<string, unknown>>): HelpJourney[] {
  const journeys: HelpJourney[] = [];
  for (const row of rows) {
    const business = row.business && typeof row.business === 'object' ? row.business as Record<string, unknown> : {};
    const steps: HelpJourneyStep[] = (Array.isArray(business.steps) ? business.steps : []).map(item => {
      const step = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      return { stepId: str(step.stepId), kind: str(step.kind), entity: str(step.entity), title: str(step.title), description: str(step.description) };
    });
    const journeyId = str(row.journeyId);
    if (journeyId) journeys.push({ journeyId, actorRef: str(business.actorRef), steps });
  }
  return journeys;
}

/** Reads the journey files themselves, explain steps included. */
async function readJourneys(identity: M4RunIdentity): Promise<HelpJourney[]> {
  const folder = `${identity.module}/journeys`;
  const names = studioInputPort.listDefs(identity.project, folder, 4).filter(name => name !== 'index').sort();
  const rows: Array<Record<string, unknown>> = [];
  for (const shortName of names) {
    const info: Ns5FileInfo = { project: identity.project, level: 4, folder, shortName, extension: '.defs.ts' };
    if (!studioInputPort.exists(info)) continue;
    const row = parseL4Literal(await studioInputPort.read(info));
    if (row) rows.push(row);
  }
  return journeysFromRows(rows);
}

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  try {
    const journeys = await readJourneys(identity);
    if (collectExplainSteps(journeys).length === 0) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = 'No explain step. Nothing to write.';
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', report, m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const menu = studioInputPort.exists(menuInfo(identity)) ? await studioInputPort.readJson(menuInfo(identity)) : null;
    const plan = linkExplainSteps(journeys, menu);
    const linked = plan.pages.reduce((count, page) => count + page.steps.length, 0);
    // The model, help.json and the reuse receipt are the next step. This one only binds the steps.
    const report = `Planned ${linked} step(s); ${plan.findings.length} without a page. No call.`;
    await markM4Step(identity, 'help65', { status: 'approved' });
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Help', report, m4DoneId('help65'))),
      updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
    ];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'help65', { status: 'failed', diagnostic }); } catch { /* the pipeline itself is missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
