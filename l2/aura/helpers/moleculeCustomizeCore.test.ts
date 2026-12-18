/// <mls fileReference="_102020_/l2/aura/helpers/moleculeCustomizeCore.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    customizeAllOrNothing,
    repointAllOrNothing,
    type ICustomizeDeps,
    type IFileRef,
} from '/_102020_/l2/aura/helpers/moleculeCustomizeCore.js';
import { importsSpecifier, unrepointableImports } from '/_102020_/l2/aura/helpers/moleculeLocalize.js';

const FROM = '/_102040_/l2/molecules/groupviewtable/ml-data-table.js';
const TO = '/_102052_/l2/molecules/groupviewtable/ml-data-table.js';
const MOLECULE = { project: 102040, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' };

const page = (shortName: string): IFileRef => ({ project: 102052, folder: 'agenda/web/desktop/page11', shortName });
const key = (f: IFileRef) => `${f.folder}/${f.shortName}`;
const importing = (spec: string, rest = '') => `import '${spec}';\nexport class P {}\n${rest}`;

/** A project in memory: file texts, plus switches to make one step fail. */
function project(texts: Record<string, string>) {
    const files = new Map(Object.entries(texts).map(([name, text]) => [key(page(name)), text]));
    const log: string[] = [];
    const state = {
        files,
        log,
        copied: false,
        deleted: false,
        inReview: new Set<string>(),
        unreadable: new Set<string>(),
        /** Commits of these texts report a compile error (the write still lands, like the real one). */
        failCommit: (_name: string, _text: string) => false,
        /** Commits of these files throw. */
        throwCommit: (_name: string, _text: string) => false,
        /** Runs once, after the first listImporters call starts (a page generated meanwhile). */
        beforeRescan: () => {},
    };
    const deps: ICustomizeDeps = {
        async read(f) { return state.unreadable.has(f.shortName) ? null : files.get(key(f)) ?? null; },
        async commit(f, text) {
            log.push(`commit ${f.shortName}`);
            if (state.throwCommit(f.shortName, text)) throw new Error('disk full');
            files.set(key(f), text);
            return { errors: state.failCommit(f.shortName, text) ? ['TS2304: Cannot find name'] : [] };
        },
        inReview(f) { return state.inReview.has(f.shortName); },
        async listImporters(spec) {
            state.beforeRescan();
            return [...files.entries()].filter(([, text]) => importsSpecifier(text, spec)).map(([k]) => page(k.split('/').pop()!));
        },
        async version(f) { log.push(`version ${f.shortName}`); },
        unrepointable(source, f) { return unrepointableImports(source, MOLECULE, f); },
        async copy() { log.push('copy'); state.copied = true; return { ok: true }; },
        async deleteCopy() { log.push('deleteCopy'); state.deleted = true; return []; },
    };
    return { state, deps };
}

const text = (s: ReturnType<typeof project>['state'], name: string) => s.files.get(key(page(name)));

test('three pages, all fine: all three import the copy and nothing is deleted', async () => {
    const { state, deps } = project({ a: importing(FROM), b: importing(FROM), c: importing(FROM) });
    const result = await customizeAllOrNothing({ files: [page('a'), page('b'), page('c')], candidates: [], from: FROM, to: TO }, deps);
    assert.deepEqual(result, { ok: true, rewritten: 3 });
    for (const name of ['a', 'b', 'c']) assert.equal(text(state, name), importing(TO));
    assert.equal(state.copied, true);
    assert.equal(state.deleted, false);
});

test('the second page fails to compile: the first goes back, the third is never touched, the copy goes', async () => {
    const { state, deps } = project({ a: importing(FROM), b: importing(FROM, 'broken'), c: importing(FROM) });
    state.failCommit = (name, t) => name === 'b' && t.includes(TO);
    const result = await customizeAllOrNothing({ files: [page('a'), page('b'), page('c')], candidates: [], from: FROM, to: TO }, deps);
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.stage === 'pages');
    if (result.ok || result.stage !== 'pages') return;
    assert.deepEqual(result.failed.map((f) => [f.file?.shortName, f.code, f.detail]), [['b', 'compile', 'TS2304: Cannot find name']]);
    assert.equal(result.rolledBack, 1);
    assert.deepEqual(result.rollbackFailed, []);
    assert.equal(result.copyKept, false);
    assert.equal(text(state, 'a'), importing(FROM));
    assert.equal(text(state, 'b'), importing(FROM, 'broken'));
    assert.equal(text(state, 'c'), importing(FROM));
    assert.ok(!state.log.some((l) => l.endsWith(' c')), 'the third page is never touched');
    assert.equal(state.deleted, true);
});

