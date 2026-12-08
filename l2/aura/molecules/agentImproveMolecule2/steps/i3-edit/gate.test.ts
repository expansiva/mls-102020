/// <mls fileReference="_102020_/l2/aura/molecules/agentImproveMolecule2/steps/i3-edit/gate.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ImEditGateInputs,
  ImEditedFile,
  runImEditGate,
} from '/_102020_/l2/aura/molecules/agentImproveMolecule2/steps/i3-edit/gate.js';

// The group contract's declared vocabulary, in the shape a skill carries it (escaped backticks).
const GROUP_SKILL = '| \\`Label\\` | No | Title | \\`Helper\\` | \\`size\\` | \\`action\\` |';

const HEADER = '/// <mls fileReference="_102054_/l2/molecules/groupviewtable/ml-data-table-brutal.ts" enhancement="_102027_/l2/enhancementAgent"/>';

function file(over: Partial<ImEditedFile> = {}): ImEditedFile {
  return {
    kind: 'ts',
    reference: '_102054_/l2/molecules/groupviewtable/ml-data-table-brutal.ts',
    before: `${HEADER}\nexport class X extends Y { render() { return html\`<div class="ml-row"></div>\`; } }`,
    after: `${HEADER}\nexport class X extends Y { render() { return html\`<div class="ml-row ml-tight"></div>\`; } }`,
    created: false,
    ...over,
  };
}

function inputs(over: Partial<ImEditGateInputs> = {}): ImEditGateInputs {
  return {
    files: [file()],
    currentProject: 102054,
    tag: 'collab-x',
    parentReference: null,
    parentSource: '',
    route: 'B',
    groupSkill: GROUP_SKILL,
    compileErrors: [],
    compileErrorsBefore: [],
    ...over,
  };
}

// ---- the shell of 2026-08-14 ----
const PARENT_SOURCE = [
  'const COPY_CONFIRM_MS = 2000;',
  'export class MlCopyButtonMolecule extends MoleculeAuraElement {',
  '  protected portalWidgetName = \'a\';',
  '  private beginCopiedState() { return COPY_CONFIRM_MS; }',
  '  render() { return this.portalWidgetName; }',
  '}',
].join('\n');

function shell(body: string): string {
  return [
    HEADER,
    "import { MlCopyButtonMolecule } from '/_102040_/l2/molecules/grouptriggeraction/ml-copy-button.js';",
    'export class G extends MlCopyButtonMolecule {',
    body,
    '}',
  ].join('\n');
}

function shellInputs(before: string, after: string): ImEditGateInputs {
  return inputs({
    parentReference: '_102040_/l2/molecules/grouptriggeraction/ml-copy-button.ts',
    parentSource: PARENT_SOURCE,
    files: [file({ before, after })],
  });
}

test('a clean edit passes', () => {
  assert.deepEqual(runImEditGate(inputs()), { ok: true, errors: [] });
});

test('THE HARD INVARIANT: a write into another project is refused', () => {
  const result = runImEditGate(inputs({ files: [file({ reference: '_102040_/l2/molecules/groupviewtable/ml-data-table.ts' })] }));
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /^foreign_write: /);
});

test('on a shell, writing the PARENT is refused by name', () => {
  // "Nunca deve mudar o código pai." The reference is the same file the shell extends.
  const parent = '_102040_/l2/molecules/groupviewtable/ml-data-table.ts';
  const result = runImEditGate(
    inputs({ currentProject: 102040, parentReference: parent, files: [file({ reference: parent })] }),
  );
  assert.ok(result.errors.some(e => /^parent_write: /.test(e)));
});

test('losing the mls header is refused — it is what a replace can destroy while looking reasonable', () => {
  const result = runImEditGate(inputs({ files: [file({ after: 'export class X extends Y {}' })] }));
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /^header: /);
  assert.match(result.errors[0], /\(gone\)/);
});

test('a created file must bring its header', () => {
  const result = runImEditGate(inputs({ files: [file({ created: true, before: '', after: 'collab-x { }' })] }));
  assert.match(result.errors[0], /^header: /);
});

test('THE DELTA RULE: a colour the file ALREADY hardcoded does not block an unrelated fix', () => {
  // The molecule has bg-black today. The user asked for a padding change. Blocking here would
  // freeze the agent on a molecule nobody asked to repair.
  const before = `${HEADER}\nclass X { render() { return html\`<div class="bg-black p-1"></div>\`; } }`;
  const after = `${HEADER}\nclass X { render() { return html\`<div class="bg-black p-2"></div>\`; } }`;
  assert.equal(runImEditGate(inputs({ files: [file({ before, after })] })).ok, true);
});

