/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsContrast.test.ts" enhancement="_blank"/>
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AA,
  AAA,
  adjustForContrast,
  belowAA,
  contrastLevel,
  contrastRatio,
  findColorPairs,
  formatRatio,
  modeValue,
} from '/_102020_/l2/aura/plugins/helpers/dsContrast.js';

const near = (a: number | null, b: number, eps = 0.01) => { assert.ok(a !== null && Math.abs(a - b) < eps, `${a} ≈ ${b}`); };

test('WCAG ratio: the known reference values', () => {
  near(contrastRatio('#ffffff', '#000000'), 21);
  near(contrastRatio('#000', '#fff'), 21);
  near(contrastRatio('#777777', '#ffffff'), 4.48);
  near(contrastRatio('#1273d4', '#ffffff'), 4.74);
  near(contrastRatio('#abcdef', '#abcdef'), 1);
});

test('what is not a hex is not measured', () => {
  assert.equal(contrastRatio('rgba(0,0,0,.5)', '#fff'), null);
  assert.equal(contrastRatio('var(--x)', '#fff'), null);
});

test('levels and the AA cut', () => {
  assert.equal(contrastLevel(7), 'aaa');
  assert.equal(contrastLevel(4.5), 'aa');
  assert.equal(contrastLevel(3), 'large');
  assert.equal(contrastLevel(2.9), 'fail');
  assert.ok(belowAA('large') && belowAA('fail') && !belowAA('aa') && !belowAA('aaa'));
});

test('a failing ratio never looks like a passing one', () => {
  assert.equal(formatRatio(4.49), '4.4:1');
  assert.equal(formatRatio(21), '21.0:1');
});

test('pairs: every base -bg with its -text; states and borders are not pairs', () => {
  const names = [
    'page-bg', 'button-primary-bg', 'button-primary-bg-hover', 'button-primary-text', 'button-primary-text-hover',
    'button-secondary-bg', 'button-secondary-text', 'button-secondary-border', 'overlay-backdrop-bg', 'brand-bg', 'brand-text',
  ];
  assert.deepEqual(findColorPairs(names), [
    { role: 'button-primary', bg: 'button-primary-bg', text: 'button-primary-text' },
    { role: 'button-secondary', bg: 'button-secondary-bg', text: 'button-secondary-text' },
    { role: 'brand', bg: 'brand-bg', text: 'brand-text' },
  ]);
});

test('an empty dark value paints with the light one', () => {
  assert.equal(modeValue({ light: '#111111', dark: '' }, 'dark'), '#111111');
  assert.equal(modeValue({ light: '#111111', dark: '#eeeeee' }, 'dark'), '#eeeeee');
});

test('adjust reaches the target, keeping the hue, with the smaller change', () => {
  // Light grey text on white: it has to get darker.
  const darker = adjustForContrast('#94a3b8', '#ffffff', AA)!;
  assert.ok(contrastRatio(darker, '#ffffff')! >= AA);
  assert.ok(contrastRatio(darker, '#ffffff')! < AA + 0.4, 'no further than needed');
  // Dark text on a dark background: it has to get lighter.
  const lighter = adjustForContrast('#334155', '#0b1220', AAA)!;
  assert.ok(contrastRatio(lighter, '#0b1220')! >= AAA);
  // Already passing: unchanged.
  assert.equal(adjustForContrast('#000000', '#ffffff', AA), '#000000');
  // Not a hex: nothing to do.
  assert.equal(adjustForContrast('var(--x)', '#ffffff', AA), null);
});

test('when the hue cannot reach the target, the better of black and white', () => {
  // Mid grey background: AAA (7) is out of reach for any grey text except near the ends — black wins here.
  const out = adjustForContrast('#808080', '#808080', 21)!;
  assert.ok(out === '#000000' || out === '#ffffff');
});
