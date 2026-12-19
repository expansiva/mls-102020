/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsGlobalPresets.test.ts" enhancement="_blank" />
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    breakpointPercent, clampSpaceUnitPx, isSpaceToken, radiusAtIntensity, radiusIntensity, radiusPresetOf, shadowCss,
    shadowPresetOf, spaceMultiple, spaceNameMismatch, spacePx, spaceValue, stepSpace, stepTransition, transitionSeconds,
    transitionValue,
} from './dsGlobalPresets.js';

test('spacing: reads and writes the template calc, the real px and the name check', () => {
    assert.equal(spaceMultiple('calc(@space-base-unit * 4)'), 4);
    assert.equal(spaceMultiple('16px'), null);
    assert.equal(spaceValue(2.5), 'calc(@space-base-unit * 2.5)');
    assert.equal(spacePx('calc(@space-base-unit * 4)', 4), 16);
    assert.equal(spacePx('12px', null), 12, 'an own length is read as is');
    assert.equal(spaceNameMismatch('space-16', 16), false);
    assert.equal(spaceNameMismatch('space-16', 12), true);
    assert.equal(isSpaceToken('space-base-unit'), false);
    assert.equal(isSpaceToken('space-64'), true);
    assert.equal(stepSpace(0.5, -1), 0.5, 'never below half a unit');
    assert.equal(clampSpaceUnitPx(9), 6);
});

test('radius: presets, intensity and the preset a DS matches', () => {
    assert.deepEqual(radiusAtIntensity(1), { 'radius-small': '6px', 'radius-medium': '10px', 'radius-large': '14px' });
    assert.deepEqual(radiusAtIntensity(0), { 'radius-small': '0px', 'radius-medium': '0px', 'radius-large': '0px' });
    assert.equal(radiusIntensity('10px'), 1);
    assert.equal(radiusIntensity('var(--r)'), null);
    assert.equal(radiusPresetOf({ 'radius-small': '6px', 'radius-medium': '10px', 'radius-large': '14px' }), 'rounded');
    assert.equal(radiusPresetOf({ 'radius-small': '0', 'radius-medium': '0px', 'radius-large': '0px' }), null, '"0" without unit is not read');
    assert.equal(radiusPresetOf({ 'radius-small': '7px', 'radius-medium': '10px', 'radius-large': '14px' }), null);
});

test('shadow: the preset match ignores spacing and case; a Less reference is not painted', () => {
    assert.equal(shadowPresetOf({ 'shadow-small': '0 1px 2px rgba(15,23,42,0.06)', 'shadow-medium': '0  4px 12px RGBA(15, 23, 42, 0.10)' }), 'subtle');
    assert.equal(shadowPresetOf({ 'shadow-small': 'none', 'shadow-medium': 'none' }), 'flat');
    assert.equal(shadowCss('0 1px 2px @shadow-color'), 'none');
});

test('transition and breakpoints', () => {
    assert.equal(transitionSeconds('0.2s'), 0.2);
    assert.equal(transitionSeconds('200ms'), 0.2);
    assert.equal(transitionSeconds('ease'), null);
    assert.equal(transitionValue(0.25), '0.25s');
    assert.equal(stepTransition(0.05, -1), 0.05);
    assert.equal(stepTransition(0.2, 1), 0.25);
    assert.equal(breakpointPercent('720px'), 50);
    assert.equal(breakpointPercent('3000px'), 100);
    assert.equal(breakpointPercent('48em'), null);
});