test('a colour the edit INTRODUCED is refused', () => {
  const before = `${HEADER}\nclass X { render() { return html\`<div class="p-1"></div>\`; } }`;
  const after = `${HEADER}\nclass X { render() { return html\`<div class="p-1 bg-black"></div>\`; } }`;
  const result = runImEditGate(inputs({ files: [file({ before, after })] }));
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /^appearance_class: /);
  assert.match(result.errors[0], /bg-black/);
});

test('a top-level helper the edit introduced is refused', () => {
  // The recurring invention: a local `nothing` sentinel. Four generations produced it.
  const after = `${HEADER}\nfunction nothingAttr(): null { return null; }\nclass X {}`;
  const result = runImEditGate(inputs({ files: [file({ after })] }));
  assert.ok(result.errors.some(e => /^helper_outside_class: /.test(e)));
});

test('a render side effect the edit introduced is refused', () => {
  // Laid out like a real molecule: the shared detector finds render() by line start, which is how
  // every file in the library is written.
  const before = [HEADER, 'class X {', '  render() {', '    return html`<div class="ml-row"></div>`;', '  }', '}'].join('\n');
  const after = [HEADER, 'class X {', '  render() {', "    this.setAttribute('x','1');", '    return html`<div class="ml-row"></div>`;', '  }', '}'].join('\n');
  const result = runImEditGate(inputs({ files: [file({ before, after })] }));
  assert.ok(result.errors.some(e => /^render_side_effect: /.test(e)));
});

test('the appearance detectors do not run on a .less — that file IS the appearance', () => {
  const after = 'collab-x {\n  .ml-row { background: black; }\n}';
  const result = runImEditGate(
    inputs({ files: [file({ kind: 'less', before: 'collab-x {\n  .ml-row { background: white; }\n}', after })] }),
  );
  assert.equal(result.ok, true);
});

// ---- geometry_alias: a coined token whose suffix is a shared concept (skills/moleculeGeometry) ----
// The real molecule that forces the delta rule here: ml-button-group.less (mls-102053-temp) already
// carries --ml-button-group-spinner-size/-duration. Judging the file would freeze any edit to it.

test('THE DELTA RULE: a geometry alias the sheet ALREADY coined does not block an unrelated fix', () => {
  const less = 'collab-x {\n  .ml-spinner { width: var(--ml-button-group-spinner-size, 1rem); }\n}';
  const result = runImEditGate(inputs({
    files: [file({ kind: 'less', before: less, after: less.replace('1rem', '1.25rem') })],
  }));
  assert.equal(result.ok, true);
});

test('a geometry alias the edit INTRODUCED is refused, naming the concept name to use', () => {
  const before = 'collab-x {\n  .ml-row { color: black; }\n}';
  const after = 'collab-x {\n  .ml-row { color: black; }\n  .ml-spinner { width: var(--ml-button-group-spinner-size, 16px); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^geometry_alias: /.test(e)));
  assert.match(result.errors.join('\n'), /--ml-button-group-spinner-size/);
  assert.match(result.errors.join('\n'), /--ml-spinner-size/);
});

test('the registry token itself is never flagged as an alias', () => {
  const before = 'collab-x {\n  .ml-row { color: black; }\n}';
  const after = 'collab-x {\n  .ml-row { color: black; }\n  .ml-spinner { width: var(--ml-spinner-size, 16px); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, true);
});

// ---- tag_display_removed (2026-11-03): the tag's own display must survive the edit ----
// Every molecule of mls-102040 declares it since 2026-11-03 (todo/display-na-tag-das-moleculas).

const WITH_DISPLAY = 'collab-x {\n  display: block;\n\n  .ml-row { color: black; }\n}';

test('an edit that REMOVES the tag display is refused', () => {
  const after = WITH_DISPLAY.replace('  display: block;\n\n', '');
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before: WITH_DISPLAY, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^tag_display_removed: /.test(e)));
});

test('folding the tag display into the portal list is refused too — there it also hits the panel', () => {
  const before = `collab-x {\n  display: block;\n}\n\ncollab-x,\ndiv[data-widget="collab-x"] {\n  .ml-row { color: black; }\n}`;
  const after = `collab-x,\ndiv[data-widget="collab-x"] {\n  display: block;\n  .ml-row { color: black; }\n}`;
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.ok(result.errors.some(e => /^tag_display_removed: /.test(e)));
});

