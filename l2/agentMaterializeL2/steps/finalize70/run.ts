/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/run.ts" enhancement="_blank"/>

// finalize70: register the approved pages of the module in mls-<client>/l5/config.json (TASK-102020-materialize-l2-finalize70).
// Reads the run (input.json + pages50 receipts), the planning (frontend_web.json or menu.json), the page defs and the L4 module, composes the
// frontend part of the module entry (compose.ts) and writes the file only when something changed, keeping its line ends.
// Runs in the Studio, like every step; the publish composer (nodejsSaveConfigJson.ts) leaves these modules alone.

import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { m4OwnedFile, type M4PipelineState, type M4RunIdentity, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { m4MenuFromPlan, readM4Menu, readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { discoverM4Pages, m4DefsInfo, type M4InputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { m4InputPortOf, peekM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { readM4Snapshot, sharedReceiptInfo, undoGeneratedWrite, type M4SharedReceipt } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { reviewReceiptInfo, type M4ReviewReceipt } from '/_102020_/l2/agentMaterializeL2/steps/review55/run.js';
import { pageSourceInfo, productLocales, studioPagePort, type M4PagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { extractExportedObject } from '/_102020_/l2/helpers/assistantCatalog/asSource.js';
import { composeM4ModuleEntry, M4_EXTERNAL_SYSTEMS_NAV_ID, m4HumanizeId, m4MenuPages, m4PageNeedsRecord, type M4FinalizePage, type M4FinalizeResult } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { M4_ABOUT_SOURCE_MARK, m4AboutMessages, m4AboutPageSource, m4AboutTitle } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/aboutPage.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { isOnboardingAboutEntry } from '/_102020_/l2/helpers/onboardingJourneys.js';
import { themesFromSource } from '/_102020_/l2/aura/helpers/dsMatch/buildDesignSystemTs.js';
import { designSystemNames } from '/_102020_/l2/aura/plugins/helpers/dsConfigList.js';

export const M4_FINALIZE_VERSION = '2026-10-16-materialize-l2-finalize-v1' as const;

export type M4FinalizePort = Pick<M4PagePort, 'read' | 'exists' | 'readJson' | 'writeText' | 'writeJson'> & Partial<Pick<M4PagePort, 'compile' | 'deleteText'>> & Partial<Pick<M4InputPort, 'listDefs'>>;

export interface M4FinalizeReceipt {
  schemaVersion: typeof M4_FINALIZE_VERSION;
  project: number;
  module: string;
  configPath: string;
  pages: string[];
  /** Accepted pages left out because pages50 has no approved desktop page for them. */
  notApproved: string[];
  /** Navigation ids appended after the items that were already in the config. */
  navigationAdded: string[];
  /** Navigation items left as they were. */
  navigationKept: number;
  changes: string[];
  written: boolean;
  /** Distinct problems from compose. Printed by formatM4FinalizeReport. */
  problems: string[];
}

export function configInfo(project: number): Ns5FileInfo {
  return { project, level: 5, folder: '', shortName: 'config', extension: '.json' };
}
export function menuInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: `${identity.module}/pool/l2/web`, shortName: 'menu', extension: '.json' };
}
export function designSystemInfo(project: number): Ns5FileInfo {
  return { project, level: 2, folder: '', shortName: 'designSystem', extension: '.ts' };
}
export function moduleDefsInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: 'module', extension: '.defs.ts' };
}
export function integrationDefsInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: 'integration', extension: '.defs.ts' };
}
export function accessDefsInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: 'access', extension: '.defs.ts' };
}
export function helpInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web`, shortName: 'help', extension: '.json' };
}
export function navigationTextInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web`, shortName: 'navigation', extension: '.json' };
}

export function aboutJourneyInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: `${identity.module}/journeys`, shortName: 'aboutModule', extension: '.defs.ts' };
}

const ABOUT_DEVICES = ['desktop', 'mobile'] as const;

