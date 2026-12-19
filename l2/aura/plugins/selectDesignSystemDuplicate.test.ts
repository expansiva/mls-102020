/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemDuplicate.test.ts" enhancement="_blank" />
// Duplicate a design system: the card's action opens "New" holding a copy (through the draft of "New"), and saving
// refuses a name another design system already uses.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return panel.slice(from, panel.indexOf('\n    }\n', from));
}

test('the card offers Duplicate, always visible, without opening the design system', () => {
  const card = method('private _renderDsCard(entry: IDsEntry) {');
  assert.ok(card.includes('@click=${(e: Event) => { e.stopPropagation(); this._duplicate(entry); }}'));
  assert.ok(!card.includes('opacity-0'), 'always visible: hidden until hover, nobody found it');
});

test('the copy is the entry loaded as in the editor, with a free name, cached as the draft of "New"', () => {
  const copy = method('private _startCopy(entry: IDsEntry): void {');
  const order = ['this._loadFromEntry(entry);', 'nextCopyName(entry.name, this._entries.map(e => e.name))', 'this._copyOf = entry.name;',
    'this._cacheDraft();', 'this._editingKey = null;', 'this._dispatchSelect(this._customKey);'];
  let at = -1;
  for (const step of order) {
    const i = copy.indexOf(step);
    assert.ok(i > at, step);
    at = i;
  }
  assert.ok(method('private _cacheDraft(): void {').includes('copyOf: this._copyOf ?? undefined,'));
  assert.ok(method('private _restoreDraft(cache: IDsDraftCache): void {').includes('this._copyOf = cache.copyOf ?? null;'));
});

test('an unsaved draft in "New" is not replaced without asking', () => {
  const dup = method('private _duplicate(entry: IDsEntry): void {');
  assert.ok(dup.includes('if (_draftCache && _draftCache.projectId === this.projectId) { this._dupConfirm = entry; return; }'));
  assert.ok(method('private _renderAll() {').includes('this._renderDupConfirm(this._dupConfirm)'));
});

test('"New" says it is a copy and can start from scratch; an AI draft or the blank starter is not a copy', () => {
  const add = method('private _renderAdd() {');
  assert.ok(add.includes("this.msg.copyOf.replace('{n}', this._copyOf)"));
  assert.ok(add.includes('@click=${() => this._discardDraft()}>${this.msg.startFromScratch}'));
  assert.ok(method('private _loadStarter(): void {').includes('this._copyOf = null;'));
  assert.ok(method('private _loadDraftTokens(').includes('this._copyOf = null;'));
});

test('saving refuses a name another design system uses — new or renamed', () => {
  const save = method('private async _onSave(): Promise<void> {');
  assert.ok(save.includes('const others = this._entries.filter(e => this._isAdd || e.key !== this._selectedEntry?.key).map(e => e.name);'));
  assert.ok(save.includes('this._nameTaken = isNameTaken(name, others);'));
  assert.ok(save.includes('if (!name || this._nameTaken) {'));
  assert.ok(method('private _renderNameField() {').includes('this._nameTaken ? this.msg.nameTaken : this.msg.nameRequired'));
});

test('every new text exists in English, Portuguese and Spanish', () => {
  for (const key of ['duplicate', 'duplicateHint', 'copyOf', 'startFromScratch', 'dupReplaceDraft', 'dupReplace', 'dupCancel', 'nameTaken', 'untitledDraft']) {
    assert.equal(panel.split(`\n    ${key}:`).length - 1, 1, `${key} in en`);
    assert.equal(panel.split(`\n        ${key}:`).length - 1, 2, `${key} in pt and es`);
  }
});
