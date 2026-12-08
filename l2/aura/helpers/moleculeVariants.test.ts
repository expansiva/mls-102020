/// <mls fileReference="_102020_/l2/aura/helpers/moleculeVariants.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import { appliedVariantIndex, groupMoleculeVariants, moleculeGroupKey } from '/_102020_/l2/aura/helpers/moleculeVariants.js';

const f = (project: number, folder: string, shortName: string, extension = '.html', status?: string) =>
    ({ project, folder, shortName, extension, ...(status ? { status } : {}) });

const LIB = 102040;
const APP = 102052;
const ORDER = [APP, 102020, LIB];

const names = (variants: { file: { shortName: string; project: number }; origin: string }[] | undefined) =>
    (variants ?? []).map((v) => `${v.file.shortName}@${v.file.project}:${v.origin}`);

test('moleculeGroupKey: only molecules/<group>, lowercased', () => {
    assert.equal(moleculeGroupKey('molecules/groupViewTable'), 'groupviewtable');
    assert.equal(moleculeGroupKey('/molecules/groupviewtable/'), 'groupviewtable');
    assert.equal(moleculeGroupKey('molecules'), null);
    assert.equal(moleculeGroupKey('molecules/groupviewtable/sub'), null);
    assert.equal(moleculeGroupKey('agendaClinica/web'), null);
});

test('no copy: the library variants, in the order they come, all from the library', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(LIB, 'molecules/groupviewtable', 'ml-view-table'),
        f(LIB, 'molecules/groupviewtable', 'index'),
        f(LIB, 'molecules/groupviewtable', 'ml-data-table', '.ts'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102040:library', 'ml-view-table@102040:library']);
});

test('a copy in the project wins its molecule and keeps the place of the original', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(LIB, 'molecules/groupviewtable', 'ml-view-table'),
        f(APP, 'molecules/groupviewtable', 'ml-data-table'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102052:project', 'ml-view-table@102040:library']);
});

test('the winner does not depend on which file the stor lists first', () => {
    const groups = groupMoleculeVariants([
        f(APP, 'molecules/groupviewtable', 'ml-data-table'),
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102052:project']);
});

test('a molecule only the project has is listed, as the project', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(APP, 'molecules/groupviewtable', 'ml-day-grouped-table'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102040:library', 'ml-day-grouped-table@102052:project']);
});

test('the folder case does not split a group', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(APP, 'molecules/groupViewTable', 'ml-data-table'),
    ], APP, ORDER);
    assert.deepEqual([...groups.keys()], ['groupviewtable']);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102052:project']);
});

test('a copy deleted in the stor gives the molecule back to the library', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(APP, 'molecules/groupviewtable', 'ml-data-table', '.html', 'deleted'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102040:library']);
});

test('a project outside the order still counts, after every listed project', () => {
    const groups = groupMoleculeVariants([
        f(LIB, 'molecules/groupviewtable', 'ml-data-table'),
        f(999, 'molecules/groupviewtable', 'ml-data-table'),
        f(999, 'molecules/groupviewtable', 'ml-other-table'),
    ], APP, ORDER);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102040:library', 'ml-other-table@999:library']);
});

test('without a current project nothing is the project', () => {
    const groups = groupMoleculeVariants([f(APP, 'molecules/groupviewtable', 'ml-data-table')], null, []);
    assert.deepEqual(names(groups.get('groupviewtable')), ['ml-data-table@102052:library']);
});

test('appliedVariantIndex: the whole name, never a molecule whose name it starts with', () => {
    const names = ['ml-compact-metric-sparkline', 'ml-metric-big-number', 'ml-metric-card', 'ml-metric-gauge', 'ml-metric-card-inicio'];
    assert.equal(appliedVariantIndex('groupviewmetric--ml-metric-card-inicio', 'groupviewmetric', names), 4);
    assert.equal(appliedVariantIndex('groupviewmetric--ml-metric-card', 'groupviewmetric', names), 2);
});

test('appliedVariantIndex: older tags (single hyphen, project suffix)', () => {
    const names = ['ml-data-table', 'ml-data-table-minimal'];
    assert.equal(appliedVariantIndex('groupviewtable-ml-data-table-minimal', 'groupviewtable', names), 1);
    assert.equal(appliedVariantIndex('groupviewtable--ml-data-table-102040', 'groupviewtable', names), 0);
});

test('appliedVariantIndex: containment as the last resort, the longest name wins; nothing gives -1', () => {
    const names = ['ml-card', 'ml-card-grid'];
    assert.equal(appliedVariantIndex('groupviewcard--ml-card-grid-extra', 'groupviewcard', names), 1);
    assert.equal(appliedVariantIndex('groupviewcard--ml-other', 'groupviewcard', names), -1);
});
