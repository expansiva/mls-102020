/// <mls fileReference="_102020_/l2/aura/helpers/dsMatch/buildDesignSystemTs.ts" enhancement="_blank" />

// Tokens-module library — unified model, NO conversion.
//
// `_<project>_/l2/designSystem.ts` is the SINGLE home of the design systems: identity
// (themeName/description), the styling tokens (color/typography/global maps, dark via the
// `_dark-` key prefix) and the font-loading declarations (`fonts`). Each entry carries a
// `dsIndex` that correlates it with the GENERATION config bucket `designSystems[dsIndex]`
// in l5/project.json and with the
// `page<layout><ds>` variation folders. Entries without `dsIndex` (older files) resolve
// to their array position + 1.
//
// The Design System plugin edits the entries directly (token names are free-form — the
// file IS the model; molecule tokens `--ml-*` are plain keys of color/global, per-molecule values
// live in `components`); the runtime (`_102029_/l2/designSystemBase.getTokensCss`) renders the
// selected entry as CSS.
//
// Writing is strict: the entries are read from the very text that will be written (never from the
// compiled module), the `tokens` array is located by a balanced scan (code before and after it is
// kept as is), and the result is re-read and compared before it is handed to the editor. Any doubt
// refuses the write (DsWriteRefusedError) instead of rewriting the file from a partial list.

import { createStorFile } from '/_102027_/l2/libStor.js';
import { getTokens } from '/_102027_/l2/designSystemBase.js';
import { IDesignSystemTokens } from '/_102029_/l2/designSystemBase.js';
import { parseJsLiteral } from '/_102020_/l2/aura/helpers/dsMatch/jsLiteral.js';

/** Canonical file reference of the tokens module — ONE file per project. */
export const designSystemTsRef = (project: number): string => `_${project}_/l2/designSystem.ts`;

/** Effective dsIndex of an entry (explicit field, or array position + 1 for older files). */
export const themeDsIndex = (theme: IDesignSystemTokens, position: number): string =>
    theme.dsIndex ?? String(position + 1);