/** Stops when the module has its own `about` page: in the plan, in the files or in l5. What this step wrote is marked. */
async function assertNoAboutPage(identity: M4RunIdentity, accepted: readonly string[], menu: unknown, current: Record<string, unknown> | undefined, port: M4FinalizePort): Promise<void> {
  const found: string[] = [];
  if (accepted.includes(HELP_ABOUT_PAGE_ID) || m4MenuPages(menu).pages.has(HELP_ABOUT_PAGE_ID)) found.push('the plan');
  for (const info of [m4DefsInfo(identity, 'shared', HELP_ABOUT_PAGE_ID), ...ABOUT_DEVICES.map(device => m4DefsInfo(identity, device, HELP_ABOUT_PAGE_ID))]) {
    if (port.exists(info)) found.push(displayPath(info));
  }
  for (const device of ABOUT_DEVICES) {
    const info = pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, device);
    if (port.exists(info) && !(await port.read(info)).includes(M4_ABOUT_SOURCE_MARK)) found.push(displayPath(info));
  }
  const frontend = current?.frontend as { pages?: unknown } | undefined;
  const rows = [current?.navigation, frontend?.pages].flatMap(list => (Array.isArray(list) ? list as Array<{ id?: unknown; pageId?: unknown }> : []))
    .filter(row => (row?.id ?? row?.pageId) === HELP_ABOUT_PAGE_ID);
  if (rows.length && !rows.some(isOnboardingAboutEntry)) found.push('l5/config.json');
  if (found.length) {
    throw new Error(`M4_ABOUT_PAGE_CONFLICT: the module ${identity.module} already has a page "${HELP_ABOUT_PAGE_ID}" (${found.join(', ')}). The "About" page of aboutModule was not written and l5/config.json was not changed.`);
  }
}

/** actorId → title from l4/<module>/access.defs.ts. Missing file or unreadable export: none (the actorId is the suffix). */
export function m4ActorTitles(source: string): Record<string, string> {
  const parsed = extractExportedObject(source);
  if (!parsed || typeof parsed !== 'object') return {};
  const list = (parsed as { actors?: unknown }).actors;
  if (!Array.isArray(list)) return {};
  const titles: Record<string, string> = {};
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const actorId = (item as { actorId?: unknown }).actorId;
    const title = (item as { title?: unknown }).title;
    if (typeof actorId !== 'string' || !actorId.trim()) continue;
    if (typeof title === 'string' && title.trim()) titles[actorId] = title.trim();
  }
  return titles;
}

