/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemTabs.test.ts" enhancement="_blank" />
// The UI editor shows one section at a time in tabs (Colors | Typography | Global | Components), with a slim top:
// identification behind a ✎, the scope note in one line, and Inspect beside the search.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return panel.slice(from, panel.indexOf('\n    }\n', from));
}

test('the editor renders only the tab on screen, remembered between visits', () => {
  const editor = method('private _renderEditor() {');
  assert.ok(editor.includes('const tab = this._shownTab();'));
  assert.ok(editor.includes("tab === 'colors' ? this._renderColorsSection()"));
  assert.ok(editor.includes('${this._renderEditorFooter()}'), 'the save error still shows');
  assert.ok(method('private _pickTab(tab: EditorTab): void {').includes('writeEditorTab(tab);'));
  for (const s of ['_renderColorsSection', '_renderTypographySection', '_renderGlobalSection', '_renderMlSection']) {
    assert.ok(method(`private ${s}() {`).includes('return this._tabBody(html`'), `${s} is a tab body, not a collapsible`);
  }
});

test('searching counts results per tab and jumps to the first tab with results, unless the user picked one', () => {
  const shown = method('private _shownTab(): EditorTab {');
  assert.ok(shown.includes('if (!this._filtering || this._tabPickedForQuery === this._query || this._tabHits(picked)) return picked;'));
  assert.ok(shown.includes('return EDITOR_TABS.find(t => this._tabHits(t)) ?? picked;'));
  const tabs = method('private _renderEditorTabs(shown: EditorTab) {');
  assert.ok(tabs.includes('const hits = this._filtering ? this._tabHits(t) : null;'));
  assert.ok(tabs.includes('const dirty = this._tabDirty(t);'), 'a dot marks unsaved changes');
});

test('unsaved molecule tokens mark Components, not Colors or Global', () => {
  const dirty = method('private _tabDirty(tab: EditorTab): boolean {');
  assert.ok(dirty.includes("if (tab === 'components') return c.section === 'components' || isMl;"));
  assert.ok(dirty.includes('if (isMl) return false;'));
});

test('going to a token opens its tab first (Inspect, the search, the usage list)', () => {
  const reveal = method('private async _revealToken(name: string): Promise<void> {');
  assert.ok(reveal.indexOf('this._pickTab(tab)') < reveal.indexOf('await this.updateComplete'));
  assert.ok(reveal.includes("this._colorView = 'grouped'"), 'a color outside the contrast pairs leaves the Contrast view');
});

test('slim top: identification stays as a collapsed section, the scope note in one line, Inspect beside the search', () => {
  const edit = method('private _renderEdit() {');
  assert.ok(edit.includes('${this._renderIdentityPanel()}'));
  assert.ok(!panel.includes('_identityOpen') && !panel.includes('editIdentity'), 'no edit button in the header');
  assert.ok(method('private _renderScopeNote(entry: IDsEntry) {').includes('this.msg.scopeShortOn'));
  assert.ok(method('private _renderFilterBar() {').includes('${this._renderInspectButton()}'));
  assert.ok(method('private _renderInspectPanel() {').includes('if (!pageRegion(document) || !this._inspecting) return nothing;'));
  const add = method('private _renderAdd() {');
  assert.ok(add.includes('${this._renderIdentityPanel()}'), 'a new design system keeps the name field in view');
});

test('every new text exists in English, Portuguese and Spanish', () => {
  for (const key of ['tabComponents', 'tabUnsaved', 'tabHits', 'scopeShortOn', 'scopeShortOff']) {
    assert.equal(panel.split(`\n    ${key}:`).length - 1, 1, `${key} in en`);
    assert.equal(panel.split(`\n        ${key}:`).length - 1, 2, `${key} in pt and es`);
  }
});

test('the scope line has no "?" of its own (it read as the tour\'s); the full text is the line\'s tooltip', () => {
  const scope = method('private _renderScopeNote(entry: IDsEntry) {');
  assert.ok(!scope.includes('>?</span>'));
  assert.ok(scope.includes('<div data-tour="ds-scope" title=${`${this.msg.scopeNote}'));
});
