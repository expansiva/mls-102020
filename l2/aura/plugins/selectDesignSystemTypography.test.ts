/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemTypography.test.ts" enhancement="_blank" />
// The Typography section has a Visual view (samples at the real size, the general size, steps) next to the List.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return panel.slice(from, panel.indexOf('\n    }\n', from));
}

test('Visual is the default view, remembered; a search falls back to the List', () => {
  assert.ok(panel.includes("return localStorage.getItem(TYPO_VIEW_KEY) === 'list' ? 'list' : 'visual';"));
  const section = method('private _renderTypographySection() {');
  assert.ok(section.includes("const visual = this._typoView === 'visual' && !this._filtering;"));
  assert.ok(section.includes("${visual ? this._renderTypoVisual() : this._renderValueRows(this._typo, 'typography'"));
  assert.ok(section.includes('writeTypoView(v)'));
});

test('the visual view only rewrites template values; own values are shown, never rewritten', () => {
  const visual = method('private _renderTypoVisual() {');
  assert.ok(visual.includes('${n === null ? this._typoOwn(r.value) : this._typoStepper('), 'sizes');
  assert.ok(visual.includes('${x === null ? this._typoOwn(r.value) : this._typoStepper('), 'line heights');
  assert.ok(visual.includes('this.msg.typoGeneralOwn'), 'an unreadable font-base-unit is not offered the slider');
  assert.ok(visual.includes('this._setTypo(unitRow, unitValue(clampUnitPx('), 'the slider writes a clamped rem');
});

test('every edit goes through the normal draft', () => {
  const set = method('private _setTypo(row: IValueRow, value: string): void {');
  assert.ok(set.includes('this._touch();'));
});

test('the size names that lie and the weights the font does not load are flagged', () => {
  const visual = method('private _renderTypoVisual() {');
  assert.ok(visual.includes('const off = nameMismatch(r.name, px);'));
  assert.ok(visual.includes("const loaded = loadedWeights(this._typoRow('font-family-primary')?.value ?? '', this._fonts);"));
  assert.ok(visual.includes('const missing = w !== null && loaded !== null && !loaded.includes(w);'));
});

test('every new text exists in English, Portuguese and Spanish', () => {
  const keys = [...panel.matchAll(/^ {4}(typo\w+|viewVisual):/gmu)].map(m => m[1]);
  assert.ok(keys.length >= 20);
  for (const key of keys) assert.equal(panel.split(`\n        ${key}:`).length - 1, 2, `${key} in pt and es`);
});

test('the family row opens a font picker: loaded, Google (with "use another") and system fonts', () => {
  const picker = method('private _renderFontPicker(row: IValueRow) {');
  assert.ok(picker.includes("loaded.map(f => item(f.family.trim(), 'loaded', true))"));
  assert.ok(picker.includes("google.map(f => item(f, 'google'))"));
  assert.ok(picker.includes("system.map(f => item(f, 'system'))"));
  assert.ok(picker.includes("this._pickFont(token, typed, 'google')"), 'a typed name is offered from Google');
  const visual = method('private _renderTypoVisual() {');
  assert.ok(visual.includes('@click=${() => this._toggleFontPick(name)}'));
});

test('picking a Google font loads it and applies it in one step, without piling up cards', () => {
  const pick = method('private _pickFont(token: string, family: string, kind:');
  assert.ok(pick.includes('const weights = weightsToLoad(name, this._tokenWeights());'), 'only weights Google serves');
  assert.ok(pick.includes('&& !othersRead(previous)'), 'the previous card is reused only when no other family reads it');
  assert.ok(pick.includes("this._fonts = [...this._fonts, { name: role, source: 'google', family: name, weights, fallback: fontFallback(name) }];"));
  assert.ok(pick.includes('row.value = familyCss(name);'));
  assert.ok(pick.includes('this._touch();'));
});

test('the picker list is drawn in its own fonts, loaded once per window', () => {
  const load = method('private _loadPickerPreview(): void {');
  assert.ok(load.includes('if (document.getElementById(id)) return;'));
  assert.ok(load.includes('link.href = pickerPreviewUrl(GOOGLE_FONTS);'));
});

test('every curated Google font has its weight range', async () => {
  const { GOOGLE_FONT_INFO } = await import('./helpers/dsTypeScale.js');
  const list = panel.slice(panel.indexOf('const GOOGLE_FONTS = ['), panel.indexOf('];', panel.indexOf('const GOOGLE_FONTS = [')));
  const names = [...list.matchAll(/'([^']+)'/gu)].map(m => m[1]);
  assert.ok(names.length >= 10);
  for (const n of names) assert.ok(GOOGLE_FONT_INFO[n], `${n} has a range`);
});
