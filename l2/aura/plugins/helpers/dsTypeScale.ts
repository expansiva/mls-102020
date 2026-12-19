/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsTypeScale.ts" enhancement="_blank"/>
// Pure reading and writing of the typography tokens for the visual view of the UI editor. The template writes sizes
// as `calc(@font-base-unit * N)` and line heights as `calc(@line-height-base-unit * X)`; anything else is the user's
// own value and is only shown, never rewritten.

/** px of one rem in the editor's reading of the tokens (the browser default). */
export const REM_PX = 16;
/** Range and step of the "general size" control, in px per unit. */
export const UNIT_MIN_PX = 3;
export const UNIT_MAX_PX = 5;
export const UNIT_STEP_PX = 0.25;
/** The general size shortcuts: compact, default, roomy. */
export const UNIT_PRESETS = [
    { key: 'compact', px: 3.5 },
    { key: 'default', px: 4 },
    { key: 'roomy', px: 4.5 },
] as const;
/** Size steps move in half units; anything finer goes through the List view. */
export const SIZE_STEP = 0.5;
export const LINE_HEIGHT_STEP = 0.05;
export const LINE_HEIGHT_MIN = 0.8;
export const LINE_HEIGHT_MAX = 2.5;

/** Rounds away float noise and drops trailing zeros: 0.30000000000000004 → "0.3". */
export function trimNumber(n: number): string {
    return String(Math.round(n * 1000) / 1000);
}

/** A plain length in px: "4px", ".25rem", "0.25rem"; null for anything else (calc, var, em, %). */
export function lengthPx(value: string): number | null {
    const m = value.trim().match(/^(-?\d*\.?\d+)(px|rem)$/u);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return m[2] === 'rem' ? n * REM_PX : n;
}

/** The value written for the general size: always rem, as the template does. */
export function unitValue(px: number): string {
    return `${trimNumber(px / REM_PX)}rem`;
}

/** Clamps and snaps the general size to the control's range and step. */
export function clampUnitPx(px: number): number {
    const snapped = Math.round(px / UNIT_STEP_PX) * UNIT_STEP_PX;
    return Math.min(UNIT_MAX_PX, Math.max(UNIT_MIN_PX, snapped));
}

const SIZE_CALC = /^calc\(\s*@font-base-unit\s*\*\s*(\d*\.?\d+)\s*\)$/u;
const LINE_CALC = /^calc\(\s*@line-height-base-unit\s*\*\s*(\d*\.?\d+)\s*\)$/u;

/** N of `calc(@font-base-unit * N)`; null when the size is the user's own value. */
export function sizeMultiple(value: string): number | null {
    const m = value.trim().match(SIZE_CALC);
    return m ? parseFloat(m[1]) : null;
}

export function sizeValue(multiple: number): string {
    return `calc(@font-base-unit * ${trimNumber(multiple)})`;
}

/** The real px of a size token, given the general size; null when it cannot be read (var, em, %). */
export function sizePx(value: string, unitPx: number | null): number | null {
    const n = sizeMultiple(value);
    if (n !== null) return unitPx === null ? null : n * unitPx;
    return lengthPx(value);
}

/** The px the name promises: `font-size-16` → 16; null for names without a number. */
export function nominalPx(name: string): number | null {
    const m = name.trim().match(/^font-size-(\d+)$/u);
    return m ? parseInt(m[1], 10) : null;
}

/** True when the real px does not match the number in the name (half a px of tolerance for rounding). */
export function nameMismatch(name: string, px: number | null): boolean {
    const nominal = nominalPx(name);
    return nominal !== null && px !== null && Math.abs(px - nominal) > 0.5;
}

/** One size step: half units, never below half a unit. */
export function stepMultiple(multiple: number, direction: 1 | -1): number {
    const next = Math.round((multiple + direction * SIZE_STEP) / SIZE_STEP) * SIZE_STEP;
    return Math.max(SIZE_STEP, next);
}

/** X of `calc(@line-height-base-unit * X)`; null when the line height is the user's own value. */
export function lineHeightMultiple(value: string): number | null {
    const m = value.trim().match(LINE_CALC);
    return m ? parseFloat(m[1]) : null;
}

export function lineHeightValue(multiple: number): string {
    return `calc(@line-height-base-unit * ${trimNumber(multiple)})`;
}

/** The line height as CSS (unitless), given the base; a plain number is read as is; null when it cannot be read. */
export function lineHeightCss(value: string, base: number | null): number | null {
    const x = lineHeightMultiple(value);
    if (x !== null) return base === null ? null : x * base;
    const plain = value.trim();
    return /^\d*\.?\d+$/u.test(plain) ? parseFloat(plain) : null;
}

export function stepLineHeight(multiple: number, direction: 1 | -1): number {
    const next = Math.round((multiple + direction * LINE_HEIGHT_STEP) * 100) / 100;
    return Math.min(LINE_HEIGHT_MAX, Math.max(LINE_HEIGHT_MIN, next));
}