test('CHANGING the tag display value is an ordinary edit', () => {
  const after = WITH_DISPLAY.replace('display: block;', 'display: inline-flex;');
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before: WITH_DISPLAY, after })] }));
  assert.equal(result.ok, true);
});

test('THE DELTA RULE: a sheet that never had the tag display does not block an unrelated fix', () => {
  const before = 'collab-x {\n  .ml-row { color: black; }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after: before.replace('black', 'red') })] }));
  assert.equal(result.ok, true);
});

// ---- fallback_divergence: the message must teach the MIGRATION fix, not "already used" (2026-09-08) ----
// A migration introduces every role fresh — there is no "fallback the sheet already used". The gate
// message must point at the two real fixes: a different role, or a holdout on the old --ml-* token.

test('an introduced token read with two fallbacks is refused, naming a different role or a holdout', () => {
  const before = 'collab-x {\n  .ml-a { color: var(--ml-text-a, #79747e); }\n  .ml-b { color: var(--ml-text-b, #49454f); }\n}';
  const after = 'collab-x {\n  .ml-a { color: var(--text-muted, #79747e); }\n  .ml-b { color: var(--text-muted, #49454f); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^fallback_divergence: /.test(e)));
  assert.match(result.errors.join('\n'), /different role/);
  assert.match(result.errors.join('\n'), /--ml-\*/);
});

// ---- G1 — fallback_renamed: a rename must not change the value too (2026-09-09) ----
// Measured on the groupEnterMoney pilot's run 4: --ml-outline-focus, #3b82f6 became
// --border-default-focus, #e2e8f0 — the name changed AND the value changed, losing the focus
// highlight. G1 is delta BY CONSTRUCTION (no introduced() wrapper): it only exists as a
// before/after comparison, so there is no pre-existing version of it to subtract.

test('a rename that also changes the value is refused, naming rename and holdout', () => {
  const before = 'collab-x {\n  &:focus-within {\n    border-color: var(--ml-outline-focus, #3b82f6);\n  }\n}';
  const after = 'collab-x {\n  &:focus-within {\n    border-color: var(--border-default-focus, #e2e8f0);\n  }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^fallback_renamed: /.test(e)));
  assert.match(result.errors.join('\n'), /rename/);
  assert.match(result.errors.join('\n'), /holdout/);
});

test('an honest colour request on the SAME token passes — only a rename that also changes value is refused', () => {
  const before = 'collab-x {\n  .ml-helper { color: var(--ml-text-muted, #79747e); }\n}';
  const after = 'collab-x {\n  .ml-helper { color: var(--ml-text-muted, #49454f); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, true);
});

// ---- G2 — focus_role_mismatch: a role chosen by value, not by place, inside :focus (2026-09-09) ----
// Real defect in the pilot: ml-enter-money-br.less read --selected-border inside a focus block
// because its VALUE (#3b82f6) matched — "selected" and "focused" are different concepts. DELTA via
// introduced(): a molecule that already carries the mismatch must not block an unrelated fix.

test('a role introduced inside :focus-within that does not name a focus role is refused', () => {
  const before = 'collab-x {\n  &:focus-within {\n    border-color: var(--ml-outline-focus, #3b82f6);\n  }\n}';
  const after = 'collab-x {\n  &:focus-within {\n    border-color: var(--selected-border, #3b82f6);\n  }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^focus_role_mismatch: /.test(e)));
  assert.match(result.errors.join('\n'), /focus role/);
  assert.match(result.errors.join('\n'), /--ml-\*/);
});

// The ONE-LINE focus block. The scope opens and closes on the same line, so an implementation that
// only checks the stack misses it — and the library's own shape hid that: its 14 single-line `:focus`
// blocks all read `--ml-*` today, so the detector's library sweep reported 0 either way.
test('a role chosen by value inside a SINGLE-LINE :focus block is refused', () => {
  const before = 'collab-x {\n  &:focus { color: var(--ml-outline-focus, #3b82f6); }\n}';
  const after = 'collab-x {\n  &:focus { color: var(--selected-text, #3b82f6); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^focus_role_mismatch: /.test(e)));
});

test('THE DELTA RULE: a focus-role mismatch the sheet ALREADY had does not block an unrelated fix', () => {
  const less = 'collab-x {\n  &:focus-within {\n    border-color: var(--selected-border, #3b82f6);\n    padding: 4px;\n  }\n}';
  const result = runImEditGate(inputs({
    files: [file({ kind: 'less', before: less, after: less.replace('4px', '8px') })],
  }));
  assert.equal(result.ok, true);
});

