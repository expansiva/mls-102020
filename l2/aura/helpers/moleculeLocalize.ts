/// <mls fileReference="_102020_/l2/aura/helpers/moleculeLocalize.ts" enhancement="_blank"/>

// "Personalizar para o projeto inteiro" — the text side: which files import a library molecule, and
// the same file importing the project's copy instead.
//
// WHY THE IMPORTS AND NOT THE TAG
// The copy keeps the tag, and the tag resolver would already prefer it — but a page in the Studio
// loads what its source IMPORTS, and pages import the library module by its full path
// (`import '/_102040_/l2/molecules/groupviewtable/ml-data-table.js'`). Until that line points at the
// copy, the page keeps loading the library's code. And one tag can have only ONE definition per
// window, so every file of the project that imports it moves together: that is why this lists them
// all instead of letting the user pick some.
//
// PURE: text in, text out. Reading and writing the files is the caller's.

/** The fields of a stor file this module reads. */
export interface IProjectFileLike {
    project: number;
    folder: string;
    shortName: string;
    extension: string;
    status?: string;
}

/** `{ project: 102040, folder: 'molecules/groupviewtable', shortName: 'ml-data-table' }` → the import the pages write. */
export function moleculeImportSpecifier(file: { project: number; folder: string; shortName: string }): string {
    const folder = file.folder.replace(/^\/+|\/+$/g, '');
    return `/_${file.project}_/l2/${folder ? `${folder}/` : ''}${file.shortName}.js`;
}

/**
 * The project's files that can import a molecule: pages and the module's shared web files
 * (`<module>/web/<device|shared>/...`, `<module>/android|ios/...`), as `.ts`, not deleted. Molecules,
 * definitions (`.defs`), tests and generated pipeline artifacts are not pages.
 */
export function isProjectPageFile(file: IProjectFileLike, project: number): boolean {
    if (file.project !== project || file.extension !== '.ts' || file.status === 'deleted') return false;
    if (/\.(defs|test)$/.test(file.shortName)) return false;
    return /^[^/]+\/(web\/[^/]+|android|ios)(\/[^/]+)*$/.test(file.folder) && !/\/pipeline(\/|$)/.test(file.folder);
}

/** The module of a page folder (`agendaClinica/web/desktop/page11` → `agendaClinica`). */
export function moduleOfFolder(folder: string): string {
    return folder.split('/')[0] ?? '';
}

/** Whether `source` imports `specifier` (single or double quotes, side-effect or named import). */
export function importsSpecifier(source: string, specifier: string): boolean {
    return source.includes(`'${specifier}'`) || source.includes(`"${specifier}"`);
}

/**
 * `source` with every import of `from` pointing at `to`, or null when it never imports `from`.
 * Only the quoted specifier changes, so the rest of the line (the quotes, a named import, the
 * semicolon) stays as written. A file that already imports `to` too keeps a single import.
 */
export function repointImport(source: string, from: string, to: string): string | null {
    if (!importsSpecifier(source, from) || from === to) return null;
    let next = source.split(`'${from}'`).join(`'${to}'`).split(`"${from}"`).join(`"${to}"`);
    next = dropDuplicateSideEffectImport(next, to);
    return next;
}

/**
 * The imports in `source` that load the molecule module `base` in a form `repointImport` would NOT
 * rewrite: without `.js` (or with `.ts`), relative (`./`, `../`) or through another level
 * (`/_<id>_/l<n>/...`). The exact `moleculeImportSpecifier(base)` is not listed: that one moves.
 * `fromFile` is where `source` lives (its l2 folder; its project defaults to the molecule's), so a
 * relative specifier resolves the way the browser would. Each form is listed once, as written.
 */
export function unrepointableImports(
    source: string,
    base: { project: number; folder: string; shortName: string },
    fromFile: { folder: string; project?: number },
): string[] {
    const exact = moleculeImportSpecifier(base);
    const folder = base.folder.replace(/^\/+|\/+$/g, '');
    const modulePath = `${folder ? `${folder}/` : ''}${base.shortName}`;
    const fromProject = fromFile.project ?? base.project;
    const fromFolder = fromFile.folder.replace(/^\/+|\/+$/g, '');
    const found: string[] = [];
    // `import x from '...'`, `import { a } from "..."` (over several lines too) and `import '...'`.
    const pattern = /\bimport\s+(?:[^'";]*?\s*from\s*)?(['"])([^'"\r\n]+)\1/g;
    for (const match of source.matchAll(pattern)) {
        const spec = match[2];
        if (spec === exact || found.includes(spec)) continue;
        const absolute = spec.startsWith('./') || spec.startsWith('../')
            ? resolveRelative(`/_${fromProject}_/l2/${fromFolder ? `${fromFolder}/` : ''}`, spec)
            : spec;
        const m = /^\/_(\d+)_\/l\d+\/(.+?)(?:\.(?:js|ts))?$/.exec(absolute);
        if (m && Number(m[1]) === base.project && m[2] === modulePath) found.push(spec);
    }
    return found;
}

