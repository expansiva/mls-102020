/// <mls fileReference="_102020_/l2/aura/studio/studioSlotHint.ts" enhancement="_blank" />
// What names a molecule's slot element in the picker's Slots tree — the tag name alone reads
// `TableHead 1, 2, 3`; the hint is what tells them apart (`Nome`, `Tarefas abertas`).

/** The slot tags a molecule declares (`slotTags`), upper-cased as `tagName` reads; null when it declares none. */
export function slotTagsOf(el: Element): Set<string> | null {
  const tags = (el as unknown as { slotTags?: unknown }).slotTags;
  if (!Array.isArray(tags) || !tags.length) return null;
  return new Set(tags.map((tag) => String(tag).toUpperCase()));
}

/** The molecule a node belongs to: its nearest ancestor that declares slot tags. */
export function ownerMolecule(node: Element): Element | null {
  for (let at = node.parentElement; at; at = at.parentElement) {
    if (slotTagsOf(at)) return at;
  }
  return null;
}

/** Attributes that NAME an element, in the order they are trusted. */
const NAMING_ATTRIBUTES = ['title', 'label', 'aria-label', 'alt', 'name'];
/** Attributes holding an address: shown by their file name. */
const ADDRESS_ATTRIBUTES = ['src', 'href', 'poster'];
/** Attributes that say how an element works, never which one it is. */
const TECHNICAL_ATTRIBUTES = new Set(['class', 'style', 'id', 'type', 'slot', 'role', 'tabindex', 'hidden', 'dir', 'lang', 'kind', 'is']);

/** `https://x/img/photo-1.jpg?w=200` → `photo-1.jpg`; a value with no path stays as it is. */
export function fileLabel(address: string): string {
  const path = address.split(/[?#]/u)[0].replace(/\/+$/u, '');
  const last = path.slice(path.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(last) || address;
  } catch {
    return last || address;
  }
}

/**
 * What tells a slot from its same-name siblings in the panel's tree, cut short.
 *
 * In order:
 *  1. the attributes the GROUP says name this slot (`slotLabels` of its configuration), when it says;
 *  2. a naming attribute: a `<Tab title="…">` is named by its `title`, and its text is the tab's
 *     CONTENT — two tabs with the same paragraph would read the same;
 *  3. the slot's own text (a `<TableHead>`'s is its column title), only for a slot with no slot inside
 *     it: a `<TableRow>` would read as all of its cells glued together. A LIVE slot's children were
 *     moved into what the molecule renders, so the element itself is empty: `projected` answers the
 *     text the molecule shows for it (see projectedSlotText);
 *  4. an address (`src`, `href`), by its file name — a `<Source>` has nothing else;
 *  5. the first other attribute with a value, leaving out the technical ones and `data-*`/`aria-*`.
 */
export function slotHint(
  el: HTMLElement,
  tags: Set<string>,
  projected: () => string = () => '',
  labels: readonly string[] = [],
): string {
  const cut = (text: string): string => (text.length > 24 ? `${text.slice(0, 24)}…` : text);
  const tidy = (text: string): string => text.replace(/\s+/gu, ' ').trim();
  const read = (attribute: string): string => {
    const value = tidy(el.getAttribute(attribute) ?? '');
    return value && ADDRESS_ATTRIBUTES.includes(attribute.toLowerCase()) ? fileLabel(value) : value;
  };

  for (const attribute of [...labels, ...NAMING_ATTRIBUTES]) {
    const named = read(attribute);
    if (named) return cut(named);
  }
  if (Array.from(el.children).some((child) => tags.has(child.tagName))) return '';
  const own = tidy(el.textContent ?? '');
  if (own) return cut(own);
  let shown = '';
  try {
    shown = tidy(projected());
  } catch {
    // A molecule mid-update answers nothing useful; the attributes below still may.
  }
  if (shown) return cut(shown);
  for (const attribute of ADDRESS_ATTRIBUTES) {
    const address = read(attribute);
    if (address) return cut(address);
  }
  for (const name of el.getAttributeNames?.() ?? []) {
    const lower = name.toLowerCase();
    if (TECHNICAL_ATTRIBUTES.has(lower) || lower.startsWith('data-') || lower.startsWith('aria-')) continue;
    const value = read(name);
    if (value) return cut(value);
  }
  return '';
}

/**
 * The text a molecule shows for one of its slot elements after projecting it.
 *
 * A slot projected by element (`renderLiveSlotFrom`, a table's header and cells) is answered by the
 * molecule itself (`getLiveText`, the same read its sorting uses). A slot projected by its tag name
 * (`renderLiveSlot`) has one anchor per tag, so only a slot with no same-name sibling can be matched
 * to it. Empty when nothing was projected.
 */
export function projectedSlotText(molecule: Element, el: Element): string {
  const getLiveText = (molecule as unknown as { getLiveText?: (source: Element) => string }).getLiveText;
  const byRef = typeof getLiveText === 'function' ? getLiveText.call(molecule, el) : '';
  if (byRef && byRef.trim()) return byRef;
  const sameName = Array.from(el.parentElement?.children ?? []).filter((child) => child.tagName === el.tagName);
  if (sameName.length > 1) return '';
  const name = el.tagName.toUpperCase();
  const anchor = Array.from(molecule.querySelectorAll('[data-ml-live-slot]'))
    .find((candidate) => (candidate.getAttribute('data-ml-live-slot') ?? '').toUpperCase() === name && ownerMolecule(candidate) === molecule);
  // Element.textContent joins text nodes only — Lit's comment markers stay out.
  return anchor?.textContent ?? '';
}
