# Skill: a molecule group's `configuration.ts`

Use this when you create a **molecule group**, add a **molecule** to a group, or add, rename or remove
a **slot or property** of a molecule.

## The rule: the group, never a molecule

The group's `configuration.ts` describes the **group** and never names a molecule — no tag, no list of
tags. Molecules live in many projects, and whoever creates one may have no access to this project; a
list of tags here would need this file edited for each of them, and such lists drift (one named a
molecule that never had the property).

What is particular to ONE molecule lives in **its own class**, and the Studio asks the registered class:

| fact | where it lives |
|---|---|
| which configured properties it reads | its decorated properties (`elementProperties`) — an entry the class does not declare is hidden |
| which `data-*` configuration attributes it reads | `static dataAttributes = ['data-variant'];` — they are not Lit properties |
| its own default when it differs from the group | the value its field starts with (`currency = 'BRL'`) — read from a fresh instance |
| that it opts into a `scope: 'optIn'` slot order | `static reorderableSlots = ['Column'];` |

A theme variant extends the molecule it restyles, so it inherits all of these.

## The file

```
mls-102020/l2/aura/molecules/skills/<group>/configuration.ts
```

One per group, next to the group's `creation.ts`. It is required — create it with the group, even if
both lists are empty. It exports:

```ts
import type { IMoleculeConfigProp, IMoleculeSlotOrder } from '/_102020_/l2/aura/molecules/shared/configuration.js';

export const group = '<group>';

export const configuration: readonly IMoleculeConfigProp[] = [
  // the design-time properties
] as const;

export const slotOrder: readonly IMoleculeSlotOrder[] = [
  // the slots that can be reordered (optional export)
] as const;
```

## `configuration` — the design-time properties

One entry per property that is **written as a literal attribute when designing the page** (`size="sm"`,
`data-variant="ghost"`, `page-size="20"`), by any molecule of the group.

```ts
{ property: 'pageSize', attribute: 'page-size', type: 'number', default: 0, min: 0 }
```

| field | rule |
|---|---|
| `property` | the Lit property name; the attribute itself when it is not a Lit property (`data-variant`) |
| `attribute` | only when the HTML attribute differs from the property (`icon-position`, `page-size`) |
| `type` | `enum` (closed list), `boolean`, `number`, `text` |
| `values` | `enum` only: the CLOSED list. An open list is `text` with `examples` |
| `default` | the group's default when the attribute is absent; `null` = none. A molecule whose field starts with another value shows its own |
| `examples` | `text` only: suggestions for the field, never a restriction |
| `min` / `max` | `number` only |

**In or out** — is it decided at design time, or is it the page's state/data?

- **In:** layout and look decided once (`selectable`, `pageSize`, `fitHeight`, `size`, `data-variant`).
- **Out:** page data (`page`, `totalItems`, `value`), page state (`disabled`, `loading`, `error`,
  `isEditing`), anything bound with `${…}` in a real page.

Every property you put in `configuration` must also appear in the Configuration table of the group's
`creation.ts`, and some molecule of the group must read it. Write the reason for each ambiguous case in
a comment above the list.

A `data-*` entry is read with `this.getAttribute('data-…')`. Every molecule that reads it lists it in
its class (`static dataAttributes`), and only those show it.

## `slotOrder` — which slots can be reordered, and what moves with them

One entry per slot whose **order among its same-name siblings is what the molecule shows** — a column,
a tab, a step, an option. A slot that is not listed can never be reordered.

```ts
{ slot: 'TableHead', pairs: [{ slot: 'TableCell', within: 'TableRow' }] }
{ slot: 'Column', pairs: [{ slot: 'Cell', within: 'Row' }], scope: 'optIn' }
{ slot: 'Source', pairs: [{ slot: 'Track' }], scope: 'optIn' }
```

| field | rule |
|---|---|
| `slot` | the slot tag exactly as the molecule declares it in `slotTags` |
| `pairs` | slots matched to it **by position**: the one at the same index among its same-name siblings inside each `within` element. Moving `TableHead` 2 moves the 2nd `TableCell` of every `TableRow`. Without `within`, the paired slots are the slot's own siblings: a gallery's `Track` 2 is the caption of its `Source` 2 |
| `scope` | `all` (default): every molecule of the group. `optIn`: only a molecule whose class lists the slot in `static reorderableSlots` |

**Read the molecule's code before declaring a slot**, and confirm:

1. it reads that slot **in order** (`getSlots('Tab')`, `querySelectorAll('Item')`) and shows it in that
   order;
2. whether another slot is matched to it **by position** — that is a pair. Look for an index used across
   two lists: `cells[columnIndex]`, `columns[cellIndex]`, `row.cells[colIndex]`. A slot matched by a
   **name** (`key`, `field`) is not a pair;
3. when only some molecules of the group behave like this, use `scope: 'optIn'` and add
   `static reorderableSlots = ['<slot>'];` to the class of each one that does.

A wrong pair moves the wrong content, so never declare one without finding that index in the code.

**Leave a slot out** (or out of a molecule's opt-in), and say why in the comment, when its order is not
what the user would be moving:

- the molecule finds things **inside** the slot instead of by position (a calendar that looks for the
  date in the cells' content);
- the molecule **transforms** the slots into something else (a kanban that turns rows into lanes and
  cells into cards);
- the slot is almost always **data** (`Point`, `Node`, `Suggestion`, a `Row` inside a `${…map()}`).

## `slotLabels` — what names an item of a slot (optional)

The Studio's Slots tree names each item of a slot so same-name siblings can be told apart. Its generic
rule, in order: the naming attributes (`title`, `label`, `aria-label`, `alt`, `name`), the element's
text (or the text the molecule shows for a live slot), an address (`src`, `href`, `poster`) by its file
name, then the first other attribute that is not technical, `data-*` or `aria-*`.

Declare `slotLabels` only for a slot the rule names badly. The listed attributes are tried first, in
order:

```ts
export const slotLabels = { Source: ['alt', 'src'] };
```

It is per group, like the rest of this file: a slot's attributes are part of the group's contract.

## What to do

**A new group**

1. Create `skills/<group>/configuration.ts` with `group` and `configuration` (an empty list is valid).
2. List its design-time properties, each one also in the `creation.ts` Configuration table.
3. If its molecules have slots that repeat with meaningful order, add `slotOrder`.

**A new molecule in an existing group** — nothing in this file changes. In the molecule's class:

1. Properties: read every configured property it supports under the group's attribute. Its own
   default is the value its field starts with. A `data-*` it reads goes in `static dataAttributes`.
2. Slot order: every `scope: 'all'` entry applies to it, so it must declare those slots (and their pair
   slots and `within`) and read them the same way. For an `optIn` entry, declare
   `static reorderableSlots` only if it reads the slot by position.
3. A new repeatable slot whose order matters: add it to `slotOrder` here.

The molecule agents (new molecule, improve molecule) get a prompt section generated from this file and
a gate that checks these declarations, so a molecule they write is born with them.

**A slot or property renamed or removed** — update every entry of the group's `configuration.ts` that
names it, and the classes that declare it.

## Comments in the file

Say **what** holds and **why**, from the code: "every table reads the cells of a row by position against
the headers (`cells[columnIndex]`)". No task ids, no dates, and no molecule tags.
