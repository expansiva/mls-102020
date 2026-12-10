/// <mls fileReference="_102020_/l2/aura/studio/studioOverlayClip.ts" enhancement="_blank" />
// The editor's marking layer (hover, selection, box model, drop line) is a `position: fixed` layer on the body, drawn
// in viewport coordinates. It has no clipping ancestor, so a selected element scrolled out of the page's scroll area
// kept its box drawn on top of the tab bar and the header. This module finds the part of the viewport where the page
// is actually visible, and turns it into a `clip-path` for the layer.

export interface ClipBox {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

/** The common part of two boxes; may be empty (right <= left or bottom <= top). */
export function intersectBoxes(a: ClipBox, b: ClipBox): ClipBox {
  return {
    top: Math.max(a.top, b.top),
    left: Math.max(a.left, b.left),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  };
}

/** Whether an `overflow` value clips its content. */
export function clipsOverflow(value: string): boolean {
  return value !== '' && value !== 'visible';
}

/**
 * The layer's `clip-path` for the visible area. `none` when there is no area to go by (nothing bound) or it covers
 * the whole viewport; an empty area hides everything.
 */
export function overlayClipPath(visible: ClipBox | null, viewport: { width: number; height: number }): string {
  if (!visible) return 'none';
  const top = Math.max(0, visible.top);
  const left = Math.max(0, visible.left);
  const right = Math.max(0, viewport.width - visible.right);
  const bottom = Math.max(0, viewport.height - visible.bottom);
  if (visible.right <= visible.left || visible.bottom <= visible.top) return 'inset(50% 50% 50% 50%)';
  if (top === 0 && left === 0 && right === 0 && bottom === 0) return 'none';
  const px = (n: number) => `${Math.round(n * 100) / 100}px`;
  return `inset(${px(top)} ${px(right)} ${px(bottom)} ${px(left)})`;
}

/**
 * The part of the viewport where `el` can be seen: the viewport cut by every ancestor (and `el` itself) whose
 * overflow clips. Crosses shadow roots through their host.
 */
export function visibleArea(el: Element, win: Window = window): ClipBox {
  let area: ClipBox = { top: 0, left: 0, right: win.innerWidth, bottom: win.innerHeight };
  let node: Element | null = el;
  while (node) {
    if (node !== node.ownerDocument.documentElement) {
      const style = win.getComputedStyle(node);
      if (clipsOverflow(style.overflowX) || clipsOverflow(style.overflowY)) {
        const r = node.getBoundingClientRect();
        area = intersectBoxes(area, { top: r.top, left: r.left, right: r.right, bottom: r.bottom });
      }
    }
    const parent: Element | null = node.parentElement;
    if (parent) node = parent;
    else {
      const root = node.getRootNode();
      node = root instanceof ShadowRoot ? root.host : null;
    }
  }
  return area;
}
