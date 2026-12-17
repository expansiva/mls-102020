/// <mls fileReference="_102020_/l2/aura/helpers/dsMatch/buildDesignSystemTs.test.ts" enhancement="_blank" />

import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    DsWriteRefusedError, findTokensArray, isDsWriteRefused, planThemeWrite, readThemesForWrite,
    renderDesignSystemSource, themeDsIndex, themesFromSource,
} from './buildDesignSystemTs.js';

const HEAD = `/// <mls fileReference="_999999_/l2/designSystem.ts" enhancement="_blank" />

import { IDesignSystemTokens } from '/_102029_/l2/designSystemBase.js';

`;
const DECL = 'export const tokens: IDesignSystemTokens[] = ';

const ds = (n: number, extra: Record<string, unknown> = {}) => ({
    themeName: `DS ${n}`, description: '', color: { 'primary-bg': `#00000${n}` }, typography: {}, global: {}, dsIndex: String(n), ...extra,
});

/** The array literal the span points at. */
const arrayText = (code: string): string => {
    const span = findTokensArray(code);
    assert.ok(span, 'span found');
    return code.slice(span!.start, span!.end);
};

// ── findTokensArray / themesFromSource ─────────────────────────────────────────

test('findTokensArray: a statement with `]` after the array is not swallowed', () => {
    const code = `${HEAD}${DECL}[\n  { themeName: "A", fonts: [{ weights: [400, 700] }] }\n];\n\nexport const extra = [1, 2];\n`;
    assert.equal(arrayText(code), '[\n  { themeName: "A", fonts: [{ weights: [400, 700] }] }\n]');
    const span = findTokensArray(code)!;
    assert.equal(code.slice(span.declStart, span.declStart + 19), 'export const tokens');
    assert.ok(code.slice(span.end).includes('export const extra = [1, 2];'));
    assert.deepEqual(themesFromSource(code), [{ themeName: 'A', fonts: [{ weights: [400, 700] }] }]);
});

test('findTokensArray: brackets inside strings, templates and comments do not count', () => {
    const code = `${DECL}[
  // a ] line comment [
  /* a ] block [ comment */
  { "description": "a ] b [", s: 'c ] \\' [', t: \`d ] [\`, faces: [{ src: "x" }] },
];
export type Later = string[];
`;
    const text = arrayText(code);
    assert.ok(text.endsWith('[{ src: "x" }] },\n]'), text);
    assert.ok(code.slice(code.indexOf(text) + text.length).startsWith(';\nexport type Later = string[];'));
    assert.deepEqual(themesFromSource(code), [{ description: 'a ] b [', s: "c ] ' [", t: 'd ] [', faces: [{ src: 'x' }] }]);
});

test('findTokensArray: a template expression with braces is skipped as a whole', () => {
    const code = `${DECL}[ \`a \${ { x: [1] }.x } ]\` ];\nexport const y = [0];`;
    assert.equal(arrayText(code), `[ \`a \${ { x: [1] }.x } ]\` ]`);
});

test('findTokensArray: CRLF text is located as is', () => {
    const code = `${HEAD}${DECL}[\n  { "themeName": "A", "fonts": [{ "weights": [400] }] }\n];\nexport const extra = [1];\n`.replace(/\n/g, '\r\n');
    assert.equal(arrayText(code), '[\r\n  { "themeName": "A", "fonts": [{ "weights": [400] }] }\r\n]');
    assert.deepEqual(themesFromSource(code), [{ themeName: 'A', fonts: [{ weights: [400] }] }]);
});

test('findTokensArray: unclosed or unpaired array → null', () => {
    assert.equal(findTokensArray(`${DECL}[ { a: [1, 2 } ]`), null);
    assert.equal(findTokensArray(`${DECL}[ { a: 1 },`), null);
    assert.equal(findTokensArray(`${DECL}[ "open string ]`), null);
    assert.equal(findTokensArray('export const x = [1];'), null);
});

// ── readThemesForWrite ─────────────────────────────────────────────────────────

test('readThemesForWrite: a plain literal array is read with its span', () => {
    const code = renderDesignSystemSource(999999, [ds(1), ds(2)] as any);
    const r = readThemesForWrite(code);
    assert.ok(r.ok);
    assert.equal(r.themes.length, 2);
    assert.ok(r.span && code[r.span.start] === '[' && code[r.span.end - 1] === ']');
});

