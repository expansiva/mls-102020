/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsContrast.ts" enhancement="_blank"/>

// Contrast of the design system's color PAIRS, for the L5 → UI editor. Roles travel in pairs: whoever paints with
// `<role>-bg` writes the label with `<role>-text` (dsTokenStandard), so the pair is what must be readable, in light
// and in dark. WCAG 2.x relative luminance and ratio — the measure audits ask for. Pure: hex in, numbers out.

import { normalizeHex } from '/_102020_/l2/aura/helpers/dsMatch/generateDsCore.js';
import { splitState } from '/_102020_/l2/aura/plugins/helpers/dsColorGroups.js';

export type ContrastLevel = 'aaa' | 'aa' | 'large' | 'fail';
export type ContrastMode = 'light' | 'dark';

/** AA for normal text; what "below AA" counts against. */
export const AA = 4.5;
export const AAA = 7;
/** AA for large or bold text only. */
export const AA_LARGE = 3;

function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of a hex color (#rgb or #rrggbb); null for anything else (rgba, var, names). */
export function luminance(color: string): number | null {
  const hex = normalizeHex(color);
  if (!hex) return null;
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio (1–21) between two colors; null when either is not a hex the editor can measure. */
export function contrastRatio(a: string, b: string): number | null {
  const x = luminance(a);
  const y = luminance(b);
  if (x === null || y === null) return null;
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function contrastLevel(ratio: number): ContrastLevel {
  if (ratio >= AAA) return 'aaa';
  if (ratio >= AA) return 'aa';
  if (ratio >= AA_LARGE) return 'large';
  return 'fail';
}

/** Below AA for normal text: `large` counts too (it only passes for large text). */
export function belowAA(level: ContrastLevel): boolean {
  return level === 'large' || level === 'fail';
}

/** One decimal, never rounding a failing ratio up into a passing look ("4.49" is "4.4", not "4.5"). */
export function formatRatio(ratio: number): string {
  return `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`;
}

export interface ColorPair { role: string; bg: string; text: string; }

/**
 * The pairs among the editor's color names: every base `<role>-bg` whose `<role>-text` is also there. States
 * (`-hover`/`-focus`/`-disabled`) are not pairs of their own; `-border` is not text. Ordered by the `-bg` row.
 */
export function findColorPairs(names: readonly string[]): ColorPair[] {
  const all = new Set(names.map(n => n.trim()).filter(Boolean));
  const pairs: ColorPair[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name.endsWith('-bg') || splitState(name)) continue;
    const role = name.slice(0, -'-bg'.length);
    if (!role) continue;
    const text = `${role}-text`;
    if (all.has(text) && !pairs.some(p => p.role === role)) pairs.push({ role, bg: name, text });
  }
  return pairs;
}

/** Text tokens measured over every surface — informational: `text-muted` is secondary text. */
export const SURFACE_TEXTS = ['text-strong', 'text-default', 'text-muted'] as const;
export const SURFACES = ['page-bg', 'surface-bg', 'surface-alt-bg'] as const;

/** The value a mode paints with: an empty dark value means the light one is used in both modes. */
export function modeValue(row: { light: string; dark: string }, mode: ContrastMode): string {
  return mode === 'dark' ? (row.dark.trim() || row.light) : row.light;
}

// ── adjustment: move one color's lightness, keep its hue and saturation ──────

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * The closest color to `move` (same hue and saturation, only the lightness walks) that reaches `target` against
 * `fixed`. Both directions are tried and the smaller change wins; when neither reaches it, the better of black and
 * white. Returns `move` itself (normalized) when it already passes; null when either color is not a hex.
 */
export function adjustForContrast(move: string, fixed: string, target: number): string | null {
  const from = normalizeHex(move);
  const against = normalizeHex(fixed);
  if (!from || !against) return null;
  const current = contrastRatio(from, against)!;
  if (current >= target) return from;
  const [h, s, l0] = hexToHsl(from);
  const step = 0.005;
  let best: { color: string; delta: number } | null = null;
  for (const dir of [1, -1]) {
    for (let l = l0 + dir * step; l >= 0 && l <= 1; l += dir * step) {
      const color = hslToHex(h, s, Math.min(1, Math.max(0, l)));
      if (contrastRatio(color, against)! >= target) {
        const delta = Math.abs(l - l0);
        if (!best || delta < best.delta) best = { color, delta };
        break;
      }
    }
  }
  if (best) return best.color;
  return contrastRatio('#ffffff', against)! >= contrastRatio('#000000', against)! ? '#ffffff' : '#000000';
}
