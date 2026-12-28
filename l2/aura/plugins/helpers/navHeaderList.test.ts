/// <mls fileReference="_102020_/l2/aura/plugins/helpers/navHeaderList.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { filterNavOptions, nextNavIndex, optionsFromLabels, type INavOption } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';

const options: INavOption[] = [
    { value: 0, label: 'Todos' },
    { value: 1, label: 'Módulo' },
    { value: 2, label: 'Página' },
    { value: 12, label: 'Ação' },
];

test('search ignores case and accents', () => {
    assert.deepEqual(filterNavOptions(options, 'modulo').map(option => option.value), [1]);
    assert.deepEqual(filterNavOptions(options, 'AÇÃO').map(option => option.value), [12]);
    assert.deepEqual(filterNavOptions(options, '  ').map(option => option.value), [0, 1, 2, 12]);
});

test('search matches the option number', () => {
    assert.deepEqual(filterNavOptions(options, '12').map(option => option.value), [12]);
    assert.deepEqual(filterNavOptions(options, '2').map(option => option.value), [2, 12]);
});

test('search with no match is empty', () => {
    assert.deepEqual(filterNavOptions(options, 'zzzz'), []);
});

test('arrows stay put at the ends of the filtered list', () => {
    assert.equal(nextNavIndex(0, -1, 4), 0);
    assert.equal(nextNavIndex(0, 1, 4), 1);
    assert.equal(nextNavIndex(3, 1, 4), 3);
    assert.equal(nextNavIndex(3, -1, 4), 2);
    assert.equal(nextNavIndex(-1, 1, 0), -1);
    assert.equal(nextNavIndex(-1, -1, 3), 2);
});

test('a position with no name is skipped, and All and + take the screen names', () => {
    const labels: Record<number, string> = { 0: 'All', 1: '', 2: 'Página', 3: '+', 4: '   ' };
    assert.deepEqual(optionsFromLabels(0, 4, labels, { all: 'Todos', plus: 'Novo módulo' }), [
        { value: 0, label: 'Todos' },
        { value: 2, label: 'Página' },
        { value: 3, label: 'Novo módulo' },
    ]);
});

test('with empty or one option, render() is the previous template', () => {
    const source = readFileSync(new URL('../navHeader.ts', import.meta.url), 'utf8');
    const classic = source.slice(source.indexOf('private _renderClassic()'), source.indexOf('private _renderWithList()'));
    for (const line of [
        '<span class="flex-1 text-center text-sm font-medium text-gray-600 dark:text-gray-300">${this.itemName}</span>',
        '<span class="text-base font-semibold text-gray-700 dark:text-gray-200 text-center">${this.fixedLabel}</span>',
        '<span class="text-xs text-gray-400 dark:text-gray-500 leading-relaxed text-center">${this.desc}</span>',
    ]) {
        assert.ok(classic.includes(line), line);
    }
    assert.equal(classic.includes('▾'), false);
    assert.equal(classic.includes('listbox'), false);
    assert.match(source, /return this\.options\.length > 1 \? this\._renderWithList\(\) : this\._renderClassic\(\)/);
});
