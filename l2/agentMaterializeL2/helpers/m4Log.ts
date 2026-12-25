/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/m4Log.ts" enhancement="_blank"/>

// The lines of agentMaterializeL2 in `log_l2.json` (l2_d2_410): one per page, `help`, `navigation` and `page:about`.
// The card of the run and the log come from the same list of what is pending (`M4Pending`).

import type { IAgentAsync } from '/_102027_/l2/aiAgentBase.js';
import type { ModuleLogEntry } from '/_102035_/l2/solution/log/store.js';
import { L2_PRIMARY_GENOME, type L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { m4ScopePages, type M4RunIdentity, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { readM4Register } from '/_102020_/l2/agentMaterializeL2/helpers/registerPage.js';
import type { M4InputSnapshot } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { m4SlotFailure } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { pageSourceInfo, studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4RunCommand } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { moduleGaps, type ModuleGap } from '/_102020_/l2/helpers/moduleGaps.js';
import {
  addL2LogLines, closeL2Log, l2LogClear, l2LogCodes, l2LogLanguage, l2LogLines, l2LogRunOpen, l2LogTodo, openL2Log, type L2LogLanguage,
} from '/_102020_/l2/helpers/moduleLogL2.js';

const AGENT = 'agentMaterializeL2' as const;
const SHARED_OUT = 'its shared did not come out';
const RUN_CODES: ReadonlySet<string> = new Set([
  'M4_SHARED_ENVIRONMENT', 'M4_PAGE_ENVIRONMENT', 'M4_NOT_GENERATED', 'M4_SHARED_MISSING', 'M4_ABOUT_TEXT_MISSING',
]);
/** Reasons of `moduleGaps` and of the report that carry no code. */
const PLAIN_CODES: Record<string, string> = { 'not generated': 'M4_NOT_GENERATED', 'no def': 'M4_NO_DEF', [SHARED_OUT]: 'M4_SHARED_MISSING' };

/** One screen or shared of a page that is missing. */
export interface M4Part { part: 'shared' | L2Page11Device; genome: string; reason: string; failed: boolean }
/** A screen or variant refused by input20; `genome` empty is the whole page. */
export interface M4Refusal { genome: string; reason: string }

/** One pending item of the run: a line of the card and a line of the log. */
export interface M4Pending {
  item: string;
  /** As the card names it. */
  name: string;
  /** As the card explains it. */
  reason: string;
  /** `defs`: asking again does not change it. */
  fix: 'defs' | 'repeat';
  kind: 'page' | 'help' | 'navigation';
  pageId?: string;
  parts?: M4Part[];
  refusals?: M4Refusal[];
  /** What the codes of the line come from. */
  reasons: string[];
}

/** The parts of a page among the gaps of the module, each with what closed it in this run. */
export async function m4PageParts(identity: M4RunIdentity, pageId: string, gaps: readonly ModuleGap[]): Promise<M4Part[]> {
  const parts: M4Part[] = [];
  for (const gap of gaps) {
    const [id, part, genome = L2_PRIMARY_GENOME] = gap.name.split(' ');
    if (id !== pageId) continue;
    const device = part === 'shared' ? undefined : part as L2Page11Device;
    const failure = await m4SlotFailure(identity, device ? { pageId, device, genome } : { pageId });
    parts.push({
      part: device ?? 'shared', genome, failed: !!failure,
      reason: !failure ? gap.reason : device && !failure.device ? SHARED_OUT : failure.reason,
    });
  }
  return parts;
}

export function m4PagePending(pageId: string, parts: M4Part[], refusals: M4Refusal[] = []): M4Pending {
  const label = (part: M4Part) => part.genome === L2_PRIMARY_GENOME ? part.part : `${part.part} ${part.genome}`;
  const screens = parts.filter(part => part.part !== 'shared');
  const names = [
    ...(screens.length ? screens : parts).map(label),
    ...refusals.map(item => item.genome ? `${item.genome} refused at input` : 'refused at input'),
  ];
  // the failure of the shared says it for the screens that waited for it
  const shared = parts.find(part => part.part === 'shared' && part.failed);
  const told = parts.filter(part => !(shared && part.reason === SHARED_OUT));
  const same = new Set(told.map(part => part.reason)).size === 1;
  const reasons = [
    ...(same ? [told[0]!.reason] : told.map(part => `${label(part)}: ${part.reason}`)),
    ...refusals.map(item => item.reason),
  ];
  return {
    item: `page:${pageId}`, name: `${pageId} (${names.join(', ')})`, reason: reasons.join('; '),
    fix: parts.length ? 'repeat' : 'defs', kind: 'page', pageId, parts, refusals,
    reasons: [...parts.map(part => part.reason), ...refusals.map(item => item.reason)],
  };
}

const DEVICE_NAMES: Record<L2LogLanguage, Record<L2Page11Device, string>> = {
  en: { desktop: 'desktop', mobile: 'mobile' }, pt: { desktop: 'computador', mobile: 'celular' }, es: { desktop: 'computadora', mobile: 'celular' },
};

const TEXTS: Record<L2LogLanguage, {
  notCreated(title: string, where: string): string; devices(names: string[]): string; incomplete(title: string): string;
  unchanged(title: string): string; variant(title: string): string; help: string; navigation: string; about: string;
  edits(title: string): string; unlinked(count: number): string;
}> = {
  en: {
    notCreated: (title, where) => `The screen «${title}» was not created ${where}.`,
    devices: names => `for ${names.join(' and ')}`,
    incomplete: title => `The screen «${title}» is incomplete.`,
    unchanged: title => `The screen «${title}» did not change; it stays as it was.`,
    variant: title => `A variation of the screen «${title}» was not created.`,
    help: 'The help of the screens was not written.',
    navigation: 'The menu texts were not translated.',
    about: 'The screen «About» was not created.',
    edits: title => `On the screen «${title}», the edits made in the Studio were not applied again.`,
    unlinked: count => `Explanations without a screen: ${count}.`,
  },
  pt: {
    notCreated: (title, where) => `A tela «${title}» não foi criada ${where}.`,
    devices: names => names.map(name => `no ${name}`).join(' e '),
    incomplete: title => `A tela «${title}» ficou incompleta.`,
    unchanged: title => `A tela «${title}» não mudou; segue como era.`,
    variant: title => `Uma variação da tela «${title}» não foi criada.`,
    help: 'A ajuda das telas não foi escrita.',
    navigation: 'Os textos do menu não foram traduzidos.',
    about: 'A tela «Sobre» não foi criada.',
    edits: title => `Na tela «${title}», as alterações feitas no Studio não foram aplicadas de novo.`,
    unlinked: count => `Explicações sem tela: ${count}.`,
  },
  es: {
    notCreated: (title, where) => `La pantalla «${title}» no se creó ${where}.`,
    devices: names => `en ${names.join(' y ')}`,
    incomplete: title => `La pantalla «${title}» quedó incompleta.`,
    unchanged: title => `La pantalla «${title}» no cambió; sigue como estaba.`,
    variant: title => `No se creó una variación de la pantalla «${title}».`,
    help: 'La ayuda de las pantallas no se escribió.',
    navigation: 'Los textos del menú no se tradujeron.',
    about: 'La pantalla «Acerca de» no se creó.',
    edits: title => `En la pantalla «${title}», los cambios hechos en el Studio no se volvieron a aplicar.`,
    unlinked: count => `Explicaciones sin pantalla: ${count}.`,
  },
};

async function pageTitle(identity: M4RunIdentity, pageId: string): Promise<string> {
  const plan = await readM4Plan(identity, studioPagePort);
  return plan?.pages.find(page => page.pageId === pageId)?.label || pageId;
}

async function whatOf(identity: M4RunIdentity, language: L2LogLanguage, pending: M4Pending): Promise<string> {
  const texts = TEXTS[language];
  if (pending.kind !== 'page') return texts[pending.kind];
  if (pending.pageId === 'about') return texts.about;
  const title = await pageTitle(identity, pending.pageId!);
  const screens = (pending.parts ?? []).filter(part => part.part !== 'shared');
  if (screens.length) {
    const names = [...new Set(screens.map(part => `${DEVICE_NAMES[language][part.part as L2Page11Device]}${part.genome === L2_PRIMARY_GENOME ? '' : ` (${part.genome})`}`))];
    return texts.notCreated(title, texts.devices(names));
  }
  if (pending.parts?.length) return texts.incomplete(title);
  if (pending.refusals?.every(item => item.genome)) return texts.variant(title);
  return studioPagePort.exists(pageSourceInfo(identity, pending.pageId!, 'desktop')) ? texts.unchanged(title) : texts.notCreated(title, '').replace(' .', '.');
}

function whereOf(identity: M4RunIdentity, pending: M4Pending): string {
  if (pending.kind === 'help') return `l2/${identity.module}/web/help.json`;
  if (pending.kind === 'navigation') return `l2/${identity.module}/web/navigation.json`;
  return `l2/${identity.module}/web/*/page11/${pending.pageId}.ts`;
}

function todoOf(pending: M4Pending, codes: string[]): ModuleLogEntry['todo'] {
  if (pending.fix === 'defs') return 'generator';
  // help and menu texts end at the limit of their attempts
  if (pending.kind !== 'page') return codes.includes('HELP_NO_LANGUAGES') ? 'l4' : 'again';
  return l2LogTodo(codes, RUN_CODES, new Set());
}

/** The lines of the log, one per pending item. Only codes go in `why`: a reason may carry what a model answered. */
export async function m4LogEntries(identity: M4RunIdentity, scope: M4RunScope, pending: readonly M4Pending[]): Promise<ModuleLogEntry[]> {
  if (!pending.length) return [];
  const language = await l2LogLanguage(identity);
  const entries: ModuleLogEntry[] = [];
  for (const item of pending) {
    const why = l2LogCodes(item.reasons.map(reason => PLAIN_CODES[reason] ?? reason));
    const todo = todoOf(item, why.split(', '));
    entries.push({
      type: 'error', agent: AGENT, item: item.item, what: await whatOf(identity, language, item), where: whereOf(identity, item), why, todo,
      ...(todo === 'again' ? { command: m4RunCommand(identity.module, scope) } : {}),
    });
  }
  return entries;
}

export function m4WarningEntry(identity: M4RunIdentity, language: L2LogLanguage, warning:
  { kind: 'edits'; pageId: string; title: string } | { kind: 'unlinked'; count: number }): ModuleLogEntry {
  const base = { type: 'warning' as const, agent: AGENT };
  if (warning.kind === 'edits') {
    return {
      ...base, item: `page:${warning.pageId}`, what: TEXTS[language].edits(warning.title),
      where: `l2/${identity.module}/web/*/page11/${warning.pageId}.ts`, why: 'M4_REGISTER_STUDIO_EDITS', todo: 'generator',
    };
  }
  return { ...base, item: 'help', what: TEXTS[language].unlinked(warning.count), where: `l4/${identity.module}/journeys`, why: 'M4_HELP_STEPS_WITHOUT_PAGE', todo: 'l4' };
}

export async function m4EditsWarning(identity: M4RunIdentity, pageId: string): Promise<ModuleLogEntry> {
  return m4WarningEntry(identity, await l2LogLanguage(identity), { kind: 'edits', pageId, title: await pageTitle(identity, pageId) });
}

let pageQueue: Promise<unknown> = Promise.resolve();

/**
 * A screen or shared of the page did not come out: its line is written again with all that failed of it so far.
 * One at a time: two devices fail in parallel, and the later line replaces the earlier one.
 */
export function logM4PageFailure(identity: M4RunIdentity, taskId: string, pageId: string, scope: M4RunScope): Promise<void> {
  const write = async () => {
    const parts = (await m4PageParts(identity, pageId, await moduleGaps(identity) ?? [])).filter(part => part.failed);
    if (parts.length) await addL2LogLines(identity, taskId, await m4LogEntries(identity, scope, [m4PagePending(pageId, parts)]));
  };
  const next = pageQueue.then(write, write);
  pageQueue = next;
  return next;
}

export function m4OtherPending(kind: 'help' | 'navigation', name: string, reason: string): M4Pending {
  return { item: kind, name, reason, fix: 'repeat', kind, reasons: [reason] };
}

/** help65 or nav67 failed: its line, at once. */
export async function logM4Failure(identity: M4RunIdentity, taskId: string, scope: M4RunScope, kind: 'help' | 'navigation', reason: string): Promise<void> {
  await addL2LogLines(identity, taskId, await m4LogEntries(identity, scope, [m4OtherPending(kind, kind, reason)]));
}

export async function logM4Unlinked(identity: M4RunIdentity, taskId: string, count: number): Promise<void> {
  if (count) await addL2LogLines(identity, taskId, [m4WarningEntry(identity, await l2LogLanguage(identity), { kind: 'unlinked', count })]);
}

/** False while agentDefsL2 works on the module: nothing is logged and nothing leaves the menu. */
export function m4EntryAccepted(snapshot: Pick<M4InputSnapshot, 'moduleProblems'>): boolean {
  return !snapshot.moduleProblems?.some(problem => problem.code === 'M4_INPUT_DEFS_PIPELINE_INCOMPLETE');
}

/**
 * Opens the run in the log, only for input accepted with a finished agentDefsL2. Says which pages are not asked
 * (`held`: an open `page:` line of agentDefsL2, unless written by code) and which had a line of ours that left
 * (`openBefore`): those are said again if they still lack something, also outside the scope.
 */
export async function openM4Log(identity: M4RunIdentity, taskId: string, scope: M4RunScope, snapshot: M4InputSnapshot): Promise<{ held: string[]; openBefore: string[] }> {
  const ids = snapshot.pages.map(page => page.pageId);
  const held: string[] = [];
  for (const line of await l2LogLines(identity, 'agentDefsL2')) {
    const [kind, pageId] = line.item.split(':');
    if (kind === 'page' && ids.includes(pageId!) && !await readM4Register(identity, pageId!)) held.push(pageId!);
  }
  if (!m4EntryAccepted(snapshot)) return { held, openBefore: [] };
  const mine = await l2LogLines(identity, AGENT);
  const planned = [...new Set([...ids, ...(await readM4Plan(identity, studioPagePort))?.pages.map(page => page.pageId) ?? []])];
  const missing = new Set((await moduleGaps(identity) ?? []).map(gap => gap.name.split(' ')[0]));
  // a warning stays while nothing of its page is written again
  const kept = new Set(mine.filter(line => {
    const pageId = line.item.startsWith('page:') ? line.item.slice(5) : '';
    return line.type === 'warning' && planned.includes(pageId) && !scope.force && !missing.has(pageId);
  }).map(line => line.item));
  const clear = [...new Set([...l2LogClear(mine, { pages: m4ScopePages(ids, scope), registers: [] }, { pages: planned, registers: [] }), 'help', 'navigation', 'page:about'])]
    .filter(item => !kept.has(item));
  const openBefore = mine.filter(line => line.type !== 'warning' && line.item.startsWith('page:') && clear.includes(line.item)).map(line => line.item.slice(5));
  await openL2Log({ project: identity.project, module: identity.module, agent: AGENT, command: m4RunCommand(identity.module, scope), taskId }, clear);
  return { held, openBefore };
}

const STOPPED: Record<L2LogLanguage, string> = {
  en: 'The screens were not generated.', pt: 'As telas não foram geradas.', es: 'Las pantallas no se generaron.',
};

/**
 * A step failed, which ends the run: the reason goes in the `module` line and the run is closed. Nothing happens
 * without an open run of the task. A log that cannot be written is only said, so the diagnostic of the step stays.
 */
async function stopM4Log(prompt: string, taskId: string, diagnostic: string): Promise<void> {
  try {
    const { project, module, scope } = JSON.parse(prompt) as M4RunIdentity & { scope?: M4RunScope };
    const identity = { project, module };
    if (!await l2LogRunOpen(identity, taskId)) return;
    const why = l2LogCodes([diagnostic]);
    const todo = l2LogTodo([diagnostic], RUN_CODES, new Set());
    await addL2LogLines(identity, taskId, [{
      type: 'error', agent: AGENT, item: 'module', what: STOPPED[await l2LogLanguage(identity)], where: `l2/${module}/web`,
      why, todo, ...(todo === 'again' ? { command: m4RunCommand(module, scope ?? {}) } : {}),
    }]);
    await closeL2Log(identity, taskId);
  } catch (error) {
    console.warn(`log_l2 could not be written for a stopped step: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Wraps a step agent: an intent that leaves its step `failed` also stops the run in the log. */
export function stopM4LogOnFailure(agent: IAgentAsync): IAgentAsync {
  const watch = async (context: mls.msg.ExecutionContext, prompt: string, intents: mls.msg.AgentIntent[]) => {
    for (const intent of intents) {
      if (intent.type === 'update-status' && intent.status === 'failed') await stopM4Log(prompt, context.task?.PK || '', intent.traceMsg || '');
    }
    return intents;
  };
  const { beforePromptStep, afterPromptStep } = agent;
  return {
    ...agent,
    ...(beforePromptStep ? { beforePromptStep: async (...args: Parameters<typeof beforePromptStep>) => watch(args[1], args[5] || args[3].prompt || '', await beforePromptStep(...args)) } : {}),
    ...(afterPromptStep ? { afterPromptStep: async (...args: Parameters<typeof afterPromptStep>) => watch(args[1], args[3].prompt || '', await afterPromptStep(...args)) } : {}),
  };
}
