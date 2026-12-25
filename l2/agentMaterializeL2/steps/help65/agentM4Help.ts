/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/agentM4Help.ts" enhancement="_blank"/>

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_HELP_AGENT_NAME, m4DoneId, m4OwnedFile, markM4Step, parseM4StepInvocation, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { helpInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { collectExplainSteps, help65FileIsToday, help65DataHash, help65FactsHash, help65SkipsCall, type HelpModelInput, type HelpPlan } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { help65Link, help65ModelInput, promptInfo, readJourneys } from '/_102020_/l2/agentMaterializeL2/steps/help65/input.js';
import {
  HELP_TOOL, gateHelp, help65AfterGate, help65Failure, help65NeedsModel, help65HumanPrompt, help65RepairHuman, help65Usage, help65AttemptRecord, helpFileCoversLanguages, helpFileFromAnswer, helpToolSchema, parseHelpTool, type HelpFile,
} from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { logM4Failure, logM4Unlinked, stopM4LogOnFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';

const repairPromptInfo: Ns5FileInfo = { ...promptInfo, shortName: 'promptRepair' };

export function createAgent(): IAgentAsync {
  return stopM4LogOnFailure({ agentName: M4_HELP_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/help65', agentDescription: 'Write the help text of each explain step from its L4 intent.', visibility: 'private', beforePromptStep, afterPromptStep });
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
    if (collectExplainSteps(journeys).length === 0 && !(await readM4Plan(identity, studioInputPort))?.pages.some(page => page.explain)) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = 'No explain step. Nothing to write.';
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const plan = await help65Link(identity, journeys);
    await logM4Unlinked(identity, context.task?.PK || '', plan.findings.length);
    if (!plan.pages.length) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = `No linked page. ${plan.findings.length} step(s) without a page. Nothing to write.`;
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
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
    // d2_395: the receipt goes with the run folder; without it, help.json itself says whether there is work.
    const covered = helpFileCoversLanguages(help, input.languages, plan.pages);
    const reused = receipt
      ? help65SkipsCall(receipt.dataHash, dataHash, { receiptFactsHash: receipt.dataHashWithoutLanguages, factsHash, helpHasLanguages: covered })
      : covered && help65FileIsToday(help, input.userLanguage ?? '', plan.pages);
    if (!repair && reused) {
      await markM4Step(identity, 'help65', { status: 'approved' });
      const report = 'Help reused. No call and no rewrite.';
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    if (!help65NeedsModel(plan.pages, input.languages)) {
      await writeHelp(identity, input, helpFileFromAnswer(plan.pages, { pages: [] }, input.userLanguage), { cost: 0, tokens: 0 });
      const report = `Wrote help.json for ${plan.pages.length} page(s) from the L4 text. No call.`;
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const human = repair ? help65RepairHuman(input, repair.diagnostic, repair.refused, plan.pages) : help65HumanPrompt(input, plan.pages);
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
    const plan = await help65Link(identity, journeys);
    // The reuse hash always sees the main prompt, also after a repair, so the next run finds the same dataHash.
    const promptText = await studioPagePort.read(promptInfo);
    const input = await help65ModelInput(identity, plan, promptText);
    const payload = step.interaction?.payload?.[0];
    const parsed = parseHelpTool(payload);
    const errors = 'error' in parsed ? [parsed.error] : gateHelp(plan.pages, input.languages, parsed, input.userLanguage);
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
    await writeHelp(identity, input, helpFileFromAnswer(plan.pages, parsed, input.userLanguage), spent);
    const report = `Wrote help.json for ${plan.pages.length} page(s).`;
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
      updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
    ];
  } catch (error) {
    return failedHelp(identity, context, parentStep, step, hookSequential, error instanceof Error ? error.message : String(error));
  }
}

/** help.json, its receipt (with what was there before) and the approved step. */
async function writeHelp(identity: M4RunIdentity, input: HelpModelInput, file: HelpFile, spent: { cost: number; tokens: number }): Promise<void> {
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
}

/** The step fails in the pipeline and in the report, and still emits its done marker so finalize70 runs. */
async function failedHelp(identity: M4RunIdentity, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, diagnostic: string): Promise<mls.msg.AgentIntent[]> {
  const failure = help65Failure(diagnostic);
  try { await markM4Step(identity, 'help65', failure.step); } catch { /* the pipeline itself is missing */ }
  await logM4Failure(identity, context.task?.PK || '', {}, 'help', `help65 failed: ${diagnostic}`);
  return [
    addAgentStep(context, parentStep.stepId, agentResult('Help', '', m4DoneId('help65'))),
    updateAgentStatus(context, parentStep, step, hookSequential, 'completed', failure.report, 'input'),
  ];
}
