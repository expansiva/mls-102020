/// <mls fileReference="_102020_/l2/aura/studio/studioKeepSelection.test.ts" enhancement="_blank" />
// Leaving the edit level disarms the editor (setMode('off')) on the same host; coming back re-arms it. The selection's
// position survives the disarm, so the re-arm selects the same element again — never while off, never on another host.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const editor = readFileSync(new URL('studioEditor.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function method(start: string): string {
  const from = editor.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  return editor.slice(from, editor.indexOf('\n  }\n', from));
}

test('disarming keeps the position and drops only the element', () => {
  const setMode = method('public setMode(mode: StudioEditMode): void {');
  const off = setMode.slice(setMode.indexOf("if (mode === 'off') {"), setMode.indexOf('if (wasOff) {'));
  assert.ok(off.includes('this.selectedEl = null;'));
  assert.ok(!off.includes('this.selectedPath = null;'), 'the position survives the disarm');
});

test('re-arming selects the kept position again, when the page is on screen', () => {
  const setMode = method('public setMode(mode: StudioEditMode): void {');
  const rearm = setMode.slice(setMode.indexOf('if (wasOff) {'));
  assert.ok(rearm.includes('if (this.selectedPath && !this.overlayHidden) this.restoreSelection(this.selectedPath, 0);'));
});

test('coming back on screen restores only while armed', () => {
  const visible = method('public setOverlayVisible(visible: boolean): void {');
  assert.ok(visible.includes("} else if (this.selectedPath && this.mode !== 'off') {"));
});

test('detaching (another host, another app tab) forgets the position', () => {
  const detach = method('public detach(): void {');
  assert.ok(detach.includes('this.selectedPath = null;'));
});

test('a page swapped while away already drops the position', () => {
  const watch = method('private watchHost(host: HTMLElement): void {');
  assert.ok(watch.includes('this.selectedPath = null;'));
});
