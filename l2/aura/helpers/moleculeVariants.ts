/// <mls fileReference="_102020_/l2/aura/helpers/moleculeVariants.ts" enhancement="_blank"/>

// The molecule variants of each group, as the Studio's "Moléculas" panel lists them: ONE entry per
// molecule, from the project that wins the tag, and where that project is.
//
// WHY ONE ENTRY PER MOLECULE
// A molecule copied into the client project keeps its name and its tag, so the stor holds two files
// for the same molecule: the library's and the project's. Listed as they come, the panel showed it
// twice, with the same tag, and choosing either wrote the same markup. Only one of them is what the
// tag resolves to — the same order `resolveNewTag` uses: the current project first, then its
// dependencies in declaration order — so that is the one listed.
//
// PURE: the caller reads the stor and the project order; this module only decides.

/** The fields of a stor file this module reads. */
export interface IMoleculeFileLike {
    project: number;
    folder: string;
    shortName: string;
    extension: string;
    status?: string;
}

/** Where a variant lives: in the project being edited, or in a library it depends on. */
export type MoleculeOrigin = 'project' | 'library';

export interface IMoleculeVariant<T extends IMoleculeFileLike> {
    file: T;
    origin: MoleculeOrigin;
}

/** `molecules/groupViewTable` → `groupviewtable`: the key the panel looks a group up by. */
export function moleculeGroupKey(folder: string): string | null {
    const match = /^molecules\/([^/]+)$/.exec(folder.replace(/^\/+|\/+$/g, ''));
    return match ? match[1].toLowerCase() : null;
}

/**
 * Which variant (0-based) a tag on screen is, or -1. `groupviewmetric--ml-metric-card-inicio` is
 * `ml-metric-card-inicio`, never `ml-metric-card`: the name is taken whole after the group prefix
 * (`--`, or the older `-`), then without a legacy project suffix (`-102040`). Only when neither is
 * exact does a containment match apply, and then the LONGEST name wins — the first one in the list
 * used to win, which picked the library molecule a renamed copy was made from.
 */
export function appliedVariantIndex(tag: string, group: string, shortNames: readonly string[]): number {
    const lower = tag.toLowerCase();
    const prefix = group.toLowerCase();
    const name = lower.startsWith(`${prefix}--`) ? lower.slice(prefix.length + 2)
        : lower.startsWith(`${prefix}-`) ? lower.slice(prefix.length + 1)
        : lower;
    const names = shortNames.map((n) => n.toLowerCase());
    let index = names.indexOf(name);
    if (index !== -1) return index;
    const withoutProject = name.replace(/-\d+$/, '');
    index = names.indexOf(withoutProject);
    if (index !== -1) return index;
    let best = -1;
    names.forEach((n, i) => {
        if (!(withoutProject.includes(n) || n.includes(withoutProject))) return;
        if (best === -1 || n.length > names[best].length) best = i;
    });
    return best;
}

/**
 * Groups the molecule files by group, one variant per molecule.
 *
 * A molecule is one `.html` (the playground every molecule has) directly under `molecules/<group>/`,
 * other than the group's `index`. A file deleted in the stor (`status: 'deleted'`) is not there.
 *
 * When two projects carry the same molecule, the one earlier in `projectOrder` wins. A project not in
 * the order still counts, after every listed one: the molecules project is loaded explicitly, and the
 * app being edited does not always declare it.
 *
 * The order of the variants is the order the winning files first appear in `files`, so a group with
 * no copy keeps today's order.
 */
export function groupMoleculeVariants<T extends IMoleculeFileLike>(
    files: readonly T[],
    currentProject: number | null | undefined,
    projectOrder: readonly number[],
): Map<string, IMoleculeVariant<T>[]> {
    const rank = (project: number): number => {
        const index = projectOrder.indexOf(project);
        return index === -1 ? projectOrder.length : index;
    };

    // Winner per molecule, and the position its molecule first took in the list.
    const winners = new Map<string, { file: T; group: string; position: number }>();
    let position = 0;
    for (const file of files) {
        if (file.extension !== '.html' || file.shortName === 'index' || file.status === 'deleted') continue;
        const group = moleculeGroupKey(file.folder);
        if (!group) continue;
        const key = `${group}/${file.shortName.toLowerCase()}`;
        const held = winners.get(key);
        if (!held) {
            winners.set(key, { file, group, position: position++ });
        } else if (rank(file.project) < rank(held.file.project)) {
            held.file = file;
        }
    }

    const byGroup = new Map<string, IMoleculeVariant<T>[]>();
    const ordered = [...winners.values()].sort((a, b) => a.position - b.position);
    for (const { file, group } of ordered) {
        if (!byGroup.has(group)) byGroup.set(group, []);
        byGroup.get(group)!.push({ file, origin: file.project === currentProject ? 'project' : 'library' });
    }
    return byGroup;
}