/** A font weight token: 100..900. */
export function weightNumber(value: string): number | null {
    const n = Number(value.trim());
    return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
}

/** Just enough of a font card to know what it loads. */
export interface LoadedFont {
    source?: 'system' | 'google' | 'custom';
    family: string;
    weights?: number[];
    faces?: { weight?: number }[];
}

/**
 * The weights the DS loads for the family a `font-family-*` value starts with; null when nothing is loaded for it
 * (a system font, or no card) — then every weight is the browser's business and nothing is flagged.
 */
export function loadedWeights(familyValue: string, fonts: LoadedFont[]): number[] | null {
    const first = familyValue.split(',')[0]?.trim().replace(/^['"]|['"]$/gu, '').toLowerCase() ?? '';
    if (!first) return null;
    const font = fonts.find(f => f.family.trim().replace(/'/gu, '').toLowerCase() === first);
    if (!font || !font.source || font.source === 'system') return null;
    if (font.source === 'google') return font.weights?.length ? [...font.weights] : [400];
    const faces = (font.faces ?? []).map(f => f.weight).filter((w): w is number => typeof w === 'number');
    return faces.length ? faces : null;
}

// ── choosing a font for a family token ─────────────────────────────────────────────

/**
 * The curated Google families the editor offers: the generic fallback and the weight range Google serves. Asking
 * Google for a weight outside the range fails the whole stylesheet, so the loader only asks for weights inside it.
 */
export const GOOGLE_FONT_INFO: Record<string, { fallback: string; min: number; max: number }> = {
    'Inter': { fallback: 'sans-serif', min: 100, max: 900 },
    'Roboto': { fallback: 'sans-serif', min: 100, max: 900 },
    'DM Sans': { fallback: 'sans-serif', min: 100, max: 900 },
    'Manrope': { fallback: 'sans-serif', min: 200, max: 800 },
    'Work Sans': { fallback: 'sans-serif', min: 100, max: 900 },
    'Plus Jakarta Sans': { fallback: 'sans-serif', min: 200, max: 800 },
    'Source Sans 3': { fallback: 'sans-serif', min: 200, max: 900 },
    'Space Grotesk': { fallback: 'sans-serif', min: 300, max: 700 },
    'Bricolage Grotesque': { fallback: 'sans-serif', min: 200, max: 800 },
    'Fraunces': { fallback: 'serif', min: 100, max: 900 },
    'Playfair Display': { fallback: 'serif', min: 400, max: 900 },
    'Lora': { fallback: 'serif', min: 400, max: 700 },
    'Merriweather': { fallback: 'serif', min: 300, max: 900 },
    'JetBrains Mono': { fallback: 'monospace', min: 100, max: 800 },
    'IBM Plex Mono': { fallback: 'monospace', min: 100, max: 700 },
};

const SYSTEM_FALLBACK: Record<string, string> = {
    'Georgia': 'serif', 'Times New Roman': 'serif', 'Courier New': 'monospace',
};

/** The generic family a font falls back to: known fonts by their kind, anything else sans-serif. */
export function fontFallback(family: string): string {
    return GOOGLE_FONT_INFO[family]?.fallback ?? SYSTEM_FALLBACK[family] ?? 'sans-serif';
}

/** The CSS value of a family token: the quoted family and its fallback (CSS keywords such as system-ui stay bare). */
export function familyCss(family: string, fallback = fontFallback(family)): string {
    const name = family.trim().replace(/['"]/gu, '');
    const bare = /^(system-ui|ui-[a-z-]+|serif|sans-serif|monospace)$/u.test(name);
    return `${bare ? name : `'${name}'`}, ${fallback}`;
}

/** The family a token value starts with, unquoted: "'Inter', sans-serif" → "Inter". */
export function firstFamily(value: string): string {
    return value.split(',')[0]?.trim().replace(/^['"]|['"]$/gu, '') ?? '';
}

/**
 * The weights to load for a Google family: the ones the weight tokens use, inside the range Google serves. A family
 * outside the curated list is asked for 400 and 700 only (the weights almost every family has).
 */
export function weightsToLoad(family: string, tokenWeights: number[]): number[] {
    const info = GOOGLE_FONT_INFO[family];
    if (!info) return [400, 700];
    const inRange = [...new Set(tokenWeights)].filter(w => w >= info.min && w <= info.max && w % 100 === 0).sort((a, b) => a - b);
    if (inRange.length) return inRange;
    return [Math.min(Math.max(400, info.min), info.max)];
}

/** A stylesheet that draws only the curated names in their own families, for the picker's list (a few KB). */
export function pickerPreviewUrl(families: string[]): string {
    const fams = families.map(f => `family=${f.trim().replace(/\s+/gu, '+')}`).join('&');
    const glyphs = [...new Set(families.join(''))].join('');
    return `https://fonts.googleapis.com/css2?${fams}&text=${encodeURIComponent(glyphs)}&display=swap`;
}
