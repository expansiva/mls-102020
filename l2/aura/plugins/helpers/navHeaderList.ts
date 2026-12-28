/// <mls fileReference="_102020_/l2/aura/plugins/helpers/navHeaderList.ts" enhancement="_blank"/>

export interface INavOption {
    value: number;
    label: string;
}

/** Screen names that replace the knob tokens `All` and `+`. */
export interface INavScreenNames {
    all: string;
    plus: string;
}

function fold(text: string): string {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Name or number, ignoring case and accents. An empty query keeps every option, in order. */
export function filterNavOptions(options: readonly INavOption[], query: string): INavOption[] {
    const needle = fold(query.trim());
    if (!needle) return options.slice();
    return options.filter(option => fold(option.label).includes(needle) || String(option.value).includes(needle));
}

/**
 * Next highlighted row in an already filtered list. Stays on the first row when moving up
 * and on the last row when moving down. `from` -1 means nothing is highlighted yet.
 */
export function nextNavIndex(from: number, direction: -1 | 1, length: number): number {
    if (length <= 0) return -1;
    if (from < 0) return direction < 0 ? length - 1 : 0;
    const next = from + direction;
    if (next < 0) return 0;
    if (next >= length) return length - 1;
    return next;
}

/** Knob labels from `min` to `max`. A position with no name is skipped. `All` and `+` become `names`. */
export function optionsFromLabels(
    min: number,
    max: number,
    labels: Record<number, string>,
    names: INavScreenNames,
): INavOption[] {
    const options: INavOption[] = [];
    for (let value = min; value <= max; value++) {
        const raw = labels[value];
        if (typeof raw !== 'string' || raw.trim() === '') continue;
        const token = raw.trim();
        const label = token === 'All' ? names.all : token === '+' ? names.plus : token;
        if (label.trim() === '') {
            console.warn(`navHeader: position ${value} has no screen name`);
            continue;
        }
        options.push({ value, label: label.trim() });
    }
    return options;
}