test('readThemesForWrite: anything but a literal is unparseable', () => {
    for (const body of ['[ build() ]', '[ ...base, { a: 1 } ]', '[ { t: `x ${y}` } ]', '[ { a: someVar } ]']) {
        assert.deepEqual(readThemesForWrite(`${HEAD}${DECL}${body};\n`), { ok: false, reason: 'unparseable' }, body);
    }
});

test('readThemesForWrite: an array that does not close is unclosed', () => {
    assert.deepEqual(readThemesForWrite(`${HEAD}${DECL}[\n  { a: 1 },\n`), { ok: false, reason: 'unclosed' });
});

test('readThemesForWrite: other code without the tokens array is no-block', () => {
    assert.deepEqual(readThemesForWrite(`${HEAD}export const tokens = build();\n`), { ok: false, reason: 'no-block' });
    assert.deepEqual(readThemesForWrite('export function helper() { return 1; }\n'), { ok: false, reason: 'no-block' });
});

test('readThemesForWrite: an empty file, or only header/comments/import, is an empty list', () => {
    for (const code of ['', '\n', HEAD, `${HEAD}// nothing yet\n/* later */\n`, HEAD.replace(/\n/g, '\r\n')]) {
        assert.deepEqual(readThemesForWrite(code), { ok: true, themes: [], span: null }, JSON.stringify(code));
    }
});

// ── planThemeWrite ─────────────────────────────────────────────────────────────

const AFTER = '\n\n// helpers kept by hand\nexport const extra = [1, 2];\n';

test('planThemeWrite: saving the middle DS leaves the others identical and the code around untouched', () => {
    const oldCode = `${renderDesignSystemSource(999999, [ds(1, { fonts: [{ name: 'body', family: 'Inter', weights: [400, 700] }] }), ds(2), ds(3)] as any)}${AFTER}`;
    const edited = ds(2, { themeName: 'Renamed', color: { 'primary-bg': '#abcdef' } });
    const plan = planThemeWrite(oldCode, edited as any, 999999);
    assert.ok(plan.ok && plan.changed);
    const before = themesFromSource(oldCode)!;
    const after = themesFromSource(plan.newCode)!;
    assert.equal(after.length, 3);
    assert.deepEqual(after[0], before[0]);
    assert.deepEqual(after[1], edited);
    assert.deepEqual(after[2], before[2]);
    const o = findTokensArray(oldCode)!;
    const n = findTokensArray(plan.newCode)!;
    assert.equal(plan.newCode.slice(0, n.start), oldCode.slice(0, o.start));
    assert.equal(plan.newCode.slice(n.end), oldCode.slice(o.end));
    assert.ok(plan.newCode.endsWith(`];\n${AFTER}`));
});

test('planThemeWrite: a new dsIndex is appended, order kept', () => {
    const oldCode = renderDesignSystemSource(999999, [ds(1), ds(3)] as any);
    const plan = planThemeWrite(oldCode, ds(7) as any, 999999);
    assert.ok(plan.ok);
    assert.deepEqual(themesFromSource(plan.newCode)!.map(t => t.dsIndex), ['1', '3', '7']);
});

test('planThemeWrite: an entry without dsIndex gets the next position', () => {
    const oldCode = renderDesignSystemSource(999999, [ds(1), ds(2)] as any);
    const { dsIndex: _drop, ...noIndex } = ds(9);
    const plan = planThemeWrite(oldCode, noIndex as any, 999999);
    assert.ok(plan.ok);
    assert.deepEqual(themesFromSource(plan.newCode)!.map(t => t.dsIndex), ['1', '2', '3']);
});

test('planThemeWrite: older entries without dsIndex stay addressable by position + 1', () => {
    const legacy = [{ themeName: 'Old A', color: {} }, { themeName: 'Old B', color: {} }];
    const oldCode = `${HEAD}${DECL}${JSON.stringify(legacy, null, 4)};\n`;
    const plan = planThemeWrite(oldCode, { themeName: 'New B', color: {}, dsIndex: '2' } as any, 999999);
    assert.ok(plan.ok);
    assert.deepEqual(themesFromSource(plan.newCode), [{ themeName: 'Old A', color: {} }, { themeName: 'New B', color: {}, dsIndex: '2' }]);
});