/** `dir` (ending in `/`) joined with a `./` or `../` specifier, dot segments removed. */
function resolveRelative(dir: string, spec: string): string {
    const parts = dir.split('/').slice(0, -1);
    for (const segment of spec.split('/')) {
        if (segment === '.' || segment === '') continue;
        if (segment === '..') { if (parts.length > 1) parts.pop(); continue; }
        parts.push(segment);
    }
    return parts.join('/');
}

/** Keeps the first `import '<spec>';` line and removes the repeats a repoint can create. */
function dropDuplicateSideEffectImport(source: string, specifier: string): string {
    const escaped = specifier.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    const line = new RegExp(`^[ \\t]*import\\s+(['"])${escaped}\\1\\s*;?[ \\t]*\\r?\\n`, 'gm');
    let seen = false;
    return source.replace(line, (whole) => {
        if (!seen) { seen = true; return whole; }
        return '';
    });
}

/** A molecule import of another project found in a source, and the copy the current project has of it. */
export interface IStaleMoleculeImport {
    /** The import as written (`/_102040_/l2/molecules/groupviewtable/ml-data-table.js`). */
    from: string;
    /** The import of the project's copy. */
    to: string;
    folder: string;
    shortName: string;
}

/**
 * The molecule imports of `source` that point at ANOTHER project while `project` has its own copy of
 * that molecule (`hasCopy(folder, shortName)`). These files load the library version of a tag the
 * project replaced, and which version shows then depends on what loads first.
 */
export function staleMoleculeImports(source: string, project: number, hasCopy: (folder: string, shortName: string) => boolean): IStaleMoleculeImport[] {
    const found: IStaleMoleculeImport[] = [];
    const seen = new Set<string>();
    const pattern = /['"]\/_(\d+)_\/l2\/(molecules\/[^/'"]+)\/([^/'"]+)\.js['"]/g;
    for (const match of source.matchAll(pattern)) {
        const [, owner, folder, shortName] = match;
        if (Number(owner) === project || seen.has(`${folder}/${shortName}`)) continue;
        seen.add(`${folder}/${shortName}`);
        if (!hasCopy(folder, shortName)) continue;
        found.push({ from: `/_${owner}_/l2/${folder}/${shortName}.js`, to: `/_${project}_/l2/${folder}/${shortName}.js`, folder, shortName });
    }
    return found;
}

// ─── "Só nesta página": a copy with a new name ────────────────────────

/** The shape the copy agent accepts for a new molecule name: `ml-` + kebab-case. */
export const COPY_NAME_PATTERN = /^ml-[a-z0-9]+(-[a-z0-9]+)*$/;

/** A suggestion for the new name: the molecule's name plus the page's, in the accepted shape. */
export function suggestCopyName(shortName: string, pageName: string): string {
    const page = pageName
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return page ? `${shortName}-${page}` : `${shortName}-copy`;
}

/** Why a new name cannot be used, or null when it can (the copy agent refuses the same cases). */
export function copyNameProblem(name: string, originShortName: string, exists: (name: string) => boolean): 'empty' | 'format' | 'same' | 'exists' | null {
    const value = name.trim();
    if (!value) return 'empty';
    if (!COPY_NAME_PATTERN.test(value)) return 'format';
    if (value === originShortName) return 'same';
    if (exists(value)) return 'exists';
    return null;
}

/** Files grouped by module, modules and files in alphabetical order — the list the panel confirms. */
export function groupByModule<T extends { folder: string; shortName: string }>(files: readonly T[]): Array<{ module: string; files: T[] }> {
    const byModule = new Map<string, T[]>();
    for (const file of files) {
        const module = moduleOfFolder(file.folder);
        if (!byModule.has(module)) byModule.set(module, []);
        byModule.get(module)!.push(file);
    }
    return [...byModule.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([module, list]) => ({ module, files: [...list].sort((a, b) => a.shortName.localeCompare(b.shortName)) }));
}

// ─── "Voltar para a biblioteca": where a copy came from ───────────────

/**
 * The molecule a project copy was made from, read from the provenance line the copy agent writes
 * after the header: `// copiedFrom: _102040_/l2/molecules/groupviewtable/ml-data-table @ 2026-12-02`,
 * optionally followed by the flattened-shell note. The ref is what was asked for, which is what the
 * pages imported before. Null when the source has no such line (a molecule created in the project).
 */
export function parseCopiedFrom(source: string): { project: number; folder: string; shortName: string } | null {
    const match = /^[ \t]*\/\/[ \t]*copiedFrom:[ \t]*_(\d+)_\/l2\/(\S+)\/([^/\s]+?)(?:\.ts)?[ \t]+@/m.exec(source);
    if (!match) return null;
    const [, project, folder, shortName] = match;
    return { project: Number(project), folder, shortName };
}