/** Ids of `externalSystems` on l4/<module>/integration.defs.ts. Missing file, missing field or unreadable export: none. */
export function m4ExternalSystemIds(source: string): string[] {
  const parsed = extractExportedObject(source);
  if (!parsed || typeof parsed !== 'object') return [];
  const list = (parsed as { externalSystems?: unknown }).externalSystems;
  if (!Array.isArray(list)) return [];
  const ids: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const id = (item as { id?: unknown }).id;
    if (typeof id !== 'string' || !id.trim() || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

/** productLanguages and userLanguage of l4/<module>/module.defs.ts (read as text: it is not importable). */
export function m4ModuleLanguages(source: string): { productLanguages: string[]; userLanguage: string } {
  const list = /"productLanguages"\s*:\s*\[([^\]]*)\]/u.exec(source)?.[1] ?? '';
  const productLanguages = [...list.matchAll(/"([^"]+)"/gu)].map(match => match[1]);
  const userLanguage = /"userLanguage"\s*:\s*"([^"]+)"/u.exec(source)?.[1] ?? /"defaultLanguage"\s*:\s*"([^"]+)"/u.exec(source)?.[1] ?? '';
  return { productLanguages, userLanguage };
}

/** A page is registered when its page11 desktop `.ts` exists. The receipt does not decide. */
async function desktopApproved(identity: M4RunIdentity, pageId: string, port: M4FinalizePort): Promise<boolean> {
  return port.exists(pageSourceInfo(identity, pageId, 'desktop'));
}

/** d2_395: the module is materialized when a screen `.ts` is on disk. input.json still counts (a run that has not cleaned up). */
export function m4Materialized(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort): boolean {
  if (port.exists(m4OwnedFile(identity, 'input'))) return true;
  return discoverM4Pages(identity, m4InputPortOf(port))
    .some(pageId => ABOUT_DEVICES.some(device => port.exists(pageSourceInfo(identity, pageId, device))));
}

export interface M4ConfigFile {
  projects?: Record<string, { modules?: Array<Record<string, unknown>> }>;
}

/** Sources of one module entry, the compose result, and the config in memory. Nothing is written. */
export interface M4FinalizeLoaded {
  pages: M4FinalizePage[];
  notApproved: string[];
  /** Pages of the current entry that leave because their desktop `.ts` is gone. Empty without `dropMissing`. */
  gone: string[];
  menu: unknown;
  languages: { productLanguages: string[]; userLanguage: string };
  externalSystemIds: string[];
  actorTitles: Record<string, string>;
  help?: unknown;
  navigationText?: unknown;
  designSystems: string[];
  info: Ns5FileInfo;
  raw: string;
  eol: '\r\n' | '\n';
  config: M4ConfigFile;
  /** The `modules` array of the project inside `config` (the same array); the caller sets the entry in it. */
  modules: Array<Record<string, unknown>>;
  index: number;
  entry: Record<string, unknown>;
  changes: string[];
  navigationAdded: string[];
  navigationKept: number;
  problems: string[];
  /** The "About" page of each device, to be written when it differs. Empty without its text. */
  aboutFiles: Array<{ info: Ns5FileInfo; source: string }>;
  /** The entry for when the desktop `.ts` of the "About" did not come out. */
  withoutAbout: () => M4FinalizeResult;
}

/**
 * `dropMissing` (d2_405): a registered page with no desktop `.ts` opens broken and leaves the entry. Only the
 * finalize70 step asks for it, when the run is over: nav67 and the language agent compose in the middle of the work.
 */
export interface M4FinalizeOptions { dropMissing?: boolean }

/**
 * Assemble the sources and call composeM4ModuleEntry. The caller writes l5/config.json.
 * nav67 reads the same entry (l2_d2_297 s1).
 */
export async function loadM4Finalize(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort, options: M4FinalizeOptions = {}): Promise<M4FinalizeLoaded> {
  const snapshot = await peekM4Snapshot(identity, port);
  const pages: M4FinalizePage[] = [];
  const notApproved: string[] = [];
  const plan = await readM4Plan(identity, port);
  // The whole module, whatever the scope of this run: a --page run must not drop the pages it did not touch.
  for (const pageId of snapshot.accepted) {
    if (!await desktopApproved(identity, pageId, port)) { notApproved.push(pageId); continue; }
    const page11 = parseL2Page11(await port.read(m4DefsInfo(identity, 'desktop', pageId))).definition;
    const shared = parseL2Shared(await port.read(m4DefsInfo(identity, 'shared', pageId))).definition;
    const description = plan?.pages.find(page => page.pageId === pageId)?.explain?.short.trim();
    pages.push({ pageId, intent: page11.intent, sharedActors: shared.access.actors, needsRecord: m4PageNeedsRecord(shared.entry.params), ...(description ? { description } : {}) });
  }
  const menu = plan ? m4MenuFromPlan(plan) : await readM4Menu(identity, port);
  const languages = port.exists(moduleDefsInfo(identity)) ? m4ModuleLanguages(await port.read(moduleDefsInfo(identity))) : { productLanguages: [], userLanguage: '' };
  const externalSystemIds = port.exists(integrationDefsInfo(identity)) ? m4ExternalSystemIds(await port.read(integrationDefsInfo(identity))) : [];
  const actorTitles = port.exists(accessDefsInfo(identity)) ? m4ActorTitles(await port.read(accessDefsInfo(identity))) : {};
  const helpFile = helpInfo(identity);
  const help = port.exists(helpFile) ? await port.readJson<unknown>(helpFile) : undefined;
  const navigationTextFile = navigationTextInfo(identity);
  const navigationText = port.exists(navigationTextFile) ? await port.readJson<unknown>(navigationTextFile) : undefined;
  // The project's DS, by name: the module's list in the published app (no file / unreadable = left as it is).
  const dsSource = port.exists(designSystemInfo(identity.project)) ? await port.read(designSystemInfo(identity.project)) : '';
  const designSystems = designSystemNames(themesFromSource(dsSource) ?? []);

  const info = configInfo(identity.project);
  if (!port.exists(info)) throw new Error(`M4_FINALIZE_CONFIG_MISSING: ${displayPath(info)} does not exist.`);
  const raw = await port.read(info);
  const eol = raw.includes('\r\n') ? '\r\n' as const : '\n' as const;
  const config = JSON.parse(raw.replace(/\r\n/gu, '\n')) as M4ConfigFile;
  const client = config.projects?.[String(identity.project)];
  if (!client) throw new Error(`M4_FINALIZE_PROJECT_MISSING: ${displayPath(info)} has no projects["${identity.project}"].`);
  const modules = (client.modules ??= []);
  const index = modules.findIndex(item => item.moduleId === identity.module);
  const current = index >= 0 ? modules[index] : undefined;
  const registered = new Set<string>();
  if (Array.isArray(current?.navigation)) {
    for (const item of current.navigation as Array<{ id?: unknown }>) {
      if (typeof item?.id === 'string' && item.id !== M4_EXTERNAL_SYSTEMS_NAV_ID) registered.add(item.id);
    }
  }
  const currentFrontend = current?.frontend && typeof current.frontend === 'object' ? current.frontend as { pages?: unknown } : undefined;
  if (Array.isArray(currentFrontend?.pages)) {
    for (const item of currentFrontend.pages as Array<{ pageId?: unknown }>) if (typeof item?.pageId === 'string') registered.add(item.pageId);
  }
  const refusedWithoutSource = (snapshot.refused ?? []).filter(pageId => !port.exists(pageSourceInfo(identity, pageId, 'desktop')));
  const aboutTitle = port.exists(aboutJourneyInfo(identity)) ? m4AboutTitle(await port.read(aboutJourneyInfo(identity))) : null;
  // An "About" with no desktop `.ts` is gone too: with no screen left, it is what makes l5 be written.
  const aboutGone = aboutTitle !== null && !port.exists(pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, 'desktop')) ? [HELP_ABOUT_PAGE_ID] : [];
  const gone = options.dropMissing ? [...notApproved, ...refusedWithoutSource, ...aboutGone].filter(pageId => registered.has(pageId)) : [];
  let about: { label?: string } | undefined;
  let aboutFiles: M4FinalizeLoaded['aboutFiles'] = [];
  if (aboutTitle !== null) {
    await assertNoAboutPage(identity, snapshot.accepted, menu, current, port);
    const label = aboutTitle || m4HumanizeId(HELP_ABOUT_PAGE_ID);
    const order = port.exists(moduleDefsInfo(identity)) ? productLocales(await port.read(moduleDefsInfo(identity))) : [];
    const messages = m4AboutMessages({ help, navigationText, label, userLanguage: languages.userLanguage, order });
    about = messages ? { label } : {};
    if (messages) aboutFiles = ABOUT_DEVICES.map(device => ({ info: pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, device), source: m4AboutPageSource(identity.project, identity.module, device, messages) }));
  }
  const compose = (withAbout: typeof about) => composeM4ModuleEntry({ ...identity, pages, dropPageIds: gone, menu, ...languages, designSystems, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}), ...(withAbout ? { about: withAbout } : {}) }, current);
  const composed = compose(about);
  if (menu === null) composed.problems.push('M4_MENU_MISSING');
  // help65 failed or did not run yet: the module is registered without the text, and the report says it.
  if (about && about.label === undefined) composed.problems.push('M4_ABOUT_TEXT_MISSING');
  // As a screen, a registered "About" leaves only at the end of a run; a new one that did not come out never goes in.
  const withoutAbout = () => compose(!options.dropMissing && registered.has(HELP_ABOUT_PAGE_ID) ? about : undefined);
  return { aboutFiles, withoutAbout, pages, notApproved, gone, menu, languages, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}), designSystems, info, raw, eol, config, modules, index, ...composed };
}

