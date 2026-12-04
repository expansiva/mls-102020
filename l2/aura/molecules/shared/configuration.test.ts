/// <mls fileReference="_102020_/l2/aura/molecules/shared/configuration.test.ts" enhancement="_blank"/>

// Guards that keep the 30 `skills/<group>/configuration.ts` files aligned with:
// (a) their group's creation contract (`creation.ts`), and
// (b) the actual Lit properties declared in the 102040 molecules.
//
// WHY TEXT-READS, NOT IMPORTS
// The molecule sources live in a sibling project (102040) and cannot be imported without a module
// resolver aware of the store. Text reads are enough for the structural checks below.
//
// WHY THIS FILE IS HAND-WRITTEN
// The same reason as `configuration.ts` itself: it verifies the hand-written data, so it must be
// hand-written too, and survive any molecule regeneration without being overwritten.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATA_ATTRIBUTES_FIELD,
  REORDERABLE_SLOTS_FIELD,
  slotOrderFor,
  withMoleculeDefaults,
  type IMoleculeConfigProp,
  type IMoleculeSlotOrder,
} from '/_102020_/l2/aura/molecules/shared/configuration.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILLS_DIR = join(HERE, '..', 'skills');
const MOLECULES_ROOT = join(HERE, '..', '..', '..', '..', '..', 'mls-102040', 'l2', 'molecules');

// ─── helpers ────────────────────────────────────────────────────────────────

/**
 * Attribute name for a prop: the `attribute` field if set, else Lit's rule — the property name
 * LOWERCASED, never kebab-cased. `@propertyDataSource({ type: String }) inputType` observes
 * `inputtype`; reading it as `input-type` is how a molecule that ignores the group's attribute went
 * unnoticed (TASK-102020-picker-molecule-properties).
 */
function attrOf(prop: IMoleculeConfigProp): string {
  return (prop.attribute ?? prop.property).toLowerCase();
}

/**
 * Every `@propertyDataSource` of a molecule's source, with the attribute Lit observes for it — what
 * `elementProperties` would say at runtime, read as text.
 */
function declaredAttributes(text: string): Map<string, string> {
  const declared = new Map<string, string>();
  const decl = /@propertyDataSource\((\{[^}]*\})?\)\s*(?:(?:public|private|protected|declare|override|readonly)\s+)*(\w+)/gu;
  for (const match of text.matchAll(decl)) {
    const attribute = /attribute:\s*['"]([^'"]+)['"]/u.exec(match[1] ?? '')?.[1];
    declared.set(match[2], (attribute ?? match[2]).toLowerCase());
  }
  return declared;
}

/**
 * The default each `@propertyDataSource` field is initialised with, when it is a plain literal
 * (`= 'md'`, `= 0`, `= false`). Anything else (an array, a call, no initialiser) is left out: there is
 * nothing to compare.
 */