// ---- G3 — ledger_conflict: a role's fallback contradicts what the library already reads (2026-09-09) ----
// Real defect: ml-currency-input introduced --border-default-focus, #3b82f6 while the ledger already
// has that role at #e2e8f0 (grouptriggeraction/ml-pagination-control.less:92). G1 passes (no rename:
// the value #3b82f6 already existed on the old --ml-* token) and G2 passes (the name ends in -focus)
// — this is the site both let through, and the last of the three known ways it fails.

test('a role introduced with a fallback that contradicts the ledger is refused', () => {
  const before = 'collab-x {\n  &:focus-within {\n    border-color: var(--ml-outline-focus, #3b82f6);\n  }\n}';
  const after = 'collab-x {\n  &:focus-within {\n    border-color: var(--border-default-focus, #3b82f6);\n  }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^ledger_conflict: /.test(e)));
  assert.match(result.errors.join('\n'), /#e2e8f0/);
  assert.match(result.errors.join('\n'), /--ml-\*/);
});

test('a role NOT in the ledger never conflicts — it debuts and defines the value', () => {
  const before = 'collab-x {\n  .ml-row { background: var(--ml-surface, #ffffff); }\n}';
  const after = 'collab-x {\n  .ml-row { background: var(--input-bg, #ffffff); }\n}';
  const result = runImEditGate(inputs({ files: [file({ kind: 'less', before, after })] }));
  assert.equal(result.ok, true);
});

test('THE DELTA RULE: a ledger conflict the sheet ALREADY had does not block an unrelated fix', () => {
  const less = 'collab-x {\n  &:focus-within {\n    border-color: var(--border-default-focus, #3b82f6);\n    padding: 4px;\n  }\n}';
  const result = runImEditGate(inputs({
    files: [file({ kind: 'less', before: less, after: less.replace('4px', '8px') })],
  }));
  assert.equal(result.ok, true);
});

test('THE DELTA RULE for the compiler: a pre-existing error does not block', () => {
  const result = runImEditGate(
    inputs({ compileErrors: ['line 4: already broken'], compileErrorsBefore: ['line 4: already broken'] }),
  );
  assert.equal(result.ok, true);
});

test('a compile error the edit introduced is refused', () => {
  const result = runImEditGate(
    inputs({ compileErrors: ['line 4: already broken', 'line 9: new breakage'], compileErrorsBefore: ['line 4: already broken'] }),
  );
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /^compile: line 9/);
});

// ---- dead member: the override that overrides nothing (2026-08-14) ----

test('a member the edit declares that the parent does not have and nobody reads is refused', () => {
  const result = runImEditGate(shellInputs(shell(''), shell('  protected copiedDurationMs = 3000;')));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^dead_member: /.test(e)));
  assert.match(result.errors.join('\n'), /copiedDurationMs/);
});

test('assigning a dead member is refused too — it is what the SECOND run did', () => {
  // The field already existed; the whole edit was a constructor writing the same value into it.
  const before = shell('  protected copiedDurationMs = 3000;');
  const after = shell('  protected copiedDurationMs = 3000;\n  constructor() {\n    super();\n    this.copiedDurationMs = 3000;\n  }');
  assert.ok(runImEditGate(shellInputs(before, after)).errors.some(e => /^dead_member: /.test(e)));
});

test('THE DELTA RULE: a dead member the edit did not touch does not block an unrelated fix', () => {
  const before = shell('  protected copiedDurationMs = 3000;\n  protected portalWidgetName = \'a\';');
  const after = shell('  protected copiedDurationMs = 3000;\n  protected portalWidgetName = \'b\';');
  assert.equal(runImEditGate(shellInputs(before, after)).ok, true);
});

test('a REAL override passes — the parent declares it', () => {
  const result = runImEditGate(shellInputs(shell(''), shell('  protected portalWidgetName = \'b\';')));
  assert.equal(result.ok, true);
});

test('without the parent source the check does not run — every member would look invented', () => {
  const after = shell('  protected copiedDurationMs = 3000;');
  assert.equal(runImEditGate(inputs({ files: [file({ before: shell(''), after })] })).ok, true);
});

test('writing nothing is a failure', () => {
  assert.match(runImEditGate(inputs({ files: [] })).errors[0], /^no_change: /);
});

test('an empty result file is a failure', () => {
  assert.match(runImEditGate(inputs({ files: [file({ after: '  ' })] })).errors[0], /^empty: /);
});

// ---- a definition change made on a route that does not do those (2026-08-14) ----