export async function runM4Finalize(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort, options: M4FinalizeOptions = {}): Promise<{ receipt: M4FinalizeReceipt; path: string }> {
  const loaded = await loadM4Finalize(identity, port, options);
  const { info, eol, config, modules, index, problems, pages, notApproved, gone, menu, languages, externalSystemIds, actorTitles } = loaded;
  const help = loaded.help;
  const navigationText = loaded.navigationText;

  // With no approved page there is only something to write when one has to leave.
  const publish = pages.length > 0 || gone.length > 0;
  // The page files go first: l5 never names a page that was not written.
  for (const file of publish ? loaded.aboutFiles : []) {
    const previous = port.exists(file.info) ? await port.read(file.info) : null;
    if (previous === file.source) continue;
    await port.writeText(file.info, file.source);
    // d2_395: a file that does not compile is undone, so the next run tries and says it again.
    try {
      const compiled = await port.compile?.(file.info, file.source);
      if (compiled?.errors.length) throw new Error(compiled.errors.join(' '));
    } catch (error) {
      await undoGeneratedWrite(port, file.info, previous, error).catch((cause: unknown) => {
        problems.push(`M4_ABOUT_COMPILE: ${displayPath(file.info)}: ${cause instanceof Error ? cause.message : String(cause)}`);
      });
    }
  }
  // d2_405: an "About" with no desktop `.ts` opens broken, so neither its item nor its page goes to l5.
  const { entry, changes, navigationAdded, navigationKept } = port.exists(pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, 'desktop')) ? loaded : loaded.withoutAbout();
  if (index >= 0) modules[index] = entry;
  else modules.push(entry);
  const written = changes.length > 0 && publish;
  if (written) await port.writeText(info, `${JSON.stringify(config, null, 2)}\n`.replace(/\n/gu, eol));
  const receipt: M4FinalizeReceipt = {
    schemaVersion: M4_FINALIZE_VERSION, ...identity, configPath: displayPath(info),
    pages: pages.map(page => page.pageId), notApproved, navigationAdded, navigationKept, changes: written ? changes : [], written, problems,
  };
  const path = m4OwnedFile(identity, 'finalize70');
  await port.writeJson(path, { ...receipt, sourcesHash: await sha256Text(JSON.stringify({ pages, menu, languages, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}), ...(loaded.aboutFiles.length ? { about: loaded.aboutFiles.map(file => file.source) } : {}) })) });
  return { receipt, path: displayPath(path) };
}

