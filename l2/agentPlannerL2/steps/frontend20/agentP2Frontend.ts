/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/agentP2Frontend.ts" enhancement="_blank"/>

/**
 * One round of the frontend side of `agentPlannerL4 /l4files`: ask the model, check the whole plan and write
 * `pool/l2/frontend20/round-<n>.json`, with the whole plan and the notes. It never writes one of the four plan
 * files of the module: that is for `mls-102035`, at the end of the conversation. Outside `flow.json`: no pool
 * message and no `pipeline.json` of the planner. A failure writes no round file. It does write one `error`
 * line in `log_l2.json`, and an accepted round removes that line. A round with no failure before does not
 * create the log.
 * The first round plans from scratch or, with `file`, revises `frontend_web.json`; a revision with nothing to ask
 * writes the round file with no call. The second and third start from the round before. `candidate` is the root
 * of a version: everything is read and written there.
 */

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { keepingImproveNotes, withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import { l2LogCodes, l2LogLanguage, replaceL2LogLines, type L2LogLanguage } from '/_102020_/l2/helpers/moduleLogL2.js';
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
  preserveModuleRoots,
  readJson,
  readSourceText,
  writeJson,
  type Ns5FileInfo,
} from '/_102035_/l2/solution/fs.js';
import type { ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';
import { isLucideIcon } from '/_102035_/l2/solution/lucideIcons.js';
import {
  checkFrontendPlan,
  L4_PLAN_WARN_AFTER_ONE_RETURN,
  L4_PLAN_WARN_ONLY,
  planBroughtEntities,
  type L4PlanIssue,
  type L4PlanSources,
} from '/_102035_/l2/solution/plan/check.js';
import { changedPlanActions } from '/_102035_/l2/solution/plan/changed.js';
import { planFromScratchRefusal, readFrontendPlan } from '/_102035_/l2/solution/plan/files.js';
import { planSettingsPages } from '/_102035_/l2/solution/plan/actors.js';
import { planAnswerId } from '/_102035_/l2/solution/plan/types.js';
import type {
  FrontendPlanDraft,
  PlanFrontendRound,
  PlanOpenFile,
  PlanPageDraft,
  PlanRemoved,
  PlanReply,
  PlanStepArgs,
  PlanWarning,
} from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';
import {
  P2_MENU_DEVICE,
  applyP2CandidateRoot,
  createP2RetryStep,
  moduleTokenOk,
  p2AgentFile,
  readP2AgentText,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import { P2_STEP_HOOKS, updateStatus } from '/_102020_/l2/agentPlannerL2/helpers/p2Dispatch.js';
import { buildFrontendRequest, RULES_SETTINGS_SENTENCES, withRegisters, type FrontendRequest } from '/_102020_/l2/agentPlannerL2/steps/frontend20/prompt.js';
import { assignSettingsPages, notesSection, planFromAnswer, settingsLast, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import {
  addRegisterPages,
  registerPageIssues,
  registerPlanIssues,
  registerSide,
  withoutRegisterChanges,
  withoutRegisterPages,
  type RegisterSide,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/registerPages.js';
import {
  applyRevision,
  buildRevisionRequest,
  type FrontendRevisionAnswer,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/revision.js';
import {
  applyRound,
  buildRoundRequest,
  type FrontendRoundAnswer,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/rounds.js';
import { loadWholeL4, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { unwrapP2ArtifactPayload } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

const FOLDER = 'steps/frontend20';
const MAX_ROUND = 3;
const MAX_REPAIRS = 2;
const MAX_TRANSPORT_RETRIES = 1;
/** What the L4 planner sends on the first round of a module whose L4 changed. */
const CHANGES_FILE = 'l2/frontend20/changes-1.json';

interface FrontendArgs {
  moduleName: string;
  round: number;
  /** Under the module's pool. First round: `changes-1.json` for a revision, empty from scratch. Then `open-<n>.json`. */
  file: string;
  /** The root of the version, already resolved; empty is the module. */
  candidate: string;
  repairAttempt: number;
  transportAttempt: number;
  gateFeedback: string;
  /** Attempt of the refused answer a repair corrects. */
  previousAttempt: string;
}

/** What one answer makes of the plan: the problems that refuse it, or the plan to write. */
interface Judged {
  problems: PlanWarning[];
  /** What is wrong only with the replies of a round: it goes back while there is a repair, then stays as a warning. */
  replyIssues: PlanWarning[];
  /** What code took out of the answer, such as an icon that does not exist: warnings only, they send nothing back. */
  dropped: PlanWarning[];
  /** What the request of a revision showed as no longer holding: for a warn code, that was its one return. */
  said: readonly PlanWarning[];
  plan: FrontendPlanDraft;
  changed: string[];
  replies: PlanReply[];
  removed: PlanRemoved[];
  /** The notes of the round file: the ones from before, then those of an accepted answer. */
  notes: ImproveNoteDraft[];
}

/** The request of a round, or the plan that stays as it is, with no call. */
type Asked = { request: FrontendRequest } | { kept: Judged };

interface SchemaNode {
  $ref?: string;
  type?: string | string[];
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  $defs?: Record<string, SchemaNode>;
}

/** The root a step points at is its own: it is put back when the hook ends. */
export async function beforeP2FrontendPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  args?: string,
): Promise<mls.msg.AgentIntent[]> {
  if (!context.task) throw new Error('[agentPlannerL2:frontend20] task invalid');
  return preserveModuleRoots(() => runBefore(context, parentStep, step, hookSequential, args));
}

async function runBefore(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  args?: string,
): Promise<mls.msg.AgentIntent[]> {
  try {
    const parsed = resolveArgs(args || step.prompt);
    const asked = await askRound(parsed);
    if ('kept' in asked) {
      const roundPath = await writeRound(parsed, asked.kept);
      await forgetPlanFailure(parsed);
      const mutationParent = findMutableParent(context, parentStep);
      return [updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 approved with no call, the L4 did not change and the plan holds: ${roundPath}${warningNote(asked.kept)}${notesNote(asked.kept.notes)}`)];
    }
    const humanPrompt = [asked.request.humanPrompt, await repairSection(parsed)].filter(Boolean).join('\n\n');
    return [promptReady(context, parentStep, hookSequential, args || String(step.prompt || ''), { ...asked.request, humanPrompt })];
  } catch (error) {
    return failedFrontend(context, parentStep, step, hookSequential, args || step.prompt, error);
  }
}

export async function afterP2FrontendPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
): Promise<mls.msg.AgentIntent[]> {
  return preserveModuleRoots(() => runAfter(context, parentStep, step, hookSequential));
}

async function runAfter(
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
    const wasSaid = (problem: PlanWarning): boolean => judged.said.some(old => old.code === problem.code && old.where === problem.where);
    // A code only the code can see is never said to the model; it stays in the warnings of the round.
    const sayable = judged.problems.filter(problem => !isWarnOnly(problem.code));
    const goesBack = sayable.some(problem => !isWarnCode(problem.code) || (args.repairAttempt === 0 && !wasSaid(problem)))
      || (judged.replyIssues.length > 0 && args.repairAttempt < MAX_REPAIRS);
    if (goesBack) {
      const feedback = formatProblems([...judged.replyIssues, ...sayable]);
      await verdict(feedback);
      if (args.repairAttempt >= MAX_REPAIRS) throw new Error(`frontend20 round ${args.round} refused:\n${feedback}`);
      const next = args.repairAttempt + 1;
      return [
        addStep(context, mutationParent, retryStep(args, 'repair', next, { repairAttempt: next, gateFeedback: feedback, previousAttempt: attempt })),
        updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 round ${args.round} scheduled repair ${next}.`),
      ];
    }

    const notes = [...judged.notes, ...answerNotes(payload)];
    const roundPath = await writeRound(args, { ...judged, notes });
    await verdict('accepted');
    await forgetPlanFailure(args);
    return [updateStatus(context, mutationParent, step, hookSequential, 'completed', `frontend20 approved: ${roundPath}${warningNote(judged)}${notesNote(notes)}`)];
  } catch (error) {
    // No sibling is drained: the steps around this one belong to the L4 planner.
    return failedFrontend(context, parentStep, step, hookSequential, step.prompt, error);
  }
}

const PLAN_STOPPED: Record<L2LogLanguage, (round: number) => string> = {
  en: round => `The screen plan stopped on round ${round}. Restart the step in the task, and do not repeat the command: it pays for the plan again.`,
  pt: round => `O plano das telas parou na volta ${round}. Reinicie o passo na tarefa, e não repita o comando, que paga o plano de novo.`,
  es: round => `El plan de las pantallas se detuvo en la vuelta ${round}. Reinicie el paso en la tarea, y no repita el comando, que paga el plan de nuevo.`,
};

const PLAN_WHY: Record<L2LogLanguage, (taskId: string, stepName: string, codes: string) => string> = {
  en: (taskId, stepName, codes) => `Task ${taskId}, step ${stepName}: ${codes}.`,
  pt: (taskId, stepName, codes) => `Tarefa ${taskId}, passo ${stepName}: ${codes}.`,
  es: (taskId, stepName, codes) => `Tarea ${taskId}, paso ${stepName}: ${codes}.`,
};

/** Module and round from the step prompt. A version, or a prompt that is not of this step, writes nothing. */
function planFailureTarget(value: unknown): { moduleName: string; round: number } | null {
  const root = parseRecord(value);
  if (root.l4Files !== true) return null;
  const moduleName = text(root.moduleName);
  if (!moduleTokenOk(moduleName) || text(root.candidate)) return null;
  const round = integer(root.round);
  if (round < 1 || round > MAX_ROUND) return null;
  return { moduleName, round };
}

function planLogIdentity(moduleName: string): { project: number; module: string } {
  return { project: moduleFile(moduleName).project, module: moduleName };
}

/** The two failures share this: the line is written, and the step still fails with the same message. */
async function failedFrontend(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  prompt: unknown,
  error: unknown,
): Promise<mls.msg.AgentIntent[]> {
  const message = errorMessage(error);
  const noted = await notePlanFailure(context, step, prompt, message);
  return [updateStatus(context, parentStep, step, hookSequential, 'failed', noted)];
}

async function notePlanFailure(
  context: mls.msg.ExecutionContext,
  step: mls.msg.AIAgentStep,
  prompt: unknown,
  message: string,
): Promise<string> {
  const target = planFailureTarget(prompt);
  if (!target) return message;
  try {
    const identity = planLogIdentity(target.moduleName);
    const language = await l2LogLanguage(identity);
    await replaceL2LogLines(identity, 'agentPlannerL2', 'module', [{
      type: 'error',
      agent: 'agentPlannerL2',
      item: 'module',
      what: PLAN_STOPPED[language](target.round),
      where: `l4/${target.moduleName}/${FRONTEND_PLAN_FILE}.json`,
      why: PLAN_WHY[language](context.task?.PK || '', step.planning?.planId || String(step.stepId), l2LogCodes([message])),
      todo: 'again',
    }]);
    return message;
  } catch (error) {
    return `${message} The log was not written: ${errorMessage(error)}`;
  }
}

/** An accepted round drops the failure line. A log that cannot be written does not drop the round. */
async function forgetPlanFailure(args: FrontendArgs): Promise<void> {
  if (args.candidate) return;
  try {
    await replaceL2LogLines(planLogIdentity(args.moduleName), 'agentPlannerL2', 'module', []);
  } catch (error) {
    console.warn(`log_l2 could not be written: ${errorMessage(error)}`);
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
  const file = text(root.file);
  const expected = round === 1 ? CHANGES_FILE : `l2/frontend20/open-${round}.json`;
  if (file !== expected && (round > 1 || file)) {
    throw new Error(`frontend20 round ${round} needs file '${expected}'${round === 1 ? ' or none' : ''}; it got '${file}'.`);
  }
  const candidate = text(root.candidate);
  const rootRefusal = applyP2CandidateRoot(moduleName, candidate);
  if (rootRefusal) throw new Error(rootRefusal);
  return {
    moduleName,
    round,
    file,
    candidate,
    repairAttempt: integer(root.repairAttempt),
    transportAttempt: integer(root.transportAttempt),
    gateFeedback: text(root.gateFeedback),
    previousAttempt: text(root.previousAttempt),
  };
}

async function askRound(args: FrontendArgs): Promise<Asked> {
  if (args.round > 1) return { request: await roundRequest(args) };
  if (args.file) return revisionRequest(args);
  await refuseFromScratch(args.moduleName);
  return { request: await buildFrontendRequest(args.moduleName) };
}

async function roundRequest(args: FrontendArgs): Promise<FrontendRequest> {
  const [{ l4, side, plan, notes, open }, systemPrompt, frontendSchema, roundsSchema] = await Promise.all([
    loadRound(args),
    readP2AgentText(FOLDER, 'rounds', '.md'),
    readSchema('frontend.schema'),
    readSchema('rounds.schema'),
  ]);
  const request = withRegisters(buildRoundRequest(
    { l4, frontend: P2_MENU_DEVICE, plan, open },
    { systemPrompt, frontendSchema, roundsSchema },
  ), side, []);
  return { ...request, humanPrompt: [request.humanPrompt, notesSection(notes)].filter(Boolean).join('\n\n') };
}

async function revisionRequest(args: FrontendArgs): Promise<Asked> {
  const [changes, { l4, side, plan, notes, broken, removed }, revisePrompt, rules, frontendSchema, revisionSchema] = await Promise.all([
    readChangesFile(args),
    loadRevision(args),
    readP2AgentText(FOLDER, 'revise', '.md'),
    readP2AgentText(FOLDER, 'rules', '.md'),
    readSchema('frontend.schema'),
    readSchema('revision.schema'),
  ]);
  const request = buildRevisionRequest(l4, plan, withoutRegisterChanges(changes, side), broken, { revisePrompt, rules, frontendSchema, revisionSchema });
  if (request) return { request: withRegisters(request, side, RULES_SETTINGS_SENTENCES) };
  return { kept: { problems: broken, replyIssues: [], dropped: [], said: broken, plan: addRegisterPages(plan, side), changed: [], replies: [], removed, notes } };
}

/** A plan from scratch over ready screens would give the ones it does not repeat as removed. */
async function refuseFromScratch(moduleName: string): Promise<void> {
  const refusal = await planFromScratchRefusal(moduleName);
  if (refusal) throw new Error(`frontend20 does not plan ${moduleName} from scratch: ${refusal}`);
}

/** The L4 and the plan this round changes; `notes` are kept apart from `plan`, which is what the model reads. */
interface PlanBefore {
  /** Every journey: it says whose each screen of Settings is. */
  full: WholeL4;
  /** What the model reads: `full`, or without the register steps. */
  l4: WholeL4;
  side: RegisterSide | null;
  plan: FrontendPlanDraft;
  notes: ImproveNoteDraft[];
}

/**
 * A revision starts from the definition, ready screens included, without the address code gives; `broken` is what
 * no longer holds in it. The notes are only those of this conversation, so it starts with none.
 */
async function loadRevision(args: FrontendArgs): Promise<PlanBefore & { broken: L4PlanIssue[]; removed: PlanRemoved[] }> {
  const [full, ready] = await Promise.all([loadWholeL4(args.moduleName), readFrontendPlan(args.moduleName)]);
  if (!ready) {
    throw new Error(`frontend20 round ${args.round} has no plan to change: ${moduleFolder(args.moduleName)} has no ${FRONTEND_PLAN_FILE}.json.`);
  }
  const before: FrontendPlanDraft = {
    pages: ready.pages.map(({ contract: _contract, ...page }): PlanPageDraft => page),
    withoutScreen: ready.withoutScreen,
  };
  const side = registerSide(args.moduleName, full, before.pages);
  const l4 = side?.l4 ?? full;
  const { plan, removed } = withoutRegisterPages(before, side);
  return { full, l4, side, plan, removed, notes: [], broken: registerPlanIssues(checkFrontendPlan(plan, planSources(l4)), plan, full, side) };
}

async function loadRound(args: FrontendArgs): Promise<PlanBefore & { open: PlanOpenFile }> {
  const [full, before, open] = await Promise.all([loadWholeL4(args.moduleName), readPreviousRound(args), readOpenFile(args)]);
  const side = registerSide(args.moduleName, full, before.plan.pages);
  return { full, l4: side?.l4 ?? full, side, plan: withoutRegisterPages(before.plan, side).plan, notes: before.notes, open };
}

/** The plan of the conversation and its notes, as the round before left them. */
async function readPreviousRound(args: FrontendArgs): Promise<Pick<PlanBefore, 'plan' | 'notes'>> {
  const info = poolFile(args.moduleName, `round-${args.round - 1}`);
  const value = await readPoolJson(info);
  if (!isRecord(value) || !isRecord(value.plan) || !Array.isArray(value.plan.pages)
    || !Array.isArray(value.plan.withoutScreen) || !Array.isArray(value.notes)) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: it needs 'plan', with 'pages' and 'withoutScreen', and 'notes'.`);
  }
  const { pages, withoutScreen } = value.plan as unknown as PlanFrontendRound['plan'];
  return { plan: { pages, withoutScreen }, notes: value.notes as ImproveNoteDraft[] };
}

async function readPoolJson(info: Ns5FileInfo): Promise<unknown> {
  try {
    return JSON.parse(await readSourceText(info)) as unknown;
  } catch (error) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: ${errorMessage(error)}`);
  }
}

async function readOpenFile(args: FrontendArgs): Promise<PlanOpenFile> {
  const info = poolFile(args.moduleName, `open-${args.round}`);
  const value = await readPoolJson(info);
  const rows = (list: unknown): boolean => Array.isArray(list)
    && list.every(row => isRecord(row) && typeof row.answerId === 'string');
  if (!isRecord(value) || !rows(value.items) || !rows(value.offers)) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: it needs 'items' and 'offers', each row with an answerId.`);
  }
  return value as unknown as PlanOpenFile;
}

async function readChangesFile(args: FrontendArgs): Promise<L4DiffItem[]> {
  const info = poolFile(args.moduleName, 'changes-1');
  const value = await readPoolJson(info);
  if (!isRecord(value) || !Array.isArray(value.items) || !value.items.every(isRecord)) {
    throw new Error(`frontend20 cannot read ${displayPath(info)}: it needs 'items', the list of what changed in the L4.`);
  }
  return value.items as unknown as L4DiffItem[];
}

/** The refused answer and why, for a repair; empty on a first answer. */
async function repairSection(args: FrontendArgs): Promise<string> {
  if (!args.previousAttempt) return '';
  const info = responseFile(args.moduleName, args.previousAttempt);
  const stored = await readJson<D2LlmResponseRecord>(info);
  if (!stored) throw new Error(`frontend20 cannot read ${displayPath(info)}.`);
  const answered = unwrapP2ArtifactPayload(stored.raw);
  const previous = keepingImproveNotes(withoutImproveNotes(answered), answered);
  const fromScratch = args.round === 1 && !args.file;
  return [
    '# Problems in your last answer',
    fromScratch
      ? 'Return the whole plan again. Change only what is pointed out here.'
      : 'Your plan above did not change. Answer the round again, whole: your last answer, changed only where pointed out here.',
    'Keep your notes, except one that the correction resolves.',
    args.gateFeedback,
    fromScratch ? '# The plan you proposed' : '# Your last answer',
    JSON.stringify(previous),
  ].join('\n\n');
}

async function judge(args: FrontendArgs, answer: unknown): Promise<Judged> {
  const nothing: Judged = { problems: [], replyIssues: [], dropped: [], said: [], plan: { pages: [], withoutScreen: [] }, changed: [], replies: [], removed: [], notes: [] };
  const frontendSchema = await readSchema('frontend.schema');

  if (args.round === 1 && !args.file) {
    const problems = shapeProblems(answer, frontendSchema, frontendSchema.$defs ?? {}, 'answer');
    if (problems.length) return { ...nothing, problems };
    const { answer: cleaned, dropped } = cleanAnswer(answer as RawAnswer<FrontendPlanDraft>);
    await refuseFromScratch(args.moduleName);
    const full = await loadWholeL4(args.moduleName);
    const side = registerSide(args.moduleName, full);
    const l4 = side?.l4 ?? full;
    const ready: PlanPageDraft[] = [];
    const plan = menuOrder(placeSettings(cleaned, full, ready), settingsPageIds(full, ready));
    return {
      ...nothing,
      problems: [...registerPageIssues(plan, side), ...registerPlanIssues(checkFrontendPlan(plan, planSources(l4)), plan, full, side)],
      dropped,
      plan: addRegisterPages(plan, side),
      changed: changedPlanActions([], plan.pages, P2_MENU_DEVICE, planBroughtEntities(planSources(l4))),
    };
  }

  const changeSchema = await readSchema(args.round === 1 ? 'revision.schema' : 'rounds.schema');
  const problems = shapeProblems(answer, changeSchema, { ...frontendSchema.$defs, ...changeSchema.$defs }, 'answer');
  if (problems.length) return { ...nothing, problems };

  if (args.round === 1) {
    const { answer: revision, dropped } = cleanAnswer(answer as RawAnswer<FrontendRevisionAnswer>);
    const { full, l4, side, plan, notes, broken, removed } = await loadRevision(args);
    const settingsIds = settingsPageIds(full, plan.pages);
    const applied = applyRevision(plan, placeSettings(revision, full, plan.pages), broken, P2_MENU_DEVICE, planBroughtEntities(planSources(l4)));
    if (!applied.ok) return { ...nothing, problems: applied.issues };
    const next = menuOrder(applied.plan, settingsIds);
    return {
      problems: [...registerPageIssues(next, side), ...registerPlanIssues(checkFrontendPlan(next, planSources(l4)), next, full, side)],
      replyIssues: [],
      dropped,
      said: broken,
      plan: addRegisterPages(next, side),
      changed: applied.changed,
      replies: [],
      removed: [
        ...removed,
        ...removedPages(revision.removePages),
        ...revision.removeActs.map(row => ({ id: `${row.pageId}.${row.actionId}`, why: row.why })),
      ],
      notes,
    };
  }

  const { answer: round, dropped } = cleanAnswer(answer as RawAnswer<FrontendRoundAnswer>);
  const { full, l4, side, plan, notes, open } = await loadRound(args);
  const settingsIds = settingsPageIds(full, plan.pages);
  const applied = applyRound(plan, placeSettings(round, full, plan.pages), open, P2_MENU_DEVICE, planBroughtEntities(planSources(l4)));
  if (!applied.ok) return { ...nothing, problems: applied.issues };
  const next = menuOrder(applied.plan, settingsIds);
  return {
    problems: [...registerPageIssues(next, side), ...registerPlanIssues(checkFrontendPlan(next, planSources(l4)), next, full, side)],
    replyIssues: applied.replyIssues,
    dropped,
    said: [],
    plan: addRegisterPages(next, side),
    changed: applied.changed,
    replies: applied.replies,
    removed: [...removedPages(round.removePages), ...actsGone(plan, next, applied.replies, args.round)],
    notes,
  };
}

/** The ids of the settings screens, in the order they take at the end of the menu. */
function settingsPageIds(l4: WholeL4, ready: readonly Pick<PlanPageDraft, 'pageId' | 'does'>[]): string[] {
  return planSettingsPages(l4.journeys.map(file => file.content), l4.access.content.actors, ready).map(row => row.pageId);
}

/** The answer's settings screens take the id and the label before the answer joins the plan. */
function placeSettings<T extends { pages: PlanPageDraft[] }>(
  answer: T,
  l4: WholeL4,
  ready: readonly Pick<PlanPageDraft, 'pageId' | 'does'>[],
): T {
  return {
    ...answer,
    pages: assignSettingsPages(answer.pages, l4.journeys.map(file => file.content), l4.access.content.actors, ready),
  };
}

/** The plan with its screens in the order of the menu: position only, nothing is said about it. */
function menuOrder(plan: FrontendPlanDraft, settingsIds: readonly string[]): FrontendPlanDraft {
  return { ...plan, pages: settingsLast(plan.pages, settingsIds) };
}

/** The `notes` of an answer as they came; a missing or null list is none. */
function answerNotes(answer: Record<string, unknown>): ImproveNoteDraft[] {
  return Array.isArray(answer.notes) ? answer.notes as ImproveNoteDraft[] : [];
}

/** An answer as the strict tool returns it: the pages still carry the empty fields. */
type RawAnswer<T extends { pages: PlanPageDraft[] }> = Omit<T, 'pages'> & { pages: FrontendAnswerPage[] };

/** The answer in the form of the plan, before any check of it. */
function cleanAnswer<T extends { pages: PlanPageDraft[] }>(raw: RawAnswer<T>): { answer: T; dropped: PlanWarning[] } {
  const { pages, warnings } = planFromAnswer(raw.pages);
  const { answer, dropped } = dropUnknownIcons({ ...raw, pages } as T);
  return { answer, dropped: [...warnings, ...dropped] };
}

/** Unknown Lucide names become `''`, as in menu20; only the pages the answer brought are read. */
function dropUnknownIcons<T extends { pages: PlanPageDraft[] }>(answer: T): { answer: T; dropped: PlanWarning[] } {
  const dropped: PlanWarning[] = [];
  const pages = answer.pages.map(page => {
    if (!page.icon || isLucideIcon(page.icon)) return page;
    dropped.push({ code: 'P2_FRONTEND_ICON', where: `pages[${page.pageId}].icon`, message: `icon dropped: ${page.pageId} ${page.icon}` });
    return { ...page, icon: '' };
  });
  return { answer: { ...answer, pages }, dropped };
}

function removedPages(removePages: FrontendRoundAnswer['removePages']): PlanRemoved[] {
  return removePages.map(row => ({ id: row.pageId, why: row.why }));
}

/** In a round only an open act leaves a page that stays; the reply to it says why, when there is one. */
function actsGone(before: FrontendPlanDraft, after: FrontendPlanDraft, replies: readonly PlanReply[], round: number): PlanRemoved[] {
  const said = new Map(replies.map(row => [row.answerId, row.reply]));
  return after.pages.flatMap(page => {
    const kept = new Set(page.does.map(action => action.actionId));
    return (before.pages.find(row => row.pageId === page.pageId)?.does ?? [])
      .filter(action => !kept.has(action.actionId))
      .map(action => {
        const why = said.get(planAnswerId(P2_MENU_DEVICE, page.pageId, action.actionId))
          ?? `left the plan in round ${round} with no reply`;
        return { id: `${page.pageId}.${action.actionId}`, why };
      });
  });
}

/** The only file a round writes: its existence is what says the round is over. */
async function writeRound(args: FrontendArgs, judged: Judged): Promise<string> {
  const round: PlanFrontendRound = {
    round: args.round,
    changed: judged.changed,
    replies: judged.replies,
    warnings: [...judged.problems, ...judged.replyIssues, ...judged.dropped].map(({ code, where, message }) => ({ code, where, message })),
    removed: judged.removed,
    plan: { frontend: P2_MENU_DEVICE, ...judged.plan },
    notes: judged.notes,
  };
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
    ...(args.candidate ? { candidate: args.candidate } : {}),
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

function warningNote(judged: Judged): string {
  const count = judged.problems.length + judged.replyIssues.length + judged.dropped.length;
  return count ? ` (${count} warning(s))` : '';
}

/** How many notes the round file holds and what each is about: an act left out has to show in the task. */
function notesNote(notes: readonly ImproveNoteDraft[]): string {
  return notes.length ? `; ${notes.length} note(s): ${notes.map(note => note.subject).join(' | ')}` : '';
}

function isWarnCode(code: string): boolean {
  return (L4_PLAN_WARN_AFTER_ONE_RETURN as ReadonlySet<string>).has(code);
}

function isWarnOnly(code: string): boolean {
  return (L4_PLAN_WARN_ONLY as ReadonlySet<string>).has(code);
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
