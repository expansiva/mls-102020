/// <mls fileReference="_102020_/l2/aura/helpers/moleculeCustomizeCore.ts" enhancement="_blank"/>

// Moving every import of a molecule from one module to another (the library's to the project's copy,
// or back), all or nothing.
//
// WHY ALL OR NOTHING
// The project copy keeps the library's tag, and a tag has ONE definition per window. A project where
// some pages import the copy and others the library defines the same tag twice: which one shows
// depends on which module loads first, and the second `@customElement` throws. So either every file
// moves, or every file that already moved goes back to its original text (and the copy goes away).
//
// PURE: reading, writing, versioning and deleting are injected, so the orchestration is tested with
// in-memory fakes. The reasons come back as codes; the words are the caller's.

import { repointImport } from '/_102020_/l2/aura/helpers/moleculeLocalize.js';

export interface IFileRef {
    project: number;
    folder: string;
    shortName: string;
}

/** Why a file could not move (or cannot, at the pre-check). `detail` carries the raw message, if any. */
export type RepointFailureCode = 'inReview' | 'unreadable' | 'unrepointable' | 'compile' | 'stillImports' | 'error';

export interface IRepointFailure {
    /** Null when the failure is not about one file (the re-scan itself failed). */
    file: IFileRef | null;
    code: RepointFailureCode;
    detail?: string;
}

export interface IRepointDeps {
    /** The file's current text, or null when it cannot be read. */
    read(file: IFileRef): Promise<string | null>;
    /** Writes the file (model + local copy + compile); `errors` are the compile errors it left. */
    commit(file: IFileRef, text: string): Promise<{ errors: string[] }>;
    /** The file has an AI change waiting for review: nothing may be written on top of it. */
    inReview(file: IFileRef): boolean;
    /** The project files whose text imports `specifier` right now (the re-scan). */
    listImporters(specifier: string): Promise<IFileRef[]>;
    /** Before the first write of a file: its version history keeps `source` as it was. */
    version(file: IFileRef, source: string): Promise<void>;
    /** After a file was written. */
    noteEdit?(file: IFileRef): void;
    /** After a file that had moved went back to its original text. */
    noteRollback?(file: IFileRef): void;
    /** 1-based position of the file being moved, out of `total` (the re-scan may raise it). */
    onProgress?(index: number, total: number): void;
}

export type RepointAllResult =
    | { ok: true; rewritten: number }
    | {
        ok: false;
        /** The file that stopped the run (the run stops at the first failure). */
        failed: IRepointFailure[];
        /** Files that had moved and went back to their original text. */
        rolledBack: number;
        /** Files that had moved and could NOT go back: they still import `to`. */
        rollbackFailed: IFileRef[];
    };

const keyOf = (f: IFileRef) => `${f.project}/${f.folder}/${f.shortName}`;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Every file of `files` — and every file that imports `from` by the time the list is done (a page
 * generated meanwhile) — is rewritten to import `to`. At the first file that cannot move, the files
 * already rewritten go back to their original text, last first, and nothing else is touched.
 */
export async function repointAllOrNothing(files: readonly IFileRef[], from: string, to: string, deps: IRepointDeps): Promise<RepointAllResult> {
    const written: Array<{ file: IFileRef; original: string }> = [];
    const seen = new Set<string>();
    let total = files.length;
    let index = 0;

    const stop = async (failure: IRepointFailure): Promise<RepointAllResult> => {
        const rollbackFailed: IFileRef[] = [];
        let rolledBack = 0;
        for (const { file, original } of [...written].reverse()) {
            try {
                await deps.commit(file, original);
                rolledBack++;
                deps.noteRollback?.(file);
            } catch {
                rollbackFailed.push(file);
            }
        }
        return { ok: false, failed: [failure], rolledBack, rollbackFailed };
    };

    /** null = moved or nothing to move; otherwise why it could not. */
    const moveOne = async (file: IFileRef, mustChange: boolean): Promise<IRepointFailure | null> => {
        seen.add(keyOf(file));
        deps.onProgress?.(++index, total);
        try {
            if (deps.inReview(file)) return { file, code: 'inReview' };
            const source = await deps.read(file);
            if (source === null) return { file, code: 'unreadable' };
            const next = repointImport(source, from, to);
            if (next === null) return mustChange ? { file, code: 'stillImports' } : null;
            await deps.version(file, source);
            const commit = await deps.commit(file, next);
            if (commit.errors.length) {
                // The file goes back as it was; if even that fails it still imports `to`.
                try {
                    await deps.commit(file, source);
                } catch {
                    written.push({ file, original: source });
                }
                return { file, code: 'compile', detail: commit.errors[0] };
            }
            written.push({ file, original: source });
            deps.noteEdit?.(file);
            return null;
        } catch (error) {
            return { file, code: 'error', detail: messageOf(error) };
        }
    };

    for (const file of files) {
        if (seen.has(keyOf(file))) continue;
        const failure = await moveOne(file, false);
        if (failure) return stop(failure);
    }

    // Nothing may still import `from` when the run ends.
    let late: IFileRef[];
    try {
        late = (await deps.listImporters(from)).filter((f) => !seen.has(keyOf(f)));
    } catch (error) {
        return stop({ file: null, code: 'error', detail: messageOf(error) });
    }
    total += late.length;
    for (const file of late) {
        const failure = await moveOne(file, true);
        if (failure) return stop(failure);
    }

    return { ok: true, rewritten: written.length };
}