/**
 * d2_395: what only the run folder holds (input20 warnings, shared40 findings, review55 findings), one line each.
 * It goes to the result step before the folder is deleted. finalize70 problems are already in its report.
 */
export async function m4RunNotes(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort): Promise<string[]> {
  const snapshot = await readM4Snapshot(identity, port);
  const lines = [...snapshot.moduleProblems ?? [], ...(snapshot.pages ?? []).flatMap(page => page.problems)]
    .filter(item => item.severity === 'warning').map(item => `${item.code} [${item.page}] ${item.message}`);
  for (const pageId of snapshot.accepted) {
    const shared = await port.readJson<M4SharedReceipt>(sharedReceiptInfo(identity, pageId));
    for (const item of shared?.findings ?? []) lines.push(`${item.code} [${pageId}] ${item.message}`);
    for (const device of ABOUT_DEVICES) {
      const review = await port.readJson<M4ReviewReceipt>(reviewReceiptInfo(identity, pageId, device));
      if (review?.failed) lines.push(`M4_REVIEW_FAILED [${pageId} ${device}] ${review.failed}`);
      for (const item of review?.findings ?? []) lines.push(`M4_REVIEW_${item.severity.toUpperCase()} [${pageId} ${device}] ${item.area}: ${item.message}`);
    }
  }
  return lines;
}

/**
 * `help65 failed: <message>` when the pipeline holds a failed help65. finalize70 still runs without it and lists it
 * among what is missing: no silent error (l2_d2_292, planner).
 */
export function m4HelpFailureLine(pipeline: Pick<M4PipelineState, 'steps'> | null): string | null {
  const help = pipeline?.steps.help65;
  return help?.status === 'failed' ? `help65 failed: ${help.diagnostic ?? '(no message)'}` : null;
}

export function formatM4FinalizeReport(receipt: M4FinalizeReceipt): string {
  const lines = [
    `${receipt.module}: ${receipt.pages.length} page(s) registered in ${receipt.configPath}${receipt.written ? ` (changed: ${receipt.changes.join(', ')})` : ' (already up to date, nothing written)'}.`,
  ];
  lines.push(`navigation: added ${receipt.navigationAdded.join(', ') || 'none'}; kept ${receipt.navigationKept}.`);
  if (receipt.notApproved.length) lines.push(`Left out (no approved desktop page): ${receipt.notApproved.join(', ')}.`);
  if (receipt.problems?.length) lines.push(`Problems: ${receipt.problems.join(', ')}.`);
  return lines.join('\n');
}

/** The command that runs this scope again. `--force` is left out: it would redo everything, not only what is missing. */
export function m4RunCommand(module: string, scope: M4RunScope = {}): string {
  return [
    `@@agentMaterializeL2 ${module}`,
    scope.pages?.length ? `--page ${scope.pages.join(',')}` : '',
    scope.device ? `--device ${scope.device}` : '',
    scope.genome ? `--genome ${scope.genome}` : '',
    scope.review ? '--review' : '',
  ].filter(Boolean).join(' ');
}
