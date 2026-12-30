/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/run.ts" enhancement="_blank"/>

import { displayPath, fileExists, indexedFile, readJson, readSourceText, writeJson, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { readD2Input, readD2InputBundle, assertD2InputSourcesStable } from '/_102020_/l2/helpers/defsInput/io.js';
import { markD2Complete, markD2FinalizeBlocked, readD2Pipeline, type D2RunIdentity, type D2Scope } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { reusableD2Page } from '/_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.js';
import { readD2PagesReceipt, D2_PAGES_REFUSAL_VERSION, sourceInfo, type D2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { d2Page11Hash } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { draftFile, readD2SharedReceipt, readD2SharedRefusal, sharedInfo, type D2SharedReceipt } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { readD2BffRefusal } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import { contractInfo, contractReceiptInfo, readD2ContractsRefusal, type D2Contracts70Receipt } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';
import type { D2LogPageFailure, D2LogStage } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { compileD2FinalSources, type D2FinalSource } from '/_102020_/l2/agentDefsL2/steps/finalize60/compile.js';
import type { D2CompileProof } from '/_102020_/l2/agentDefsL2/steps/finalize60/contracts.js';
import { parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { entryParamNeedsValueToEnter } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';
import { parseD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { readImproveNotes, replaceImproveNotes, type ImproveNoteDraft, type ImproveNoteRefusal, type ImproveNotesFile, type ImproveNotesUnit } from '/_102035_/l2/solution/improve/notes.js';
import { d2LlmResponseInfo, type D2LlmResponseRecord } from '/_102020_/l2/helpers/llmResponses.js';
import { d2MenuPages, type D2Menu } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { d2ToolPayload } from '/_102020_/l2/agentDefsL2/helpers/d2PageSettle.js';
import { d2BffRecordedAnswer } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { readD2BffReceipt } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import type { D2FieldOriginRecord } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';
import type { P2MenuInputRecord } from '/_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.js';
import { unwrapP2ArtifactPayload } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

export const D2_PAGES_FINALIZE_VERSION = '2026-09-30-agent-defs-l2-finalize-v2' as const;

export interface D2PagesOwnership {
  schemaVersion: typeof D2_PAGES_FINALIZE_VERSION;
  project: number;
  module: string;
  artifacts: Array<{ pageId: string; kind: D2FinalSource['kind']; path: string; sha256: string }>;
}
export interface D2FinalizeWarning {
  code: 'D2_FINALIZE_RECORD_PAGE_UNREACHABLE' | 'D2_FINALIZE_NOTE_REFUSED' | 'D2_FINALIZE_NOTES_FAILED';
  /** Absent in a warning of the Improve notebook that is not about one page. */
  pageId?: string;
  message: string;
}
export interface D2PagesFinalizeReport {
  schemaVersion: typeof D2_PAGES_FINALIZE_VERSION;
  project: number;
  module: string;
  snapshotHash: string;
  status: 'complete' | 'blocked';
  pages: string[];
  artifactPaths: string[];
  compilation: D2CompileProof[];
  pending: string[];
  warnings?: D2FinalizeWarning[];
}
export interface D2PagesFinalizePort {
  readInput?: typeof readD2Input;
  readBundle?: typeof readD2InputBundle;
  assertStable?: typeof assertD2InputSourcesStable;
  readPipeline?: typeof readD2Pipeline;
  reusable?: typeof reusableD2Page;
  readReceipt?: typeof readD2PagesReceipt;
  readSource?: typeof readSourceText;
  readJson?: typeof readJson;
  readSharedReceipt?: (identity: D2RunIdentity, pageId: string) => Promise<D2SharedReceipt | null>;
  readContractReceipt?: (identity: D2RunIdentity, pageId: string) => Promise<D2Contracts70Receipt | null>;
  readDraftText?: (identity: D2RunIdentity, pageId: string, device: 'desktop' | 'mobile') => Promise<string>;
  writeJson?: typeof writeJson;
  markComplete?: typeof markD2Complete;
  markBlocked?: typeof markD2FinalizeBlocked;
  compile?: typeof compileD2FinalSources;
  /** The refusal a stage recorded for the page in this flow (d2_76), or null. */
  readRefusal?: (identity: D2RunIdentity, pageId: string) => Promise<{ stage: string; diagnostic: string } | null>;
  indexed?: (info: Ns5FileInfo) => boolean;
  readBffReceipt?: typeof readD2BffReceipt;
  readNotes?: typeof readImproveNotes;
  replaceNotes?: typeof replaceImproveNotes;
}

async function readOptionalSource(port: D2PagesFinalizePort, info: Ns5FileInfo): Promise<{ source: string | null; missing: boolean }> {
  if (!port.readSource && !fileExists(info)) return { source: null, missing: true };
  try {
    const source = await (port.readSource || readSourceText)(info);
    return { source, missing: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('file not found') || message.includes('local content unavailable')) return { source: null, missing: true };
    throw error;
  }
}

async function readStageRefusal(identity: D2RunIdentity, pageId: string, register = false): Promise<{ stage: string; diagnostic: string } | null> {
  // A page with registers has no bff55: a design refused in an earlier round says nothing of it (l2_d2_409).
  const bff = register ? null : await readD2BffRefusal(identity, pageId);
  if (bff) return { stage: 'bff55', diagnostic: bff.diagnostic };
  const shared = await readD2SharedRefusal(identity, pageId);
  if (shared !== null) return { stage: 'shared60', diagnostic: shared };
  const contract = await readD2ContractsRefusal(identity, pageId);
  return contract !== null ? { stage: 'contracts70', diagnostic: contract } : null;
}

/** The code that names the cause: the one under a repair limit when there is one. */
function refusalCode(diagnostic: string): string {
  const codes = diagnostic.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/gu) ?? [];
  return codes.find(code => !code.endsWith('_REPAIR_LIMIT')) ?? codes[0] ?? 'D2_REFUSED';
}

function file(identity: D2RunIdentity, shortName: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/finalize80`, shortName, extension: '.json' };
}
async function writeChanged<T>(info: Ns5FileInfo, value: T, port: D2PagesFinalizePort): Promise<boolean> {
  if (JSON.stringify(await (port.readJson || readJson)<T>(info)) === JSON.stringify(value)) return false;
  await (port.writeJson || writeJson)(info, value);
  return true;
}

/** Same criterion as `m4PageNeedsRecord`: a required url param, unless that param carries `choice`. */
function paramsNeedRecord(params: Record<string, { required?: boolean; sources?: readonly string[]; choice?: string }>): boolean {
  return Object.values(params).some(row => entryParamNeedsValueToEnter(row, Boolean(row.choice)));
}

function page11NavigatesTo(source: string, targetPageId: string): boolean {
  try {
    const organisms = parseD2Page11Definition(source).definition.organisms;
    return Object.values(organisms).some(organism =>
      organism.intents.some(intent => intent.kind === 'navigate' && intent.to === targetPageId));
  } catch {
    return false;
  }
}

async function recordPageUnreachableWarnings(
  identity: D2RunIdentity,
  pageIds: string[],
  approved: ReadonlySet<string>,
  port: D2PagesFinalizePort,
): Promise<D2FinalizeWarning[]> {
  const navigated = new Set<string>();
  for (const fromId of pageIds) {
    for (const device of ['desktop', 'mobile'] as const) {
      const read = await readOptionalSource(port, sourceInfo(identity, fromId, device));
      if (!read.source) continue;
      for (const toId of pageIds) {
        if (toId === fromId) continue;
        if (page11NavigatesTo(read.source, toId)) navigated.add(toId);
      }
    }
  }
  const warnings: D2FinalizeWarning[] = [];
  for (const pageId of pageIds) {
    if (!approved.has(pageId) || navigated.has(pageId)) continue;
    const sharedRead = await readOptionalSource(port, sharedInfo(identity, pageId));
    if (!sharedRead.source) continue;
    let needsRecord = false;
    try { needsRecord = paramsNeedRecord(parseD2SharedV2(sharedRead.source).definition.entry.params); } catch { continue; }
    if (!needsRecord) continue;
    const message = `Record page ${pageId} has no navigate from another page of the module.`;
    warnings.push({ code: 'D2_FINALIZE_RECORD_PAGE_UNREACHABLE', pageId, message });
    console.warn(`D2_FINALIZE_RECORD_PAGE_UNREACHABLE: ${pageId}: ${message}`);
  }
  return warnings;
}

/** `notes` of a recorded answer; absent or null is none. What is not a list goes on as one row, which is refused and said. */
function notesOf(answer: unknown): ImproveNoteDraft[] {
  const notes = (answer as { notes?: unknown } | null)?.notes;
  return (notes == null ? [] : Array.isArray(notes) ? notes : [notes]) as ImproveNoteDraft[];
}

/** Each reader returns null when there is no accepted answer to read: the notes there now stay. */
async function menuNotes(identity: D2RunIdentity, port: D2PagesFinalizePort): Promise<ImproveNoteDraft[] | null> {
  const read = port.readJson || readJson;
  const folder = `${identity.module}/pool/l2/responses/menu20`;
  const input = await read<P2MenuInputRecord>({ project: identity.project, level: 4, folder, shortName: 'input', extension: '.json' });
  if (!input?.attempt) return null;
  const record = await read<D2LlmResponseRecord>(d2LlmResponseInfo(identity.project, folder, 'menu', input.attempt, 4));
  return record?.verdict === 'accepted' ? notesOf(unwrapP2ArtifactPayload(record.raw)) : null;
}

/** The last accepted `decision-*` of the page. */
async function decisionNotes(identity: D2RunIdentity, pageId: string, port: D2PagesFinalizePort): Promise<ImproveNoteDraft[] | null> {
  const folder = `${identity.module}/pipeline/agentDefsL2/pages50/responses`;
  const accepted: D2LlmResponseRecord[] = [];
  for (const attempt of ['decision-1', 'decision-2']) {
    const record = await (port.readJson || readJson)<D2LlmResponseRecord>(d2LlmResponseInfo(identity.project, folder, pageId, attempt));
    if (record?.verdict === 'accepted') accepted.push(record);
  }
  const last = accepted.sort((left, right) => String(right.receivedAt).localeCompare(String(left.receivedAt)))[0];
  return last ? notesOf(d2ToolPayload(last.raw, 'submitD2Pages', 'D2_PAGES')) : null;
}

/** What the `origins` stage decided for a required field the form does not edit, in the words of the code. */
function originNote(row: D2FieldOriginRecord): ImproveNoteDraft {
  return {
    subject: `Origin of ${row.pageField}`,
    l4Names: [row.pageField],
    l4Says: 'The field is required on create; the L4 does not say where its value comes from.',
    decided: `Origin ${row.origin}: ${row.reason}`,
    ifWrong: 'The record is created with a missing or wrong value.',
    l4ShouldSay: `Where ${row.pageField} comes from when the record is created.`,
    importance: 'could',
  };
}

async function originNotes(identity: D2RunIdentity, pageId: string, port: D2PagesFinalizePort): Promise<ImproveNoteDraft[] | null> {
  const receipt = await (port.readReceipt || readD2PagesReceipt)(identity, pageId);
  return receipt ? (receipt.fieldOrigins ?? []).map(originNote) : null;
}

async function bffNotes(identity: D2RunIdentity, pageId: string, port: D2PagesFinalizePort): Promise<ImproveNoteDraft[] | null> {
  const receipt = await (port.readBffReceipt || readD2BffReceipt)(identity, pageId);
  if (!receipt) return null;
  const { record } = await d2BffRecordedAnswer(identity, pageId, receipt, port.readJson || readJson);
  return record ? notesOf(d2ToolPayload(record.raw, 'submitD2Bff', 'D2_BFF')) : null;
}

const PAGE_NOTE_PRODUCERS = [
  { producer: 'agentDefsL2/pages50', origin: 'model', call: 'screen', read: decisionNotes },
  { producer: 'agentDefsL2/pages50/origins', origin: 'code', call: 'screen', read: originNotes },
  { producer: 'agentDefsL2/bff55', origin: 'model', call: 'routes', read: bffNotes },
] as const;

/** The pages whose pages50 answer (`screen`) or bff55 answer (`routes`) was not accepted in this round. */
type D2NotesRefused = Record<typeof PAGE_NOTE_PRODUCERS[number]['call'], Set<string>>;

/** The rows `replaceImproveNotes` refuses. Mirrored so a unit with such a row still compares equal on the next run. */
function noteRefusal(draft: ImproveNoteDraft | null | undefined): ImproveNoteRefusal['reason'] | null {
  if (typeof draft?.subject !== 'string' || !draft.subject.trim()) return 'missing subject';
  if (typeof draft.decided !== 'string' || !draft.decided.trim()) return 'missing decided';
  return ['must', 'should', 'could', 'none'].includes(draft.importance) ? null : 'unknown importance';
}

/** A note as the notebook keeps it, without what the code adds. */
function noteFacts(origin: string, note: ImproveNoteDraft): unknown[] {
  const text = (value: unknown): string => typeof value === 'string' ? value : '';
  return [origin, note.subject, Array.isArray(note.l4Names) ? note.l4Names : [], text(note.l4Says), note.decided, text(note.ifWrong), text(note.l4ShouldSay), note.importance];
}

function sameNotes(stored: ImproveNotesFile | null, producer: string, unit: ImproveNotesUnit): boolean {
  const before = (stored?.notes ?? []).filter(note => note.producer === producer && note.where === unit.where).map(note => noteFacts(note.origin, note));
  const after = unit.notes.filter(note => !noteRefusal(note)).map(note => noteFacts(unit.origin ?? 'model', note));
  return JSON.stringify(before) === JSON.stringify(after);
}

/**
 * d2_380: writes the notes of the accepted answers in the Improve notebook of l2. Only a unit that differs is written, so a
 * reused page keeps the id and date of its notes. A page out of the menu loses its notes; a call refused in this round keeps
 * what it had, and the other calls of the page are written. Nothing here fails the run: every refused row and every failure
 * is a warning.
 */
async function writeImproveNotebook(identity: D2RunIdentity, menu: D2Menu | null, refused: D2NotesRefused, port: D2PagesFinalizePort): Promise<D2FinalizeWarning[]> {
  const warnings: D2FinalizeWarning[] = [];
  const warn = (code: D2FinalizeWarning['code'], message: string, where: string): void => {
    warnings.push({ code, ...(where.startsWith('page:') ? { pageId: where.slice('page:'.length) } : {}), message });
    console.warn(`${code}: ${message}`);
  };
  const failed = (what: string, where: string, error: unknown): void =>
    warn('D2_FINALIZE_NOTES_FAILED', `Improve notes of ${what} were not written: ${error instanceof Error ? error.message : String(error)}`, where);
  const refusedRow = (producer: string, where: string, note: ImproveNoteDraft, reason: string): void =>
    warn('D2_FINALIZE_NOTE_REFUSED', `Improve note of ${producer} at ${where} refused (${reason}): ${note?.subject || note?.decided || JSON.stringify(note)}`, where);
  let menuAnswer: ImproveNoteDraft[] | null = null;
  try { menuAnswer = await menuNotes(identity, port); }
  catch (error) { failed('agentPlannerL2/menu20', 'menu', error); }
  // Without a menu nothing says which pages the module has: no page unit is touched.
  const pageIds = Array.isArray(menu?.tree) ? d2MenuPages(menu) : [];
  if (!menuAnswer && !pageIds.length) return warnings;
  let stored: ImproveNotesFile | null;
  try { stored = await (port.readNotes || readImproveNotes)(identity.project, identity.module, 2); }
  catch (error) { failed('the module', '', error); return warnings; }
  const write = async (producer: string, units: ImproveNotesUnit[]): Promise<void> => {
    const changed: ImproveNotesUnit[] = [];
    for (const unit of units) {
      if (!sameNotes(stored, producer, unit)) changed.push(unit);
      else for (const note of unit.notes) { const reason = noteRefusal(note); if (reason) refusedRow(producer, unit.where, note, reason); }
    }
    if (!changed.length) return;
    try {
      const result = await (port.replaceNotes || replaceImproveNotes)(identity.project, identity.module, 2, { producer, units: changed });
      for (const row of result.refused) refusedRow(producer, row.where, row.note, row.reason);
    } catch (error) { failed(producer, '', error); }
  };

  if (menuAnswer) await write('agentPlannerL2/menu20', [{ where: 'menu', notes: menuAnswer }]);
  const inMenu = new Set(pageIds.map(pageId => `page:${pageId}`));
  for (const { producer, origin, call, read } of PAGE_NOTE_PRODUCERS) {
    const units: ImproveNotesUnit[] = [];
    for (const pageId of pageIds.filter(id => !refused[call].has(id))) {
      try {
        const notes = await read(identity, pageId, port);
        if (notes) units.push({ where: `page:${pageId}`, origin, notes });
      } catch (error) { failed(`${producer} at page:${pageId}`, `page:${pageId}`, error); }
    }
    const gone = new Set((stored?.notes ?? []).filter(note => note.producer === producer && note.where.startsWith('page:') && !inMenu.has(note.where)).map(note => note.where));
    for (const where of gone) units.push({ where, notes: [] });
    await write(producer, units);
  }
  return warnings;
}

export async function finalizeD2Pages(identity: D2RunIdentity & { scope?: D2Scope }, port: D2PagesFinalizePort = {}): Promise<{ report: D2PagesFinalizeReport; writes: number; removed: string[]; failures: D2LogPageFailure[]; registerPages: D2FinalizeRegisterPage[]; opened: D2FinalizeOpenedPage[] }> {
  const snapshot = await (port.readInput || readD2Input)(identity);
  if (!snapshot) throw new Error('D2_FINALIZE_INPUT_MISSING');
  const bundle = await (port.readBundle || readD2InputBundle)(identity);
  await (port.assertStable || assertD2InputSourcesStable)(bundle);
  const pipeline = await (port.readPipeline || readD2Pipeline)(identity);
  const scope: D2Scope = identity.scope === 'all' ? 'all' : 'pages';
  const pending: string[] = [];
  /** l2_d2_410: what is missing of each page; it does not hold the others. */
  const failed = new Map<string, D2LogPageFailure>();
  // `cause` is what the log reads when the pending text shortens it.
  const miss = (pageId: string, text: string, stage: D2LogStage = 'finalize80', cause = text) => {
    pending.push(text);
    const row = failed.get(pageId) ?? { pageId, stage, diagnostics: [] };
    row.diagnostics.push(cause);
    failed.set(pageId, row);
  };
  if (!pipeline || pipeline.steps.entry10?.status !== 'approved' || pipeline.steps.input20?.status !== 'approved'
    || pipeline.steps.pages50?.status !== 'approved' || pipeline.steps.pages50.snapshotHash !== snapshot.snapshotHash
    || (scope === 'all' && (pipeline.steps.bff55?.status !== 'approved' || pipeline.steps.bff55.snapshotHash !== snapshot.snapshotHash
      || pipeline.steps.shared60?.status !== 'approved' || pipeline.steps.shared60.snapshotHash !== snapshot.snapshotHash
      || pipeline.steps.contracts70?.status !== 'approved' || pipeline.steps.contracts70.snapshotHash !== snapshot.snapshotHash))) pending.push('D2_FINALIZE_PIPELINE_INCOMPLETE');
  // Without the steps of the run nothing can be told page by page: only this blocks.
  const blocked = pending.length > 0;
  const pageIds = [...snapshot.selection.writePageIds].sort();
  const removed = (snapshot.selection.remove ?? []).map(page => page.pageId);
  /** Pages given up for their registers: a line already exists per register, so they are not failures. */
  const registerPages: D2FinalizeRegisterPage[] = [];
  const sources: D2FinalSource[] = [];
  const artifacts: D2PagesOwnership['artifacts'] = [];
  const approved = new Set<string>();
  /** Calls a stage refused in this round: the Improve notebook keeps what it has of them. */
  const refused: D2NotesRefused = { screen: new Set(), routes: new Set() };
  for (const pageId of pageIds) {
    // pages50 puts its refusal where the receipt of the page lives.
    const kept = await (port.readReceipt || readD2PagesReceipt)(identity, pageId) as unknown as D2PagesRefusal | null;
    if (kept?.schemaVersion === D2_PAGES_REFUSAL_VERSION) {
      refused.screen.add(pageId); refused.routes.add(pageId);
      // A page given up for its registers already has a line per register. It still counts as not done.
      if (!kept.registers) miss(pageId, `${pageId}: pages50: ${refusalCode(kept.diagnostic)}`, 'pages50', kept.diagnostic);
      else registerPages.push({ pageId, diagnostic: kept.diagnostic });
      continue;
    }
    if (!await (port.reusable || reusableD2Page)(identity, pageId)) { refused.screen.add(pageId); refused.routes.add(pageId); miss(pageId, `D2_FINALIZE_PAGE_STALE: ${pageId}`); continue; }
    approved.add(pageId);
    const receipt = await (port.readReceipt || readD2PagesReceipt)(identity, pageId);
    if (!receipt) { miss(pageId, `D2_FINALIZE_RECEIPT_MISSING: ${pageId}`); continue; }
    for (const device of ['desktop', 'mobile'] as const) {
      const info = sourceInfo(identity, pageId, device);
      const path = displayPath(info);
      if (!(port.indexed ? port.indexed(info) : Boolean(indexedFile(info)))) { miss(pageId, `D2_FINALIZE_INDEX_ENTRY_MISSING: ${path}`); continue; }
      const source = await (port.readSource || readSourceText)(info);
      const hash = await sha256Text(source);
      // The receipt is of the definition alone: the Studio history in the page11 is not a change (d2Page11Hash).
      if (await d2Page11Hash(source) !== receipt.sourceHashes[device]) { miss(pageId, `D2_FINALIZE_SOURCE_CHANGED: ${path}`); continue; }
      sources.push({ pageId, kind: device === 'desktop' ? 'desktopPage' : 'mobilePage', path, source });
      artifacts.push({ pageId, kind: device === 'desktop' ? 'desktopPage' : 'mobilePage', path, sha256: hash });
    }
    if (scope !== 'all') continue;
    // d2_76: a page refused in bff55, shared60 or contracts70 has no shared or contract to check; it is listed once.
    const register = !!(receipt as { register?: boolean }).register;
    const found = await (port.readRefusal || ((id, page) => readStageRefusal(id, page, register)))(identity, pageId);
    const refusal = register && found?.stage === 'bff55' ? null : found;
    if (refusal) {
      if (refusal.stage === 'bff55') refused.routes.add(pageId);
      miss(pageId, `${pageId}: ${refusal.stage}: ${refusalCode(refusal.diagnostic)}`, refusal.stage as D2LogStage, refusal.diagnostic);
      continue;
    }
    const sharedReceipt = await (port.readSharedReceipt || readD2SharedReceipt)(identity, pageId);
    const contractReceipt = await (port.readContractReceipt || ((id, page) => readJson<D2Contracts70Receipt>(contractReceiptInfo(id, page))))(identity, pageId);
    const sharedPath = displayPath(sharedInfo(identity, pageId));
    let sharedStale = !sharedReceipt?.page11Hashes || !sharedReceipt.draftHashes;
    if (!sharedStale) {
      for (const device of ['desktop', 'mobile'] as const) {
        const page11Hash = await d2Page11Hash(await (port.readSource || readSourceText)(sourceInfo(identity, pageId, device)));
        const draftValue = port.readDraftText ? undefined : await (port.readJson || readJson)(draftFile(identity, pageId, device));
        const draftRaw = port.readDraftText ? await port.readDraftText(identity, pageId, device) : draftValue == null ? '' : JSON.stringify(draftValue);
        if (!port.readDraftText && draftValue == null) sharedStale = true;
        else if (sharedReceipt!.page11Hashes[device] !== page11Hash || sharedReceipt!.draftHashes[device] !== await sha256Text(draftRaw)) sharedStale = true;
      }
    }
    const contractPath = displayPath(contractInfo(identity, pageId));
    const sharedRead = await readOptionalSource(port, sharedInfo(identity, pageId));
    const contractRead = await readOptionalSource(port, contractInfo(identity, pageId));
    if (sharedRead.missing) miss(pageId, `D2_FINALIZE_SHARED_MISSING: ${sharedPath}`);
    if (contractRead.missing) miss(pageId, `D2_FINALIZE_CONTRACT_MISSING: ${contractPath}`);
    if (sharedStale && !sharedRead.missing) miss(pageId, `D2_FINALIZE_SHARED_STALE: ${sharedPath}`);
    const sharedNow = sharedRead.source === null ? '' : await sha256Text(withoutDefsCreatedAt(sharedRead.source));
    if (!sharedRead.missing && !contractRead.missing && (!contractReceipt?.sharedHash || contractReceipt.sharedHash !== sharedNow)) miss(pageId, `D2_FINALIZE_CONTRACT_STALE: ${contractPath}`);
    const extras: Array<{ kind: 'shared' | 'contract'; info: Ns5FileInfo; source: string | null; missing: boolean; sourceHash?: string; skip: boolean }> = [
      { kind: 'shared', info: sharedInfo(identity, pageId), source: sharedRead.source, missing: sharedRead.missing, sourceHash: sharedReceipt?.sourceHash, skip: sharedStale || sharedRead.missing },
      { kind: 'contract', info: contractInfo(identity, pageId), source: contractRead.source, missing: contractRead.missing, sourceHash: contractReceipt?.sourceHash, skip: contractRead.missing || !contractReceipt?.sharedHash || contractReceipt.sharedHash !== sharedNow },
    ];
    for (const extra of extras) {
      if (extra.skip) continue;
      const path = displayPath(extra.info);
      if (!(port.indexed ? port.indexed(extra.info) : Boolean(indexedFile(extra.info)))) { miss(pageId, `D2_FINALIZE_INDEX_ENTRY_MISSING: ${path}`); continue; }
      const source = extra.source ?? '';
      const hash = await sha256Text(source);
      if (!extra.sourceHash || await sha256Text(withoutDefsCreatedAt(source)) !== extra.sourceHash) { miss(pageId, `D2_FINALIZE_DRIFT: ${path}`); continue; }
      sources.push({ pageId, kind: extra.kind, path, source });
      artifacts.push({ pageId, kind: extra.kind, path, sha256: hash });
    }
  }
  await (port.assertStable || assertD2InputSourcesStable)(bundle);
  let compilation: D2CompileProof[] = [];
  // What was generated is compiled even when another page was refused (d2_76); the report stays blocked while anything is pending.
  if (sources.length) {
    compilation = await (port.compile || compileD2FinalSources)(identity, sources, new Map(artifacts.map(item => [item.path, item.sha256])));
    const passed = (source: D2FinalSource) => compilation.filter(proof => proof.path === source.path
      && proof.sha256 === artifacts.find(item => item.path === source.path)?.sha256 && proof.status === 'passed').length === 1;
    const unproven = sources.filter(source => !passed(source));
    const ofNoPage = compilation.filter(proof => !sources.some(source => source.path === proof.path));
    if (compilation.length !== sources.length || unproven.length) {
      const incomplete = 'D2_FINALIZE_STUDIO_COMPILE_INCOMPLETE';
      pending.push(incomplete);
      // A proof that says it failed is told below, with its own cause.
      for (const source of unproven.filter(item => !compilation.some(proof => proof.path === item.path && proof.status !== 'passed'))) miss(source.pageId, `${incomplete}: ${source.path}`);
      // Proofs that match no page, or more than one of the same file, are the module's.
      if (ofNoPage.length || (!unproven.length && compilation.length !== sources.length)) miss('', incomplete);
    }
    for (const proof of compilation.filter(item => item.status !== 'passed')) miss(sources.find(source => source.path === proof.path)?.pageId ?? '', `D2_FINALIZE_COMPILE_FAILED: ${proof.path}: ${proof.diagnostics.join('; ')}`);
  }
  if ((await (port.readInput || readD2Input)(identity))?.snapshotHash !== snapshot.snapshotHash) throw new Error('D2_FINALIZE_STALE_RUN');
  const warnings = await recordPageUnreachableWarnings(identity, pageIds, approved, port);
  warnings.push(...await writeImproveNotebook(identity, (bundle.artifacts.menu ?? null) as D2Menu | null, refused, port));
  const report: D2PagesFinalizeReport = { schemaVersion: D2_PAGES_FINALIZE_VERSION, ...identity, snapshotHash: snapshot.snapshotHash,
    status: blocked ? 'blocked' : 'complete', pages: pageIds, artifactPaths: artifacts.map(item => item.path).sort(), compilation, pending,
    ...(warnings.length ? { warnings } : {}) };
  const failures = [...failed.values()];
  const opened = openedPages(snapshot);
  if (blocked) {
    const writes = Number(await writeChanged(file(identity, 'report'), report, port));
    await (port.markBlocked || markD2FinalizeBlocked)(identity, pending.join('; '), snapshot.snapshotHash);
    return { report, writes, removed, failures, registerPages, opened };
  }
  // What a failed page did pass is not recorded as owned.
  const ownership: D2PagesOwnership = { schemaVersion: D2_PAGES_FINALIZE_VERSION, ...identity, artifacts: artifacts.filter(item => !failed.has(item.pageId)).sort((a, b) => a.path.localeCompare(b.path)) };
  let writes = Number(await writeChanged(file(identity, 'ownership'), ownership, port));
  if (await writeChanged(file(identity, 'report'), report, port)) writes += 1;
  await (port.markComplete || markD2Complete)(identity, [...report.artifactPaths, displayPath(file(identity, 'report'))], snapshot.snapshotHash);
  return { report, writes, removed, failures, registerPages, opened };
}

/** How the run took a page: `toCreate` is `create`, `toUpdate` is `change`. */
export interface D2FinalizeOpenedPage {
  pageId: string;
  status: 'toCreate' | 'toUpdate';
  why: string;
}

/** A page skipped at the registers refusal: not a failure, and not done. */
export interface D2FinalizeRegisterPage {
  pageId: string;
  diagnostic: string;
}

function openedPages(snapshot: { selection: { pages?: ReadonlyArray<{ pageId: string; status: string; why?: string }> } }): D2FinalizeOpenedPage[] {
  return (snapshot.selection.pages ?? []).flatMap((page): D2FinalizeOpenedPage[] =>
    page.status === 'toCreate' || page.status === 'toUpdate'
      ? [{ pageId: page.pageId, status: page.status, why: page.why?.trim() ?? '' }]
      : []);
}
