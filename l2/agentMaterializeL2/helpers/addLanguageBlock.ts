/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.ts" enhancement="_blank"/>

// O system1 do tradutor vive aqui. O `agentAddLanguage` e o nav67 leem este texto
// (`addLanguageSystemPrompt`). O que o modelo recebe não muda: o sha256 fica no teste.
// O resto é cópia de `aura/agentManageLanguages/helpers/addLanguageCore.ts`
// (extractI18nBlock, isFlattenedBlock, unflattenBlock, rewriteLocaleForms e o que ele usa).
// O agentMaterializeL2 não importa outro agente.

import { skill as skillLanguage } from '/_102020_/l2/skills/aura/language.js';

const START_MARKER = '/// **collab_i18n_start**';
const END_MARKER = '/// **collab_i18n_end**';

const SYSTEM1 = `
<!-- modelType: translate -->

You must return ONLY a valid JSON object. No preamble, no markdown fences. Start with { and end with }

You are a translation specialist responsible for adding a new i18n language, following the established standard.

{{ skillLanguage }}

## Output format
Return exactly this JSON shape — "type" is always the literal "flexible":

{"type":"flexible","result":{"i18n":"/// **collab_i18n_start**\\n...\\n/// **collab_i18n_end**","fileReference":"<the File Reference from the prompt>"}}

- "i18n" is a JSON string holding the whole translated block, encoded ONCE by the normal JSON rules: once parsed, it must contain the block's real line breaks. Never escape twice.
- "fileReference" is copied unchanged from the prompt.
- Never answer with the TypeScript block itself, and never wrap the JSON in \`\`\`.

[[OutputSection]]
`;

/** The system prompt of agentAddLanguage. `skill` is the language skill, already the text. */
export function addLanguageSystemPrompt(skill: string): string {
  return SYSTEM1.replace('{{ skillLanguage }}', skill);
}

/** The same prompt, with the language skill filled in. nav67 and the translator both call this text. */
export function navAddLanguageSystemPrompt(): string {
  return addLanguageSystemPrompt(skillLanguage);
}

/** The raw block still carries `// collab_untranslated`. The gate refuses it; the reader below strips it only to read values. */
export function blockHasUntranslatedMarker(block: string): boolean {
  return block.includes(I18N_UNTRANSLATED_MARKER);
}

/** Cópia de extractI18nBlock. Manter igual. */
export function extractI18nBlock(source: string): string | null {
  const start = source.indexOf(START_MARKER);
  const end = source.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end < start) return null;
  return source.substring(start, end) + END_MARKER;
}

/** Cópia de `m4LocaleKey` (`agentMaterializeL2/helpers/locale.ts`, a mesma que o original chama). Manter igual. */
function m4LocaleKey(language: string): string {
  return language.trim().replace(/_/gu, '-').toLowerCase();
}