test('planThemeWrite: an unreadable file is refused and no text is produced', () => {
    const oldCode = `${HEAD}${DECL}[\n  ${JSON.stringify(ds(1))},\n  build(),\n];\n`;
    assert.deepEqual(planThemeWrite(oldCode, ds(1) as any, 999999), { ok: false, reason: 'unparseable' });
});

test('planThemeWrite: other code without the array is refused, not replaced by a new file', () => {
    const oldCode = `${HEAD}export const palette = { a: 1 };\n`;
    assert.deepEqual(planThemeWrite(oldCode, ds(1) as any, 999999), { ok: false, reason: 'no-block' });
});

test('planThemeWrite: an empty file becomes the canonical file', () => {
    const plan = planThemeWrite('', ds(1) as any, 999999);
    assert.ok(plan.ok);
    assert.equal(plan.newCode, renderDesignSystemSource(999999, [ds(1)] as any));
});

test('planThemeWrite: `$` and `$&` in values are written literally', () => {
    const oldCode = `${renderDesignSystemSource(999999, [ds(1)] as any)}${AFTER}`;
    const edited = ds(1, { description: 'cost $& more $1 $$ $`', global: { 'ml-x': "$'" } });
    const plan = planThemeWrite(oldCode, edited as any, 999999);
    assert.ok(plan.ok);
    assert.deepEqual(themesFromSource(plan.newCode)![0], edited);
    assert.ok(plan.newCode.endsWith(AFTER));
});

test('planThemeWrite: a duplicated file header is reduced to one', () => {
    const single = renderDesignSystemSource(999999, [ds(1)] as any);
    const header = single.split('\n')[0];
    const plan = planThemeWrite(`${header}\n${single}`, ds(1, { themeName: 'X' }) as any, 999999);
    assert.ok(plan.ok);
    assert.equal(plan.newCode.split('\n').filter(l => l.startsWith('/// <mls')).length, 1);
});

test('planThemeWrite: CRLF files keep CRLF and the code after the array', () => {
    const oldCode = `${renderDesignSystemSource(999999, [ds(1), ds(2)] as any)}${AFTER}`.replace(/\n/g, '\r\n');
    const plan = planThemeWrite(oldCode, ds(1, { themeName: 'X' }) as any, 999999);
    assert.ok(plan.ok);
    assert.ok(!/[^\r]\n/.test(plan.newCode), 'no bare LF');
    assert.ok(plan.newCode.endsWith(AFTER.replace(/\n/g, '\r\n')));
    assert.equal(themesFromSource(plan.newCode)![1].themeName, 'DS 2');
});

test('planThemeWrite: saving the same entry again changes nothing', () => {
    const oldCode = renderDesignSystemSource(999999, [ds(1), ds(2)] as any);
    const plan = planThemeWrite(oldCode, ds(2) as any, 999999);
    assert.ok(plan.ok);
    assert.equal(plan.changed, false);
});

test('DsWriteRefusedError carries the reason and is recognised', () => {
    const err = new DsWriteRefusedError('no-block');
    assert.equal(err.reason, 'no-block');
    assert.ok(isDsWriteRefused(err));
    assert.ok(isDsWriteRefused(Object.assign(new Error('x'), { name: 'DsWriteRefusedError' })));
    assert.ok(!isDsWriteRefused(new Error('other')));
    assert.ok(!isDsWriteRefused(undefined));
});

test('planThemeWrite: re-saving the first entry of the real designSystem.ts files keeps every other entry', () => {
    for (const project of [102047, 102041]) {
        const path = fileURLToPath(new URL(`../../../../../mls-${project}/l2/designSystem.ts`, import.meta.url));
        if (!existsSync(path)) continue;
        const oldCode = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
        const before = themesFromSource(oldCode)!;
        const plan = planThemeWrite(oldCode, { ...before[0], themeName: 'Edited', dsIndex: themeDsIndex(before[0], 0) }, project);
        assert.ok(plan.ok, `mls-${project}: written`);
        const after = themesFromSource(plan.newCode)!;
        assert.equal(after.length, before.length, `mls-${project}: same count`);
        after.slice(1).forEach((t, i) => assert.deepEqual(t, before[i + 1], `mls-${project}: entry ${i + 2} intact`));
        assert.equal(after[0].themeName, 'Edited');
    }
});
