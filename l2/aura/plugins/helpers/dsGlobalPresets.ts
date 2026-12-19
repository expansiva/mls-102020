/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsGlobalPresets.ts" enhancement="_blank"/>
// Pure reading and writing of the Global tokens for the visual view of the UI editor: spacing, radius, shadow,
// transition and breakpoints. The template writes spacing as `calc(@space-base-unit * N)`; radii and breakpoints as
// plain lengths; transitions as seconds. Anything else is the user's own value and is only shown, never rewritten.
import { lengthPx, trimNumber } from '/_102020_/l2/aura/plugins/helpers/dsTypeScale.js';

// ── spacing ──────────────────────────────────────────────────────────

/** Range and step of the "general spacing" control, in px per unit. */
export const SPACE_UNIT_MIN_PX = 3;
export const SPACE_UNIT_MAX_PX = 6;
export const SPACE_UNIT_STEP_PX = 0.25;
/** The general spacing shortcuts. */
export const SPACE_PRESETS = [
    { key: 'compact', px: 3 },
    { key: 'comfortable', px: 4 },
    { key: 'airy', px: 5 },
] as const;
/** Spacing steps move in half units. */
export const SPACE_STEP = 0.5;

const SPACE_CALC = /^calc\(\s*@space-base-unit\s*\*\s*(\d*\.?\d+)\s*\)$/u;

export function isSpaceToken(name: string): boolean {
    return /^space-\d+$/u.test(name.trim());
}

/** N of `calc(@space-base-unit * N)`; null when the spacing is the user's own value. */
export function spaceMultiple(value: string): number | null {
    const m = value.trim().match(SPACE_CALC);
    return m ? parseFloat(m[1]) : null;
}

export function spaceValue(multiple: number): string {
    return `calc(@space-base-unit * ${trimNumber(multiple)})`;
}

/** The real px of a spacing token, given the unit; null when it cannot be read. */
export function spacePx(value: string, unitPx: number | null): number | null {
    const n = spaceMultiple(value);
    if (n !== null) return unitPx === null ? null : n * unitPx;
    return lengthPx(value);
}

/** True when the real px does not match the number in the name (`space-16` → 16), half a px of tolerance. */
export function spaceNameMismatch(name: string, px: number | null): boolean {
    const m = name.trim().match(/^space-(\d+)$/u);
    return !!m && px !== null && Math.abs(px - parseInt(m[1], 10)) > 0.5;
}

export function clampSpaceUnitPx(px: number): number {
    const snapped = Math.round(px / SPACE_UNIT_STEP_PX) * SPACE_UNIT_STEP_PX;
    return Math.min(SPACE_UNIT_MAX_PX, Math.max(SPACE_UNIT_MIN_PX, snapped));
}

export function stepSpace(multiple: number, direction: 1 | -1): number {
    const next = Math.round((multiple + direction * SPACE_STEP) / SPACE_STEP) * SPACE_STEP;
    return Math.max(SPACE_STEP, next);
}

// ── radius ───────────────────────────────────────────────────────────

/** The radii a preset writes; `radius-pill` is never touched. */
export const RADIUS_KEYS = ['radius-small', 'radius-medium', 'radius-large'] as const;
export type RadiusKey = typeof RADIUS_KEYS[number];
/** The proportion of the template (small 6 · medium 10 · large 14), which the intensity control scales. */
export const RADIUS_BASE: Record<RadiusKey, number> = { 'radius-small': 6, 'radius-medium': 10, 'radius-large': 14 };
export const RADIUS_PRESETS = [
    { key: 'square', px: { 'radius-small': 0, 'radius-medium': 0, 'radius-large': 0 } },
    { key: 'soft', px: { 'radius-small': 3, 'radius-medium': 6, 'radius-large': 8 } },
    { key: 'rounded', px: { 'radius-small': 6, 'radius-medium': 10, 'radius-large': 14 } },
    { key: 'round', px: { 'radius-small': 10, 'radius-medium': 16, 'radius-large': 24 } },
] as const;
export const RADIUS_INTENSITY_MAX = 2.4;
export const RADIUS_INTENSITY_STEP = 0.1;

