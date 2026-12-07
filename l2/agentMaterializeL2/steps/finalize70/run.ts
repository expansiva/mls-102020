/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/run.ts" enhancement="_blank"/>

// finalize70: register the approved pages of the module in mls-<client>/l5/config.json (TASK-102020-materialize-l2-finalize70).
// Reads the run (input.json + pages50 receipts), the planning (menu.json), the page defs and the L4 module, composes the
// frontend part of the module entry (compose.ts) and writes the file only when something changed, keeping its line ends.
// Runs in the Studio, like every step; the publish composer (nodejsSaveConfigJson.ts) leaves these modules alone.

import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { m4OwnedFile, type M4PipelineState, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { readM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { pageSourceInfo, studioPagePort, type M4PagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { extractExportedObject } from '/_102020_/l2/helpers/assistantCatalog/asSource.js';
import { composeM4ModuleEntry, M4_EXTERNAL_SYSTEMS_NAV_ID, m4PageNeedsRecord, type M4FinalizePage } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { themesFromSource } from '/_102020_/l2/aura/helpers/dsMatch/buildDesignSystemTs.js';
import { designSystemNames } from '/_102020_/l2/aura/plugins/helpers/dsConfigList.js';

export const M4_FINALIZE_VERSION = '2026-10-16-materialize-l2-finalize-v1' as const;

export type M4FinalizePort = Pick<M4PagePort, 'read' | 'exists' | 'readJson' | 'writeText' | 'writeJson'>;

export interface M4FinalizeReceipt {
  schemaVersion: typeof M4_FINALIZE_VERSION;
  project: number;
  module: string;
  configPath: string;
  pages: string[];
  /** Accepted pages left out because pages50 has no approved desktop page for them. */
  notApproved: string[];
  /** notApproved pages kept because they are already in the current module entry. */
  kept: string[];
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

export interface M4ConfigFile {
  projects?: Record<string, { modules?: Array<Record<string, unknown>> }>;
}

/** Sources of one module entry, the compose result, and the config in memory. Nothing is written. */
export interface M4FinalizeLoaded {
  pages: M4FinalizePage[];
  notApproved: string[];
  kept: string[];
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
}

/**
 * Assemble the sources and call composeM4ModuleEntry. The caller writes l5/config.json.
 * nav67 reads the same entry (l2_d2_297 s1).
 */
export async function loadM4Finalize(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort): Promise<M4FinalizeLoaded> {
  const snapshot = await readM4Snapshot(identity, port);
  const pages: M4FinalizePage[] = [];
  const notApproved: string[] = [];
  // The whole module, whatever the scope of this run: a --page run must not drop the pages it did not touch.
  for (const pageId of snapshot.accepted) {
    if (!await desktopApproved(identity, pageId, port)) { notApproved.push(pageId); continue; }
    const page11 = parseL2Page11(await port.read(m4DefsInfo(identity, 'desktop', pageId))).definition;
    const shared = parseL2Shared(await port.read(m4DefsInfo(identity, 'shared', pageId))).definition;
    pages.push({ pageId, intent: page11.intent, sharedActors: shared.access.actors, needsRecord: m4PageNeedsRecord(shared.entry.params) });
  }
  const menu = port.exists(menuInfo(identity)) ? await port.readJson<unknown>(menuInfo(identity)) : null;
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
  const kept = notApproved.filter(pageId => registered.has(pageId));
  const composed = composeM4ModuleEntry({ ...identity, pages, keepPageIds: kept, menu, ...languages, designSystems, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}) }, current);
  return { pages, notApproved, kept, menu, languages, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}), designSystems, info, raw, eol, config, modules, index, ...composed };
}

export async function runM4Finalize(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort): Promise<{ receipt: M4FinalizeReceipt; path: string }> {
  const loaded = await loadM4Finalize(identity, port);
  const { info, eol, config, modules, index, entry, changes, navigationAdded, navigationKept, problems, pages, notApproved, kept, menu, languages, externalSystemIds, actorTitles } = loaded;
  const help = loaded.help;
  const navigationText = loaded.navigationText;
  if (index >= 0) modules[index] = entry;
  else modules.push(entry);

  const written = changes.length > 0 && pages.length > 0;
  if (written) await port.writeText(info, `${JSON.stringify(config, null, 2)}\n`.replace(/\n/gu, eol));
  const receipt: M4FinalizeReceipt = {
    schemaVersion: M4_FINALIZE_VERSION, ...identity, configPath: displayPath(info),
    pages: pages.map(page => page.pageId), notApproved, kept, navigationAdded, navigationKept, changes: written ? changes : [], written, problems,
  };
  const path = m4OwnedFile(identity, 'finalize70');
  await port.writeJson(path, { ...receipt, sourcesHash: await sha256Text(JSON.stringify({ pages, menu, languages, externalSystemIds, actorTitles, ...(help !== undefined ? { help } : {}), ...(navigationText !== undefined ? { navigationText } : {}) })) });
  return { receipt, path: displayPath(path) };
}

/**
 * `help65 failed: <message>` when the pipeline holds a failed help65. finalize70 still runs without it (the text is
 * accessory), so this line keeps the failure in the last line of the task: no silent error (l2_d2_292, planner).
 */
export function m4HelpFailureLine(pipeline: Pick<M4PipelineState, 'steps'> | null): string | null {
  const help = pipeline?.steps.help65;
  return help?.status === 'failed' ? `help65 failed: ${help.diagnostic ?? '(no message)'}` : null;
}

export function formatM4FinalizeReport(receipt: M4FinalizeReceipt, helpFailure: string | null = null): string {
  const lines = [
    `${receipt.module}: ${receipt.pages.length} page(s) registered in ${receipt.configPath}${receipt.written ? ` (changed: ${receipt.changes.join(', ')})` : ' (already up to date, nothing written)'}.`,
  ];
  lines.push(`navigation: added ${receipt.navigationAdded.join(', ') || 'none'}; kept ${receipt.navigationKept}.`);
  if (receipt.notApproved.length) lines.push(`Left out (no approved desktop page): ${receipt.notApproved.join(', ')}.`);
  if (receipt.problems?.length) lines.push(`Problems: ${receipt.problems.join(', ')}.`);
  if (helpFailure) lines.push(helpFailure);
  return lines.join('\n');
}
