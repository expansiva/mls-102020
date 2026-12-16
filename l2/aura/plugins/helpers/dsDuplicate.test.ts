/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsDuplicate.test.ts" enhancement="_blank" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { isNameTaken, nextCopyName } from './dsDuplicate.js';

test('a taken name ignores case and surrounding spaces; an empty name is never taken', () => {
    assert.equal(isNameTaken(' Sunset ', ['sunset']), true);
    assert.equal(isNameTaken('sunset-2', ['sunset']), false);
    assert.equal(isNameTaken('  ', ['']), false);
});

test('the copy name is the next free -N', () => {
    assert.equal(nextCopyName('sunset', ['sunset']), 'sunset-2');
    assert.equal(nextCopyName('sunset', ['sunset', 'sunset-2', 'Sunset-3']), 'sunset-4');
    assert.equal(nextCopyName('sunset-2', ['sunset', 'sunset-2']), 'sunset-3');
    assert.equal(nextCopyName('ds 2024', ['ds 2024']), 'ds 2024-2', 'a number without the dash is part of the name');
});
