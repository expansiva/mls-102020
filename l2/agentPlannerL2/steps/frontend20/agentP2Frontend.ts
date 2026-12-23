/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/agentP2Frontend.ts" enhancement="_blank"/>

/**
 * One round of the frontend side of `agentPlannerL4 /l4files`: ask the model, check the whole plan, write
 * `tobe_frontend.json` and, last, `pool/l2/frontend20/round-<n>.json`. Outside `flow.json`: no pool message
 * and no `pipeline.json` of the planner. A failure writes neither file.
 */

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import {
  d2LlmModelOf,
  d2LlmResponseInfo,
  recordD2LlmResponse,
  recordD2LlmVerdict,
  type D2LlmResponseRecord,
} from '/_102020_/l2/helpers/llmResponses.js';
import {
  displayPath,
  moduleFile,
  moduleFolder,
  readJson,
  readSourceText,
  writeJson,
  type Ns5FileInfo,
} from '/_102035_/l2/solution/fs.js';
import { checkFrontendPlan, L4_PLAN_WARN_AFTER_ONE_RETURN, type L4PlanSources } from '/_102035_/l2/solution/plan/check.js';
import { readFrontendPlan, readTobeFrontendPlan, writeTobeFrontendPlan } from '/_102035_/l2/solution/plan/files.js';
import { effectiveFrontend, markFrontend } from '/_102035_/l2/solution/plan/marks.js';
import type {
  FrontendPlanDraft,
  PlanFrontendRound,
  PlanOpenFile,
  PlanPageDraft,
  PlanReply,
  PlanStepArgs,
  PlanWarning,
  TobeFrontendFile,
} from '/_102035_/l2/solution/plan/types.js';
import {
  P2_MENU_DEVICE,
  applyP2CandidateRoot,
  createP2RetryStep,
  moduleTokenOk,
  p2AgentFile,
  readP2AgentText,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import { P2_STEP_HOOKS, updateStatus } from '/_102020_/l2/agentPlannerL2/helpers/p2Dispatch.js';
import { buildFrontendRequest, type FrontendRequest } from '/_102020_/l2/agentPlannerL2/steps/frontend20/prompt.js';
import {
  applyRound,
  buildRoundRequest,
  changedActions,
  type FrontendRoundAnswer,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/rounds.js';
import { loadWholeL4, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { unwrapP2ArtifactPayload } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const FOLDER = 'steps/frontend20';
const MAX_ROUND = 3;
const MAX_REPAIRS = 2;
const MAX_TRANSPORT_RETRIES = 1;

interface FrontendArgs {
  moduleName: string;
  round: number;
  /** `l2/frontend20/open-<n>.json`, under the module's pool; empty on the first round. */
  file: string;
  repairAttempt: number;
  transportAttempt: number;
  gateFeedback: string;
  /** Attempt of the refused answer a repair corrects. */
  previousAttempt: string;
}

/** What one answer makes of the plan: the problems that refuse it, or the plan to write. */
interface Judged {
  problems: PlanWarning[];
  plan: FrontendPlanDraft;
  changed: string[];
  replies: PlanReply[];
  removed: Record<string, string>;
}

interface SchemaNode {
  $ref?: string;
  type?: string | string[];
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  $defs?: Record<string, SchemaNode>;
}

export async function beforeP2FrontendPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  args?: string,
): Promise<mls.msg.AgentIntent[]> {
  if (!context.task) throw new Error('[agentPlannerL2:frontend20] task invalid');
  try {
    const parsed = resolveArgs(args || step.prompt);
    const request = parsed.round === 1 ? await buildFrontendRequest(parsed.moduleName) : await roundRequest(parsed);
    const humanPrompt = [request.humanPrompt, await repairSection(parsed)].filter(Boolean).join('\n\n');
    return [promptReady(context, parentStep, hookSequential, args || String(step.prompt || ''), { ...request, humanPrompt })];
  } catch (error) {
    return [updateStatus(context, parentStep, step, hookSequential, 'failed', errorMessage(error))];
  }
}

export async function afterP2FrontendPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
): Promise<mls.msg.AgentIntent[]> {
  try {
    const args = resolveArgs(step.prompt);
    const mutationParent = findMutableParent(context, parentStep);
    // The raw answer is kept before anything reads it.
    const attempt = `${args.round}-${args.repairAttempt + 1}${args.transportAttempt ? `t${args.transportAttempt}` : ''}`;
    const responseInfo = responseFile(args.moduleName, attempt);
    const raw: unknown = step.interaction?.payload?.[0] ?? null;
    const record = await recordD2LlmResponse(responseInfo, {
      attempt, model: d2LlmModelOf(step), promptChars: 0, receivedAt: new Date().toISOString(), raw,
    });
    const verdict = (value: string) => recordD2LlmVerdict(responseInfo, record, value);

    const payload = unwrapP2ArtifactPayload(raw);
    if (!isRecord(payload)) {
      const failure = readPromptFailure(raw, 'frontend20 returned no usable plan.');
      await verdict(failure);
      if (args.transportAttempt >= MAX_TRANSPORT_RETRIES) throw new Error(failure);
      const next = args.transportAttempt + 1;
      return [
        addStep(context, mutationParent, retryStep(args, 'transport', next, { transportAttempt: next })),
        updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 transport retry ${next} scheduled: ${failure}`),
      ];
    }

    const judged = await judge(args, withoutImproveNotes(payload));
    // A code of the warn list goes back once and then stays as a warning; any other stops after the repairs.
    const goesBack = judged.problems.some(problem => !isWarnCode(problem.code) || args.repairAttempt === 0);
    if (goesBack) {
      const feedback = formatProblems(judged.problems);
      await verdict(feedback);
      if (args.repairAttempt >= MAX_REPAIRS) throw new Error(`frontend20 round ${args.round} refused:\n${feedback}`);
      const next = args.repairAttempt + 1;
      return [
        addStep(context, mutationParent, retryStep(args, 'repair', next, { repairAttempt: next, gateFeedback: feedback, previousAttempt: attempt })),
        updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 round ${args.round} scheduled repair ${next}.`),
      ];
    }

    const roundPath = await writeRound(args, judged);
    await verdict('accepted');
    const warningNote = judged.problems.length ? ` (${judged.problems.length} warning(s))` : '';
    return [updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 approved: ${roundPath}${warningNote}`)];
  } catch (error) {
    // No sibling is drained: the steps around this one belong to the L4 planner.
    return [updateStatus(context, parentStep, step, hookSequential, 'failed', errorMessage(error))];
  }
}

/** `PlanStepArgs` plus what a retry carries. Throws the refusal. */
function resolveArgs(value: unknown): FrontendArgs {
  const root = parseRecord(value);
  if (root.l4Files !== true) {
    throw new Error('frontend20 only runs for agentPlannerL4 /l4files: the step prompt needs { moduleName, l4Files: true, round, file }.');
  }
  const moduleName = text(root.moduleName);
  if (!moduleTokenOk(moduleName)) throw new Error('frontend20 needs a lowerCamel moduleName.');
  const round = integer(root.round);
  if (round < 1 || round > MAX_ROUND) throw new Error(`frontend20 needs a round from 1 to ${MAX_ROUND}.`);
  const file = round === 1 ? '' : text(root.file);
  if (round > 1 && file !== `l2/frontend20/open-${round}.json`) {
    throw new Error(`frontend20 round ${round} needs file 'l2/frontend20/open-${round}.json'; it got '${file}'.`);
  }
  const rootRefusal = applyP2CandidateRoot(moduleName, '');
  if (rootRefusal) throw new Error(rootRefusal);
  return {
    moduleName,
    round,
    file,
    repairAttempt: integer(root.repairAttempt),
    transportAttempt: integer(root.transportAttempt),
    gateFeedback: text(root.gateFeedback),
    previousAttempt: text(root.previousAttempt),
  };
}

async function roundRequest(args: FrontendArgs): Promise<FrontendRequest> {
  const [{ l4, plan, open }, systemPrompt, frontendSchema, roundsSchema] = await Promise.all([
    loadRound(args),
    readP2AgentText(FOLDER, 'rounds', '.md'),
    readSchema('frontend.schema'),
    readSchema('rounds.schema'),
  ]);
  return buildRoundRequest(
    { l4, frontend: P2_MENU_DEVICE, plan, open },
    { systemPrompt, frontendSchema, roundsSchema },
  );
}

/** The L4, the plan as it stands (ready and pending, without the address code gives) and the open file. */
async function loadRound(args: FrontendArgs): Promise<{
  l4: WholeL4;
  tobe: TobeFrontendFile | null;
  plan: FrontendPlanDraft;
  open: PlanOpenFile;
}> {
  const [l4, ready, tobe, open] = await Promise.all([
    loadWholeL4(args.moduleName),
    readFrontendPlan(args.moduleName),
    readTobeFrontendPlan(args.moduleName),
    readOpenFile(args),
  ]);
  if (!ready && !tobe) {
    throw new Error(`frontend20 round ${args.round} has no plan to change: ${args.moduleName} has no tobe_frontend.json nor frontend.json.`);
  }
  return { l4, tobe, plan: draftOf(effectiveFrontend(ready, tobe)), open };
}

function draftOf(plan: ReturnType<typeof effectiveFrontend>): FrontendPlanDraft {
  return {
    pages: plan.pages.map(({ contract: _contract, ...page }): PlanPageDraft => page),
    withoutScreen: plan.withoutScreen,
  };
}

async function readOpenFile(args: FrontendArgs): Promise<PlanOpenFile> {
  const info = poolFile(args.moduleName, `open-${args.round}`);
  let value: unknown;
  try {
    value = JSON.parse(await readSourceText(info));
  } catch (error) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: ${errorMessage(error)}`);
  }
  const rows = (list: unknown): boolean => Array.isArray(list)
    && list.every(row => isRecord(row) && typeof row.answerId === 'string');
  if (!isRecord(value) || !rows(value.items) || !rows(value.offers)) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: it needs 'items' and 'offers', each row with an answerId.`);
  }
  return value as unknown as PlanOpenFile;
}

/** The refused answer and why, for a repair; empty on a first answer. */
async function repairSection(args: FrontendArgs): Promise<string> {
  if (!args.previousAttempt) return '';
  const info = responseFile(args.moduleName, args.previousAttempt);
  const stored = await readJson<D2LlmResponseRecord>(info);
  if (!stored) throw new Error(`frontend20 cannot read ${displayPath(info)}.`);
  const previous = withoutImproveNotes(unwrapP2ArtifactPayload(stored.raw));
  return [
    '# Problems in your last answer',
    args.round === 1
      ? 'Return the whole plan again. Change only what is pointed out here.'
      : 'Your plan above did not change. Answer the round again, whole: your last answer, changed only where pointed out here.',
    args.gateFeedback,
    args.round === 1 ? '# The plan you proposed' : '# Your last answer',
    JSON.stringify(previous),
  ].join('\n\n');
}

async function judge(args: FrontendArgs, answer: unknown): Promise<Judged> {
  const nothing: Judged = { problems: [], plan: { pages: [], withoutScreen: [] }, changed: [], replies: [], removed: {} };
  const frontendSchema = await readSchema('frontend.schema');

  if (args.round === 1) {
    const problems = shapeProblems(answer, frontendSchema, frontendSchema.$defs ?? {}, 'answer');
    if (problems.length) return { ...nothing, problems };
    const plan = answer as FrontendPlanDraft;
    const [l4, ready, tobe] = await Promise.all([
      loadWholeL4(args.moduleName),
      readFrontendPlan(args.moduleName),
      readTobeFrontendPlan(args.moduleName),
    ]);
    return {
      ...nothing,
      problems: checkFrontendPlan(plan, planSources(l4)),
      plan,
      changed: changedActions(draftOf(effectiveFrontend(ready, null)), plan, P2_MENU_DEVICE),
      removed: removalReasons(tobe, []),
    };
  }

  const roundsSchema = await readSchema('rounds.schema');
  const problems = shapeProblems(answer, roundsSchema, { ...frontendSchema.$defs, ...roundsSchema.$defs }, 'answer');
  if (problems.length) return { ...nothing, problems };
  const round = answer as FrontendRoundAnswer;
  const { l4, tobe, plan, open } = await loadRound(args);
  const applied = applyRound(plan, round, open, P2_MENU_DEVICE);
  if (!applied.ok) return { ...nothing, problems: applied.issues };
  return {
    problems: checkFrontendPlan(applied.plan, planSources(l4)),
    plan: applied.plan,
    changed: applied.changed,
    replies: applied.replies,
    removed: removalReasons(tobe, round.removePages),
  };
}

/** Why each ready page left: what is already pending removal, then what this answer removes. */
function removalReasons(tobe: TobeFrontendFile | null, removePages: FrontendRoundAnswer['removePages']): Record<string, string> {
  return Object.fromEntries([
    ...(tobe?.pages ?? []).flatMap((page): [string, string][] => page.mark === 'remove' ? [[page.pageId, page.why]] : []),
    ...removePages.map((row): [string, string] => [row.pageId, row.why]),
  ]);
}

/** `tobe_frontend.json` first; the round file last, because it is what says the round is over. */
async function writeRound(args: FrontendArgs, judged: Judged): Promise<string> {
  const ready = await readFrontendPlan(args.moduleName);
  const tobe = markFrontend(args.moduleName, P2_MENU_DEVICE, judged.plan, ready, judged.removed);
  const round: PlanFrontendRound = {
    round: args.round,
    changed: judged.changed,
    replies: judged.replies,
    warnings: judged.problems.map(({ code, where, message }) => ({ code, where, message })),
  };
  await writeTobeFrontendPlan(tobe);
  return writeJson(poolFile(args.moduleName, `round-${args.round}`), round);
}

function planSources(l4: WholeL4): L4PlanSources {
  return {
    access: l4.access.content,
    rules: l4.rules.content,
    journeys: l4.journeys.map(file => file.content),
    entities: l4.entities.map(file => file.content),
    workflows: l4.workflows.content,
    integration: l4.integration.content,
  };
}

/** The strict tool should already hold this; an answer that does not is sent back, not read. */
function shapeProblems(value: unknown, schema: SchemaNode, defs: Record<string, SchemaNode>, where: string): PlanWarning[] {
  const node = schema.$ref ? defs[schema.$ref.replace('#/$defs/', '')] : schema;
  if (!node) throw new Error(`frontend20 schema has no ${schema.$ref}.`);
  const wrong = (message: string): PlanWarning[] => [{ code: 'P2_FRONTEND_SHAPE', where, message }];
  const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  const kinds = ([] as string[]).concat(node.type ?? []);
  if (kinds.length && !kinds.includes(kind)) return wrong(`it must be ${kinds.join(' or ')}; it is ${kind}.`);
  if (node.enum && !node.enum.includes(value)) return wrong(`it must be one of: ${node.enum.join(', ')}.`);
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => shapeProblems(item, node.items ?? {}, defs, `${where}[${index}]`));
  }
  if (!isRecord(value)) return [];
  const properties = node.properties ?? {};
  return [
    ...(node.required ?? []).filter(key => !Object.hasOwn(value, key)).flatMap(key => wrong(`'${key}' is missing.`)),
    ...Object.entries(value).flatMap(([key, item]) => Object.hasOwn(properties, key)
      ? shapeProblems(item, properties[key], defs, `${where}.${key}`)
      : wrong(`'${key}' is not a key of the answer.`)),
  ];
}

async function readSchema(shortName: string): Promise<Record<string, unknown> & SchemaNode> {
  const info = p2AgentFile(FOLDER, shortName, '.json');
  const schema = await readJson<Record<string, unknown> & SchemaNode>(info);
  if (!schema) throw new Error(`frontend20 cannot read ${displayPath(info)}.`);
  return schema;
}

/** `l4/<module>/pool/l2/frontend20/<shortName>.json`. */
function poolFile(moduleName: string, shortName: string): Ns5FileInfo {
  return {
    project: moduleFile(moduleName).project,
    level: 4,
    folder: `${moduleFolder(moduleName)}/pool/l2/frontend20`,
    shortName,
    extension: '.json',
  };
}

function responseFile(moduleName: string, attempt: string): Ns5FileInfo {
  return d2LlmResponseInfo(
    moduleFile(moduleName).project,
    `${moduleFolder(moduleName)}/pool/l2/responses/frontend20`,
    'frontend',
    attempt,
    4,
  );
}

/** Rounds share a task, so a retry is named after its round: `frontend20-2-repair-1`. */
function retryStep(
  args: FrontendArgs,
  kind: 'repair' | 'transport',
  attempt: number,
  change: Partial<FrontendArgs>,
): mls.msg.AIAgentStep {
  const planId = args.round === 1 ? 'frontend20' : `frontend20-${args.round}`;
  const asked: PlanStepArgs = {
    moduleName: args.moduleName,
    l4Files: true,
    round: args.round,
    ...(args.file ? { file: args.file } : {}),
  };
  const step = createP2RetryStep('frontend20', args.moduleName, kind, attempt, {
    planId,
    ...asked,
    repairAttempt: args.repairAttempt,
    transportAttempt: args.transportAttempt,
    gateFeedback: args.gateFeedback,
    previousAttempt: args.previousAttempt,
    ...change,
  });
  return { ...step, planning: { planId: `${planId}-${kind}-${attempt}`, dependsOn: [], executionMode: 'sequential', executionHost: 'client' } };
}

function isWarnCode(code: string): boolean {
  return (L4_PLAN_WARN_AFTER_ONE_RETURN as ReadonlySet<string>).has(code);
}

function formatProblems(problems: readonly PlanWarning[]): string {
  return problems.map(problem => `- [${problem.code}] ${problem.where}: ${problem.message}`).join('\n');
}

function promptReady(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  hookSequential: number,
  args: string,
  request: FrontendRequest,
): mls.msg.AgentIntentPromptReady {
  return {
    type: 'prompt_ready',
    args,
    messageId: context.message.orderAt,
    threadId: context.message.threadId,
    taskId: context.task?.PK || '',
    hookSequential,
    parentStepId: parentStep.stepId,
    systemPrompt: request.systemPrompt,
    humanPrompt: request.humanPrompt,
    tools: [request.tool],
    toolChoice: { type: 'function', function: { name: request.tool.function.name } },
  };
}

function addStep(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIPayload,
): mls.msg.AgentIntentAddStep {
  return {
    type: 'add-step',
    messageId: context.message.orderAt,
    threadId: context.message.threadId,
    taskId: context.task?.PK || '',
    parentStepId: parentStep.stepId,
    step,
  };
}

/** The parent of this step, or the root of the task when the parent already closed. */
function findMutableParent(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep): mls.msg.AIAgentStep {
  const root = context.task?.iaCompressed?.nextSteps?.[0];
  const find = (steps: mls.msg.AIPayload[]): mls.msg.AIPayload | undefined => {
    for (const step of steps) {
      if (step.stepId === parentStep.stepId) return step;
      const child = find(step.nextSteps ?? []);
      if (child) return child;
    }
    return undefined;
  };
  const current = find(context.task?.iaCompressed?.nextSteps ?? []);
  if (current?.type === 'agent' && current.status !== 'completed' && current.status !== 'failed') return current;
  return root?.type === 'agent' ? root : parentStep;
}

function readPromptFailure(raw: unknown, fallback: string): string {
  const result = parseRecord(raw).result;
  return typeof result === 'string' && result.trim() ? result.trim() : fallback;
}

function parseRecord(value: unknown): Record<string, unknown> {
  if (isRecord(value)) return value;
  if (typeof value !== 'string') return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : {};
  } catch {
    // Not JSON: the callers refuse the empty record with their own message.
    return {};
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function integer(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

P2_STEP_HOOKS.frontend20 = {
  beforePromptStep: beforeP2FrontendPromptStep,
  afterPromptStep: afterP2FrontendPromptStep,
};
