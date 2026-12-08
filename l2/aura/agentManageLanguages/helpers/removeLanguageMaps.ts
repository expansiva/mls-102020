/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.ts" enhancement="_blank"/>

// l2_d2_305 s4. Remove a language from navigation.json and help.json without a model.
// The source language stays. runM4Finalize runs after both maps are written.

import { m4OwnedFile, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import type { HelpFile, HelpStepText } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import {
  helpInfo, m4ModuleLanguages, moduleDefsInfo, runM4Finalize, type M4FinalizePort,
} from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { navigationInfo } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import type { NavFile, NavItemText, NavLangMap } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { L5_NOT_RECOMPOSED } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';

export function refuseSourceLanguage(userLanguage: string, requested: readonly string[]): string | null {
  if (!userLanguage) return 'recusado: o módulo não tem língua de origem';
  const hit = requested.find(code => code === userLanguage);
  if (!hit) return null;
  return `recusado: ${hit} é a língua de origem e não é removida`;
}

function dropLanguage(map: NavLangMap | undefined, languages: ReadonlySet<string>): NavLangMap | undefined {
  if (!map) return map;
  const next: NavLangMap = {};
  for (const [code, text] of Object.entries(map)) {
    if (!languages.has(code)) next[code] = text;
  }
  return next;
}

/** The file without the requested languages. The source language is never dropped. */
export function navWithoutLanguage(file: NavFile, requested: readonly string[]): NavFile {
  const drop = new Set(requested.filter(code => code !== file.userLanguage));
  const items: NavFile['items'] = {};
  for (const [id, item] of Object.entries(file.items)) {
    const stored: NavItemText = { label: dropLanguage(item.label, drop) ?? {} };
    const description = dropLanguage(item.description, drop);
    if (description && Object.keys(description).length > 0) stored.description = description;
    items[id] = stored;
  }
  const pages: NavFile['pages'] = {};
  for (const [pageId, page] of Object.entries(file.pages)) {
    pages[pageId] = { title: dropLanguage(page.title, drop) ?? {} };
  }
  return {
    ...file,
    languages: file.languages.filter(code => !drop.has(code)),
    items,
    pages,
  };
}

/** help.json without the requested languages. The source language is never dropped. */
export function helpWithoutLanguage(file: HelpFile, userLanguage: string, requested: readonly string[]): HelpFile {
  const drop = new Set(requested.filter(code => code !== userLanguage));
  const pages: HelpFile['pages'] = {};
  for (const [pageId, steps] of Object.entries(file.pages)) {
    pages[pageId] = steps.map((step): HelpStepText => ({
      stepId: step.stepId,
      title: dropLanguage(step.title, drop) ?? {},
      text: dropLanguage(step.text, drop) ?? {},
    }));
  }
  return { schemaVersion: file.schemaVersion, pages };
}

async function readJsonStrict<T>(port: M4FinalizePort, info: Ns5FileInfo, label: string): Promise<T> {
  const text = await port.read(info);
  if (!text.trim()) throw new Error(`[agentRemoveLanguage] ${label} is empty`);
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[agentRemoveLanguage] ${label} is not valid JSON: ${message}`);
  }
}

/**
 * Strip the languages from both maps, then recompose l5.
 * Refuses the source language before any write. Without the Materialize receipt, l5 stays as it is.
 */
export async function removeMenuHelpThenFinalize(
  identity: M4RunIdentity,
  requested: readonly string[],
  port: M4FinalizePort = studioPagePort,
): Promise<{ ran: boolean; wrote: boolean; report?: string }> {
  const defs = moduleDefsInfo(identity);
  if (!port.exists(defs)) throw new Error(`[agentRemoveLanguage] ${identity.module} has no module.defs`);
  const { userLanguage } = m4ModuleLanguages(await port.read(defs));
  const refusal = refuseSourceLanguage(userLanguage, requested);
  if (refusal) throw new Error(refusal);

  let wrote = false;
  const navInfo = navigationInfo(identity);
  if (port.exists(navInfo)) {
    const file = await readJsonStrict<NavFile>(port, navInfo, 'navigation.json');
    await port.writeJson(navInfo, navWithoutLanguage(file, requested));
    wrote = true;
  }
  const helpPath = helpInfo(identity);
  if (port.exists(helpPath)) {
    const file = await readJsonStrict<HelpFile>(port, helpPath, 'help.json');
    await port.writeJson(helpPath, helpWithoutLanguage(file, userLanguage, requested));
    wrote = true;
  }
  if (!port.exists(m4OwnedFile(identity, 'input'))) return { ran: false, wrote, report: L5_NOT_RECOMPOSED };
  await runM4Finalize(identity, port);
  return { ran: true, wrote };
}
