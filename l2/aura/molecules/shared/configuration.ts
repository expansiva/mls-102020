/// <mls fileReference="_102020_/l2/aura/molecules/shared/configuration.ts" enhancement="_blank"/>

// Typed configuration for each molecule group — the properties that are decided when designing the
// page and written as literal attributes (size="sm", data-variant="ghost").
//
// WHY THIS FILE EXISTS
// The group contracts carry a "Configuration" table in Markdown that the LLM reads when generating
// molecules. That text is authoritative for generation but cannot support reliable extraction: open
// lists are read as closed, page-state props mix with visual ones, attribute names may differ from
// property names. Rather than parsing the table at runtime, each group ships a hand-written
// `configuration.ts` next to `creation.ts`, and this file holds the shared type and the helpers.
//
// The Markdown table in the contract continues unchanged — it is what the LLM reads. A test in
// `configuration.test.ts` keeps the two in sync.
//
// THE GROUP, NEVER A MOLECULE
// A group's `configuration.ts` describes the GROUP's contract and never names a molecule. Molecules
// live in many projects (the library, a project's own copies, new ones made by the agents), and a
// list of tags kept here would need this project edited for every one of them — and drifts (a list
// named a molecule that never had the property). What is particular to a molecule comes from the
// molecule's own class, which travels with it:
// - whether it reads a property: the class declares it (`elementProperties`, read by the Studio);
// - whether it reads a `data-*` attribute (not a Lit property, so `elementProperties` cannot say):
//   `static dataAttributes = ['data-variant']` on the class;
// - the default it uses: the class's initial value (`withMoleculeDefaults`);
// - whether a slot of an opt-in pair can be reordered: `static reorderableSlots` on the class.

export interface IMoleculeConfigProp {
  /** Lit property name, or the attribute itself when it is not a Lit property (`data-variant`). */
  property: string;
  /** Only when the HTML attribute name differs from the Lit property name: `icon-position`, `data-variant`. */
  attribute?: string;
  type: 'enum' | 'boolean' | 'number' | 'text';
  /** `enum` only: the CLOSED list. A value outside it the molecule does not understand. */
  values?: readonly string[];
  /**
   * What the group's molecules use when the attribute is absent. `null` = no default. A molecule that
   * starts with another value says so in its own class (`withMoleculeDefaults`).
   */
  default: string | number | boolean | null;
  /** `text` only: suggestions for the editor field — NOT a restriction (`autocomplete`, `mask`). */
  examples?: readonly string[];
  /** `number` only. */
  min?: number;
  max?: number;
}

/**
 * Returns the configuration for a group, loaded on-demand from the group's own `configuration.ts`.
 * Returns an empty list when the group has no file — no error, no throw.
 */
export async function loadGroupConfiguration(group: string): Promise<readonly IMoleculeConfigProp[]> {
  try {
    const mod = await import(`/_102020_/l2/aura/molecules/skills/${group}/configuration.js`);
    return Array.isArray(mod.configuration) ? mod.configuration : [];
  } catch {
    return [];
  }
}

/** The static field a molecule's class lists the `data-*` configuration attributes it reads in. */
export const DATA_ATTRIBUTES_FIELD = 'dataAttributes';

/** A static list of names on a molecule's class (inherited ones included); anything else reads as none. */
function staticNames(ctor: unknown, field: string): readonly string[] {
  if (!ctor || (typeof ctor !== 'function' && typeof ctor !== 'object')) return [];
  const value = (ctor as Record<string, unknown>)[field];
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : [];
}

/** The `data-*` configuration attributes a molecule's class says it reads (`static dataAttributes`). */
export function dataAttributesOf(ctor: unknown): readonly string[] {
  return staticNames(ctor, DATA_ATTRIBUTES_FIELD);
}

/**
 * The default a molecule's class starts a property with, when it is one this entry can use: a value
 * of the entry's type (an `enum` one of its closed list), never `undefined`, `null` or an empty text
 * (an absent `@propertyDataSource` reads as `''`, which says nothing about the molecule). Undefined
 * when the class says nothing usable: the group's default stands.
 */