const LOCALE_CONST_RE = /\b((?:pageMessage|o\d+Message)_)([A-Za-z0-9_]+)/gu;
const LOCALE_MAP_ENTRY_RE = /(['"])([^'"\n]+)\1(\s*:\s*)((?:pageMessage|o\d+Message)_[A-Za-z0-9_]+)/gu;

/**
 * Cópia de `rewriteLocaleForms` (`aura/agentManageLanguages/helpers/addLanguageCore.ts`). Manter igual.
 * The block with every language in the form the readers find: the const suffix in lower case
 * (`pageMessage_pt_BR` → `pageMessage_pt_br`, declaration and references alike) and the key of the catalogue
 * map as `m4LocaleKey` ('pt-BR' / 'pt_BR' → 'pt-br'). Idempotent: a block already in that form is unchanged.
 */
export function rewriteLocaleForms(block: string): string {
  return block
    .replace(LOCALE_CONST_RE, (_all, prefix: string, suffix: string) => `${prefix}${suffix.toLowerCase()}`)
    .replace(LOCALE_MAP_ENTRY_RE, (_all, quote: string, key: string, colon: string, value: string) =>
      `${quote}${m4LocaleKey(key)}${quote}${colon}${value}`);
}

/**
 * Cópia de `isFlattenedBlock` (`aura/agentManageLanguages/helpers/addLanguageCore.ts`). Manter igual.
 * A block whose line breaks are the two characters `\` `n` instead of real ones — what a model that escaped
 * its JSON twice produces. Written to a page, the whole block sits on the `/// **collab_i18n_start**` line and
 * becomes a comment: the page loses its catalogue while the locale still looks present.
 */
export function isFlattenedBlock(block: string): boolean {
  return !block.includes('\n') && block.includes('\\n');
}

/** Cópia de `I18N_UNTRANSLATED_MARKER` (`agentMaterializeL2/helpers/cfePageSkeleton.ts`). Manter igual. */
const I18N_UNTRANSLATED_MARKER = 'collab_untranslated';

/** Cópia de `stripUntranslatedMarkers` (`aura/agentManageLanguages/helpers/addLanguageCore.ts`). Manter igual. */
export function stripUntranslatedMarkers(block: string): string {
  return block
    .replace(new RegExp(`\\s*//\\s*${I18N_UNTRANSLATED_MARKER}\\s*$`, 'gmu'), '')
    .replace(new RegExp(`\\s*//\\s*${I18N_UNTRANSLATED_MARKER}`, 'gu'), '');
}

/** Cópia de `unflattenBlock` (`aura/agentManageLanguages/helpers/addLanguageCore.ts`). Manter igual. Decodes a flattened block back to its lines; any other block is returned as is. */
export function unflattenBlock(block: string): string {
  if (!isFlattenedBlock(block)) return block;
  try {
    const decoded = JSON.parse(`"${block}"`);
    if (typeof decoded === 'string') return decoded;
  } catch { /* not valid JSON string content: decode the common escapes by hand */ }
  return block
    .replace(/\\r\\n|\\n/gu, '\n')
    .replace(/\\t/gu, '\t')
    .replace(/\\"/gu, '"');
}

export interface PageMessageConst { suffix: string; values: Record<string, string> }

/**
 * Each `const pageMessage_<suffix>` in a block, with its string values.
 * A const whose body is not a map of strings is skipped: the caller treats the missing suffix as a gate miss.
 */
export function readPageMessageConsts(source: string): PageMessageConst[] {
  const extracted = extractI18nBlock(source) ?? source;
  const block = stripUntranslatedMarkers(rewriteLocaleForms(unflattenBlock(extracted)));
  const found: PageMessageConst[] = [];
  const head = /const\s+pageMessage_([A-Za-z0-9_]+)\s*(?::\s*[A-Za-z0-9_]+\s*)?=\s*\{/gu;
  for (const match of block.matchAll(head)) {
    const open = (match.index ?? 0) + match[0].length - 1;
    const body = readBrace(block, open);
    if (body === null) continue;
    const values = readStringMap(body);
    if (!values) continue;
    found.push({ suffix: match[1], values });
  }
  return found;
}

function readBrace(source: string, open: number): string | null {
  let depth = 0;
  let quote: "'" | '"' | '`' | null = null;
  let escaped = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return null;
}

/** Skips whitespace, commas, and line or block comments that sit outside quotes. */
function skipGap(body: string, at: number): number {
  let i = at;
  while (i < body.length) {
    if (/[\s,]/.test(body[i])) { i += 1; continue; }
    if (body[i] === '/' && body[i + 1] === '/') {
      while (i < body.length && body[i] !== '\n') i += 1;
      continue;
    }
    if (body[i] === '/' && body[i + 1] === '*') {
      i += 2;
      while (i < body.length && !(body[i] === '*' && body[i + 1] === '/')) i += 1;
      if (i < body.length) i += 2;
      continue;
    }
    break;
  }
  return i;
}

function readStringMap(body: string): Record<string, string> | null {
  const values: Record<string, string> = {};
  let i = 0;
  while (i < body.length) {
    i = skipGap(body, i);
    if (i >= body.length) break;
    const key = readKey(body, i);
    if (!key) return null;
    i = skipGap(body, key.next);
    if (body[i] !== ':') return null;
    i = skipGap(body, i + 1);
    const text = readJsString(body, i);
    if (!text) return null;
    values[key.value] = text.value;
    i = text.next;
  }
  return values;
}

function readKey(body: string, at: number): { value: string; next: number } | null {
  const quoted = readJsString(body, at);
  if (quoted) return quoted;
  const match = /^[A-Za-z_][A-Za-z0-9_]*/u.exec(body.slice(at));
  if (!match) return null;
  return { value: match[0], next: at + match[0].length };
}

function readJsString(body: string, at: number): { value: string; next: number } | null {
  const quote = body[at];
  if (quote !== "'" && quote !== '"' && quote !== '`') return null;
  let value = '';
  let escaped = false;
  for (let i = at + 1; i < body.length; i++) {
    const ch = body[i];
    if (escaped) {
      value += ch === 'n' ? '\n' : ch === 'r' ? '\r' : ch === 't' ? '\t' : ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') { escaped = true; continue; }
    if (quote === '`' && ch === '$' && body[i + 1] === '{') return null;
    if (ch === quote) return { value, next: i + 1 };
    value += ch;
  }
  return null;
}
