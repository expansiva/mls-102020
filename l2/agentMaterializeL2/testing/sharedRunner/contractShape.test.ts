/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/contractShape.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { commandFindings, matchField, readShared, sampleAlias } from './contractShape.js';
import type { ContractField, RouteContract, SharedSurface } from './contractShape.js';
import { runCommand } from './runShared.js';

const fields: ContractField[] = [
  { path: 'id', required: true, shape: 'string' },
  { path: 'note', required: false, shape: 'string' },
  { path: 'extra', required: false, shape: 'number' },
  { path: 'details.name', required: true, shape: 'string' },
  { path: 'company.name', required: true, shape: 'string' },
];

const route: RouteContract = { route: 'sample.form.save', kind: 'cmd', fields };

const surface: SharedSurface = {
  className: 'SampleFormShared',
  props: [],
  methods: [],
  shapeAt(member, relative) {
    if (member !== 'draft') return null;
    if (relative === 'alias') return '{mdmId:string,title:string}';
    if (relative === 'note') return 'string';
    if (relative === 'extra') return 'string';
    return null;
  },
};

test('matchField prefers an exact path and a single leaf', () => {
  assert.equal(matchField('id', fields)?.path, 'id');
  assert.equal(matchField('draft.note', fields)?.path, 'note');
  assert.equal(matchField('details.name', fields)?.path, 'details.name');
  assert.equal(matchField('name', fields), null);
  assert.equal(matchField('missing', fields), null);
});

test('rules a through d on a synthetic command', () => {
  const findings = commandFindings(
    route,
    surface,
    'sample',
    'form',
    [
      'ui.sample.form.draft.alias',
      'ui.sample.form.draft.note',
      'ui.sample.form.draft.extra',
    ],
    { id: 'v', rogue: 'v' },
    true,
  );
  const byKind = (kind: string) => findings.filter((finding) => finding.kind === kind).map((finding) => finding.field);
  assert.deepEqual(byKind('a'), ['note', 'extra', 'details.name', 'company.name'].filter((path) => fields.find((field) => field.path === path)?.required));
  assert.deepEqual(byKind('b'), ['rogue']);
  assert.deepEqual(byKind('c'), ['alias', 'extra']);
  assert.deepEqual(byKind('d'), ['sample.form.save']);
});

test('a missing send is not a rule a, b or d', () => {
  const findings = commandFindings(
    route,
    surface,
    'sample',
    'form',
    ['ui.sample.form.draft.alias'],
    null,
    true,
  );
  assert.deepEqual(findings.map((finding) => finding.kind), ['c']);
  assert.equal(findings[0]?.field, 'alias');
});

test('selected state and the whole draft are not rule c', () => {
  const findings = commandFindings(
    route,
    surface,
    'sample',
    'form',
    ['ui.sample.form.selectedItem', 'ui.sample.form.saveDraft'],
    null,
    true,
  );
  assert.deepEqual(findings, []);
});

test('an opaque selection used by the command is not measured and sends nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-runner-opaque-'));
  try {
  const file = path.join(dir, 'form.ts');
  fs.writeFileSync(file, [
    'export class SampleFormShared {',
    '  selectedItem: OpaqueThing | null = null;',
    '  save(): void {',
    "    if (!this.selectedItem) return;",
    '  }',
    '}',
    'type OpaqueThing = UniqueWidget;',
    '',
  ].join('\n'));
  const surface = readShared(file);
  const sent: unknown[] = [];
  class SampleFormShared {
    selectedItem: unknown = null;
    save(): void {
      if (this.selectedItem != null) sent.push(this.selectedItem);
    }
  }
  const route: RouteContract = { route: 'save', kind: 'cmd', fields: [] };
  const report = await runCommand(SampleFormShared, surface, route, 'sample', 'form');
  assert.equal(report.outcome, 'nao_medido');
  assert.equal(report.sent, null);
  assert.match(report.note ?? '', /rascunho_nao_deduzido: selectedItem/);
  assert.deepEqual(sent, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a literal union takes the first literal', () => {
  const sample = sampleAlias("type Draft = { kind: 'left' | 'right' | null; label: string };", 'Draft');
  assert.equal(sample.deduced, true);
  assert.deepEqual(sample.fill, { kind: 'left', label: 'v' });
  assert.deepEqual(sample.picked, [{ field: 'kind', value: 'left', reason: 'first literal of the union' }]);
  const opaque = sampleAlias('type Draft = { kind: string | number };', 'Draft');
  assert.equal(opaque.deduced, false);
  assert.deepEqual(opaque.picked, []);
});