function declaredDefaults(text: string): Map<string, string | number | boolean> {
  const defaults = new Map<string, string | number | boolean>();
  const decl = /@propertyDataSource\((?:\{[^}]*\})?\)\s*(?:(?:public|private|protected|declare|override|readonly)\s+)*(\w+)\s*[!?]?\s*(?::\s*[^=;\n]+?)?\s*=\s*([^;\n]+?)\s*;/gu;
  for (const match of text.matchAll(decl)) {
    const raw = match[2];
    const quoted = /^(['"])(.*)\1$/u.exec(raw);
    if (quoted) defaults.set(match[1], quoted[2]);
    else if (raw === 'true' || raw === 'false') defaults.set(match[1], raw === 'true');
    else if (/^-?\d+(\.\d+)?$/u.test(raw)) defaults.set(match[1], Number(raw));
  }
  return defaults;
}

/** The tag of a molecule of a group's folder: `grouptriggeraction--ml-button-standard`. */
function tagOf(group: string, name: string): string {
  return `${group.toLowerCase()}--${name}`;
}

/** A `static <field> = ['a', 'b']` list of a molecule's source, comments stripped; empty when absent. */
function staticList(text: string, field: string): string[] {
  const list = new RegExp(String.raw`static\s+` + field + String.raw`\s*(?::[^=]+)?=\s*\[([^\]]*)\]`, 'u').exec(text)?.[1];
  if (!list) return [];
  return [...list.replace(/\/\/[^\n]*/gu, '').matchAll(/['"]([^'"]+)['"]/gu)].map((m) => m[1]);
}

/**
 * Molecules that read a configured property under ANOTHER attribute than their group's, measured on
 * 2026-10-21. The picker writes the attribute the registered class observes (reconcileWithRuntime),
 * so these work there — but a page or an agent following the group's contract writes an attribute the
 * molecule ignores. Listed so a NEW divergence breaks the guard; each one is checked to still be one.
 */
const KNOWN_ATTRIBUTE_DIVERGENCES: Record<string, string> = {
  'groupEnterText/ml-enter-text.inputType': 'inputtype',
  'groupEnterTimeInterval/ml-work-shift-interval.hour12': 'hour-12',
  'groupEnterTimeInterval/ml-enter-time-interval.minTime': 'mintime',
  'groupEnterTimeInterval/ml-enter-time-interval.maxTime': 'maxtime',
  'groupTriggerAction/ml-kebab-action-trigger.iconPosition': 'iconposition',
};

/** Load the configuration from a group's `configuration.ts` (text-parsed, no eval). */
function loadGroupConfig(group: string): readonly IMoleculeConfigProp[] | null {
  const path = join(SKILLS_DIR, group, 'configuration.ts');
  if (!existsSync(path)) return null;
  // Dynamically require the compiled JS counterpart when running under Node's test runner.
  // Under MLS the test runner serves the `.js` from the `.ts` source via the store build.
  // Here we evaluate the TS source as a module.
  const text = readFileSync(path, 'utf8');
  // Extract the `configuration = [...]` literal by running it. Fallback: return null.
  try {
    // Locate the start of the array literal after the type annotation.
    const headerRe = /export const configuration:\s*readonly\s+IMoleculeConfigProp\[\]\s*=\s*\[/;
    const headerMatch = headerRe.exec(text);
    if (!headerMatch) return null;
    // Walk forward from the opening `[`, tracking bracket depth to find the matching `]`.
    const start = headerMatch.index + headerMatch[0].length - 1; // index of `[`
    let depth = 0;
    let end = start;
    for (let i = start; i < text.length; i++) {
      if (text[i] === '[') depth++;
      else if (text[i] === ']') { depth--; if (depth === 0) { end = i; break; } }
    }
    const literal = text.slice(start, end + 1);
    // eslint-disable-next-line no-new-func
    return new Function(`return ${literal}`)() as readonly IMoleculeConfigProp[];
  } catch {
    return null;
  }
}

/** Read the creation contract text for a group.
 *  Creation contracts are TypeScript template literals whose backticks are escaped as \`.
 *  We normalise them to plain backticks so the search below can find `prop` uniformly.
 */
function creationText(group: string): string {
  const path = join(SKILLS_DIR, group, 'creation.ts');
  if (!existsSync(path)) return '';
  return readFileSync(path, 'utf8').replace(/\\`/g, '`');
}

/**
 * Return all `.ts` source texts in the 102040 molecule folder for a group.
 * The folder name is the lowercase form of the group (e.g. `grouptriggeraction`).
 */
function moleculeSources(group: string): Array<{ name: string; text: string }> {
  const folder = join(MOLECULES_ROOT, group.toLowerCase());
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.endsWith('.defs.ts'))
    .map((f) => ({
      name: f.replace(/\.ts$/, ''),
      text: readFileSync(join(folder, f), 'utf8'),
    }))
    .filter((m) => m.text.includes('@propertyDataSource') || m.text.includes('getAttribute'));
}

/** 30 known groups (filesystem truth). */
const GROUPS = readdirSync(SKILLS_DIR).filter((d) => {
  try { return statSync(join(SKILLS_DIR, d)).isDirectory(); } catch { return false; }
}).sort();

// ─── guard 1: every group has a configuration.ts ────────────────────────────

test('every group directory has a configuration.ts', () => {
  const missing = GROUPS.filter((g) => !existsSync(join(SKILLS_DIR, g, 'configuration.ts')));
  assert.deepEqual(missing, [], `missing configuration.ts for groups: ${missing.join(', ')}`);
});

// ─── guard 2: internal type coherence (enum/text/number/boolean rules) ───────

for (const group of GROUPS) {
  test(`${group}: configuration type rules`, () => {
    const config = loadGroupConfig(group);
    assert.ok(config !== null, `could not parse configuration.ts for ${group}`);

    for (const prop of config) {
      if (prop.type === 'enum') {
        assert.ok(
          Array.isArray(prop.values) && prop.values.length > 0,
          `${group}.${prop.property}: enum must have non-empty values`,
        );
        if (prop.default !== null) {
          assert.ok(
            (prop.values as readonly string[]).includes(prop.default as string),
            `${group}.${prop.property}: default '${prop.default}' not in values ${JSON.stringify(prop.values)}`,
          );
        }
      }
      if (prop.type === 'text') {
        assert.equal(
          prop.values,
          undefined,
          `${group}.${prop.property}: text props must not have values (use examples for suggestions)`,
        );
      }
      assert.ok(
        ['enum', 'boolean', 'number', 'text'].includes(prop.type),
        `${group}.${prop.property}: unknown type '${prop.type}'`,
      );
    }
  });
}

// ─── guard 3: no duplicate properties within a group ─────────────────────────

for (const group of GROUPS) {
  test(`${group}: no duplicate properties`, () => {
    const config = loadGroupConfig(group);
    if (!config) return;
    const seen = new Set<string>();
    for (const prop of config) {
      assert.ok(!seen.has(prop.property), `${group}: property '${prop.property}' appears twice`);
      seen.add(prop.property);
    }
  });
}

// ─── guard 4: every property appears in the creation contract ─────────────────

for (const group of GROUPS) {
  test(`${group}: every property is cited in the creation contract`, () => {
    const config = loadGroupConfig(group);
    if (!config || config.length === 0) return;
    const contract = creationText(group);
    assert.ok(contract.length > 0, `no creation.ts found for ${group}`);

    for (const prop of config) {
      const attr = attrOf(prop);
      // Accept either the camelCase property name or the attribute name in any table row.
      const mentioned = contract.includes(`\`${prop.property}\``) || contract.includes(`\`${attr}\``);
      assert.ok(
        mentioned,
        `${group}: '${prop.property}' (attr '${attr}') not found in creation.ts — ` +
        `add it to the contract table or remove it from configuration.ts`,
      );
    }
  });
}

// ─── guard 0: a group's configuration never names a molecule ─────────────────
//
// Molecules live in many projects; a tag listed here would need this project edited for each one of
// them, and the lists drifted (one named a molecule that never had the property). What is particular to
// a molecule comes from its own class: `elementProperties`, `static dataAttributes`,
// `static reorderableSlots`, and the values its fields start with.

for (const group of GROUPS) {
  test(`${group}: configuration.ts names no molecule`, () => {
    const path = join(SKILLS_DIR, group, 'configuration.ts');
    if (!existsSync(path)) return;
    const text = readFileSync(path, 'utf8');
    const tags = [...text.matchAll(/group[a-z]+--ml-[a-z0-9-]+/gu)].map((m) => m[0]);
    assert.deepEqual(tags, [], `${group}: a molecule's facts belong in its class, not in the group's configuration`);
    assert.ok(!/^\s*(only|defaults)\s*:/mu.test(text), `${group}: 'only' and 'defaults' are gone — the molecule's class says it`);
  });
}

// ─── guard 5: some molecule of the group reads each configured property ──────
//
// Which molecule reads it is the molecule's own answer (the Studio asks the registered class); here
// only a property no molecule of the library reads is refused — it would be an entry for nobody.
// A data-* is read with getAttribute, and a molecule that reads it says so in `static dataAttributes`.

for (const group of GROUPS) {
  test(`${group}: some molecule reads each configured property`, () => {
    const config = loadGroupConfig(group);
    if (!config || config.length === 0) return;
    const sources = moleculeSources(group);
    if (sources.length === 0) return; // no molecules in 102040 yet — skip
    for (const prop of config) {
      const attr = attrOf(prop);
      const reads = prop.property.startsWith('data-')
        ? sources.filter((m) => m.text.includes(`getAttribute('${attr}')`) || m.text.includes(`getAttribute("${attr}")`))
        : sources.filter((m) => declaredAttributes(m.text).has(prop.property));
      assert.ok(reads.length > 0, `${group}: no molecule reads '${prop.property}' — remove it from configuration.ts`);
    }
  });

  test(`${group}: a molecule lists in dataAttributes exactly the data-* it reads`, () => {
    const config = loadGroupConfig(group);
    if (!config) return;
    for (const prop of config.filter((entry) => entry.property.startsWith('data-'))) {
      for (const mol of moleculeSources(group)) {
        const reads = mol.text.includes(`getAttribute('${prop.property}')`) || mol.text.includes(`getAttribute("${prop.property}")`);
        const lists = staticList(mol.text, DATA_ATTRIBUTES_FIELD).includes(prop.property);
        assert.equal(lists, reads, `${group}/${mol.name}: reads '${prop.property}' ${reads ? 'without' : 'never, but'} listing it in static dataAttributes`);
      }
    }
  });
}

// ─── guard 6: the molecule observes the attribute the configuration writes ──────

for (const group of GROUPS) {
  test(`${group}: molecules observe the configured attribute`, () => {
    const config = loadGroupConfig(group);
    if (!config || config.length === 0) return;
    for (const mol of moleculeSources(group)) {
      const declared = declaredAttributes(mol.text);
      for (const prop of config) {
        // A data-* is read with getAttribute (guard 5).
        if (prop.property.startsWith('data-')) continue;
        const observed = declared.get(prop.property);
        if (observed === undefined) continue; // the molecule does not read it: the Studio hides it
        const key = `${group}/${mol.name}.${prop.property}`;
        const known = KNOWN_ATTRIBUTE_DIVERGENCES[key];
        if (known !== undefined) {
          assert.equal(observed, known, `${key}: the known divergence changed — update the list`);
          continue;
        }
        assert.equal(
          observed,
          attrOf(prop),
          `${key}: the molecule observes '${observed}', the configuration writes '${attrOf(prop)}'`,
        );
      }
    }
  });
}

// ─── guard 7: the default the picker shows is the one the molecule uses ─────────
//
// The picker says "not written — the default applies: X" and "back to the default" REMOVES the
// attribute. Both are only true if X is what the molecule falls back to. The Studio reads X from the
// class (`withMoleculeDefaults` over a fresh instance); here the same rule runs over the literal each
// field starts with, so a molecule whose own value the rule cannot use (an empty text where the group
// says something) is caught before the picker shows the wrong default.

for (const group of GROUPS) {
  test(`${group}: the default the Studio derives is the one each molecule uses`, () => {
    const config = loadGroupConfig(group);
    if (!config || config.length === 0) return;
    for (const mol of moleculeSources(group)) {
      const literals = declaredDefaults(mol.text);
      const shown = withMoleculeDefaults(config, (property) => literals.get(property));
      for (const prop of shown) {
        if (!literals.has(prop.property)) continue;
        const own = literals.get(prop.property);
        const groupEntry = config.find((entry) => entry.property === prop.property)!;
        if (groupEntry.default === null) continue;
        assert.equal(
          prop.default,
          own,
          `${tagOf(group, mol.name)}.${prop.property}: the molecule starts with ${JSON.stringify(own)}, `
          + `the Studio would show ${JSON.stringify(prop.default)}`,
        );
      }
    }
  });
}

test('every known attribute divergence is still a divergence', () => {
  for (const [key, observed] of Object.entries(KNOWN_ATTRIBUTE_DIVERGENCES)) {
    const [where, property] = key.split('.');
    const [group, name] = where.split('/');
    const mol = moleculeSources(group).find((entry) => entry.name === name);
    assert.ok(mol, `${key}: molecule not found`);
    assert.equal(declaredAttributes(mol.text).get(property), observed, `${key}: fixed? remove it from the list`);
    const prop = loadGroupConfig(group)?.find((entry) => entry.property === property);
    assert.ok(prop && attrOf(prop) !== observed, `${key}: no longer divergent — remove it from the list`);
  }
});

// ─── specific cases from the task's problem table ─────────────────────────────

test("groupEnterText: 'autocomplete' is text with examples, not a closed enum", () => {
  const config = loadGroupConfig('groupEnterText');
  assert.ok(config, 'config must load');
  const prop = config!.find((p) => p.property === 'autocomplete');
  assert.ok(prop, 'autocomplete must be in configuration');
  assert.equal(prop!.type, 'text');
  assert.equal(prop!.values, undefined);
  assert.ok(Array.isArray(prop!.examples) && prop!.examples.length > 0, 'examples must be set');
});

test("groupEnterText: 'mask' is text with examples, not an enum", () => {
  const config = loadGroupConfig('groupEnterText');
  assert.ok(config, 'config must load');
  const prop = config!.find((p) => p.property === 'mask');
  assert.ok(prop, 'mask must be in configuration');
  assert.equal(prop!.type, 'text');
  assert.equal(prop!.values, undefined);
  assert.ok(Array.isArray(prop!.examples), 'examples must be set');
});

test("groupNotifyUser: 'position' is text (open list), not a closed enum", () => {
  const config = loadGroupConfig('groupNotifyUser');
  assert.ok(config, 'config must load');
  const prop = config!.find((p) => p.property === 'position');
  assert.ok(prop, 'position must be in configuration');
  assert.equal(prop!.type, 'text');
  assert.equal(prop!.values, undefined);
});

test("groupViewTable: 'page' and 'totalItems' are NOT in configuration (page data)", () => {
  const config = loadGroupConfig('groupViewTable');
  assert.ok(config, 'config must load');
  const names = config!.map((p) => p.property);
  assert.ok(!names.includes('page'), "'page' must not be in configuration — it is page data");
  assert.ok(!names.includes('totalItems'), "'totalItems' must not be in configuration — it is page data");
});

test("groupTriggerAction: 'data-variant' is an enum the button lists in static dataAttributes", () => {
  const config = loadGroupConfig('groupTriggerAction');
  assert.ok(config, 'config must load');
  const prop = config!.find((p) => p.property === 'data-variant');
  assert.ok(prop, "data-variant must be in configuration");
  assert.equal(prop!.type, 'enum');
  assert.ok(Array.isArray(prop!.values) && prop!.values.length > 0, 'values must be set');
  const button = moleculeSources('groupTriggerAction').find((m) => m.name === 'ml-button-standard');
  assert.ok(button, 'ml-button-standard must exist');
  assert.deepEqual(staticList(button!.text, DATA_ATTRIBUTES_FIELD), ['data-variant']);
});

// ─── slot order ──────────────────────────────────────────────────────────────

/** The `export const slotOrder = [...]` literal of a group, evaluated; null when there is none. */
function loadGroupSlotOrder(group: string): readonly IMoleculeSlotOrder[] | null {
  const path = join(SKILLS_DIR, group, 'configuration.ts');
  if (!existsSync(path)) return null;
  const text = readFileSync(path, 'utf8');
  const header = /export const slotOrder:\s*readonly\s+IMoleculeSlotOrder\[\]\s*=\s*\[/u.exec(text);
  if (!header) return null;
  const start = header.index + header[0].length - 1;
  let depth = 0;
  let end = start;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '[') depth++;
    else if (text[i] === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  // eslint-disable-next-line no-new-func
  return new Function(`return ${text.slice(start, end + 1)}`)() as readonly IMoleculeSlotOrder[];
}

/** Every molecule of the group (tag → its `slotTags`), read from the 102040 sources, comments stripped. */
function groupSlotTags(group: string): Map<string, string[]> {
  const folder = join(MOLECULES_ROOT, group.toLowerCase());
  const tags = new Map<string, string[]>();
  if (!existsSync(folder)) return tags;
  for (const file of readdirSync(folder)) {
    if (!/^ml-.*\.ts$/u.test(file) || file.endsWith('.test.ts') || file.endsWith('.defs.ts')) continue;
    const text = readFileSync(join(folder, file), 'utf8');
    const list = /slotTags[^=]*=\s*\[([\s\S]*?)\]/u.exec(text)?.[1];
    if (!list) continue;
    const names = [...list.replace(/\/\/[^\n]*/gu, '').matchAll(/['"]([A-Za-z]+)['"]/gu)].map((m) => m[1]);
    tags.set(tagOf(group, file.replace(/\.ts$/u, '')), names);
  }
  return tags;
}

/** Every molecule of the group: tag → its `static reorderableSlots`, read from the 102040 sources. */
function groupReorderable(group: string): Map<string, string[]> {
  const folder = join(MOLECULES_ROOT, group.toLowerCase());
  const lists = new Map<string, string[]>();
  if (!existsSync(folder)) return lists;
  for (const file of readdirSync(folder)) {
    if (!/^ml-.*\.ts$/u.test(file) || file.endsWith('.test.ts') || file.endsWith('.defs.ts')) continue;
    lists.set(tagOf(group, file.replace(/\.ts$/u, '')), staticList(readFileSync(join(folder, file), 'utf8'), REORDERABLE_SLOTS_FIELD));
  }
  return lists;
}

test('every slot named in a slotOrder is a slot of every molecule it applies to', () => {
  const problems: string[] = [];
  let declared = 0;
  for (const group of GROUPS) {
    const order = loadGroupSlotOrder(group);
    if (!order) continue;
    const molecules = groupSlotTags(group);
    const reorderable = groupReorderable(group);
    for (const entry of order) {
      declared += 1;
      const names = [entry.slot, ...(entry.pairs ?? []).flatMap((pair) => (pair.within ? [pair.slot, pair.within] : [pair.slot]))];
      for (const [tag, slots] of molecules) {
        if (!slotOrderFor([entry], reorderable.get(tag) ?? []).length) continue;
        for (const name of names) {
          if (!slots.includes(name)) problems.push(`${group}: ${tag} has no slot ${name}`);
        }
      }
    }
  }
  assert.ok(declared > 0, 'the scan found the declarations');
  assert.deepEqual(problems, []);
});

test('a molecule opts only into slots its group offers as optIn', () => {
  const problems: string[] = [];
  let opted = 0;
  for (const group of GROUPS) {
    const optIn = new Set((loadGroupSlotOrder(group) ?? []).filter((entry) => entry.scope === 'optIn').map((entry) => entry.slot));
    for (const [tag, slots] of groupReorderable(group)) {
      for (const slot of slots) {
        opted += 1;
        if (!optIn.has(slot)) problems.push(`${tag}: static reorderableSlots names '${slot}', not an optIn slot of ${group}`);
      }
    }
  }
  assert.ok(opted > 0, 'the scan found the opt-ins');
  assert.deepEqual(problems, []);
});

test('the opt-ins of the library are the molecules that show their slots in source order', () => {
  const opted = GROUPS.flatMap((group) => [...groupReorderable(group)].filter(([, slots]) => slots.length).map(([tag]) => tag)).sort();
  assert.deepEqual(opted, [
    'groupplaymedia--ml-image-gallery',
    'groupselectmany--ml-table-multi-select',
    'groupselectone--ml-table-single-select',
    'groupviewdata--ml-card-grid',
    'groupviewdata--ml-timeline-view',
    'groupviewdata--ml-vertical-record-list',
  ]);
});
