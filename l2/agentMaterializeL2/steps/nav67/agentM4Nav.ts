/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/agentM4Nav.ts" enhancement="_blank"/>

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_NAV_AGENT_NAME, m4DoneId, m4OwnedFile, markM4Step, parseM4StepInvocation, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { loadM4Finalize, moduleDefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { nav67ListFromEntry, nav67Skip, navigationInfo } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import {
  NAV_TOOL, gateNav, nav67AfterGate, nav67AttemptRecord, nav67DataHash, nav67Failure, nav67HumanPrompt, nav67MissingLanguages, nav67RepairHuman, nav67Usage, navFileFromAnswer, navToolSchema, parseNavTool, type NavFile, type NavModelInput,
} from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';

const promptInfo: Ns5FileInfo = { project: 102020, level: 2, folder: 'agentMaterializeL2/steps/nav67', shortName: 'prompt', extension: '.md' };
const repairPromptInfo: Ns5FileInfo = { ...promptInfo, shortName: 'promptRepair' };

export function createAgent(): IAgentAsync {
  return { agentName: M4_NAV_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/nav67', agentDescription: 'Translate the menu and page titles into the languages the module is still missing.', visibility: 'private', beforePromptStep, afterPromptStep };
}

interface NavRepairCall {
  navRepair: true;
  project: number;
  module: string;
  attempt: number;
  diagnostic: string;
  refused: unknown;
  spent: { cost: number; tokens: number };
}

function repairCall(raw: string): NavRepairCall | null {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  const row = value && typeof value === 'object' ? value as Partial<NavRepairCall> : null;
  if (!row?.navRepair || !Number.isSafeInteger(row.project) || typeof row.module !== 'string') return null;
  return {
    navRepair: true,
    project: row.project as number,
    module: row.module,
    attempt: row.attempt === 2 ? 2 : 1,
    diagnostic: typeof row.diagnostic === 'string' ? row.diagnostic : '',
    refused: row.refused ?? null,
    spent: row.spent && typeof row.spent.cost === 'number' && typeof row.spent.tokens === 'number' ? row.spent : { cost: 0, tokens: 0 },
  };
}

async function modelInput(identity: M4RunIdentity): Promise<{ input: NavModelInput; list: ReturnType<typeof nav67ListFromEntry>; productLanguages: string[] } | { skip: string }> {
  const loaded = await loadM4Finalize(identity, studioPagePort);
  const list = nav67ListFromEntry(loaded.entry);
  const file = navigationInfo(identity);
  const current = studioPagePort.exists(file) ? await studioPagePort.readJson(file) : null;
  const skip = nav67Skip(loaded.languages.productLanguages, loaded.languages.userLanguage, list, current);
  if (skip) return { skip };
  const moduleSource = studioPagePort.exists(moduleDefsInfo(identity)) ? await studioPagePort.read(moduleDefsInfo(identity)) : '';
  const moduleTitle = typeof (moduleSource ? parseL4Literal(moduleSource) : null)?.title === 'string' ? String(parseL4Literal(moduleSource)!.title).trim() : '';
  const intentOf = new Map(loaded.pages.map(page => [page.pageId, page.intent?.trim() || '']));
  const missing = nav67MissingLanguages(loaded.languages.productLanguages, loaded.languages.userLanguage);
  return {
    productLanguages: loaded.languages.productLanguages,
    list,
    input: {
      moduleTitle,
      userLanguage: loaded.languages.userLanguage,
      missing,
      items: list.items,
      pages: list.pages.map(page => ({ pageId: page.pageId, title: page.title, intent: intentOf.get(page.pageId) || '' })),
    },
  };
}

function promptReady(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, systemPrompt: string, humanPrompt: string, input: NavModelInput): mls.msg.AgentIntent {
  return {
    type: 'prompt_ready', args: step.prompt || '', messageId: context.message.orderAt, threadId: context.message.threadId,
    taskId: context.task?.PK || '', hookSequential, parentStepId: parentStep.stepId,
    systemPrompt, humanPrompt,
    tools: [{ type: 'function', function: { name: NAV_TOOL, description: 'Return the menu and page texts in every missing language.', parameters: navToolSchema(input.missing, { items: input.items, pages: input.pages.map(page => ({ pageId: page.pageId, title: page.title })) }) } }],
    toolChoice: { type: 'function', function: { name: NAV_TOOL } },
  } as mls.msg.AgentIntent;
}

function repairStep(call: NavRepairCall): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 0, interaction: null, stepTitle: 'Navigation repair', status: 'waiting_human_input', nextSteps: [],
    agentName: M4_NAV_AGENT_NAME, prompt: JSON.stringify(call), rags: [],
    planning: { planId: 'nav67-repair', dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  } as mls.msg.AIAgentStep;
}

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const repair = repairCall(step.prompt || '');
  const invocation = repair ? { kind: 'run' as const, project: repair.project, module: repair.module, scope: {} } : parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  try {
    const built = await modelInput(identity);
    if ('skip' in built) {
      await markM4Step(identity, 'nav67', { status: 'approved' });
      const report = `nav67: ${built.skip}. No call and nothing written.`;
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Navigation texts', report, m4DoneId('nav67'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const promptText = await studioPagePort.read(repair ? repairPromptInfo : promptInfo);
    const human = repair ? nav67RepairHuman(built.input, repair.diagnostic, repair.refused) : nav67HumanPrompt(built.input);
    return [promptReady(context, parentStep, step, hookSequential, promptText, human, built.input)];
  } catch (error) {
    return failedNav(identity, context, parentStep, step, hookSequential, error instanceof Error ? error.message : String(error));
  }
}

async function afterPromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number): Promise<mls.msg.AgentIntent[]> {
  const repair = repairCall(step.prompt || '');
  const invocation = repair ? { kind: 'run' as const, project: repair.project, module: repair.module } : parseM4StepInvocation(step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  const attempt = repair?.attempt ?? 1;
  try {
    const built = await modelInput(identity);
    if ('skip' in built) {
      await markM4Step(identity, 'nav67', { status: 'approved' });
      const report = `nav67: ${built.skip}. No call and nothing written.`;
      return [
        addAgentStep(context, parentStep.stepId, agentResult('Navigation texts', report, m4DoneId('nav67'))),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
      ];
    }
    const payload = step.interaction?.payload?.[0];
    const parsed = parseNavTool(payload);
    const errors = 'error' in parsed ? [parsed.error] : gateNav(built.list, built.input.missing, parsed);
    const decision = nav67AfterGate(attempt, errors);
    const record = nav67AttemptRecord(identity, attempt, payload, errors, new Date().toISOString());
    await studioPagePort.writeJson({ project: identity.project, level: 2, folder: record.folder, shortName: record.shortName, extension: '.json' }, record.value);
    const usage = nav67Usage(payload, step.interaction);
    const spent = { cost: (repair?.spent.cost ?? 0) + usage.cost, tokens: (repair?.spent.tokens ?? 0) + usage.tokens };
    if (decision === 'repair') {
      const call: NavRepairCall = { navRepair: true, ...identity, attempt: 2, diagnostic: errors.join(' '), refused: payload ?? null, spent };
      return [
        addAgentStep(context, parentStep.stepId, repairStep(call)),
        updateAgentStatus(context, parentStep, step, hookSequential, 'completed', `Repair scheduled: ${call.diagnostic}`),
      ];
    }
    if (decision === 'fail') return failedNav(identity, context, parentStep, step, hookSequential, errors.join(' '));
    if ('error' in parsed) throw new Error(parsed.error);
    const file: NavFile = navFileFromAnswer(built.productLanguages, built.input.userLanguage, built.list, parsed);
    const promptText = await studioPagePort.read(promptInfo);
    await studioPagePort.writeJson(navigationInfo(identity), file);
    await studioPagePort.writeJson(m4OwnedFile(identity, 'nav67'), {
      schemaVersion: file.schemaVersion,
      ...identity,
      dataHash: await nav67DataHash(built.input, promptText),
      cost: spent.cost,
      tokens: spent.tokens,
    });
    await markM4Step(identity, 'nav67', { status: 'approved' });
    const report = `Wrote navigation.json for ${built.list.items.length} item(s) and ${built.list.pages.length} page title(s).`;
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Navigation texts', report, m4DoneId('nav67'))),
      updateAgentStatus(context, parentStep, step, hookSequential, 'completed', report),
    ];
  } catch (error) {
    return failedNav(identity, context, parentStep, step, hookSequential, error instanceof Error ? error.message : String(error));
  }
}

/** The step fails in the pipeline and in the report, and still emits its done marker so finalize70 runs. */
async function failedNav(identity: M4RunIdentity, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, diagnostic: string): Promise<mls.msg.AgentIntent[]> {
  const failure = nav67Failure(diagnostic);
  try { await markM4Step(identity, 'nav67', failure.step); } catch { /* the pipeline itself is missing */ }
  return [
    addAgentStep(context, parentStep.stepId, agentResult('Navigation texts', failure.report, m4DoneId('nav67'))),
    updateAgentStatus(context, parentStep, step, hookSequential, 'completed', failure.report),
  ];
}
