/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsTypeScale.test.ts" enhancement="_blank" />
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    clampUnitPx, lengthPx, lineHeightCss, lineHeightMultiple, lineHeightValue, loadedWeights, nameMismatch, nominalPx,
    sizeMultiple, sizePx, sizeValue, stepLineHeight, stepMultiple, trimNumber, unitValue,
} from './dsTypeScale.js';

test('the general size reads px or rem and is written back in rem', () => {
    assert.equal(lengthPx('.25rem'), 4);
    assert.equal(lengthPx('0.25rem'), 4);
    assert.equal(lengthPx('4.5px'), 4.5);
    assert.equal(lengthPx('calc(1px * 4)'), null);
    assert.equal(unitValue(4), '0.25rem');
    assert.equal(unitValue(3.5), '0.219rem');
    assert.equal(clampUnitPx(2), 3);
    assert.equal(clampUnitPx(4.1), 4);
    assert.equal(clampUnitPx(9), 5);
});

test('sizes: the template calc is a multiple of the unit; anything else is the user\'s own value', () => {
    assert.equal(sizeMultiple('calc(@font-base-unit * 4)'), 4);
    assert.equal(sizeMultiple('calc( @font-base-unit*4.5 )'), 4.5);
    assert.equal(sizeMultiple('1.125rem'), null);
    assert.equal(sizeValue(4.5), 'calc(@font-base-unit * 4.5)');
    assert.equal(sizePx('calc(@font-base-unit * 4)', 4.5), 18);
    assert.equal(sizePx('1.125rem', 4), 18);
    assert.equal(sizePx('var(--x)', 4), null);
    assert.equal(sizePx('calc(@font-base-unit * 4)', null), null);
});

test('the name promises a px; the mismatch tolerates rounding', () => {
    assert.equal(nominalPx('font-size-16'), 16);
    assert.equal(nominalPx('font-size-big'), null);
    assert.equal(nameMismatch('font-size-16', 18), true);
    assert.equal(nameMismatch('font-size-16', 16.4), false);
    assert.equal(nameMismatch('font-size-big', 30), false);
});

test('size steps move in half units and never reach zero', () => {
    assert.equal(stepMultiple(4, 1), 4.5);
    assert.equal(stepMultiple(4.5, -1), 4);
    assert.equal(stepMultiple(0.5, -1), 0.5);
    assert.equal(stepMultiple(3.3, 1), 4);
});

test('line heights: the template calc, a plain number, the steps and their limits', () => {
    assert.equal(lineHeightMultiple('calc(@line-height-base-unit * 1.3)'), 1.3);
    assert.equal(lineHeightValue(1.35), 'calc(@line-height-base-unit * 1.35)');
    assert.equal(lineHeightCss('calc(@line-height-base-unit * 1.3)', 1), 1.3);
    assert.equal(lineHeightCss('1.5', null), 1.5);
    assert.equal(lineHeightCss('normal', 1), null);
    assert.equal(stepLineHeight(1.3, 1), 1.35);
    assert.equal(stepLineHeight(0.8, -1), 0.8);
    assert.equal(trimNumber(0.1 + 0.2), '0.3');
});

test('loaded weights come from the font card of the family; system fonts flag nothing', () => {
    const fonts = [
        { source: 'google' as const, family: 'Inter', weights: [400, 700] },
        { source: 'custom' as const, family: 'Brand', faces: [{ weight: 500 }, { weight: 800 }] },
        { source: 'system' as const, family: 'Segoe UI' },
    ];
    assert.deepEqual(loadedWeights("'Inter', sans-serif", fonts), [400, 700]);
    assert.deepEqual(loadedWeights('"Brand", serif', fonts), [500, 800]);
    assert.equal(loadedWeights("'Segoe UI', sans-serif", fonts), null);
    assert.equal(loadedWeights('serif', fonts), null);
    assert.deepEqual(loadedWeights('Inter', [{ source: 'google', family: 'Inter' }]), [400], 'google without weights loads 400');
});

test('choosing a font: the fallback by kind, the CSS value, the weights Google can serve', async () => {
    const { familyCss, firstFamily, fontFallback, weightsToLoad, pickerPreviewUrl } = await import('./dsTypeScale.js');
    assert.equal(fontFallback('Lora'), 'serif');
    assert.equal(fontFallback('JetBrains Mono'), 'monospace');
    assert.equal(fontFallback('Courier New'), 'monospace');
    assert.equal(fontFallback('Some Brand'), 'sans-serif');
    assert.equal(familyCss('Inter'), "'Inter', sans-serif");
    assert.equal(familyCss('system-ui'), 'system-ui, sans-serif');
    assert.equal(firstFamily("'Playfair Display', serif"), 'Playfair Display');
    assert.deepEqual(weightsToLoad('Inter', [100, 200, 400, 700, 900]), [100, 200, 400, 700, 900]);
    assert.deepEqual(weightsToLoad('Lora', [100, 200, 400, 700, 900]), [400, 700], 'Lora serves 400..700 only');
    assert.deepEqual(weightsToLoad('Space Grotesk', [100]), [400], 'nothing in range: 400, kept inside the range');
    assert.deepEqual(weightsToLoad('Playfair Display', [100, 200]), [400]);
    assert.deepEqual(weightsToLoad('Unknown Sans', [100, 900]), [400, 700]);
    const url = pickerPreviewUrl(['DM Sans', 'Lora']);
    assert.ok(url.includes('family=DM+Sans&family=Lora&text='));
});
