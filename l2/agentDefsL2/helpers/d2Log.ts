/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Log.ts" enhancement="_blank"/>

/** The lines of agentDefsL2 in `log_l2.json` (l2_d2_410): one per page or register, written when it fails. */

import type { ModuleLogEntry } from '/_102035_/l2/solution/log/store.js';
import type { FrontendPlanFile } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { readJson } from '/_102035_/l2/solution/fs.js';
import { readD2Before } from '/_102020_/l2/agentDefsL2/helpers/d2Before.js';
import { readD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { RegisterPageDescription } from '/_102020_/l2/helpers/registers/describe.js';
import {
  addL2LogLines, closeL2Log, l2LogClear, l2LogCodes, l2LogLanguage, l2LogLines, l2LogRunOpen, l2LogSummary, l2LogTodo, openL2Log,
  type L2LogLanguage,
} from '/_102020_/l2/helpers/moduleLogL2.js';

const AGENT = 'agentDefsL2' as const;

/** What the run itself lost or found changed, or a service out: sending the command again is enough. */
const RUN_CODES: ReadonlySet<string> = new Set([
  'D2_BFF_APPROVED_CHANGED', 'D2_BFF_APPROVED_MISSING', 'D2_BFF_APPROVED_UNREADABLE', 'D2_BFF_INPUT_MISSING', 'D2_BFF_PAGE11_MISSING',
  'D2_CONTRACTS_BFF_CHANGED', 'D2_CONTRACTS_BFF_MISSING', 'D2_CONTRACTS_INPUT_MISSING', 'D2_CONTRACTS_SHARED_RECEIPT_MISSING',
  'D2_CONTRACT_INPUT_SNAPSHOT_CHANGED', 'D2_CONTRACT_STALE_RUN', 'D2_DROP_PAGE_FAILED', 'D2_DROP_TS_FAILED',
  'D2_FINALIZE_CONTRACT_MISSING', 'D2_FINALIZE_CONTRACT_STALE', 'D2_FINALIZE_DRIFT', 'D2_FINALIZE_INDEX_ENTRY_MISSING', 'D2_FINALIZE_INPUT_MISSING',
  'D2_FINALIZE_PAGE_STALE', 'D2_FINALIZE_PIPELINE_INCOMPLETE', 'D2_FINALIZE_RECEIPT_MISSING', 'D2_FINALIZE_SHARED_MISSING', 'D2_FINALIZE_SHARED_STALE',
  'D2_FINALIZE_SOURCE_CHANGED', 'D2_FINALIZE_STALE_RUN', 'D2_FINALIZE_STUDIO_COMPILE_INCOMPLETE', 'D2_FORCE_DELETE_FAILED',
  'D2_LLM_RESPONSE_RECORD_FAILED', 'D2_MOLECULE_SOURCE_UNREADABLE', 'D2_MOLECULE_STUDIO_UNAVAILABLE', 'D2_PAGES_INPUT_MISSING',
  'D2_REGISTER_INPUT_MISSING', 'D2_RESTORE_FAILED', 'D2_SHARED_BFF_MISSING', 'D2_SHARED_INPUT_MISSING', 'D2_SHARED_PAGE11_MISSING', 'INPUT_READ_FAILURE',
]);

/** What the L4 (or the plan made of it) says or leaves out. */
const L4_CODES: ReadonlySet<string> = new Set([
  'D2_CONTRACT_ACTOR_MISSING', 'D2_CONTRACT_GRANT_MISSING', 'D2_PAGE11_ACTOR_DENIED', 'D2_PAGE11_ACTOR_MISSING', 'D2_PAGE11_NEEDS_ACTOR',
  'D2_PLAN_FROM_UNRESOLVED', 'D2_PLAN_WRITE_ACTORS_EMPTY', 'D2_REGISTER_ACTOR', 'D2_REGISTER_GRANT',
]);

export function d2LogTodo(diagnostics: readonly string[]): ModuleLogEntry['todo'] {
  return l2LogTodo(diagnostics, RUN_CODES, L4_CODES);
}
type Identity = { project: number; module: string };
export type D2LogStage = 'pages50' | 'bff55' | 'shared60' | 'contracts70' | 'finalize80';
export interface D2LogPageFailure { pageId: string; stage: D2LogStage; diagnostics: string[] }

/** `/force` never goes in: sending it again would delete what is ready. */
export function d2LogCommand(module: string, scope: 'all' | 'pages' | 'contracts'): string {
  return `@@${AGENT} ${module}${scope === 'pages' ? ' /pages' : scope === 'contracts' ? ' /rederive' : ''}`;
}

export async function openD2Log(identity: Identity & { scope: 'all' | 'pages' | 'contracts' }, taskId: string, clear: 'all' | string[] = []): Promise<void> {
  await openL2Log({ project: identity.project, module: identity.module, agent: AGENT, command: d2LogCommand(identity.module, identity.scope), taskId }, clear);
}

/**
 * Once the input says what this run redoes: takes out the lines of those pages and of what left the plan. Only a
 * whole run redoes a page, so `/pages` and `/rederive` take out only what left.
 */
export async function clearD2Log(identity: Identity & { scope: 'all' | 'pages' | 'contracts' }, taskId: string, snapshot: D2InputSnapshot): Promise<void> {
  if (!await l2LogRunOpen(identity, taskId)) return;
  const pages = snapshot.selection.pages;
  const redone = identity.scope === 'all' ? snapshot.selection.writePageIds : [];
  const registersOf = (ids?: readonly string[]) => pages.filter(page => !ids || ids.includes(page.pageId))
    .flatMap(page => page.plan?.registers?.map(register => register.entity) ?? []);
  await openD2Log(identity, taskId, l2LogClear(await l2LogLines(identity, AGENT),
    { pages: redone, registers: registersOf(redone) }, { pages: pages.map(page => page.pageId), registers: registersOf() }));
}

/**
 * Pages whose definitions on disk are not ready, so a whole run takes them again: those with an open line
 * (`failed`), and those that show a register with one (`retaken` has both).
 */
export async function d2LoggedPageIds(identity: Identity): Promise<{ failed: Set<string>; retaken: Set<string> }> {
  const items = (await l2LogLines(identity, AGENT)).map(line => line.item);
  const failed = new Set(items.flatMap(item => item.startsWith('page:') ? [item.slice(5)] : []));
  const registers = new Set(items.flatMap(item => item.startsWith('register:') ? [item.slice(9)] : []));
  const retaken = new Set(failed);
  if (registers.size) {
    const frontend = await readJson<FrontendPlanFile>({ project: identity.project, level: 4, folder: identity.module, shortName: FRONTEND_PLAN_FILE, extension: '.json' });
    for (const page of frontend?.pages ?? []) if (page.registers?.some(register => registers.has(register.entity))) retaken.add(page.pageId);
  }
  return { failed, retaken };
}

const PAGE_TEXTS: Record<L2LogLanguage, Record<'notCreated' | 'unchanged' | 'incomplete', (title: string) => string>> = {
  en: {
    notCreated: title => `The screen «${title}» was not created.`,
    unchanged: title => `The screen «${title}» did not change; it stays as it was.`,
    incomplete: title => `The screen «${title}» is incomplete.`,
  },
  pt: {
    notCreated: title => `A tela «${title}» não foi criada.`,
    unchanged: title => `A tela «${title}» não mudou; segue como era.`,
    incomplete: title => `A tela «${title}» ficou incompleta.`,
  },
  es: {
    notCreated: title => `La pantalla «${title}» no se creó.`,
    unchanged: title => `La pantalla «${title}» no cambió; sigue como estaba.`,
    incomplete: title => `La pantalla «${title}» quedó incompleta.`,
  },
};

/** A failure without a page (`pageId` empty) is the module's. */
export async function logD2Pages(identity: Identity, taskId: string, failures: readonly D2LogPageFailure[]): Promise<void> {
  if (!failures.length || !await l2LogRunOpen(identity, taskId)) return;
  const language = await l2LogLanguage(identity);
  const pages = (await readD2Input(identity))?.selection.pages ?? [];
  const entries: ModuleLogEntry[] = [];
  for (const { pageId, stage, diagnostics } of failures) {
    const why = `${stage}: ${l2LogCodes(diagnostics)}`;
    if (!pageId) {
      entries.push(entry(identity, 'module', MODULE_TEXTS[language], `l4/${identity.module}`, why, d2LogTodo(diagnostics)));
      continue;
    }
    const page = pages.find(item => item.pageId === pageId);
    // What was kept of the page is put back by finalize80; before pages50 nothing of it was written.
    const kind = await readD2Before(identity, pageId) || (stage === 'pages50' && page?.status === 'toUpdate') ? 'unchanged'
      : stage === 'pages50' ? 'notCreated' : 'incomplete';
    entries.push(entry(identity, `page:${pageId}`, PAGE_TEXTS[language][kind](page?.label || pageId),
      `l2/${identity.module}/web/*/page11/${pageId}.defs.ts`, why, d2LogTodo(diagnostics)));
  }
  await addL2LogLines(identity, taskId, entries);
}

const MODULE_TEXTS: Record<L2LogLanguage, string> = {
  en: 'The screens were not defined.', pt: 'As telas não foram definidas.', es: 'Las pantallas no se definieron.',
};

const ACTION_TEXTS: Record<L2LogLanguage, (title: string, actions: string) => string> = {
  en: (title, actions) => `On the screen «${title}», these actions were left out: ${actions}.`,
  pt: (title, actions) => `Na tela «${title}», ficaram fora as ações: ${actions}.`,
  es: (title, actions) => `En la pantalla «${title}», quedaron fuera las acciones: ${actions}.`,
};

/** A page with registers is written by code from them alone: an action the model planned on it is not on the screen. */
export async function logD2RegisterActions(identity: Identity, taskId: string, pageId: string, title: string, actionIds: readonly string[]): Promise<void> {
  if (!actionIds.length || !await l2LogRunOpen(identity, taskId)) return;
  const what = ACTION_TEXTS[await l2LogLanguage(identity)](title, actionIds.join(', '));
  await addL2LogLines(identity, taskId, [entry(identity, `page:${pageId}`, what, `l4/${identity.module}/${FRONTEND_PLAN_FILE}.json (${pageId})`,
    'pages50: D2_REGISTER_PAGE_ACTIONS', 'generator')]);
}

const REGISTER_TEXTS: Record<L2LogLanguage, { out(title: string): string; fields(title: string, fields: string): string }> = {
  en: {
    out: title => `The register «${title}» is not on the screen.`,
    fields: (title, fields) => `In the register «${title}», these fields were left out: ${fields}.`,
  },
  pt: {
    out: title => `O cadastro «${title}» não entrou na tela.`,
    fields: (title, fields) => `No cadastro «${title}», ficaram fora os campos: ${fields}.`,
  },
  es: {
    out: title => `El registro «${title}» no está en la pantalla.`,
    fields: (title, fields) => `En el registro «${title}», quedaron fuera los campos: ${fields}.`,
  },
};

/** One line per register that did not fit, whole or in some field. `diagnostic` is why none could be described. */
export async function logD2Registers(identity: Identity, taskId: string, pageId: string, description: RegisterPageDescription | null,
  entities: readonly string[], diagnostic = ''): Promise<void> {
  if (!await l2LogRunOpen(identity, taskId)) return;
  const texts = REGISTER_TEXTS[await l2LogLanguage(identity)];
  const frontend = await readJson<FrontendPlanFile>({ project: identity.project, level: 4, folder: identity.module, shortName: FRONTEND_PLAN_FILE, extension: '.json' });
  const shown = frontend?.pages.find(page => page.pageId === pageId)?.registers ?? [];
  const entries = entities.flatMap((entity): ModuleLogEntry[] => {
    const misfits = description?.misfits.filter(row => row.entity === entity) ?? [];
    const out = !description?.registers.some(register => register.entity === entity);
    if (!out && !misfits.length) return [];
    const title = shown.find(register => register.entity === entity)?.title || entity;
    const reasons = misfits.map(row => `${row.field ? `${row.field}: ` : ''}${row.reason}${row.detail ? ` (${row.detail})` : ''}`);
    const why = `pages50: ${reasons.join('; ') || l2LogCodes([diagnostic])}`;
    const what = out ? texts.out(title) : texts.fields(title, misfits.map(row => row.title || row.field || row.reason).join(', '));
    return [entry(identity, `register:${entity}`, what, `l4/${identity.module}/${FRONTEND_PLAN_FILE}.json (${pageId})`, why,
      reasons.length || !diagnostic ? 'generator' : d2LogTodo([diagnostic]))];
  });
  await addL2LogLines(identity, taskId, entries);
}

function entry(identity: Identity, item: string, what: string, where: string, why: string, todo: ModuleLogEntry['todo']): ModuleLogEntry {
  return { type: 'error', agent: AGENT, item, what, where, why, todo, ...(todo === 'again' ? { command: d2LogCommand(identity.module, 'all') } : {}) };
}

/** The final message: the summary of the lines this agent has open. */
export async function d2LogSummary(identity: Identity): Promise<string> {
  return l2LogSummary(AGENT, identity.module, await l2LogLanguage(identity), await l2LogLines(identity, AGENT));
}

export async function closeD2Log(identity: Identity, taskId: string): Promise<void> {
  await closeL2Log(identity, taskId);
}

/**
 * The step stops the run (no plan to read, or nothing can be written): the reason goes in the `module` line and the
 * run is closed. A log that cannot be written is only said, so the diagnostic of the step is the one that stays.
 */
export async function stopD2Log(identity: Identity, taskId: string, diagnostic: string): Promise<void> {
  try {
    if (!await l2LogRunOpen(identity, taskId)) return;
    const language = await l2LogLanguage(identity);
    const what = MODULE_TEXTS[language];
    await addL2LogLines(identity, taskId, [entry(identity, 'module', what, `l4/${identity.module}`, l2LogCodes([diagnostic]), d2LogTodo([diagnostic]))]);
    await closeL2Log(identity, taskId);
  } catch (error) {
    console.warn(`log_l2 of ${identity.module} could not be written: ${error instanceof Error ? error.message : String(error)}`);
  }
}
