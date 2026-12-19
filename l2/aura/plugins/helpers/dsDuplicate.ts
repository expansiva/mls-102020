/// <mls fileReference="_102020_/l2/aura/plugins/helpers/dsDuplicate.ts" enhancement="_blank"/>
// Names for a duplicated design system, and the check that keeps two design systems from sharing a name (the app's
// list of design systems in l5/config.json is by name).

const key = (name: string) => name.trim().toLowerCase();

/** True when `name` is already used by one of `names` (case and surrounding spaces ignored). */
export function isNameTaken(name: string, names: readonly string[]): boolean {
    const k = key(name);
    return !!k && names.some(n => key(n) === k);
}

/** The name suggested for a copy: `sunset` → `sunset-2`; `sunset-2` → `sunset-3`; the next free one. */
export function nextCopyName(name: string, names: readonly string[]): string {
    const trimmed = name.trim();
    const m = trimmed.match(/^(.*\S)-(\d+)$/u);
    const root = m ? m[1] : trimmed;
    let n = m ? parseInt(m[2], 10) + 1 : 2;
    while (isNameTaken(`${root}-${n}`, names)) n++;
    return `${root}-${n}`;
}
