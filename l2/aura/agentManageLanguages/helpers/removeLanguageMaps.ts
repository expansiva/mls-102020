/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.ts" enhancement="_blank"/>

// l2_d2_305 s4. Remove a language from navigation.json and help.json without a model.
// The source language stays. runM4Finalize runs after both maps are written.

import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import type { HelpFile, HelpStepText } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import {
  helpInfo, m4Materialized, m4ModuleLanguages, moduleDefsInfo, type M4FinalizePort,
} from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { navigationInfo } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import type { NavFile, NavItemText, NavLangMap } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { addAgentStep, agentResult } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { finalizeForLanguage, L5_NOT_RECOMPOSED } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';

export function refuseSourceLanguage(userLanguage: string, requested: readonly string[]): string | null {
  if (!userLanguage) return 'refused: the module has no source language';
  const hit = requested.find(code => code === userLanguage);
  if (!hit) return null;
  return `refused: ${hit} is the source language and is not removed`;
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
 * Refuses the source language before any write. A module that is not materialized (no screen `.ts`) keeps its l5.
 */
export async function removeMenuHelpThenFinalize(
  identity: M4RunIdentity,
  requested: readonly string[],
  port: M4FinalizePort = studioPagePort,
): Promise<{ ran: boolean; wrote: boolean; navigation: boolean; help: boolean; report?: string }> {
  const defs = moduleDefsInfo(identity);
  if (!port.exists(defs)) throw new Error(`[agentRemoveLanguage] ${identity.module} has no module.defs`);
  const { userLanguage } = m4ModuleLanguages(await port.read(defs));
  const refusal = refuseSourceLanguage(userLanguage, requested);
  if (refusal) throw new Error(refusal);

  let navigation = false;
  let help = false;
  const navInfo = navigationInfo(identity);
  if (port.exists(navInfo)) {
    const file = await readJsonStrict<NavFile>(port, navInfo, 'navigation.json');
    await port.writeJson(navInfo, navWithoutLanguage(file, requested));
    navigation = true;
  }
  const helpPath = helpInfo(identity);
  if (port.exists(helpPath)) {
    const file = await readJsonStrict<HelpFile>(port, helpPath, 'help.json');
    await port.writeJson(helpPath, helpWithoutLanguage(file, userLanguage, requested));
    help = true;
  }
  const wrote = navigation || help;
  if (!m4Materialized(identity, port)) return { ran: false, wrote, navigation, help, report: L5_NOT_RECOMPOSED };
  const report = await finalizeForLanguage(identity, port);
  return { ran: true, wrote, navigation, help, ...(report ? { report } : {}) };
}

/** What the status intent says: which maps lost the languages, and whether l5 was recomposed. */
export function removeStatusText(
  codes: readonly string[],
  navigation: boolean,
  help: boolean,
  recomposed: boolean,
): string {
  const files: string[] = [];
  if (navigation) files.push('navigation.json');
  if (help) files.push('help.json');
  const where = files.join(' and ');
  const from = where ? ` from ${where}` : '';
  const l5 = recomposed ? 'l5 recomposed' : L5_NOT_RECOMPOSED;
  return `${codes.join(', ')} removed${from}. ${l5}`;
}

/** One status intent, no model. Same shape as p2StatusMessage, kept here so the remove does not import the planner. */
export function removeStatusIntent(
  agentName: string,
  threadId: string,
  userMessage: string,
  message: string,
): mls.msg.AgentIntentAddMessageAI {
  return {
    type: 'add-message-ai',
    skipRootLLM: true,
    request: {
      action: 'addMessageAI',
      agentName,
      inputAI: [
        { type: 'system', content: `<!-- modelType: general -->\n${message}` },
        { type: 'human', content: message },
      ],
      taskTitle: 'Remove language',
      threadId,
      userMessage,
      longTermMemory: { statusOnly: 'true' },
    },
  };
}

function statusHumanText(status: mls.msg.AgentIntentAddMessageAI): string {
  const human = status.request.inputAI.find(item => item.type === 'human');
  if (!human || typeof human.content !== 'string' || human.content.length === 0) {
    throw new Error('remove status intent has no human text');
  }
  return human.content;
}

/**
 * Maps written and no screen: the status message and a completed result step, so the task can finish.
 * Screens present: the screen intent, unchanged. Nothing written and no screen: the same error as before.
 */
export function removeOpeningIntents(
  paths: readonly unknown[],
  mapsWritten: boolean,
  status: mls.msg.AgentIntentAddMessageAI,
  screens: mls.msg.AgentIntent,
  context: mls.msg.ExecutionContext,
): mls.msg.AgentIntent[] {
  if (paths.length === 0) {
    if (!mapsWritten) throw new Error('No find files to remove language');
    const text = statusHumanText(status);
    return [status, addAgentStep(context, 1, agentResult('Status', text, 'status'), true)];
  }
  return [screens];
}
