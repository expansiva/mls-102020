/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/text.ts" enhancement="_blank"/>

// nav67, the part with a model (l2_d2_297 s2). The list is already decided. This file checks the
// tool answer, decides the one repair, and shapes navigation.json. No live model.
// The user-language text is written by this code, never taken from the model.

import { createHash } from 'node:crypto';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';

export const NAV_SCHEMA_VERSION = '2026-12-07-nav-v1' as const;
export const NAV_TOOL = 'submitNavText' as const;
/** Proposed ceiling (s2). A label is one to three words, plus an optional ` · <actor>` suffix. */
export const NAV_LABEL_MAX = 80;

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

export function nav67HumanPrompt(input: NavModelInput): string {
  const lines = [
    `# Module`,
    `${input.moduleTitle || '(no title)'}`,
    `User language (already written, do not return it): ${input.userLanguage || '(none)'}`,
    `Missing languages: ${input.missing.join(', ') || '(none)'}`,
    '',
    '# Navigation',
  ];
  for (const item of input.items) {
    lines.push(`- ${item.id}: ${item.label}${item.description ? ` — ${item.description}` : ''}`);
  }
  lines.push('', '# Pages');
  for (const page of input.pages) {
    lines.push(`- ${page.pageId}: ${page.title}`, `  Intent: ${page.intent || '(none)'}`);
  }
  return lines.join('\n');
}

export function nav67RepairHuman(input: NavModelInput, diagnostic: string, refused: unknown): string {
  return [nav67HumanPrompt(input), '', '# Gate', diagnostic, '', '# Refused submitNavText', JSON.stringify(refused ?? null, null, 2)].join('\n');
}

export async function nav67DataHash(input: NavModelInput, promptText: string): Promise<string> {
  const body = JSON.stringify({ input, promptText });
  return createHash('sha256').update(body).digest('hex');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function langMap(value: unknown): Record<string, string> | null {
  const row = asRecord(value);
  if (!row) return null;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(row)) {
    if (typeof item !== 'string') return null;
    out[key] = item.trim();
  }
  return out;
}

export interface NavAnswer {
  items: Record<string, NavItemText>;
  pages: Record<string, NavPageText>;
}

/** The tool arguments, or a parse error that goes to the same one repair as a gate miss. */
export function parseNavTool(payload: unknown): NavAnswer | { error: string } {
  const root = asRecord(payload) ?? {};
  const result = root.type === 'flexible' ? asRecord(root.result) : null;
  if (result && result.toolName !== NAV_TOOL) return { error: `NAV_TOOL: expected ${NAV_TOOL}.` };
  let args: unknown = result ? result.arguments : root.arguments ?? root.payload ?? root;
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch { return { error: 'NAV_TOOL_JSON: the tool arguments are not JSON.' }; }
  }
  const value = asRecord(args);
  const items = asRecord(value?.items);
  const pages = asRecord(value?.pages);
  if (!items || !pages) return { error: 'NAV_TOOL: items and pages must be objects.' };
  const parsedItems: Record<string, NavItemText> = {};
  for (const [id, raw] of Object.entries(items)) {
    const row = asRecord(raw);
    const label = langMap(row?.label);
    if (!label) return { error: `NAV_TOOL: item ${id} needs a label.` };
    const item: NavItemText = { label };
    if (row && 'description' in row) {
      const description = langMap(row.description);
      if (!description) return { error: `NAV_TOOL: item ${id} has a description that is not text.` };
      item.description = description;
    }
    parsedItems[id] = item;
  }
  const parsedPages: Record<string, NavPageText> = {};
  for (const [pageId, raw] of Object.entries(pages)) {
    const row = asRecord(raw);
    const title = langMap(row?.title);
    if (!title) return { error: `NAV_TOOL: page ${pageId} needs a title.` };
    parsedPages[pageId] = { title };
  }
  return { items: parsedItems, pages: parsedPages };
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

/** The `submitNavText` schema. Each id and each missing language is required. No open property. An item without a description has no description key. */
export function navToolSchema(missing: readonly string[], list: Nav67List) {
  const keys = [...new Set(missing)];
  const perLanguage = (description: string) => ({
    type: 'object',
    additionalProperties: false,
    required: keys,
    properties: Object.fromEntries(keys.map(key => [key, { type: 'string' }])),
    description,
  });
  const itemSchema = (hasDescription: boolean) => ({
    type: 'object',
    additionalProperties: false,
    required: hasDescription ? ['label', 'description'] : ['label'],
    properties: {
      label: perLanguage('The label in each missing language. One to three words. Keep a trailing ` · <actor>`.'),
      ...(hasDescription ? { description: perLanguage('The description in each missing language. As short as the source.') } : {}),
    },
  });
  const pageSchema = () => ({
    type: 'object',
    additionalProperties: false,
    required: ['title'],
    properties: { title: perLanguage('The page title in each missing language.') },
  });
  const itemIds = list.items.map(item => item.id);
  const pageIds = list.pages.map(page => page.pageId);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['items', 'pages'],
    properties: {
      items: {
        type: 'object',
        additionalProperties: false,
        required: itemIds,
        properties: Object.fromEntries(list.items.map(item => [item.id, itemSchema(Boolean(item.description))])),
      },
      pages: {
        type: 'object',
        additionalProperties: false,
        required: pageIds,
        properties: Object.fromEntries(list.pages.map(page => [page.pageId, pageSchema()])),
      },
    },
  } as const;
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
