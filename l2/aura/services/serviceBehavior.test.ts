/// <mls fileReference="_102020_/l2/aura/services/serviceBehavior.test.ts" enhancement="_blank"/>
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { modulePositionCount, canSubmitNewModule, newModuleCommand, newModuleTaskFailure, threadTaskId } from './newModuleCore.js';

test('eligible module knob has one final new-module position', () => {
    for (const [modules, positions] of [[0, 1], [1, 2], [3, 4]]) assert.equal(modulePositionCount(modules, true), positions);
    assert.equal(modulePositionCount(3, false), 3);
    const modules = ['one', 'two', 'three'];
    assert.equal(modules[modulePositionCount(modules.length, true) - 1], undefined);
    assert.equal(modules[0], 'one');
});

test('last position has no module or release context and existing positions retain revisions', () => {
    const source = readFileSync(new URL('serviceBehavior.ts', import.meta.url), 'utf8');
    assert.match(source, /this\._modules\[this\._moduleValue - 1\] \?\? null/);
    assert.match(source, /if \(!this\._project \|\| !this\._module\) return null/);
    assert.match(source, /this\._versionValue = selectedRevisionIndex\(this\._versions/);
    assert.match(source, /if \(this\._isNewModule\) this\._clearModuleBlueprint\(\)/);
    assert.match(source, /else if \(context && .*\) await this\._openModuleBlueprint\(\)/);
});

test('prompt command and submission guards do not start an agent for empty or concurrent sends', () => {
    assert.equal(newModuleCommand('  inventory  '), '@@newSolution5 inventory /fast');
    assert.equal(canSubmitNewModule('', false, true), false);
    assert.equal(canSubmitNewModule('inventory', true, true), false);
    assert.equal(canSubmitNewModule('inventory', false, true), true);
    for (const input of ['please /rebuild all sales', 'add /module sales', 'use /fast']) {
        assert.equal(canSubmitNewModule(input, false, true), false);
    }
    const source = readFileSync(new URL('serviceBehavior.ts', import.meta.url), 'utf8');
    assert.match(source, /hasNs5ControlToken\(this\._description\)/);
    assert.match(source, /canSubmitNewModule\(this\._description, this\._creating, this\._isNewModule\)/);
    assert.match(source, /hasNs5ControlToken\(this\._description\) \? html`<p role="alert">\$\{this\.msg\.controlToken\}<\/p>`/);
    assert.match(source, /this\._project !== Number\(getAuraState\(\)\.actualProject \|\| 0\)/);
    assert.match(source, /this\._project !== Number\(mls\.actualProject \|\| 0\)/);
});

test('task failure and pause keep their cause and do not count as completion', () => {
    assert.equal(newModuleTaskFailure({ status: 'done', last_update_log: null }), null);
    assert.equal(newModuleTaskFailure({ status: 'failed', last_update_log: 'Generation failed' }), 'Generation failed');
    assert.equal(newModuleTaskFailure({ status: 'paused', last_update_log: 'Needs clarification' }), 'Needs clarification');
    const source = readFileSync(new URL('serviceBehavior.ts', import.meta.url), 'utf8');
    assert.match(source, /newModuleTaskFailure\(context\.task\)/);
    assert.equal(threadTaskId('task/#abc'), 'abc');
    assert.equal(threadTaskId('task#abc'), 'abc');
    assert.equal(threadTaskId('abc'), 'abc');
    assert.match(source, /dispatchThreadOpen\(this\._taskThreadId, threadTaskId\(this\._taskId\)\)/);
});
