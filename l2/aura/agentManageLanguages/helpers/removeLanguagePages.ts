/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/removeLanguagePages.ts" enhancement="_blank"/>

// l2_d2_307 s1. Drop one language from a page catalogue by code. The source language never leaves.

import { m4LocaleConst, m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import {
  cataloguePrefixes, extractI18nBlock, hasLocaleInBlock, missingTypeDeclarations,
} from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageCore.js';
import { refuseSourceLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.js';

/**
 * The file with `locale` gone from the i18n block: its const and its `pageMessages` entry.
 * A page that does not name the language is returned unchanged. The source language throws
 * before any edit. A block that names the language but cannot be cut throws.
 */
export function sourceWithoutLanguage(source: string, locale: string, userLanguage: string): string {
  const refusal = refuseSourceLanguage(userLanguage, [locale]);
  if (refusal) throw new Error(refusal);
  const block = extractI18nBlock(source);
  if (!block || !hasLocaleInBlock(block, locale)) return source;

  const key = m4LocaleKey(locale);
  const suffix = m4LocaleConst(key);
  let next = block;
  for (const prefix of cataloguePrefixes(next)) {
    const name = `${prefix}_${suffix}`;
    next = stripMapEntry(next, key, name);
    next = stripConst(next, name);
  }
  if (hasLocaleInBlock(next, locale)) {
    throw new Error(`the i18n block still names \`${key}\``);
  }
  const missing = missingTypeDeclarations(next);
  if (missing.length > 0) {
    throw new Error(`the i18n block uses \`${missing[0].name}\` without declaring it`);
  }
  const start = source.indexOf(block);
  if (start < 0) throw new Error('the i18n block is unreadable');
  return source.slice(0, start) + next + source.slice(start + block.length);
}

function stripMapEntry(block: string, key: string, constName: string): string {
  const keyRe = escapeRegExp(key);
  const nameRe = escapeRegExp(constName);
  const quoted = `(['"])${keyRe}\\1\\s*:\\s*${nameRe}\\b`;
  const withCommaBefore = new RegExp(`,\\s*${quoted}`, 'gu');
  const withCommaAfter = new RegExp(`${quoted}\\s*,\\s*`, 'gu');
  return block.replace(withCommaBefore, '').replace(withCommaAfter, '');
}

function stripConst(block: string, name: string): string {
  const match = new RegExp(`const\\s+${escapeRegExp(name)}(?:\\s*:\\s*[A-Za-z0-9_]+)?\\s*=\\s*\\{`, 'u').exec(block);
  if (!match) return block;
  const open = match.index + match[0].length - 1;
  const close = endOfObjectLiteral(block, open);
  if (close < 0) throw new Error('the i18n block is unreadable');
  let end = close + 1;
  if (block[end] === ';') end += 1;
  if (block[end] === '\r') end += 1;
  if (block[end] === '\n') end += 1;
  return block.slice(0, match.index) + block.slice(end);
}

function endOfObjectLiteral(text: string, open: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}
