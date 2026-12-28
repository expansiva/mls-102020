/// <mls fileReference="_102020_/l2/aura/services/serviceBehavior.test.ts" enhancement="_blank"/>
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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

test('a fresh selector recognizes a catalog copy from the project index alone', () => {
    // Load the component with the frontend's Lit decorator configuration.
    execFileSync(process.execPath, [
        '--import', 'tsx', '--import', './test/register-hooks.mjs', '--import', './test/setup-l2.ts',
        '--input-type=module', '-e', `
            import assert from 'node:assert/strict';
            document.createTreeWalker = () => ({});
            globalThis.window = new EventTarget();
            const { default: { ServiceBehavior102020 } } = await import('./mls-102020/l2/aura/services/serviceBehavior.ts');
            const service = new ServiceBehavior102020();
            const module = { name: 'sample', status: 'unknown' };
            Object.assign(service, { _projects: [102050], _modules: [module] });
            const key = '102050:4:sample/pipeline/catalog:origin.json';
            mls.stor.getKeyToFile = ({ project, level, folder, shortName, extension }) =>
                [project, level, folder, shortName + extension].join(':');
            mls.stor.files = { [key]: { status: 'nochange', inLocalStorage: false } };

            assert.equal(service._statusLabel(), 'Not generated yet');
            module.status = 'complete';
            assert.equal(service._statusLabel(), 'Complete');
            module.status = 'unknown';
            mls.stor.files[key].status = 'deleted';
            assert.equal(service._statusLabel(), 'No pipeline');
            delete mls.stor.files[key];
            assert.equal(service._statusLabel(), 'No pipeline');
        `,
    ], {
        cwd: new URL('../../../../', import.meta.url),
        env: { ...process.env, TSX_TSCONFIG_PATH: 'tsconfig.frontend.json' },
    });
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

test('l4 knob options follow position order and copying does not apply the list', () => {
    execFileSync(process.execPath, [
        '--import', 'tsx', '--import', './test/register-hooks.mjs', '--import', './test/setup-l2.ts',
        '--input-type=module', '-e', `
            import assert from 'node:assert/strict';
            document.createTreeWalker = () => ({});
            document.documentElement.lang = 'en-US';
            globalThis.window = new EventTarget();
            const { default: { ServiceBehavior102020 } } = await import('./mls-102020/l2/aura/services/serviceBehavior.ts');
            const service = new ServiceBehavior102020();
            Object.assign(service, {
                _projects: [102050, 102047],
                _eligibleProjects: [102050, 102047],
                _projectValue: 1,
                _modules: [{ name: 'alpha', title: 'Alpha' }, { name: 'beta', title: 'Beta' }],
                _moduleValue: 2,
                _releases: [{ version: 'release:r1', baseId: 'r1', createdAt: '2026-03-04T15:00:00.000Z', provenance: { status: 'verified' } }],
                _versionValue: 1,
                _selectedKnob: 'module',
                _copying: false,
            });

            const moduleOptions = service._navigatorOptions();
            assert.deepEqual(moduleOptions.map(option => option.value), [1, 2, 3]);
            assert.deepEqual(moduleOptions.map(option => option.label), ['Alpha', 'Beta', 'New module']);
            assert.equal(moduleOptions.at(-1).label, 'New module');
            assert.equal(service._selectedLabel(), 'Beta');
            service._moduleValue = 3;
            assert.equal(service._selectedLabel(), 'New module');

            service._selectedKnob = 'project';
            const projectOptions = service._navigatorOptions();
            assert.deepEqual(projectOptions.map(option => [option.value, option.label]), [[1, '102050'], [2, '102047']]);
            assert.equal(projectOptions.at(-1).label, '102047');

            service._selectedKnob = 'version';
            const versionOptions = service._navigatorOptions();
            assert.deepEqual(versionOptions.map(option => option.value), [1, 2, 3]);
            assert.equal(versionOptions[0].label, 'Current');
            assert.equal(versionOptions[1].label, 'In progress');
            assert.equal(versionOptions.at(-1).label, service._labelAt(3));
            assert.match(versionOptions.at(-1).label, /Snapshot r1/);

            service._eligibleProjects = [];
            service._selectedKnob = 'module';
            service._moduleValue = 1;
            assert.deepEqual(service._navigatorOptions().map(option => option.label), ['Alpha', 'Beta']);

            const labelsWhileCopying = service._navigatorOptions().map(option => option.label).join('|');
            service._copying = true;
            assert.equal(service._navigatorOptions().map(option => option.label).join('|'), labelsWhileCopying);
            await service._setKnobValue('module', 2);
            assert.equal(service._moduleValue, 1);
            assert.equal(service._selectedKnob, 'module');
        `,
    ], {
        cwd: new URL('../../../../', import.meta.url),
        env: { ...process.env, TSX_TSCONFIG_PATH: 'tsconfig.frontend.json' },
    });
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