export function radiusValue(px: number): string {
    return `${trimNumber(Math.max(0, px))}px`;
}

/** The three radii at `intensity` × the template's proportion. */
export function radiusAtIntensity(intensity: number): Record<RadiusKey, string> {
    const k = Math.min(RADIUS_INTENSITY_MAX, Math.max(0, intensity));
    return Object.fromEntries(RADIUS_KEYS.map(key => [key, radiusValue(Math.round(RADIUS_BASE[key] * k))])) as Record<RadiusKey, string>;
}

/** The intensity a medium radius stands for (medium / 10); null when it cannot be read. */
export function radiusIntensity(mediumValue: string): number | null {
    const px = lengthPx(mediumValue);
    if (px === null) return null;
    return Math.round(px / RADIUS_BASE['radius-medium'] / RADIUS_INTENSITY_STEP) * RADIUS_INTENSITY_STEP;
}

/** The preset the three values match exactly; null when none does. */
export function radiusPresetOf(values: Partial<Record<RadiusKey, string>>): string | null {
    const px = RADIUS_KEYS.map(k => lengthPx(values[k] ?? ''));
    const hit = RADIUS_PRESETS.find(p => RADIUS_KEYS.every((k, i) => px[i] !== null && Math.abs((px[i] as number) - p.px[k]) < 0.01));
    return hit?.key ?? null;
}

// ── shadow ───────────────────────────────────────────────────────────

export const SHADOW_KEYS = ['shadow-small', 'shadow-medium'] as const;
export type ShadowKey = typeof SHADOW_KEYS[number];
export const SHADOW_PRESETS = [
    { key: 'flat', value: { 'shadow-small': 'none', 'shadow-medium': 'none' } },
    { key: 'subtle', value: { 'shadow-small': '0 1px 2px rgba(15, 23, 42, 0.06)', 'shadow-medium': '0 4px 12px rgba(15, 23, 42, 0.10)' } },
    { key: 'strong', value: { 'shadow-small': '0 2px 4px rgba(15, 23, 42, 0.14)', 'shadow-medium': '0 8px 24px rgba(15, 23, 42, 0.22)' } },
] as const;

const squash = (v: string) => v.trim().replace(/\s+/gu, ' ').replace(/\s*,\s*/gu, ', ').toLowerCase();

export function shadowPresetOf(values: Partial<Record<ShadowKey, string>>): string | null {
    const hit = SHADOW_PRESETS.find(p => SHADOW_KEYS.every(k => squash(values[k] ?? '') === squash(p.value[k])));
    return hit?.key ?? null;
}

/** A shadow the preview can paint: anything without a Less reference. */
export function shadowCss(value: string): string {
    return value.includes('@') ? 'none' : value.trim();
}

// ── transition ───────────────────────────────────────────────────────

export const TRANSITION_STEP = 0.05;
export const TRANSITION_MIN = 0.05;
export const TRANSITION_MAX = 2;

export function isTransitionToken(name: string): boolean {
    return /^transition-/u.test(name.trim());
}

/** Seconds of "0.2s" / "200ms"; null for anything else. */
export function transitionSeconds(value: string): number | null {
    const m = value.trim().match(/^(\d*\.?\d+)(s|ms)$/u);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return m[2] === 'ms' ? n / 1000 : n;
}

export function transitionValue(seconds: number): string {
    return `${trimNumber(seconds)}s`;
}

export function stepTransition(seconds: number, direction: 1 | -1): number {
    const next = Math.round((seconds + direction * TRANSITION_STEP) * 100) / 100;
    return Math.min(TRANSITION_MAX, Math.max(TRANSITION_MIN, next));
}

// ── breakpoints ──────────────────────────────────────────────────────

/** The ruler's right end: a breakpoint past it sits at the edge. */
export const BREAKPOINT_RULER_PX = 1440;

export function isBreakpointToken(name: string): boolean {
    return /^breakpoint-/u.test(name.trim());
}

/** Where a breakpoint sits on the ruler, 0–100 (%); null when it cannot be read. */
export function breakpointPercent(value: string): number | null {
    const px = lengthPx(value);
    return px === null ? null : Math.min(100, Math.max(0, px / BREAKPOINT_RULER_PX * 100));
}
