/// <mls fileReference="_102020_/l2/helpers/moduleLogL2.ts" enhancement="_blank"/>

/**
 * What the L2 agents share to write `l4/<module>/log_l2.json` (l2_d2_410). The file and its lock belong to
 * `_102035_/l2/solution/log/store`; nothing here builds its path.
 * A line, a clearing or a close only happens while the task has its run open, so a step of a run that already
 * ended neither opens nor closes anything. The planner is the exception: it replaces its own line with no run
 * open, because it runs inside the task of the layer above and must not leave a run for the next agent.
 * A write that fails throws: the agent stops.
 */

import { readDefsJson } from '/_102035_/l2/solution/fs.js';
import { addLogLines, closeLog, openLog, readLog, replaceLogLines, type ModuleLogEntry } from '/_102035_/l2/solution/log/store.js';
import type { ModuleLogLine, ModuleLogTodo } from '/_102035_/l2/solution/log/types.js';
import type { Ns5ModuleArtifact } from '/_102035_/l2/solution/types.js';

export type L2LogAgent = 'agentDefsL2' | 'agentMaterializeL2' | 'agentPlannerL2';
export type L2LogLanguage = 'en' | 'pt' | 'es';
export interface L2LogRun { project: number; module: string; agent: L2LogAgent; command: string; taskId: string }
type L2LogModule = { project: number; module: string };

export async function openL2Log(run: L2LogRun, clear: 'all' | string[]): Promise<void> {
  if (!run.taskId) return;
  await openLog({ project: run.project, moduleName: run.module, layer: 'l2', agent: run.agent, command: run.command, taskId: run.taskId, clear });
}

export async function l2LogRunOpen(identity: L2LogModule, taskId: string): Promise<boolean> {
  if (!taskId) return false;
  const log = await readLog(identity.project, identity.module, 'l2');
  return !!log?.running.some(run => run.taskId === taskId);
}

export async function addL2LogLines(identity: L2LogModule, taskId: string, entries: ModuleLogEntry[]): Promise<void> {
  if (!entries.length || !await l2LogRunOpen(identity, taskId)) return;
  await addLogLines(identity.project, identity.module, 'l2', entries);
}

/**
 * Replaces the lines of one agent whose item starts with `prefix`, with no run open. Nothing is written when
 * there is no such line and none comes. Callers stay outside `withModuleWriter`: it does not accept a call from inside.
 */
export async function replaceL2LogLines(
  identity: L2LogModule, agent: L2LogAgent, prefix: string, entries: ModuleLogEntry[],
): Promise<void> {
  await replaceLogLines(identity.project, identity.module, 'l2', agent, prefix, entries);
}

export async function closeL2Log(identity: L2LogModule, taskId: string): Promise<void> {
  if (await l2LogRunOpen(identity, taskId)) await closeLog(identity.project, identity.module, 'l2', taskId);
}

/** The open lines of one agent. */
export async function l2LogLines(identity: L2LogModule, agent: L2LogAgent): Promise<ModuleLogLine[]> {
  const log = await readLog(identity.project, identity.module, 'l2');
  return (log?.lines ?? []).filter(line => line.agent === agent);
}

export async function l2LogLanguage(identity: L2LogModule): Promise<L2LogLanguage> {
  let language = '';
  try {
    language = (await readDefsJson<Ns5ModuleArtifact>({ project: identity.project, level: 4, folder: identity.module, shortName: 'module', extension: '.defs.ts' }))?.userLanguage ?? '';
  } catch (error) {
    console.warn(`log_l2: the language of ${identity.module} could not be read; English is used.`, error);
  }
  const tag = language.trim().toLowerCase().split('-')[0];
  return tag === 'pt' || tag === 'es' ? tag : 'en';
}

/**
 * The items an agent takes out when it redoes `redone`: those, and the lines of a page or a register the plan no
 * longer has.
 */
export function l2LogClear(
  lines: readonly Pick<ModuleLogLine, 'item'>[],
  redone: { pages: readonly string[]; registers: readonly string[] },
  planned: { pages: readonly string[]; registers: readonly string[] },
): string[] {
  const gone = lines.map(line => line.item).filter(item => {
    const [kind, id] = item.split(':');
    return (kind === 'page' && !planned.pages.includes(id)) || (kind === 'register' && !planned.registers.includes(id));
  });
  return [...new Set(['module', ...redone.pages.map(id => `page:${id}`), ...redone.registers.map(id => `register:${id}`), ...gone])];
}

/** Only the codes of a diagnostic: its sentences may carry what a model was asked or answered. */
export function l2LogCodes(diagnostics: readonly string[]): string {
  const codes = diagnostics.flatMap(text => text.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/gu) ?? []);
  return [...new Set(codes)].join(', ') || 'UNEXPECTED_ERROR';
}

/**
 * In order: a limit of attempts is asked again; so is a code of the run (`runCodes`: an input or a file of the run
 * missing or changed, a service out); a code of the L4 (`l4Codes`) is the L4's; anything else is ours. The codes
 * are listed whole: a piece of a name says nothing.
 */
export function l2LogTodo(diagnostics: readonly string[], runCodes: ReadonlySet<string>, l4Codes: ReadonlySet<string>): ModuleLogTodo {
  const codes = l2LogCodes(diagnostics).split(', ');
  if (codes.some(code => code.endsWith('_REPAIR_LIMIT') || runCodes.has(code))) return 'again';
  return codes.some(code => l4Codes.has(code)) ? 'l4' : 'generator';
}

const SCREENS: Record<L2LogLanguage, string> = { en: 'screens', pt: 'telas', es: 'pantallas' };

const SUMMARY: Record<L2LogLanguage, (count: number) => string> = {
  en: count => count ? `completed with ${count} pending` : 'completed',
  pt: count => count ? `concluído com ${count} pendência${count > 1 ? 's' : ''}` : 'concluído',
  es: count => count ? `completado con ${count} pendiente${count > 1 ? 's' : ''}` : 'completado',
};

/**
 * The first line of the final message, from the same lines as the log: what counts is what `logPendingCount`
 * counts. The name of each is the first «…» of its `what`.
 */
export function l2LogSummary(agent: L2LogAgent, module: string, language: L2LogLanguage, lines: readonly ModuleLogLine[]): string {
  const pending = lines.filter(line => line.type !== 'warning');
  const names = pending.map(line => /«([^»]*)»/u.exec(line.what)?.[1] ?? (line.item === 'module' ? SCREENS[language] : line.item));
  return `${agent} ${module}: ${SUMMARY[language](pending.length)}${names.length ? `: ${names.join(', ')}` : ''}.`;
}