/** Declaration of the tokens array, up to and including its opening `[`. */
const TOKENS_HEADER = /export\s+const\s+tokens\s*:\s*IDesignSystemTokens\[\]\s*=\s*\[/;

/** Span of the `tokens` array literal in a designSystem.ts source. */
export interface TokensArraySpan {
    /** Where `export const tokens` starts. */
    declStart: number;
    /** Index of the opening `[`. */
    start: number;
    /** Index just after the matching `]`. */
    end: number;
}

/**
 * Locate the `tokens` array literal by a balanced scan from its opening `[`: brackets and braces are
 * counted, strings ('"`, with escapes), template expressions and comments are skipped. Null when the
 * declaration is absent, or the array is not closed (or its brackets do not pair up).
 */
export function findTokensArray(code: string): TokensArraySpan | null {
    const m = TOKENS_HEADER.exec(code);
    if (!m) return null;
    const start = m.index + m[0].length - 1;
    const end = scanBalanced(code, start);
    return end < 0 ? null : { declStart: m.index, start, end };
}

/** Index just after the bracket that closes the one at `open`, or -1. */
function scanBalanced(code: string, open: number): number {
    // Stack of open constructs: '[' / '{' in code, '`' a template string, '$' a `${` template expression.
    const stack: string[] = [];
    let i = open;
    while (i < code.length) {
        const top = stack[stack.length - 1];
        const ch = code[i];
        if (top === '`') {
            if (ch === '\\') { i += 2; continue; }
            if (ch === '`') { stack.pop(); i++; continue; }
            if (ch === '$' && code[i + 1] === '{') { stack.push('$'); i += 2; continue; }
            i++;
            continue;
        }
        if (ch === '/' && code[i + 1] === '/') {
            while (i < code.length && code[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && code[i + 1] === '*') {
            const close = code.indexOf('*/', i + 2);
            if (close < 0) return -1;
            i = close + 2;
            continue;
        }
        if (ch === '"' || ch === "'") {
            i++;
            while (i < code.length && code[i] !== ch) i += code[i] === '\\' ? 2 : 1;
            if (i >= code.length) return -1;
            i++;
            continue;
        }
        if (ch === '`') { stack.push('`'); i++; continue; }
        if (ch === '[' || ch === '{') { stack.push(ch); i++; continue; }
        if (ch === ']' || ch === '}') {
            const expected = ch === ']' ? '[' : (top === '$' ? '$' : '{');
            if (top !== expected) return -1;
            stack.pop();
            i++;
            if (stack.length === 0) return i;
            continue;
        }
        i++;
    }
    return -1;
}

/**
 * The theme entries of a designSystem.ts SOURCE (the `tokens` array literal), or null when the source
 * has no such array or it is not a plain literal. Read without evaluating (parseJsLiteral): the editor
 * may reformat the file, and eval is not available under a CSP without unsafe-eval.
 */
export function themesFromSource(code: string): IDesignSystemTokens[] | null {
    const span = findTokensArray(code);
    if (!span) return null;
    try {
        const value = parseJsLiteral(code.slice(span.start, span.end));
        return Array.isArray(value) ? value as IDesignSystemTokens[] : null;
    } catch {
        return null;
    }
}

/** Why a write was refused: the current entries could not be read with certainty, or the result did not check out. */
export type DsWriteRefusal = 'unparseable' | 'no-block' | 'unclosed' | 'verify';

/** The entries as read for a write — from the exact text that will be rewritten. */
export type ThemesRead =
    /** `span` null: an empty file (only the file header, comments, the type import) — write the canonical file. */
    | { ok: true; themes: IDesignSystemTokens[]; span: { start: number; end: number } | null }
    | { ok: false; reason: Exclude<DsWriteRefusal, 'verify'> };

/** A file with nothing but the `/// <mls …>` header, comments and the IDesignSystemTokens import. */
function isEmptyTokensFile(code: string): boolean {
    const rest = code
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
        .replace(/import\s+(type\s+)?\{\s*IDesignSystemTokens\s*\}\s*from\s*(['"])[^'"\n]*\2\s*;?/g, '');
    return rest.trim() === '';
}

/** Read the entries of a designSystem.ts for a write. Strict: anything but a plain literal array is refused. */
export function readThemesForWrite(code: string): ThemesRead {
    if (!TOKENS_HEADER.test(code)) {
        return isEmptyTokensFile(code) ? { ok: true, themes: [], span: null } : { ok: false, reason: 'no-block' };
    }
    const span = findTokensArray(code);
    if (!span) return { ok: false, reason: 'unclosed' };
    let value: unknown;
    try {
        value = parseJsLiteral(code.slice(span.start, span.end));
    } catch {
        return { ok: false, reason: 'unparseable' };
    }
    if (!Array.isArray(value)) return { ok: false, reason: 'unparseable' };
    return { ok: true, themes: value as IDesignSystemTokens[], span: { start: span.start, end: span.end } };
}

/** Thrown when saving a design system would rely on a read that is not certain; nothing was written. */
export class DsWriteRefusedError extends Error {
    readonly reason: DsWriteRefusal;
    constructor(reason: DsWriteRefusal) {
        super(`[designSystem] write refused: ${reason}`);
        this.name = 'DsWriteRefusedError';
        this.reason = reason;
    }
}

/** True for a DsWriteRefusedError (also across module copies, by name). */
export function isDsWriteRefused(err: unknown): err is DsWriteRefusedError {
    return err instanceof DsWriteRefusedError || (err as { name?: string } | null)?.name === 'DsWriteRefusedError';
}

/**
 * The project's entries, for DISPLAY (empty when absent). From the editor's model of designSystem.ts
 * when it is open — the compiled designSystem.js (what getTokens imports) lags behind a save, so a DS
 * just created would be missing; otherwise from the compiled module. Never used to write.
 */
export async function readThemes(project: number): Promise<IDesignSystemTokens[]> {
    const code = currentModelCode(project);
    const fromModel = code !== undefined ? themesFromSource(code) : null;
    if (fromModel) return fromModel;
    try {
        const themes = await getTokens(project);
        return Array.isArray(themes) ? themes : [];
    } catch {
        return [];
    }
}

/** The designSystem.ts the editor holds this session, if it is open. */
function currentModelCode(project: number): string | undefined {
    try {
        const value = mls.editor.getModels(project, 'designSystem', '', 2)?.ts?.model?.getValue?.();
        return typeof value === 'string' ? value : undefined;
    } catch {
        return undefined;
    }
}

/** One entry by its dsIndex (the key used by page folders and the generation config). */
export async function themeByIndex(project: number, ds: number | string): Promise<IDesignSystemTokens | null> {
    const themes = await readThemes(project);
    const key = String(ds);
    const idx = themes.findIndex((t, i) => themeDsIndex(t, i) === key);
    return idx >= 0 ? themes[idx] : null;
}

/** dsIndex → themeName for every entry (knob labels, folder→name resolution). */
export async function dsIndexNameMap(project: number): Promise<Record<string, string>> {
    const themes = await readThemes(project);
    const map: Record<string, string> = {};
    themes.forEach((t, i) => { map[themeDsIndex(t, i)] = t.themeName; });
    return map;
}

function renderThemes(themes: IDesignSystemTokens[]): string {
    return themes.map(t => JSON.stringify(t, null, 4)).join(',\n\n');
}

/** Self-heal: keep only the FIRST `/// <mls …>` file-reference line, drop any duplicates.
 *  A duplicated header (once introduced) is otherwise carried forward by every block rewrite. */
function dedupeHeader(code: string): string {
    let seen = false;
    return code.split('\n').filter(line => {
        if (/^\s*\/\/\/\s*<mls\s/.test(line)) {
            if (seen) return false;
            seen = true;
        }
        return true;
    }).join('\n');
}

/** Full source of the designSystem.ts (also the initial file of new Aura projects). */
export function renderDesignSystemSource(project: number, themes: IDesignSystemTokens[]): string {
    return `/// <mls fileReference="_${project}_/l2/designSystem.ts" enhancement="_blank" />

// Design systems of this project — identity + styling tokens, one entry per DS
// (dark values use the \`_dark-\` key prefix; \`fonts\` declares font loading).
// Editable via the Design System plugin; generation config lives in l5/project.json.

import { IDesignSystemTokens } from '/_102029_/l2/designSystemBase.js';

export const tokens: IDesignSystemTokens[] = [
${renderThemes(themes)}
];
`;
}

/** Structural equality of JSON values (key order ignored). */
function sameJson(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
        const bb = b as unknown[];
        return a.length === bb.length && a.every((v, i) => sameJson(v, bb[i]));
    }
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const ak = Object.keys(ao);
    return ak.length === Object.keys(bo).length && ak.every(k => Object.prototype.hasOwnProperty.call(bo, k) && sameJson(ao[k], bo[k]));
}

export type ThemeWritePlan =
    | { ok: true; newCode: string; changed: boolean }
    | { ok: false; reason: DsWriteRefusal };

/**
 * The new designSystem.ts after replacing/inserting ONE entry (matched by dsIndex) in `oldCode`.
 * The entry is written exactly as given — the caller owns the whole entry — with its effective
 * dsIndex stamped so it stays addressable after reordering. Only the array literal is replaced;
 * the result is re-read and every other entry must come back unchanged, or the write is refused.
 */
export function planThemeWrite(oldCode: string, theme: IDesignSystemTokens, project: number): ThemeWritePlan {
    const read = readThemesForWrite(oldCode);
    if (!read.ok) return { ok: false, reason: read.reason };

    const before = read.themes;
    const themes = before.slice();
    const key = themeDsIndex(theme, themes.length);
    const idx = themes.findIndex((t, i) => themeDsIndex(t, i) === key);
    const entry: IDesignSystemTokens = { ...theme, dsIndex: key };
    if (idx >= 0) themes[idx] = entry;
    else themes.push(entry);
    const at = idx >= 0 ? idx : themes.length - 1;

    let raw: string;
    if (read.span) {
        const eol = oldCode.includes('\r\n') ? '\r\n' : '\n';
        // JSON.stringify escapes newlines inside strings: every raw `\n` of the block is layout.
        const block = `[\n${renderThemes(themes)}\n]`.replace(/\n/g, eol);
        // Plain concatenation (not String.replace): `$` in a value must stay literal.
        raw = oldCode.slice(0, read.span.start) + block + oldCode.slice(read.span.end);
    } else {
        raw = renderDesignSystemSource(project, themes);
    }
    const newCode = dedupeHeader(raw);

    // Post-write check: same parser, same entries except the one written.
    const after = readThemesForWrite(newCode);
    if (!after.ok || !after.span) return { ok: false, reason: 'verify' };
    if (after.themes.length !== (idx >= 0 ? before.length : before.length + 1)) return { ok: false, reason: 'verify' };
    for (let i = 0; i < before.length; i++) {
        if (i !== at && !sameJson(after.themes[i], before[i])) return { ok: false, reason: 'verify' };
    }
    if (!sameJson(after.themes[at], JSON.parse(JSON.stringify(entry)))) return { ok: false, reason: 'verify' };
    // Code around the array is kept as is (unless the header self-heal dropped a duplicate line).
    if (read.span && newCode === raw) {
        if (newCode.slice(0, after.span.start) !== oldCode.slice(0, read.span.start)) return { ok: false, reason: 'verify' };
        if (newCode.slice(after.span.end) !== oldCode.slice(read.span.end)) return { ok: false, reason: 'verify' };
    }

    return { ok: true, newCode, changed: newCode !== oldCode };
}

/**
 * Replace/insert ONE theme entry in the project's designSystem.ts, matched by dsIndex, through the
 * editor pipeline (undo/compile consistent). The entries are read from the model that is written;
 * throws DsWriteRefusedError (nothing written) when they cannot be read with certainty.
 */
export async function writeTheme(project: number, theme: IDesignSystemTokens): Promise<void> {

    const key = mls.stor.getKeyToFiles(project, 2, 'designSystem', '', '.ts');
    const storFile = mls.stor.files[key];

    if (!storFile) {
        const plan = planThemeWrite('', theme, project);
        if (!plan.ok) throw new DsWriteRefusedError(plan.reason);
        await createStorFile({
            project, shortName: 'designSystem', folder: '', level: 2,
            extension: '.ts', source: plan.newCode, status: 'new',
        }, true, true, false);
        return;
    }

    const libModel = await import('/_102027_/l2/libModel.js');
    const models = await libModel.createAllModels(storFile);
    if (!models || !models.ts) throw new Error(`[writeTheme] Invalid models for file: ${project}_designSystem`);

    const oldCode = models.ts.model.getValue();
    const plan = planThemeWrite(oldCode, theme, project);
    if (!plan.ok) throw new DsWriteRefusedError(plan.reason);
    if (!plan.changed) return;
    models.ts.model.setValue(plan.newCode);
}