export function moleculeDefault(prop: IMoleculeConfigProp, value: unknown): IMoleculeConfigProp['default'] | undefined {
  if (value === undefined || value === null) return undefined;
  if (prop.type === 'boolean') return typeof value === 'boolean' ? value : undefined;
  if (prop.type === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  if (prop.type === 'enum') return prop.values?.includes(value) ? value : undefined;
  return value === '' ? undefined : value;
}

/**
 * The group's configuration with the defaults ONE molecule uses: `read(property)` is the value its
 * class starts with (a fresh instance, never connected). `ml-enter-money-br` starts `currency` as
 * `BRL` where its group says `USD`. A `data-*` is an attribute, not a property: it keeps the group's.
 */
export function withMoleculeDefaults(
  list: readonly IMoleculeConfigProp[],
  read: (property: string) => unknown,
): IMoleculeConfigProp[] {
  return list.map((prop) => {
    if (prop.property.startsWith('data-')) return prop;
    let value: unknown;
    try {
      value = read(prop.property);
    } catch {
      return prop;
    }
    const own = moleculeDefault(prop, value);
    return own === undefined || own === prop.default ? prop : { ...prop, default: own };
  });
}

// ─── Slot order ──────────────────────────────────────────────────────────────
//
// Which slots of a group can be REORDERED in the Studio, and which ones move together. Declared here,
// per group, because it is a design decision of the molecule the Studio cannot guess: a table pairs its
// header with the cell at the same position in every row (`TableHead` 2 is the column of the 2nd
// `TableCell`), so moving only the header would swap the title and leave the content behind.
//
// Opt-in: a slot that is not listed is never offered a move. A group without `slotOrder` has none.
// An entry with `scope: 'optIn'` holds only for the molecules that say so in their own class
// (`static reorderableSlots = ['Column']`): in the same group, a card grid shows each row's cells by
// the position of the columns, while a kanban turns rows into lanes — moving a column there would
// move nothing the user sees.

export interface IMoleculeSlotOrder {
  /** A slot whose order among its same-name siblings is what the molecule shows (a column, a tab, a step). */
  slot: string;
  /**
   * Slots matched to it BY POSITION, moved with it: the one at the same index among its same-name
   * siblings inside each `within` element (each `TableRow` that holds `TableCell`s). Without `within`,
   * the paired slots are the slot's own siblings (a gallery's `Track` i captions its `Source` i).
   */
  pairs?: readonly { slot: string; within?: string }[];
  /**
   * `all` (the default): every molecule of the group. `optIn`: only a molecule whose class lists the
   * slot in `static reorderableSlots`.
   */
  scope?: 'all' | 'optIn';
}

/** The static field a molecule's class declares its opt-in reorderable slots with. */
export const REORDERABLE_SLOTS_FIELD = 'reorderableSlots';

/**
 * The slot order of a group, loaded on demand from its `configuration.ts` (`export const slotOrder`).
 * A group without the file or without the export answers an empty list — no error, no throw.
 */
export async function loadGroupSlotOrder(group: string): Promise<readonly IMoleculeSlotOrder[]> {
  try {
    const mod = await import(`/_102020_/l2/aura/molecules/skills/${group}/configuration.js`);
    return Array.isArray(mod.slotOrder) ? mod.slotOrder : [];
  } catch {
    return [];
  }
}

/**
 * The slots a molecule's class opts into (`static reorderableSlots`), inherited ones included — a theme
 * variant extends the molecule it restyles. Anything but a list of names reads as none.
 */
export function reorderableSlotsOf(ctor: unknown): readonly string[] {
  return staticNames(ctor, REORDERABLE_SLOTS_FIELD);
}

/**
 * The entries a molecule reads: every `all` entry, and an `optIn` one when its class lists the slot
 * (`reorderable`, from `reorderableSlotsOf`). Slot names compare case-insensitively, as tag names do.
 */
export function slotOrderFor(list: readonly IMoleculeSlotOrder[], reorderable: readonly string[]): readonly IMoleculeSlotOrder[] {
  const opted = new Set(reorderable.map((name) => name.toLowerCase()));
  return list.filter((entry) => entry.scope !== 'optIn' || opted.has(entry.slot.toLowerCase()));
}

// ─── Slot labels ─────────────────────────────────────────────────────────────
//
// What names one item of a slot in the Studio's Slots tree, where the tag alone reads `Source 1, 2, 3`.
// The Studio has a generic rule (naming attributes, the text, a file name, any other attribute); a group
// whose slot the rule names badly says which attributes name it, in order — e.g.
// `export const slotLabels = { Source: ['alt', 'src'] }`. Per group, because a slot's attributes are
// part of the group's contract: the answer is the same for every molecule that has the slot.

export type IMoleculeSlotLabels = Readonly<Record<string, readonly string[]>>;

/** The slot labels of a group (`export const slotLabels`); an empty map when it declares none. */
export async function loadGroupSlotLabels(group: string): Promise<IMoleculeSlotLabels> {
  try {
    const mod = await import(`/_102020_/l2/aura/molecules/skills/${group}/configuration.js`);
    const labels = mod.slotLabels;
    return labels && typeof labels === 'object' && !Array.isArray(labels) ? labels : {};
  } catch {
    return {};
  }
}

/** The attributes that name one slot, by slot name compared case-insensitively; empty when none. */
export function slotLabelsFor(labels: IMoleculeSlotLabels, slot: string): readonly string[] {
  const key = Object.keys(labels).find((name) => name.toLowerCase() === slot.toLowerCase());
  const list = key ? labels[key] : undefined;
  return Array.isArray(list) ? list.filter((name): name is string => typeof name === 'string' && name.length > 0) : [];
}
