/// <mls fileReference="_102020_/l2/aura/molecules/shared/moleculeClassFacts.test.ts" enhancement="_blank"/>
// What a molecule's class declares about itself, as the agents that write molecules check it — over
// hand-made sources and over every real molecule of the 102040.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  classFactsIssues,
  classFactsPromptSection,
  loadGroupClassFacts,
  readStaticList,
  removedClassFacts,
  type IGroupClassFacts,
} from '/_102020_/l2/aura/molecules/shared/moleculeClassFacts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.join(HERE, '..', 'skills');
const MOLECULES = path.join(HERE, '..', '..', '..', '..', '..', 'mls-102040', 'l2', 'molecules');

const VIEW_DATA: IGroupClassFacts = {
  configuration: [{ property: 'striped', type: 'boolean', default: false }],
  slotOrder: [{ slot: 'Column', pairs: [{ slot: 'Cell', within: 'Row' }], scope: 'optIn' }, { slot: 'Tab' }],
};
const TRIGGER: IGroupClassFacts = {
  configuration: [{ property: 'data-variant', type: 'enum', values: ['primary', 'ghost'], default: 'primary' }],
  slotOrder: [],
};

test('readStaticList: the names, comments stripped; null when the field is absent', () => {
  assert.deepEqual(readStaticList("static reorderableSlots = ['Column', /* x */ 'Tab']; // y", 'reorderableSlots'), ['Column', 'Tab']);
  assert.deepEqual(readStaticList('static readonly dataAttributes: string[] = ["data-variant"];', 'dataAttributes'), ['data-variant']);
  assert.equal(readStaticList("slotTags = ['Column'];", 'reorderableSlots'), null);
});

test('the prompt section comes from the group: optIn slots and data-* only, nothing for a group with neither', () => {
  const section = classFactsPromptSection(VIEW_DATA);
  assert.match(section, /static reorderableSlots = \['Column'\];/u);
  assert.match(section, /`Cell` at the same position inside each `Row`/u);
  assert.ok(!section.includes("'Tab'"), "a slot every molecule reorders is not an opt-in");
  assert.ok(!section.includes('dataAttributes'));
  assert.match(classFactsPromptSection(TRIGGER), /static dataAttributes = \['data-variant'\];/u);
  assert.equal(classFactsPromptSection({ configuration: [{ property: 'size', type: 'enum', default: 'md' }], slotOrder: [{ slot: 'Tab' }] }), '');
});

test('reorderableSlots names only an optIn slot of the group, spelled as the group spells it', () => {
  assert.deepEqual(classFactsIssues("static reorderableSlots = ['Column'];", VIEW_DATA), []);
  assert.deepEqual(classFactsIssues('class X {}', VIEW_DATA), [], 'not declaring is always allowed');
  assert.deepEqual(classFactsIssues("static reorderableSlots = ['Tab'];", VIEW_DATA).map((i) => i.code), ['reorderable_slot']);
  assert.deepEqual(classFactsIssues("static reorderableSlots = ['column'];", VIEW_DATA).map((i) => i.code), ['reorderable_slot']);
  assert.match(classFactsIssues("static reorderableSlots = ['Column'];", TRIGGER)[0].message, /remove the field/u);
});

test('dataAttributes lists exactly the group data-* the molecule reads', () => {
  const reads = "getVariant() { return this.getAttribute('data-variant'); }";
  assert.deepEqual(classFactsIssues(`static dataAttributes = ['data-variant'];\n${reads}`, TRIGGER), []);
  assert.match(classFactsIssues(reads, TRIGGER)[0].message, /list it/u);
  assert.match(classFactsIssues("static dataAttributes = ['data-variant'];", TRIGGER)[0].message, /never reads it/u);
  assert.match(classFactsIssues("static dataAttributes = ['data-tone'];\nthis.getAttribute('data-tone')", TRIGGER)[0].message, /not a configuration attribute/u);
  // A data-* the group does not configure is the molecule's own business.
  assert.deepEqual(classFactsIssues("this.getAttribute('data-testid')", TRIGGER), []);
});

test('removedClassFacts: what was declared before and is gone after', () => {
  const before = "static reorderableSlots = ['Column'];\nstatic dataAttributes = ['data-variant'];";
  assert.deepEqual(removedClassFacts(before, before), []);
  assert.deepEqual(removedClassFacts(before, "static dataAttributes = ['data-variant'];"), [{ field: 'reorderableSlots', name: 'Column' }]);
  assert.deepEqual(removedClassFacts(before, ''), [{ field: 'reorderableSlots', name: 'Column' }, { field: 'dataAttributes', name: 'data-variant' }]);
});

test('every molecule of the library already passes what the agents check', async () => {
  const problems: string[] = [];
  let checked = 0;
  for (const group of readdirSync(SKILLS)) {
    if (!existsSync(path.join(SKILLS, group, 'configuration.ts'))) continue;
    const facts = await loadGroupClassFacts(group);
    const folder = path.join(MOLECULES, group.toLowerCase());
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder)) {
      if (!/^ml-.*\.ts$/u.test(name) || name.endsWith('.test.ts') || name.endsWith('.defs.ts')) continue;
      checked += 1;
      for (const issue of classFactsIssues(readFileSync(path.join(folder, name), 'utf8'), facts)) problems.push(`${group}/${name}: ${issue.message}`);
    }
  }
  assert.ok(checked > 50, `the scan found the molecules (${checked})`);
  assert.deepEqual(problems, []);
});
