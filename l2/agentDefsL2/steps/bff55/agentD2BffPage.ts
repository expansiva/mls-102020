/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { readJson, writeJson, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { keepingImproveNotes, withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import { d2LlmModelOf, d2LlmResponseInfo, recordD2LlmResponse, recordD2LlmVerdict, type D2LlmResponseRecord } from '/_102020_/l2/helpers/llmResponses.js';
import { readD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2RegisterPageIds } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { logD2Pages } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { readD2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { D2_BFF_PAGE_AGENT_NAME, markD2StepApproved, moduleTokenOk, readD2Pipeline } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { d2BffWarningsOf, type D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { d2PagesRefusedMessage, d2ToolPayload, settleD2Pages, type D2PageSettlePort } from '/_102020_/l2/agentDefsL2/helpers/d2PageSettle.js';
import {
  approveD2BffUnit, bffDesignInfo, d2BffApproved, d2BffPromptHash, bffReceiptInfo, bffSchemaFor, bffUnitInputHash, buildD2BffPrompt, loadD2BffContext, readD2BffReceipt, readD2BffRefusal,
  D2_BFF_REFUSAL_VERSION, D2_BFF_VERSION, type D2BffContext, type D2BffReceipt,
} from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

interface Args { project: number; module: string; pageId: string; attempt: 1 | 2; diagnostic?: string; previous?: unknown }
type Identity = { project: number; module: string };

function parseArgs(raw: string): Args {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('D2_BFF_ARGS_INVALID'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('D2_BFF_ARGS_INVALID');
  const args = value as Args;
  if (!Number.isSafeInteger(args.project) || args.project <= 0 || !moduleTokenOk(args.module) || !/^[a-z][A-Za-z0-9_]*$/u.test(args.pageId) || ![1, 2].includes(args.attempt)) throw new Error('D2_BFF_ARGS_INVALID');
  return args;
}

export function createAgent(): IAgentAsync {
  return { agentName: D2_BFF_PAGE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/bff55', agentDescription: 'Design the BFF endpoints of one page and check them against L4', visibility: 'private', beforePromptStep, afterPromptStep };
}

/** What the reapproval of a kept design needs: the recorded answers, the current gate and the writer. */
export interface D2BffReapprovePort {
  readResponse(info: Ns5FileInfo): Promise<unknown>;
  approve(context: D2BffContext, raw: unknown): D2BffDesign;
  writeJson(info: Ns5FileInfo, value: unknown): Promise<unknown>;
}
export interface D2BffReusePort {
  readReceipt(identity: Identity, pageId: string): Promise<D2BffReceipt | null>;
  context(identity: Identity, pageId: string): Promise<D2BffContext>;
  readDesign(info: Ns5FileInfo): Promise<unknown>;
  /** Absent in a port that never reapproves; the production port has it (d2_332). */
  reapprove?: D2BffReapprovePort;
}
const reapprovePort: D2BffReapprovePort = { readResponse: readJson, approve: d2BffApproved, writeJson };
const reusePort: D2BffReusePort = { readReceipt: readD2BffReceipt, context: loadD2BffContext, readDesign: readJson, reapprove: reapprovePort };

/** `same`: the current code approves the kept design as it is. `changed`: it was rewritten. `refused`: the current gate refuses the recorded answer. `no-record`: no usable recorded answer, the design is kept. */
export type D2BffReapproval = 'same' | 'changed' | 'refused' | 'no-record';

/** Older receipts carry the attempt that made the design; the current writer does not (then both attempts are read and the receipt's `promptChars` picks the one). */
function receiptAttempt(receipt: D2BffReceipt): '1' | '2' | null {
  const attempt = (receipt as D2BffReceipt & { attempt?: unknown }).attempt;
  return attempt === 1 || attempt === 2 ? String(attempt) as '1' | '2' : null;
}

/**
 * The recorded answer that made the design the receipt approves: verdict `accepted`, of the same prompt, of the attempt the
 * receipt names or else of its prompt size; the latest when both fit. `causes` says why an attempt did not.
 * Reapproval (d2_332) and the Improve notebook (d2_380) read the same one.
 */
export async function d2BffRecordedAnswer(identity: Identity, pageId: string, receipt: D2BffReceipt, read: (info: Ns5FileInfo) => Promise<unknown>): Promise<{ record?: D2LlmResponseRecord; causes: string[] }> {
  const folder = `${identity.module}/pipeline/agentDefsL2/bff55/responses`;
  const attempt = receiptAttempt(receipt);
  const causes: string[] = [];
  const matches: Array<{ record: D2LlmResponseRecord; at: string }> = [];
  for (const tag of attempt ? [attempt] : ['1', '2']) {
    try {
      const record = await read(d2LlmResponseInfo(identity.project, folder, pageId, tag)) as D2LlmResponseRecord | null;
      if (!record) causes.push(`attempt ${tag}: record absent`);
      else if (record.verdict !== 'accepted') causes.push(`attempt ${tag}: verdict is not accepted`);
      else if (record.promptHash !== undefined && record.promptHash !== receipt.promptHash) causes.push(`attempt ${tag}: record of another prompt`);
      else if (!attempt && record.promptChars !== receipt.promptChars) causes.push(`attempt ${tag}: record of another prompt size`);
      else matches.push({ record, at: String(record.receivedAt) });
    } catch (error) { causes.push(`attempt ${tag}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  // Both attempts match only when the receipt names none: the latest one made the design.
  return { record: [...matches].sort((left, right) => right.at.localeCompare(left.at))[0]?.record, causes };
}

/**
 * d2_332: a design kept by the hashes is approved again, by the current code, from the answer that made it (the recorded attempt with verdict `accepted`).
 * Same design: nothing is written. Changed: the design and the receipt (its other fields kept) are written, without a model.
 * Refused: the page goes to the model. No usable record: the design is kept and the cause is said.
 */
export async function reapproveRecordedD2Bff(identity: Identity, pageId: string, context: D2BffContext, receipt: D2BffReceipt, port: D2BffReapprovePort): Promise<D2BffReapproval> {
  const { record: chosen, causes } = await d2BffRecordedAnswer(identity, pageId, receipt, port.readResponse);
  let raw: unknown;
  let readable = false;
  try { if (chosen) { raw = d2ToolPayload(chosen.raw, 'submitD2Bff', 'D2_BFF'); readable = true; } }
  catch (error) { causes.push(`answer unreadable: ${error instanceof Error ? error.message : String(error)}`); }
  if (!readable) {
    console.warn(`agentDefsL2 bff55: ${pageId} kept without reapproval, no usable recorded answer (${causes.join('; ')})`);
    return 'no-record';
  }
  let design: D2BffDesign;
  try { design = port.approve(context, raw); }
  catch (error) {
    console.warn(`agentDefsL2 bff55: ${pageId} recorded answer refused by the current gate, the page goes to the model: ${error instanceof Error ? error.message : String(error)}`);
    return 'refused';
  }
  const designHash = await sha256Text(JSON.stringify(design));
  if (designHash === receipt.designHash) return 'same';
  const next: D2BffReceipt = { ...receipt, designHash };
  delete next.warnings;
  const warnings = d2BffWarningsOf(design).map(({ code, path, message }) => ({ code, path, message }));
  if (warnings.length) next.warnings = warnings;
  await port.writeJson(bffDesignInfo(identity, pageId), design);
  await port.writeJson(bffReceiptInfo(identity, pageId), next);
  return 'changed';
}

/** Reused when the receipt approves the same unit input, the same prompt and the design bytes on disk, and the current code still approves that design (d2_332). */
export async function reusableD2Bff(identity: Identity, pageId: string, port: D2BffReusePort = reusePort): Promise<boolean> {
  const receipt = await port.readReceipt(identity, pageId);
  if (!receipt || receipt.schemaVersion !== D2_BFF_VERSION || receipt.project !== identity.project || receipt.module !== identity.module || receipt.pageId !== pageId) return false;
  try {
    const context = await port.context(identity, pageId);
    if (await d2BffPromptHash(context) !== receipt.promptHash || await bffUnitInputHash(context) !== receipt.unitInputHash) return false;
    if (await sha256Text(JSON.stringify(await port.readDesign(bffDesignInfo(identity, pageId)))) !== receipt.designHash) return false;
    return !port.reapprove || await reapproveRecordedD2Bff(identity, pageId, context, receipt, port.reapprove) !== 'refused';
  } catch (error) {
    // Not reusable means the page is designed again; the cause is still said (no silent error).
    console.warn(`agentDefsL2 bff55: ${pageId} is not reusable: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

export interface D2BffReplayPort {
  read(info: Ns5FileInfo): Promise<unknown>;
  approve(data: D2BffContext, response: unknown, promptChars: number): Promise<unknown>;
  verdict(info: Ns5FileInfo, record: D2LlmResponseRecord, verdict: string): Promise<unknown>;
}
const replayPort: D2BffReplayPort = {
  read: readJson,
  approve: (data, response, promptChars) => approveD2BffUnit(data, response, promptChars, 0),
  verdict: recordD2LlmVerdict,
};

/**
 * Same input and same prompt only when the record says so: it carries the input snapshot hash and the prompt hash, and both equal the current ones.
 * No hash (older records): not proven, the model is asked. A prompt change must reach the model (d2_248).
 */
async function recordedOnSameInput(record: D2LlmResponseRecord, data: D2BffContext): Promise<boolean> {
  if (typeof record.inputHash !== 'string' || record.inputHash === '' || record.inputHash !== data.inputHash) return false;
  return typeof record.promptHash === 'string' && record.promptHash !== '' && record.promptHash === await d2BffPromptHash(data);
}

/**
 * d2_229: the answer the model already gave for this page (attempt 1, recorded, maybe refused by an older gate) is judged again
 * by the current gate only when the record proves it was made on the current input and prompt (its `inputHash` and `promptHash` equal the current ones; d2_231: no timestamp guess; d2_248: a prompt change reaches the model).
 * Accepted: the design and receipt (with that same hash) are written and the model is not called.
 * Refused, unreadable, without a hash or of another input: false, and the model is asked as before.
 */
export async function replayRecordedD2Bff(identity: Identity, pageId: string, data: D2BffContext, port: D2BffReplayPort = replayPort): Promise<boolean> {
  const info = d2LlmResponseInfo(identity.project, `${identity.module}/pipeline/agentDefsL2/bff55/responses`, pageId, '1');
  try {
    const record = await port.read(info) as D2LlmResponseRecord | null;
    if (!record || record.attempt !== '1' || !record.raw || !await recordedOnSameInput(record, data)) return false;
    const response = d2ToolPayload(record.raw, 'submitD2Bff', 'D2_BFF');
    await port.approve(data, response, record.promptChars);
    await port.verdict(info, record, 'accepted');
    return true;
  } catch (error) {
    console.info(`agentDefsL2 bff55: ${pageId} recorded answer not replayed: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

export interface D2BffPromptPort {
  reusable(identity: Identity, pageId: string): Promise<boolean>;
  context(identity: Identity, pageId: string): Promise<D2BffContext>;
  settle(identity: Identity): D2PageSettlePort;
  /** Absent in a port that never replays; the production port judges the recorded answer of attempt 1. */
  replay?(identity: Identity, pageId: string, data: D2BffContext): Promise<boolean>;
}
function settlePort(identity: Identity): D2PageSettlePort {
  return {
    pageIds: async () => {
      const snapshot = await readD2Input(identity);
      if (!snapshot) return null;
      const registerIds = d2RegisterPageIds(snapshot.selection.pages);
      const ids: string[] = [];
      for (const pageId of snapshot.selection.writePageIds) if (!registerIds.has(pageId) && !await readD2PagesRefusal(identity, pageId)) ids.push(pageId);
      return ids.sort();
    },
    reusable: pageId => reusableD2Bff(identity, pageId),
    refusal: pageId => readD2BffRefusal(identity, pageId),
  };
}
const promptPort: D2BffPromptPort = { reusable: reusableD2Bff, context: loadD2BffContext, settle: settlePort, replay: (identity, pageId, data) => replayRecordedD2Bff(identity, pageId, data) };

export async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, argsOrPort?: string | D2BffPromptPort): Promise<mls.msg.AgentIntent[]> {
  let args: Args;
  try { args = parseArgs(step.prompt || ''); } catch (error) { return [updateD2Status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))]; }
  const port = typeof argsOrPort === 'object' ? argsOrPort : promptPort;
  try {
    if (await port.reusable(args, args.pageId)) return finish(context, parentStep, step, hookSequential, args, `BFF ${args.pageId} reused without an LLM call or write.`, port.settle(args));
    const data = await port.context(args, args.pageId);
    if (args.attempt === 1 && !args.diagnostic && port.replay && await port.replay(args, args.pageId, data)) {
      return finish(context, parentStep, step, hookSequential, args, `BFF ${args.pageId} approved from the recorded answer, without an LLM call.`, port.settle(args));
    }
    const built = buildD2BffPrompt(data, args.diagnostic ? { diagnostic: args.diagnostic, previous: args.previous } : undefined);
    return [{ type: 'prompt_ready', args: step.prompt || '', messageId: context.message.orderAt, threadId: context.message.threadId,
      taskId: context.task?.PK || '', hookSequential, parentStepId: parentStep.stepId, systemPrompt: built.systemPrompt, humanPrompt: built.humanPrompt,
      tools: [{ type: 'function', function: { name: 'submitD2Bff', description: 'Design the endpoints of one page: types, endpoints with input, output, origins, rules and JSDoc', parameters: bffSchemaFor(data) } }],
      toolChoice: { type: 'function', function: { name: 'submitD2Bff' } } }];
  } catch (error) {
    return refuse(context, parentStep, step, hookSequential, args, error instanceof Error ? error.message : String(error), port.settle(args));
  }
}

/** Input and approved-artifact failures: the model cannot correct them, so attempt 1 ends. */
const BFF_NO_REPAIR = ['D2_BFF_INPUT_MISSING', 'D2_BFF_PAGE_NOT_SELECTED', 'D2_BFF_PAGE11_MISSING', 'D2_BFF_NEEDS_PAGE', 'D2_BFF_APPROVED_', 'D2_BFF_PROMPT_LIMIT', 'D2_BFF_ASSERT'];

function bffSkipsRepair(diagnostic: string): boolean {
  return BFF_NO_REPAIR.some(code => diagnostic.startsWith(code));
}

export async function afterPromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, load: (identity: Identity, pageId: string) => Promise<D2BffContext> = loadD2BffContext): Promise<mls.msg.AgentIntent[]> {
  const args = parseArgs(step.prompt || '');
  let response: unknown;
  let answered: unknown;
  let recorded: { info: ReturnType<typeof d2LlmResponseInfo>; record: D2LlmResponseRecord } | undefined;
  try {
    const data = await load(args, args.pageId);
    const built = buildD2BffPrompt(data, args.diagnostic ? { diagnostic: args.diagnostic, previous: args.previous } : undefined);
    // The raw answer is kept before anything reads it (d2_69).
    const info = d2LlmResponseInfo(args.project, `${args.module}/pipeline/agentDefsL2/bff55/responses`, args.pageId, String(args.attempt));
    recorded = { info, record: await recordD2LlmResponse(info, { attempt: String(args.attempt), model: d2LlmModelOf(step), promptChars: built.chars, receivedAt: new Date().toISOString(), inputHash: data.inputHash, promptHash: await d2BffPromptHash(data), raw: step.interaction?.payload?.[0] ?? null }) };
    // d2_380: the design never sees the notes; only the record above and a repair question carry them.
    answered = d2ToolPayload(step.interaction?.payload?.[0], 'submitD2Bff', 'D2_BFF');
    response = withoutImproveNotes(answered);
    await approveD2BffUnit(data, response, built.chars, args.diagnostic ? built.chars : 0);
    await recordD2LlmVerdict(recorded.info, recorded.record, 'accepted');
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    if (diagnostic.startsWith('D2_LLM_RESPONSE_RECORD_FAILED')) return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)];
    if (recorded) {
      try { await recordD2LlmVerdict(recorded.info, recorded.record, diagnostic); }
      catch (recordError) { return [updateD2Status(context, parentStep, step, hookSequential, 'failed', recordError instanceof Error ? recordError.message : String(recordError))]; }
    }
    if (args.attempt === 1 && !bffSkipsRepair(diagnostic)) return [next(context, parentStep, { ...args, attempt: 2, diagnostic, previous: keepingImproveNotes(response, answered) }),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `One repair scheduled for ${args.pageId}: ${diagnostic}`)];
    return refuse(context, parentStep, step, hookSequential, args, `D2_BFF_REPAIR_LIMIT: ${diagnostic}`);
  }
  return finish(context, parentStep, step, hookSequential, args, `BFF ${args.pageId} approved.`);
}

async function refuse(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args: Args, diagnostic: string, port?: D2PageSettlePort): Promise<mls.msg.AgentIntent[]> {
  const identity = { project: args.project, module: args.module };
  try {
    await writeJson(bffReceiptInfo(identity, args.pageId), { schemaVersion: D2_BFF_REFUSAL_VERSION, ...identity, pageId: args.pageId, taskId: context.task?.PK || '', diagnostic });
    await logD2Pages(identity, context.task?.PK || '', [{ pageId: args.pageId, stage: 'bff55', diagnostics: [diagnostic] }]);
  } catch (error) { return [updateD2Status(context, parentStep, step, hookSequential, 'failed', `${args.pageId}: ${diagnostic} (refusal not recorded: ${error instanceof Error ? error.message : String(error)})`)]; }
  return finish(context, parentStep, step, hookSequential, args, `BFF ${args.pageId} refused: ${diagnostic}`, port);
}

async function finish(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args: Args, trace: string, port?: D2PageSettlePort): Promise<mls.msg.AgentIntent[]> {
  const identity = { project: args.project, module: args.module };
  try {
    const settlement = await settleD2Pages(context.task?.PK || '', port ?? settlePort(identity), 'D2_BFF_INPUT_MISSING');
    if (settlement.state === 'pending') return [updateD2Status(context, parentStep, step, hookSequential, 'completed', trace)];
    // d2_76: the pages that passed go on; the refused ones are listed here and fail the pipeline once, in finalize80.
    const refused = settlement.state === 'refused' ? settlement.refusals : [];
    const snapshot = await readD2Input(identity);
    if (snapshot && await readD2Pipeline(identity)) await markD2StepApproved(identity, 'bff55', settlement.pageIds.map(pageId => `l2/${identity.module}/pipeline/agentDefsL2/bff/${pageId}.json`), snapshot.snapshotHash);
    return [addD2Step(context, parentStep.stepId, d2Result('BFF ready', '', 'bff55-done')),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `${trace} ${settlement.pageIds.length} page(s) ready.${refused.length ? ` ${d2PagesRefusedMessage('D2_BFF_PAGES_REFUSED', refused)}` : ''}`)];
  } catch (error) { return [updateD2Status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))]; }
}

function next(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, args: Args): mls.msg.AgentIntentAddStep {
  return addD2Step(context, parentStep.stepId, { type: 'agent', stepId: 0, interaction: null, stepTitle: `BFF ${args.pageId}`, status: 'waiting_human_input', nextSteps: [], agentName: D2_BFF_PAGE_AGENT_NAME,
    prompt: JSON.stringify(args), rags: [], planning: { planId: `bff55-${args.pageId}-${args.attempt}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' } } as mls.msg.AIAgentStep);
}
