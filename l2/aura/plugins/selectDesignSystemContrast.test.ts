/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemContrast.test.ts" enhancement="_blank" />
// The UI editor shows the contrast of every -bg/-text pair: badges per mode, a summary with the failing filter,
// "Adjust" that rederives the states, and the text-over-surfaces matrix.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return panel.slice(from, panel.indexOf('\n    }\n', from));
}

test('the colors section carries the summary, the pair-aware lists and the matrix', () => {
  const section = method('private _renderColorsSection() {');
  assert.ok(section.includes('${this._renderContrastSummary(contrast)}'));
  assert.ok(section.includes('? this._renderContrastColors()'));
  assert.ok(section.includes('? groupColorRows(this._colors).map(g => this._renderColorGroup(g))'), 'Grouped is back to plain groups');
  assert.ok(section.includes("(['grouped', 'flat', 'contrast'] as const)"));
  assert.ok(!panel.includes('_renderFlatPairCheck'), 'the flat list shows no contrast');
  assert.ok(method('private _renderContrastSummary(contrast: boolean) {').includes('if (!contrast) return nothing;'));
  assert.ok(section.includes('${contrast ? this._renderSurfaceMatrix() : nothing}'));
});

test('contrast view: a -text joins its -bg block even when listed first; the filter keeps only failing pairs', () => {
  const list = method('private _renderContrastColors() {');
  assert.ok(list.includes('if (texts.has(name)) continue;'), 'the -text never renders on its own');
  assert.ok(list.includes('if (pair) out.push(this._renderPairBlock('), 'only pairs: loose roles never show');
  const block = method('private _renderPairBlock(');
  assert.ok(block.includes('if (this._contrastOnlyFail && !failing.length && this._contrastFixRole !== pair.role) return nothing;'));
});

test('the summary counts modes below AA, measured ones only', () => {
  const failing = method('private _pairFailingModes(pair: ColorPair): ContrastMode[] {');
  assert.ok(failing.includes('return r !== null && belowAA(contrastLevel(r));'));
});

test('adjust writes every mode below the target, pins an empty dark value, and rederives the states', () => {
  const apply = method('private _applyContrastFix(pair: ColorPair): void {');
  assert.ok(apply.includes('if (fixesLight && !fixesDark && !row.dark.trim()) row.dark = row.light;'));
  assert.ok(apply.indexOf('row.dark = row.light') < apply.indexOf('row.light = p.to'), 'pinned before the light changes');
  assert.ok(apply.includes('if (group?.states.length) this._recalcStates(group);'));
  assert.ok(apply.includes('this._touch();'), 'the edit goes through the normal draft (diff, live preview, save bar)');
  const plan = method('private _contrastFixPlan(pair: ColorPair)');
  assert.ok(plan.includes('const target = this._contrastFixAAA ? AAA : AA;'));
});

test('every new text exists in English, Portuguese and Spanish', () => {
  const keys = [...panel.matchAll(/^ {4}(contrast\w+):/gmu)].map(m => m[1]);
  assert.ok(keys.length >= 20);
  for (const key of keys) {
    assert.equal(panel.split(`\n        ${key}:`).length - 1, 2, `${key} in pt and es`);
  }
});

test('the -text cells are the samples: "Aa" over the pair background, ringed by the level; no badge lines', () => {
  const cell = method('private _colorCell(row: IColorRow, variant: \'light\' | \'dark\') {');
  assert.ok(cell.includes("style=${sample ? `background:${sample.bgValue};color:${sample.text}`"));
  assert.ok(cell.includes("${sample ? this._ringClass(sample.level) : ''}"));
  assert.ok(cell.includes('const canFix = !!sample?.base && !!sample.level && belowAA(sample.level);'), 'adjust only on the base pair');
  assert.ok(!panel.includes('_pairBadges') && !panel.includes('_pairStateBadges'));
  assert.ok(method('private _renderContrastColors() {').includes('this._samples = new Map();'), 'rebuilt on every contrast render');
  assert.ok(method('private _renderColorsSection() {').includes('if (!contrast) this._samples = new Map();'), 'Grouped and List paint plain colors');
  const block = method('private _renderPairBlock(');
  assert.ok(block.includes('absolute left-0.5 top-2 bottom-2 w-0.5'), 'a thin line ties the pair, no frame');
});

test('the surface matrix starts collapsed', () => {
  const matrix = method('private _renderSurfaceMatrix() {');
  assert.ok(matrix.includes('<details class="group/mtx') && !matrix.includes('<details class="group/mtx flex flex-col gap-1" open'));
});
