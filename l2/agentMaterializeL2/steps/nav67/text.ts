/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/text.ts" enhancement="_blank"/>

// nav67, the part with a model (l2_d2_297 s2). The list is already decided. This file checks the
// tool answer, decides the one repair, and shapes navigation.json. No live model.
// The user-language text is written by this code, never taken from the model.

import { sha256Text } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';

import { blockHasUntranslatedMarker, readPageMessageConsts } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import { m4LocaleConst, m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';

export const NAV_SCHEMA_VERSION = '2026-12-07-nav-v1' as const;
/** Proposed ceiling (s2). A label is one to three words, plus an optional ` · <actor>` suffix. */
export const NAV_LABEL_MAX = 80;
/** Echoed by the translator and unused: the navigation file is written by this step. */
export const NAV_FILE_REFERENCE = 'l2/web/navigation.json';

export interface NavLangMap { [language: string]: string }
export interface NavItemText { label: NavLangMap; description?: NavLangMap }
export interface NavPageText { title: NavLangMap }

export interface NavFile {
  schemaVersion: typeof NAV_SCHEMA_VERSION;
  languages: string[];
  userLanguage: string;
  items: Record<string, NavItemText>;
  pages: Record<string, NavPageText>;
}

export interface NavModelInput {
  moduleTitle: string;
  userLanguage: string;
  missing: string[];
  items: Nav67List['items'];
  pages: Array<{ pageId: string; title: string; intent: string }>;
}

export interface NavCallUsage { cost: number; tokens: number }

export function nav67MissingLanguages(productLanguages: readonly string[], userLanguage: string): string[] {
  return productLanguages.filter(language => language !== userLanguage);
}

/** `repair` on the first refusal, `fail` on the second. There is no third call. */
export function nav67AfterGate(attempt: number, errors: readonly string[]): 'accept' | 'repair' | 'fail' {
  if (!errors.length) return 'accept';
  return attempt >= 2 ? 'fail' : 'repair';
}

/** A nav failure never stops the module: finalize70 still runs. The last line names the failure. */
export function nav67Failure(diagnostic: string): { report: string; step: { status: 'failed'; diagnostic: string } } {
  return { report: `nav67 failed: ${diagnostic}`, step: { status: 'failed', diagnostic } };
}

function propName(name: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/u.test(name) ? name : JSON.stringify(name);
}

/** The source catalogue, one key per label, description and page title. The translator adds the missing languages. */
export function nav67SourceBlock(input: NavModelInput): string {
  const key = m4LocaleKey(input.userLanguage);
  const suffix = m4LocaleConst(key);
  const name = `pageMessage_${suffix}`;
  const lines = [`const ${name} = {`];
  for (const item of input.items) {
    lines.push(`${propName(`${item.id}Label`)}: ${JSON.stringify(item.label)},`);
    if (item.description) lines.push(`${propName(`${item.id}Description`)}: ${JSON.stringify(item.description)},`);
  }
  for (const page of input.pages) lines.push(`${propName(`${page.pageId}Title`)}: ${JSON.stringify(page.title)},`);
  lines.push('};');
  return [
    '/// **collab_i18n_start**',
    lines.join('\n'),
    `type PageMessageType = typeof ${name};`,
    `const pageMessages: Record<string, PageMessageType> = { '${key}': ${name} };`,
    '/// **collab_i18n_end**',
  ].join('\n');
}

/** The human message of agentAddLanguage: the languages to add and the block to translate. */
export function nav67HumanPrompt(input: NavModelInput): string {
  return [
    `Add languages: ${input.missing.join(', ')}`,
    '',
    `##File Reference: ${NAV_FILE_REFERENCE}`,
    '',
    '## Actual i18n:',
    '```typescript',
    nav67SourceBlock(input),
    '```',
    '',
  ].join('\n');
}

export function nav67RepairHuman(input: NavModelInput, diagnostic: string, refused: unknown): string {
  return [nav67HumanPrompt(input), '', '# Gate', diagnostic, '', '# Refused i18n', JSON.stringify(refused ?? null, null, 2)].join('\n');
}

export async function nav67DataHash(input: NavModelInput, promptText: string): Promise<string> {
  const body = JSON.stringify({ input, promptText });
  return sha256Text(body);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export interface NavAnswer {
  items: Record<string, NavItemText>;
  pages: Record<string, NavPageText>;
}

function i18nText(payload: unknown): string | { error: string } {
  const root = asRecord(payload) ?? {};
  const result = root.type === 'flexible' ? asRecord(root.result) : null;
  if (!result || typeof result.i18n !== 'string' || !result.i18n.trim()) return { error: 'NAV_BLOCK: the answer has no i18n block.' };
  return result.i18n;
}

/**
 * The translated block, read back into the maps the gate already checks.
 * The user language is not taken from the model. A missing const or key is a hole the gate names.
 */
export function parseNavBlock(payload: unknown, list: Nav67List, missing: readonly string[]): NavAnswer | { error: string } {
  const i18n = i18nText(payload);
  if (typeof i18n !== 'string') return i18n;
  if (blockHasUntranslatedMarker(i18n)) return { error: 'NAV_UNTRANSLATED: the answer still carries collab_untranslated.' };
  const consts = readPageMessageConsts(i18n);
  const bySuffix = new Map(consts.map(row => [row.suffix, row.values]));
  const items: Record<string, NavItemText> = {};
  for (const item of list.items) {
    const label: NavLangMap = {};
    const description: NavLangMap = {};
    for (const language of missing) {
      const values = bySuffix.get(m4LocaleConst(m4LocaleKey(language)));
      if (!values) continue;
      if (typeof values[`${item.id}Label`] === 'string') label[language] = values[`${item.id}Label`].trim();
      if (item.description && typeof values[`${item.id}Description`] === 'string') description[language] = values[`${item.id}Description`].trim();
    }
    const stored: NavItemText = { label };
    if (item.description) stored.description = description;
    items[item.id] = stored;
  }
  const pages: Record<string, NavPageText> = {};
  for (const page of list.pages) {
    const title: NavLangMap = {};
    for (const language of missing) {
      const values = bySuffix.get(m4LocaleConst(m4LocaleKey(language)));
      if (values && typeof values[`${page.pageId}Title`] === 'string') title[language] = values[`${page.pageId}Title`].trim();
    }
    pages[page.pageId] = { title };
  }
  return { items, pages };
}

export function nav67Usage(payload: unknown, interaction?: { cost?: unknown; trace?: unknown } | null): NavCallUsage {
  const root = asRecord(payload) ?? {};
  const usage = asRecord(root.usage) ?? {};
  const lines = (Array.isArray(interaction?.trace) ? interaction!.trace as unknown[] : []).map(line => (typeof line === 'string' ? /inputTokens:(\d+)\s+outputTokens:(\d+)/u.exec(line) : null)).filter((match): match is RegExpExecArray => match !== null);
  const cost = typeof interaction?.cost === 'number' ? interaction.cost : typeof root.cost === 'number' ? root.cost : typeof usage.cost === 'number' ? usage.cost : 0;
  const tokens = lines.length ? lines.reduce((sum, match) => sum + Number(match[1]) + Number(match[2]), 0)
    : typeof usage.total_tokens === 'number' ? usage.total_tokens
      : (typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : 0) + (typeof usage.completion_tokens === 'number' ? usage.completion_tokens : 0);
  return { cost, tokens };
}

/**
 * Gate. Every id and every missing language is present and non-empty. A label stays under the ceiling.
 * An item without a description in the list must not gain one.
 */
export function gateNav(list: Nav67List, missing: readonly string[], answer: NavAnswer): string[] {
  const errors: string[] = [];
  const expectedItems = new Map(list.items.map(item => [item.id, item]));
  for (const [id, item] of Object.entries(answer.items)) {
    const source = expectedItems.get(id);
    if (!source) {
      errors.push(`NAV_ITEM: ${id} is not in the list.`);
      continue;
    }
    if (Boolean(source.description) !== Boolean(item.description)) {
      errors.push(source.description ? `NAV_DESCRIPTION: ${id} is missing a description.` : `NAV_DESCRIPTION: ${id} has no description in the source.`);
    }
    const maps = [item.label, ...(item.description ? [item.description] : [])];
    for (const language of Object.keys(item.label).concat(Object.keys(item.description ?? {}))) {
      if (!missing.includes(language)) errors.push(`NAV_LANG_EXTRA: ${id} has ${language}, which is not a missing language.`);
    }
    for (const language of missing) {
      for (const map of maps) {
        if (!map[language]) errors.push(`NAV_LANG: ${id} is missing ${language}.`);
      }
      const label = item.label[language] ?? '';
      if (label.length > NAV_LABEL_MAX) errors.push(`NAV_LABEL_LIMIT: ${id} (${language}) is over ${NAV_LABEL_MAX} characters.`);
    }
  }
  for (const item of list.items) {
    if (!answer.items[item.id]) errors.push(`NAV_ITEM: ${item.id} is missing.`);
  }
  const expectedPages = new Set(list.pages.map(page => page.pageId));
  for (const [pageId, page] of Object.entries(answer.pages)) {
    if (!expectedPages.has(pageId)) {
      errors.push(`NAV_PAGE: ${pageId} is not in the list.`);
      continue;
    }
    for (const language of Object.keys(page.title)) {
      if (!missing.includes(language)) errors.push(`NAV_LANG_EXTRA: ${pageId} has ${language}, which is not a missing language.`);
    }
    for (const language of missing) {
      if (!page.title[language]) errors.push(`NAV_LANG: ${pageId} is missing ${language}.`);
    }
  }
  for (const page of list.pages) {
    if (!answer.pages[page.pageId]) errors.push(`NAV_PAGE: ${page.pageId} is missing.`);
  }
  return errors;
}

/** navigation.json. The user-language value is the source text, written here. */
export function navFileFromAnswer(
  productLanguages: readonly string[],
  userLanguage: string,
  list: Nav67List,
  answer: NavAnswer,
): NavFile {
  const items: NavFile['items'] = {};
  for (const item of list.items) {
    const row = answer.items[item.id];
    const label = { ...(row?.label ?? {}), [userLanguage]: item.label };
    const stored: NavItemText = { label };
    if (item.description) stored.description = { ...(row?.description ?? {}), [userLanguage]: item.description };
    items[item.id] = stored;
  }
  const pages: NavFile['pages'] = {};
  for (const page of list.pages) {
    pages[page.pageId] = { title: { ...(answer.pages[page.pageId]?.title ?? {}), [userLanguage]: page.title } };
  }
  return { schemaVersion: NAV_SCHEMA_VERSION, languages: [...productLanguages], userLanguage, items, pages };
}

/**
 * navigation.json for one added language. With no file yet, the result is `navFileFromAnswer`
 * (origin from the list, new language from the answer). With a file, languages already stored stay.
 */
export function navFileWithLanguage(
  existing: NavFile | null,
  productLanguages: readonly string[],
  userLanguage: string,
  list: Nav67List,
  answer: NavAnswer,
): NavFile {
  const born = navFileFromAnswer(productLanguages, userLanguage, list, answer);
  if (!existing) return born;
  const items: NavFile['items'] = {};
  for (const item of list.items) {
    const row = born.items[item.id];
    const prior = existing.items[item.id];
    const stored: NavItemText = { label: { ...(prior?.label ?? {}), ...row.label } };
    if (row.description) stored.description = { ...(prior?.description ?? {}), ...row.description };
    items[item.id] = stored;
  }
  const pages: NavFile['pages'] = {};
  for (const page of list.pages) {
    pages[page.pageId] = { title: { ...(existing.pages[page.pageId]?.title ?? {}), ...born.pages[page.pageId].title } };
  }
  return { ...born, items, pages };
}

export function nav67AttemptRecord(
  identity: { project: number; module: string },
  attempt: number,
  payload: unknown,
  errors: readonly string[],
  receivedAt: string,
): { folder: string; shortName: string; value: Record<string, unknown> } {
  return {
    folder: `${identity.module}/pipeline/agentMaterializeL2/nav67/responses`,
    shortName: `attempt-${attempt}`,
    value: { schemaVersion: NAV_SCHEMA_VERSION, project: identity.project, module: identity.module, attempt, receivedAt, gate: errors.length ? 'refused' : 'accepted', errors: [...errors], raw: payload ?? null },
  };
}