function withSurface(slots: string, extra = ''): string {
  return [HEADER, 'export class X extends MoleculeAuraElement {', `  slotTags = [${slots}];`, extra, '}'].join('\n');
}

test('ADDING a public property the group never declares is refused on route B', () => {
  // Measured on ml-currency-input: asked for a label and help text — which the group defines as the
  // SLOTS `Label` and `Helper` — the run added public properties `label` and `helper` instead.
  const before = withSurface("'Label'");
  const after = withSurface("'Label'", '  @propertyDataSource({ type: String })\n  helper = \'\';');
  const result = runImEditGate(inputs({ files: [file({ before, after })] }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => /^definition_changed: /.test(e)));
  assert.match(result.errors.join('\n'), /helper/);
});

test('DECLARING a slot the group already requires PASSES — that is the defect fix', () => {
  // A molecule missing what its own contract promised is repaired by declaring it. That moves the surface and is
  // exactly the route B run that finally reaches i5 and i6; refusing it would block the fix.
  const result = runImEditGate(inputs({
    files: [file({ before: withSurface("'Label'"), after: withSurface("'Label','Helper'") })],
  }));
  assert.equal(result.ok, true);
});

test('REMOVING a public element is refused whatever the group says', () => {
  const result = runImEditGate(inputs({
    files: [file({ before: withSurface("'Label','Helper'"), after: withSurface("'Label'") })],
  }));
  assert.ok(result.errors.some(e => /^definition_removed: /.test(e)));
});

test('ROUTE A may move the surface — that is what the checkpoint confirmed', () => {
  const result = runImEditGate(inputs({
    route: 'A',
    files: [file({ before: withSurface("'Label'"), after: withSurface("'Label','Footer'") })],
  }));
  assert.equal(result.ok, true);
});

test('without the group contract the check admits — unmeasured is not forbidden', () => {
  const after = withSurface("'Label'", '  @propertyDataSource({ type: String })\n  invented = \'\';');
  const result = runImEditGate(inputs({ groupSkill: '', files: [file({ before: withSurface("'Label'"), after })] }));
  assert.equal(result.ok, true);
});

// ---- what the class declares about itself ----

const FACTS = {
  configuration: [],
  slotOrder: [{ slot: 'Column', pairs: [{ slot: 'Cell', within: 'Row' }], scope: 'optIn' as const }],
};
const DECLARED = `${HEADER}\nexport class X extends Y {\n  static reorderableSlots = ['Column'];\n  render() { return html\`<div class="ml-row"></div>\`; }\n}`;
const WITHOUT = DECLARED.replace("  static reorderableSlots = ['Column'];\n", '');

test('an edit that keeps reorderableSlots passes', () => {
  const after = DECLARED.replace('ml-row', 'ml-row ml-tight');
  assert.ok(runImEditGate(inputs({ files: [file({ before: DECLARED, after })], classFacts: FACTS, userPrompt: 'tighter rows' })).ok);
});

test('removing reorderableSlots on a request that is not about it is refused', () => {
  const gate = runImEditGate(inputs({ files: [file({ before: DECLARED, after: WITHOUT })], classFacts: FACTS, userPrompt: 'make the padding smaller' }));
  assert.equal(gate.ok, false);
  assert.ok(gate.errors.some(error => error.startsWith('class_fact_removed')));
});

test('removing it is allowed when the request is about the columns, or on route A', () => {
  for (const userPrompt of ['as colunas não devem mais ser reordenadas', 'stop the column reorder']) {
    assert.ok(runImEditGate(inputs({ files: [file({ before: DECLARED, after: WITHOUT })], classFacts: FACTS, userPrompt })).ok, userPrompt);
  }
  assert.ok(runImEditGate(inputs({ route: 'A', files: [file({ before: DECLARED, after: WITHOUT })], classFacts: FACTS, userPrompt: 'x' })).ok);
});

test('declaring a slot the group does not offer is refused; a pre-existing wrong one is not this run\'s fault', () => {
  const wrong = DECLARED.replace("['Column']", "['Row']");
  const gate = runImEditGate(inputs({ files: [file({ before: WITHOUT, after: wrong })], classFacts: FACTS, userPrompt: 'x' }));
  assert.ok(gate.errors.some(error => error.startsWith('reorderable_slot')));
  assert.ok(runImEditGate(inputs({ files: [file({ before: wrong, after: wrong.replace('ml-row', 'ml-row ml-tight') })], classFacts: FACTS, userPrompt: 'x' })).ok);
});
