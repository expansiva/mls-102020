/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.ts" enhancement="_blank"/>

// Menu and help items of agentAddLanguage (l2_d2_305 s2). Pure: what enters the queue,
// the block the model sees, and the one repair. The agent does the reading and the writing.

import { helpFileWithLanguage, helpSourceBlock, gateHelpTranslate, helpTranslateSteps, parseHelpBlock, type HelpTranslateStep } from '/_102020_/l2/agentMaterializeL2/helpers/helpTranslate.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { help65AfterGate } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import {
  gateNav, nav67AfterGate, nav67HumanPrompt, nav67RepairHuman, navFileWithLanguage,
  parseNavBlock, type NavFile, type NavModelInput,
} from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';

export const MENU_FILE_REFERENCE = 'l2/web/navigation.json';
export const HELP_FILE_REFERENCE = 'l2/web/help.json';

export interface MenuQueueItem {
  kind: 'menu';
  languages: string[];
  project: number;
  module: string;
}

export interface HelpQueueItem {
  kind: 'help';
  languages: string[];
  project: number;
  module: string;
}

export interface MenuHelpRepair {
  kind: 'menu' | 'help';
  repair: true;
  project: number;
  module: string;
  languages: string[];
  attempt: 2;
  diagnostic: string;
  refused: unknown;
}

export type MenuHelpDecision =
  | { action: 'write'; file: NavFile | HelpFile }
  | { action: 'repair'; call: MenuHelpRepair }
  | { action: 'fail'; diagnostic: string };

/** Languages of `requested` that the menu file does not yet have for every id in the list. No file: all of them. */
export function missingMenuLanguages(file: NavFile | null, list: Nav67List, requested: readonly string[]): string[] {
  if (!file) return [...requested];
  return requested.filter(language => {
    for (const item of list.items) {
      const stored = file.items[item.id];
      if (!stored?.label?.[language]?.trim()) return true;
      if (item.description && !stored.description?.[language]?.trim()) return true;
    }
    for (const page of list.pages) {
      if (!file.pages[page.pageId]?.title?.[language]?.trim()) return true;
    }
    return false;
  });
}

/** Languages of `requested` that some help step does not yet have as title and text. */
export function missingHelpLanguages(file: HelpFile, requested: readonly string[]): string[] {
  const steps = Object.values(file.pages).flat();
  return requested.filter(language => steps.some(step => !step.title[language]?.trim() || !step.text[language]?.trim()));
}

/**
 * The menu item, or null. No Materialize receipt: null (the pages still translate).
 * An empty list, or a file that already has every requested language: null.
 */
export function menuQueueItem(input: {
  project: number;
  module: string;
  requested: readonly string[];
  hasMaterializeReceipt: boolean;
  list: Nav67List | null;
  navigation: NavFile | null;
}): MenuQueueItem | null {
  if (!input.hasMaterializeReceipt || !input.list) return null;
  if (input.list.items.length === 0 && input.list.pages.length === 0) return null;
  const languages = missingMenuLanguages(input.navigation, input.list, input.requested);
  if (languages.length === 0) return null;
  return { kind: 'menu', languages, project: input.project, module: input.module };
}

/** The help item, or null. No help.json, or no step, or every requested language already present: null. */
export function helpQueueItem(input: {
  project: number;
  module: string;
  requested: readonly string[];
  help: HelpFile | null;
}): HelpQueueItem | null {
  if (!input.help) return null;
  if (helpTranslateSteps(input.help, '').length === 0) return null;
  const languages = missingHelpLanguages(input.help, input.requested);
  if (languages.length === 0) return null;
  return { kind: 'help', languages, project: input.project, module: input.module };
}

export function menuModelInput(userLanguage: string, list: Nav67List, missing: readonly string[]): NavModelInput {
  return {
    moduleTitle: '',
    userLanguage,
    missing: [...missing],
    items: list.items,
    pages: list.pages.map(page => ({ pageId: page.pageId, title: page.title, intent: '' })),
  };
}