// ─── "Personalizar no projeto todo": check, copy, move ────────────────

export interface ICustomizeDeps extends IRepointDeps {
    /** Imports of the molecule in a form the rewrite would skip, in `source` of `file`. */
    unrepointable(source: string, file: IFileRef): string[];
    /** Creates the project copy. `ok: false` = there is no copy (nothing to undo). */
    copy(): Promise<{ ok: boolean; error?: string }>;
    /** Deletes the copy's files; returns what could not be deleted. */
    deleteCopy(): Promise<string[]>;
    onPhase?(phase: 'check' | 'copy' | 'pages'): void;
}

export interface ICustomizeInput {
    /** The files listed when the dialog opened (they import `from`). */
    files: readonly IFileRef[];
    /** Every project file that can import a molecule, for the unrepointable-form scan. */
    candidates: readonly IFileRef[];
    from: string;
    to: string;
}

export type CustomizeResult =
    | { ok: true; rewritten: number }
    /** Refused before copying: nothing was written. */
    | { ok: false; stage: 'check'; problems: IRepointFailure[] }
    /** The copy was not created: nothing was written. */
    | { ok: false; stage: 'copy'; error?: string }
    /**
     * A file could not move. `rolledBack` files went back; `rollbackFailed` still import the copy,
     * and then the copy is KEPT (deleting it would leave them importing nothing). `notDeleted` lists
     * the copy's files that stayed although they should have gone.
     */
    | { ok: false; stage: 'pages'; failed: IRepointFailure[]; rolledBack: number; rollbackFailed: IFileRef[]; copyKept: boolean; notDeleted: string[] };

/** Nothing is written when a listed file is in review or unreadable, or any file imports the molecule in a form the rewrite skips. */
export async function precheckCustomize(input: ICustomizeInput, deps: ICustomizeDeps): Promise<IRepointFailure[]> {
    const problems: IRepointFailure[] = [];
    for (const file of input.files) {
        if (deps.inReview(file)) problems.push({ file, code: 'inReview' });
    }
    const listed = new Set(input.files.map(keyOf));
    const scan = [...input.files, ...input.candidates.filter((f) => !listed.has(keyOf(f)))];
    const scanned = new Set<string>();
    for (const file of scan) {
        if (scanned.has(keyOf(file))) continue;
        scanned.add(keyOf(file));
        let source: string | null;
        try {
            source = await deps.read(file);
        } catch {
            source = null;
        }
        if (source === null) {
            if (listed.has(keyOf(file))) problems.push({ file, code: 'unreadable' });
            continue;
        }
        const forms = deps.unrepointable(source, file);
        if (forms.length) problems.push({ file, code: 'unrepointable', detail: forms.join(', ') });
    }
    return problems;
}

/** The whole "Personalizar no projeto todo": pre-check, copy, move every file — or leave the project as it was. */
export async function customizeAllOrNothing(input: ICustomizeInput, deps: ICustomizeDeps): Promise<CustomizeResult> {
    deps.onPhase?.('check');
    const problems = await precheckCustomize(input, deps);
    if (problems.length) return { ok: false, stage: 'check', problems };

    deps.onPhase?.('copy');
    let copied: { ok: boolean; error?: string };
    try {
        copied = await deps.copy();
    } catch (error) {
        copied = { ok: false, error: messageOf(error) };
    }
    if (!copied.ok) return { ok: false, stage: 'copy', error: copied.error };

    deps.onPhase?.('pages');
    const moved = await repointAllOrNothing(input.files, input.from, input.to, deps);
    if (moved.ok) return moved;

    const copyKept = moved.rollbackFailed.length > 0;
    let notDeleted: string[] = [];
    if (!copyKept) {
        try {
            notDeleted = await deps.deleteCopy();
        } catch (error) {
            notDeleted = [messageOf(error)];
        }
    }
    return { ok: false, stage: 'pages', failed: moved.failed, rolledBack: moved.rolledBack, rollbackFailed: moved.rollbackFailed, copyKept, notDeleted };
}
