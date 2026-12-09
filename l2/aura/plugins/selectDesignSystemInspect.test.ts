/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystemInspect.test.ts" enhancement="_blank" />
// The Design System's inspect mode takes the clicks of the page (window, capture) only while its panel is on screen:
// switching the Studio level hides the panel without disconnecting it, and the L3 editor must get its clicks back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('selectDesignSystem.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');

function member(start: string): string {
  const from = panel.indexOf(start);
  assert.ok(from >= 0, `missing: ${start}`);
  const rest = panel.slice(from + start.length);
  const end = rest.search(/\n {4}(?:private|public|protected|\/\*\*|\/\/ )/u);
  return rest.slice(0, end < 0 ? undefined : end);
}

test('every inspect listener first checks the panel is still on screen, and stops the mode when it is not', () => {
  const guard = member('private _inspectStillMine(): boolean {');
  assert.ok(guard.includes('if (this.isConnected && this.getClientRects().length > 0) return true;'));
  assert.ok(guard.indexOf('this._stopInspect();') < guard.indexOf('return false;'), 'hidden: the mode stops');
  for (const handler of ['private _onInspectPointer = (e: Event) => {', 'private _onInspectMove = (e: MouseEvent) => {', 'private _onInspectKey = (e: KeyboardEvent) => {']) {
    const body = member(handler);
    const first = body.trim().split('\n')[0].trim();
    assert.equal(first, 'if (!this._inspectStillMine()) return;', `${handler} checks before taking the event`);
  }
  // The event is left untouched when the panel is hidden: preventDefault comes after the check.
  const pointer = member('private _onInspectPointer = (e: Event) => {');
  assert.ok(pointer.indexOf('_inspectStillMine()') < pointer.indexOf('e.preventDefault();'));
});
