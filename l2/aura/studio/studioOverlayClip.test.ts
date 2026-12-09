/// <mls fileReference="_102020_/l2/aura/studio/studioOverlayClip.test.ts" enhancement="_blank" />
// The marking layer is cut to where the page is visible: a selection scrolled out of the page's scroll area must not
// be drawn over the tab bar or the header.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { clipsOverflow, intersectBoxes, overlayClipPath } from '/_102020_/l2/aura/studio/studioOverlayClip.js';

const viewport = { width: 2000, height: 800 };

test('the layer is cut to the visible area of the page', () => {
  // The page scrolls below the tab bar (135 px) and fills the rest of the window.
  assert.equal(overlayClipPath({ top: 135, left: 8, right: 2000, bottom: 800 }, viewport), 'inset(135px 0px 0px 8px)');
});

test('no cut when the area is the whole viewport or nothing is bound', () => {
  assert.equal(overlayClipPath({ top: 0, left: 0, right: 2000, bottom: 800 }, viewport), 'none');
  assert.equal(overlayClipPath(null, viewport), 'none');
});

test('an area larger than the viewport is cut at the viewport, never a negative inset', () => {
  assert.equal(overlayClipPath({ top: -50, left: -10, right: 2100, bottom: 900 }, viewport), 'none');
});

test('an empty area (the page scrolled away or hidden) hides the whole layer', () => {
  assert.equal(overlayClipPath({ top: 300, left: 0, right: 2000, bottom: 300 }, viewport), 'inset(50% 50% 50% 50%)');
});

test('ancestors that clip narrow the area; visible overflow does not clip', () => {
  assert.deepEqual(intersectBoxes({ top: 0, left: 0, right: 2000, bottom: 800 }, { top: 135, left: 8, right: 1990, bottom: 900 }),
    { top: 135, left: 8, right: 1990, bottom: 800 });
  assert.ok(clipsOverflow('auto') && clipsOverflow('hidden') && clipsOverflow('scroll') && clipsOverflow('clip'));
  assert.ok(!clipsOverflow('visible') && !clipsOverflow(''));
});

test('every drawing of the marking layer cuts it first', () => {
  const editor = readFileSync(new URL('studioEditor.ts', import.meta.url), 'utf8').replace(/\r\n/gu, '\n');
  for (const start of ['private drawSelection(): void {', 'private drawHoverRect(', 'private drawBoxModel(el: HTMLElement): void {', "private drawDropLine(sibling: HTMLElement, side: 'before' | 'after'): void {"]) {
    const from = editor.indexOf(start);
    assert.ok(from >= 0, start);
    const body = editor.slice(from, editor.indexOf('\n  }\n', from));
    assert.ok(body.includes('this.clipOverlay();'), `${start} cuts the layer`);
  }
  assert.ok(editor.includes("const area = this.host?.isConnected ? visibleArea(this.host) : null;"));
});
