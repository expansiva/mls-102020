/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemGlobal.test.ts" enhancement="_blank" />
// The Global tab has a Visual view (spacing, radius, shadow, transition, breakpoints with a preview) beside the List.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return panel.slice(from, panel.indexOf('\n    }\n', from));
}

test('Visual | List in the Global tab, remembered; a search falls back to the List', () => {
  const section = method('private _renderGlobalSection() {');
  assert.ok(section.includes("const visual = this._globalView === 'visual' && !this._filtering;"));
  assert.ok(section.includes('writeGlobalView(v)'));
  assert.ok(section.includes("this._renderValueRows(this._global, 'global'"), 'the List is the one of before');
  assert.ok(panel.includes("const GLOBAL_VIEW_KEY = 'aura-ds-editor-global-view';"));
});

test('the visual view writes the existing tokens only, through the draft', () => {
  const visual = method('private _renderGlobalVisual() {');
  for (const call of ['spaceValue(stepSpace(n, d))', 'radiusAtIntensity(', 'radiusValue(px + d)', 'SHADOW_PRESETS.find(p => p.key === k)!.value',
    'transitionValue(stepTransition(sec, d))', 'unitValue(clampSpaceUnitPx(']) {
    assert.ok(visual.includes(call), call);
  }
  const many = method('private _setGlobals(values: Record<string, string>): void {');
  assert.ok(many.includes('const row = this._globalRow(name);') && many.includes('if (row && row.value !== value)'), 'a missing token is skipped, never created');
  assert.ok(many.includes('this._touch();'));
  assert.ok(visual.includes("this._changeBar('global', 'space-base-unit')"), 'changed rows keep the amber bar');
});

test('radius-pill is shown fixed; an own value shows as "own"; other tokens are counted', () => {
  const visual = method('private _renderGlobalVisual() {');
  assert.ok(visual.includes('this.msg.radiusFixed'));
  assert.ok(visual.includes('n === null ? this._typoOwn(r.value)'));
  assert.ok(visual.includes("this.msg.typoOthers.replace('{n}', String(others))"));
});

test('every new text exists in English, Portuguese and Spanish', () => {
  const keys = ['globalViewHint', 'globalSpace', 'globalSpaceHint', 'globalSpaceOwn', 'spacePreset_compact', 'spacePreset_comfortable', 'spacePreset_airy',
    'globalRadius', 'radiusIntensity', 'radiusHint', 'radiusPreset_square', 'radiusPreset_soft', 'radiusPreset_rounded', 'radiusPreset_round', 'radiusFixed',
    'globalShadow', 'shadowPreset_flat', 'shadowPreset_subtle', 'shadowPreset_strong', 'shadowLight', 'shadowDark',
    'globalTransition', 'transitionPlay', 'globalBreakpoints', 'globalBreakpointsHint'];
  for (const key of keys) {
    assert.equal(panel.split(`\n    ${key}:`).length - 1, 1, `${key} in en`);
    assert.equal(panel.split(`\n        ${key}:`).length - 1, 2, `${key} in pt and es`);
  }
});
