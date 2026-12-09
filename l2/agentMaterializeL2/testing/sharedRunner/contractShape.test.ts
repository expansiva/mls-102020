/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/contractShape.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { commandFindings, matchField } from './contractShape.js';
import type { ContractField, RouteContract, SharedSurface } from './contractShape.js';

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