test('a rollback that fails is reported, and the copy stays for the page still importing it', async () => {
    const { state, deps } = project({ a: importing(FROM), b: importing(FROM), c: importing(FROM) });
    state.failCommit = (name, t) => name === 'c' && t.includes(TO);
    state.throwCommit = (name, t) => name === 'a' && t.includes(FROM);
    const result = await customizeAllOrNothing({ files: [page('a'), page('b'), page('c')], candidates: [], from: FROM, to: TO }, deps);
    assert.ok(!result.ok && result.stage === 'pages');
    if (result.ok || result.stage !== 'pages') return;
    assert.equal(result.rolledBack, 1);
    assert.deepEqual(result.rollbackFailed.map((f) => f.shortName), ['a']);
    assert.equal(result.copyKept, true);
    assert.equal(state.deleted, false);
    assert.equal(text(state, 'a'), importing(TO));
    assert.equal(text(state, 'b'), importing(FROM));
    // Rolled back last first.
    const commits = state.log.filter((l) => l.startsWith('commit'));
    assert.deepEqual(commits, ['commit a', 'commit b', 'commit c', 'commit c', 'commit b', 'commit a']);
});

test('a page that starts importing after the list was made is moved too (re-scan)', async () => {
    const { state, deps } = project({ a: importing(FROM), b: importing(FROM) });
    let once = false;
    state.beforeRescan = () => {
        if (once) return;
        once = true;
        state.files.set(key(page('late')), importing(FROM));
    };
    const progress: string[] = [];
    deps.onProgress = (i, n) => progress.push(`${i}/${n}`);
    const result = await repointAllOrNothing([page('a'), page('b')], FROM, TO, deps);
    assert.deepEqual(result, { ok: true, rewritten: 3 });
    assert.equal(text(state, 'late'), importing(TO));
    assert.deepEqual(progress, ['1/2', '2/2', '3/3']);
});

test('a late page that cannot move undoes the whole run', async () => {
    const { state, deps } = project({ a: importing(FROM) });
    state.beforeRescan = () => {
        if (!state.files.has(key(page('late')))) state.files.set(key(page('late')), importing(FROM));
    };
    state.inReview.add('late');
    const result = await repointAllOrNothing([page('a')], FROM, TO, deps);
    assert.ok(!result.ok);
    if (result.ok) return;
    assert.deepEqual(result.failed.map((f) => [f.file?.shortName, f.code]), [['late', 'inReview']]);
    assert.equal(text(state, 'a'), importing(FROM));
});

test('a page in review at the pre-check: no copy, no write, no delete', async () => {
    const { state, deps } = project({ a: importing(FROM), b: importing(FROM) });
    state.inReview.add('b');
    const result = await customizeAllOrNothing({ files: [page('a'), page('b')], candidates: [], from: FROM, to: TO }, deps);
    assert.ok(!result.ok && result.stage === 'check');
    if (result.ok || result.stage !== 'check') return;
    assert.deepEqual(result.problems.map((p) => [p.file?.shortName, p.code]), [['b', 'inReview']]);
    assert.deepEqual(state.log, []);
    assert.equal(state.copied, false);
});

test('an unreadable listed page or an import the rewrite would skip refuses before copying', async () => {
    const { state, deps } = project({
        a: importing(FROM),
        b: importing(FROM),
        other: `import '/_102040_/l2/molecules/groupviewtable/ml-data-table';\n`,
        unrelated: `import '/_102040_/l2/molecules/groupviewtable/ml-data-table-2';\n`,
    });
    state.unreadable.add('b');
    const result = await customizeAllOrNothing({
        files: [page('a'), page('b')],
        candidates: [page('a'), page('b'), page('other'), page('unrelated')],
        from: FROM,
        to: TO,
    }, deps);
    assert.ok(!result.ok && result.stage === 'check');
    if (result.ok || result.stage !== 'check') return;
    assert.deepEqual(result.problems.map((p) => [p.file?.shortName, p.code, p.detail]), [
        ['b', 'unreadable', undefined],
        ['other', 'unrepointable', '/_102040_/l2/molecules/groupviewtable/ml-data-table'],
    ]);
    assert.equal(state.copied, false);
    assert.deepEqual(state.log, []);
});

test('the copy is not created: nothing is written and nothing is deleted', async () => {
    const { state, deps } = project({ a: importing(FROM) });
    deps.copy = async () => ({ ok: false, error: 'agent failed' });
    const result = await customizeAllOrNothing({ files: [page('a')], candidates: [], from: FROM, to: TO }, deps);
    assert.deepEqual(result, { ok: false, stage: 'copy', error: 'agent failed' });
    assert.equal(text(state, 'a'), importing(FROM));
    assert.equal(state.deleted, false);
});