export function menuHumanPrompt(userLanguage: string, list: Nav67List, missing: readonly string[]): string {
  return nav67HumanPrompt(menuModelInput(userLanguage, list, missing));
}

export function helpHumanPrompt(userLanguage: string, steps: readonly HelpTranslateStep[], missing: readonly string[]): string {
  return [
    `Add languages: ${missing.join(', ')}`,
    '',
    `##File Reference: ${HELP_FILE_REFERENCE}`,
    '',
    '## Actual i18n:',
    '```typescript',
    helpSourceBlock(userLanguage, steps),
    '```',
    '',
  ].join('\n');
}

export function helpRepairPrompt(userLanguage: string, steps: readonly HelpTranslateStep[], missing: readonly string[], diagnostic: string, refused: unknown): string {
  return [helpHumanPrompt(userLanguage, steps, missing), '', '# Gate', diagnostic, '', '# Refused i18n', JSON.stringify(refused ?? null, null, 2)].join('\n');
}

export function menuRepairPrompt(userLanguage: string, list: Nav67List, missing: readonly string[], diagnostic: string, refused: unknown): string {
  return nav67RepairHuman(menuModelInput(userLanguage, list, missing), diagnostic, refused);
}

function withRequested(productLanguages: readonly string[], missing: readonly string[]): string[] {
  const languages = [...productLanguages];
  for (const language of missing) if (!languages.includes(language)) languages.push(language);
  return languages;
}

export function applyMenuAnswer(input: {
  attempt: number;
  payload: unknown;
  project: number;
  module: string;
  list: Nav67List;
  missing: readonly string[];
  existing: NavFile | null;
  productLanguages: readonly string[];
  userLanguage: string;
}): MenuHelpDecision {
  const parsed = parseNavBlock(input.payload, input.list, input.missing);
  const errors = 'error' in parsed ? [parsed.error] : gateNav(input.list, input.missing, parsed);
  const decision = nav67AfterGate(input.attempt, errors);
  if (decision === 'repair') {
    return {
      action: 'repair',
      call: {
        kind: 'menu', repair: true, project: input.project, module: input.module,
        languages: [...input.missing], attempt: 2, diagnostic: errors.join(' '), refused: input.payload ?? null,
      },
    };
  }
  if (decision === 'fail') return { action: 'fail', diagnostic: errors.join(' ') };
  if ('error' in parsed) return { action: 'fail', diagnostic: parsed.error };
  return {
    action: 'write',
    file: navFileWithLanguage(input.existing, withRequested(input.productLanguages, input.missing), input.userLanguage, input.list, parsed),
  };
}

export function applyHelpAnswer(input: {
  attempt: number;
  payload: unknown;
  project: number;
  module: string;
  steps: readonly HelpTranslateStep[];
  missing: readonly string[];
  existing: HelpFile;
  userLanguage: string;
}): MenuHelpDecision {
  const parsed = parseHelpBlock(input.payload, input.steps, input.missing);
  const errors = 'error' in parsed ? [parsed.error] : gateHelpTranslate(input.steps, input.missing, parsed);
  const decision = help65AfterGate(input.attempt, errors);
  if (decision === 'repair') {
    return {
      action: 'repair',
      call: {
        kind: 'help', repair: true, project: input.project, module: input.module,
        languages: [...input.missing], attempt: 2, diagnostic: errors.join(' '), refused: input.payload ?? null,
      },
    };
  }
  if (decision === 'fail') return { action: 'fail', diagnostic: errors.join(' ') };
  if ('error' in parsed) return { action: 'fail', diagnostic: parsed.error };
  return { action: 'write', file: helpFileWithLanguage(input.existing, input.userLanguage, parsed) };
}

export function isMenuHelpRepair(value: unknown): value is MenuHelpRepair {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<MenuHelpRepair>;
  return row.repair === true && (row.kind === 'menu' || row.kind === 'help')
    && typeof row.project === 'number' && typeof row.module === 'string' && Array.isArray(row.languages);
}
