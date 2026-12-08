/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/agentM4Help.ts" enhancement="_blank"/>

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_HELP_AGENT_NAME, m4DoneId, m4OwnedFile, markM4Step, parseM4StepInvocation, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { m4DefsInfo, studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { helpInfo, m4ModuleLanguages, menuInfo, moduleDefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { collectExplainSteps, help65DataHash, help65FactsHash, help65SkipsCall, helpPageFacts, linkExplainSteps, type HelpJourney, type HelpJourneyStep, type HelpModelInput, type HelpPlan } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import {
  HELP_TOOL, gateHelp, help65AfterGate, help65Failure, help65HumanPrompt, help65RepairHuman, help65Usage, helpFactsFromDefs, help65AttemptRecord, helpFileCoversLanguages, helpFileFromAnswer, helpToolSchema, parseHelpTool, type HelpFile,
} from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

const promptInfo: Ns5FileInfo = { project: 102020, level: 2, folder: 'agentMaterializeL2/steps/help65', shortName: 'prompt', extension: '.md' };
const repairPromptInfo: Ns5FileInfo = { ...promptInfo, shortName: 'promptRepair' };

export function createAgent(): IAgentAsync {
  return { agentName: M4_HELP_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/help65', agentDescription: 'Write the help text of each explain step from its L4 intent.', visibility: 'private', beforePromptStep, afterPromptStep };
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

interface HelpRepairCall {
  helpRepair: true;
  project: number;
  module: string;
  attempt: number;
  diagnostic: string;
  refused: unknown;
  spent: { cost: number; tokens: number };
}

function repairCall(raw: string): HelpRepairCall | null {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  const row = value && typeof value === 'object' ? value as Partial<HelpRepairCall> : null;
  if (!row?.helpRepair || !Number.isSafeInteger(row.project) || typeof row.module !== 'string') return null;
  return {
    helpRepair: true,
    project: row.project as number,
    module: row.module,
    attempt: row.attempt === 2 ? 2 : 1,
    diagnostic: str(row.diagnostic),
    refused: row.refused ?? null,
    spent: row.spent && typeof row.spent.cost === 'number' && typeof row.spent.tokens === 'number' ? row.spent : { cost: 0, tokens: 0 },
  };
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

/** Same assembly the help65 run hashes. `languages`, when passed, replaces the list in `module.defs.ts` and keeps the caller's order. */
export async function help65ModelInput(identity: M4RunIdentity, plan: HelpPlan, promptText: string, languages?: readonly string[]): Promise<HelpModelInput> {
  const moduleSource = studioInputPort.exists(moduleDefsInfo(identity)) ? await studioInputPort.read(moduleDefsInfo(identity)) : '';
  const chosen = languages ? [...languages] : m4ModuleLanguages(moduleSource).productLanguages;
  const moduleTitle = str((moduleSource ? parseL4Literal(moduleSource) : null)?.title);
  const pages = [];
  for (const page of plan.pages) {
    const label = page.pageId;
    let page11: { intent?: string; sections?: Array<{ id?: string; purpose?: string }>; organisms?: Record<string, { kind?: string; text?: string }> } | null = null;
    let shared: { entry?: { params?: Record<string, unknown> }; requests?: Record<string, unknown> } | null = null;
    const pageInfo = m4DefsInfo(identity, 'desktop', page.pageId);
    const sharedInfo = m4DefsInfo(identity, 'shared', page.pageId);
    if (studioInputPort.exists(pageInfo)) {
      try { page11 = parseL2Page11(await studioInputPort.read(pageInfo)).definition; } catch { page11 = null; }
    }
    if (studioInputPort.exists(sharedInfo)) {
      try { shared = parseL2Shared(await studioInputPort.read(sharedInfo)).definition; } catch { shared = null; }
    }
    pages.push(helpFactsFromDefs(page.pageId, label, page11, shared));
  }
  const menu = studioInputPort.exists(menuInfo(identity)) ? await studioInputPort.readJson(menuInfo(identity)) : null;
  const withLabels = helpPageFacts(menu, plan.pages.map(page => page.pageId));
  return {
    moduleTitle,
    languages: chosen,
    pages: pages.map(page => ({ ...page, label: withLabels.find(item => item.pageId === page.pageId)?.label || page.label })),
    steps: plan.pages.flatMap(page => page.steps),
    promptText,
  };
}

/** Facts of today, with `prompt.md`, for a caller that only needs the hash. */
export async function help65FactsInput(identity: M4RunIdentity, languages?: readonly string[]): Promise<HelpModelInput> {
  const journeys = await readJourneys(identity);
  const menu = studioInputPort.exists(menuInfo(identity)) ? await studioInputPort.readJson(menuInfo(identity)) : null;
  const plan = linkExplainSteps(journeys, menu);
  const promptText = await studioPagePort.read(promptInfo);
  return help65ModelInput(identity, plan, promptText, languages);
}

function promptReady(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, systemPrompt: string, humanPrompt: string, languages: readonly string[], linked: HelpPlan['pages']): mls.msg.AgentIntent {
  return {
    type: 'prompt_ready', args: step.prompt || '', messageId: context.message.orderAt, threadId: context.message.threadId,
    taskId: context.task?.PK || '', hookSequential, parentStepId: parentStep.stepId,
    systemPrompt, humanPrompt,
    tools: [{ type: 'function', function: { name: HELP_TOOL, description: 'Return the help title and text of each linked explain step, in every product language.', parameters: helpToolSchema(languages, linked) } }],
    toolChoice: { type: 'function', function: { name: HELP_TOOL } },
  } as mls.msg.AgentIntent;
}

function repairStep(call: HelpRepairCall): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 0, interaction: null, stepTitle: 'Help repair', status: 'waiting_human_input', nextSteps: [],
    agentName: M4_HELP_AGENT_NAME, prompt: JSON.stringify(call), rags: [],
    planning: { planId: 'help65-repair', dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  } as mls.msg.AIAgentStep;
}

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const repair = repairCall(step.prompt || '');
  const raw = args || step.prompt || '';
  const invocation = repair ? { kind: 'run' as const, project: repair.project, module: repair.module, scope: {} } : parseM4StepInvocation(raw);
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
    if (!plan.pages.length) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = `No linked page. ${plan.findings.length} step(s) without a page. Nothing to write.`;
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', report, m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const promptFile = repair ? repairPromptInfo : promptInfo;
    const promptText = await studioPagePort.read(promptFile);
    const input = await help65ModelInput(identity, plan, promptText);
    if (!input.languages.length) throw new Error('HELP_NO_LANGUAGES: module.defs.ts has no productLanguages.');
    const dataHash = await help65DataHash(input);
    const factsHash = await help65FactsHash(input);
    const receipt = await studioPagePort.readJson<{ dataHash?: string; dataHashWithoutLanguages?: string }>(m4OwnedFile(identity, 'help65'));
    const help = studioPagePort.exists(helpInfo(identity)) ? await studioPagePort.readJson<HelpFile>(helpInfo(identity)) : null;
    if (!repair && help65SkipsCall(receipt?.dataHash, dataHash, {
      receiptFactsHash: receipt?.dataHashWithoutLanguages,
      factsHash,
      helpHasLanguages: helpFileCoversLanguages(help, input.languages, plan.pages),
    })) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = 'Help reused. No call and no rewrite.';
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', report, m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const human = repair ? help65RepairHuman(input, repair.diagnostic, repair.refused) : help65HumanPrompt(input);
    return [promptReady(context, parentStep, step, hookSequential, promptText, human, input.languages, plan.pages)];
  } catch (error) {
    return failedHelp(identity, context, parentStep, step, hookSequential, error instanceof Error ? error.message : String(error));
  }
}

async function afterPromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number): Promise<mls.msg.AgentIntent[]> {
  const repair = repairCall(step.prompt || '');
  const invocation = repair ? { kind: 'run' as const, project: repair.project, module: repair.module } : parseM4StepInvocation(step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  const attempt = repair?.attempt ?? 1;
  try {
    const journeys = await readJourneys(identity);
    const menu = studioInputPort.exists(menuInfo(identity)) ? await studioInputPort.readJson(menuInfo(identity)) : null;
    const plan = linkExplainSteps(journeys, menu);
    // The reuse hash always sees the main prompt, also after a repair, so the next run finds the same dataHash.
    const promptText = await studioPagePort.read(promptInfo);
    const input = await help65ModelInput(identity, plan, promptText);
    const payload = step.interaction?.payload?.[0];
    const parsed = parseHelpTool(payload);
    const errors = 'error' in parsed ? [parsed.error] : gateHelp(plan.pages, input.languages, parsed);
    const decision = help65AfterGate(attempt, errors);
    // Every raw answer is kept, also when the gate refuses it, for the diagnosis (never read back by the agent).
    const record = help65AttemptRecord(identity, attempt, payload, errors, new Date().toISOString());
    await studioPagePort.writeJson({ project: identity.project, level: 2, folder: record.folder, shortName: record.shortName, extension: '.json' }, record.value);
    const usage = help65Usage(payload, step.interaction);
    const spent = { cost: (repair?.spent.cost ?? 0) + usage.cost, tokens: (repair?.spent.tokens ?? 0) + usage.tokens };
    if (decision === 'repair') {
      const call: HelpRepairCall = { helpRepair: true, ...identity, attempt: 2, diagnostic: errors.join(' '), refused: payload ?? null, spent };
      return [
        addAgentStep(context, parentStep.stepId, repairStep(call)),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `Repair scheduled: ${call.diagnostic}`),
      ];
    }
    if (decision === 'fail') return failedHelp(identity, context, parentStep, step, hookSequential, errors.join(' '));
    if ('error' in parsed) throw new Error(parsed.error);
    const file: HelpFile = helpFileFromAnswer(plan.pages, parsed);
    const previous = studioPagePort.exists(helpInfo(identity)) ? await studioPagePort.readJson<HelpFile>(helpInfo(identity)) : null;
    await studioPagePort.writeJson(helpInfo(identity), file);
    await studioPagePort.writeJson(m4OwnedFile(identity, 'help65'), {
      schemaVersion: file.schemaVersion,
      ...identity,
      dataHash: await help65DataHash(input),
      dataHashWithoutLanguages: await help65FactsHash(input),
      cost: spent.cost,
      tokens: spent.tokens,
      ...(previous ? { previous: previous.pages ?? previous } : {}),
    });
    await markM4Step(identity, 'help65', { status: 'approved' });
    const report = `Wrote help.json for ${plan.pages.length} page(s).`;
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Help', report, m4DoneId('help65'))),
      updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
    ];
  } catch (error) {
    return failedHelp(identity, context, parentStep, step, hookSequential, error instanceof Error ? error.message : String(error));
  }
}

/** The step fails in the pipeline and in the report, and still emits its done marker so finalize70 runs. */
async function failedHelp(identity: M4RunIdentity, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, diagnostic: string): Promise<mls.msg.AgentIntent[]> {
  const failure = help65Failure(diagnostic);
  try { await markM4Step(identity, 'help65', failure.step); } catch { /* the pipeline itself is missing */ }
  return [
    addAgentStep(context, parentStep.stepId, agentResult('Help', failure.report, m4DoneId('help65'))),
    updateAgentStatus(context, parentStep, step, hookSequential, 'completed', failure.report),
  ];
}
