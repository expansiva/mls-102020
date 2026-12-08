/// <mls fileReference="_102020_/l2/aura/molecules/shared/moleculeClassFacts.ts" enhancement="_blank"/>

// What a molecule's class declares about itself for the Studio, as the agents that WRITE a molecule
// must see it: the prompt section that tells the model when to declare, and the checks over the source
// it wrote. Pure — the group's configuration arrives as input.
//
// The group's configuration never names a molecule (molecules live in many projects); what is
// particular to one molecule lives in its class. Two of those facts cannot be read from anything else,
// so the molecule has to be born with them:
// - `static reorderableSlots`: the opt-in to an `optIn` slot order of the group. In the same group a
//   card grid shows each row's cells by the position of the columns, while a kanban turns rows into
//   lanes — only the first one may offer a column move.
// - `static dataAttributes`: the `data-*` configuration attributes it reads with getAttribute, which
//   are not Lit properties and so are invisible to `elementProperties`.

import {
  DATA_ATTRIBUTES_FIELD,
  REORDERABLE_SLOTS_FIELD,
  type IMoleculeConfigProp,
  type IMoleculeSlotOrder,
} from '/_102020_/l2/aura/molecules/shared/configuration.js';

export interface IGroupClassFacts {
  configuration: readonly IMoleculeConfigProp[];
  slotOrder: readonly IMoleculeSlotOrder[];
}

export interface IClassFactIssue {
  code: string;
  message: string;
}

/** A `static <field> = ['a', 'b']` list in a source, comments stripped. Null when the field is absent. */
export function readStaticList(source: string, field: string): string[] | null {
  const match = new RegExp(String.raw`\bstatic\s+(?:readonly\s+)?` + field + String.raw`\s*(?::[^=]+)?=\s*\[([^\]]*)\]`, 'u').exec(source || '');
  if (!match) return null;
  const body = match[1].replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, '');
  return [...body.matchAll(/['"`]([^'"`]+)['"`]/gu)].map((m) => m[1]);
}

/** The `data-*` attributes a source reads with getAttribute / hasAttribute. */
export function readDataAttributeReads(source: string): string[] {
  const names = new Set<string>();
  for (const match of (source || '').matchAll(/\.(?:getAttribute|hasAttribute)\(\s*['"`](data-[\w-]+)['"`]\s*\)/gu)) names.add(match[1]);
  return [...names];
}

function optInEntries(facts: IGroupClassFacts): IMoleculeSlotOrder[] {
  return facts.slotOrder.filter((entry) => entry.scope === 'optIn');
}

function dataEntries(facts: IGroupClassFacts): IMoleculeConfigProp[] {
  return facts.configuration.filter((entry) => entry.property.startsWith('data-'));
}

function pairsText(entry: IMoleculeSlotOrder): string {
  const pairs = entry.pairs ?? [];
  if (!pairs.length) return '';
  return ` Each \`${entry.slot}\` moves together with ${pairs.map((pair) => (pair.within
    ? `the \`${pair.slot}\` at the same position inside each \`${pair.within}\``
    : `the sibling \`${pair.slot}\` at the same position`)).join(' and ')}.`;
}

/**
 * The prompt section for a group, generated from its configuration — a group that gains an `optIn`
 * entry or a `data-*` attribute needs no prompt edit. Empty when the group offers neither.
 */
export function classFactsPromptSection(facts: IGroupClassFacts): string {
  const optIn = optInEntries(facts);
  const data = dataEntries(facts);
  if (!optIn.length && !data.length) return '';
  const parts = [
    '## What the class declares about itself',
    '',
    'The Studio asks the molecule\'s own class what it supports — nothing outside the molecule lists it. Declare these as static fields of the class, next to `slotTags`.',
  ];
  if (optIn.length) {
    parts.push('', '### Reorderable slots (opt-in)', '');
    for (const entry of optIn) {
      parts.push(
        `- The group lets the user reorder \`${entry.slot}\`.${pairsText(entry)} `
        + `Declare \`static ${REORDERABLE_SLOTS_FIELD} = ['${entry.slot}'];\` ONLY when this molecule shows the content in the order of the \`${entry.slot}\`s — `
        + `each item's ${(entry.pairs ?? []).map((pair) => `\`${pair.slot}\``).join('/') || 'content'} read by its position (\`cells[columnIndex]\`). `
        + 'When the content is grouped, turned into lanes, or looked up by what it holds, do NOT declare it: a move there would change nothing the user sees.',
      );
    }
    parts.push(`- Name in \`${REORDERABLE_SLOTS_FIELD}\` only the slots above, spelled exactly as here.`);
  }
  if (data.length) {
    parts.push('', '### Configuration attributes read with getAttribute', '');
    const names = data.map((entry) => `\`${entry.property}\``).join(', ');
    parts.push(
      `- ${names} ${data.length > 1 ? 'are' : 'is'} read with \`this.getAttribute(...)\`, not declared as a property. `
      + `A molecule that reads one lists it: \`static ${DATA_ATTRIBUTES_FIELD} = [${data.map((entry) => `'${entry.property}'`).join(', ')}];\` — exactly the ones it reads, no others.`,
    );
  }
  return parts.join('\n');
}

/** What the source declares against what the group offers and what the source reads. */
export function classFactsIssues(source: string, facts: IGroupClassFacts): IClassFactIssue[] {
  const issues: IClassFactIssue[] = [];
  const optIn = new Map(optInEntries(facts).map((entry) => [entry.slot.toLowerCase(), entry.slot]));
  for (const slot of readStaticList(source, REORDERABLE_SLOTS_FIELD) ?? []) {
    const canonical = optIn.get(slot.toLowerCase());
    if (!canonical) {
      const offered = [...optIn.values()];
      issues.push({
        code: 'reorderable_slot',
        message: `static ${REORDERABLE_SLOTS_FIELD} names '${slot}', which the group does not offer as an opt-in reorder`
          + (offered.length ? ` — only ${offered.map((name) => `'${name}'`).join(', ')}` : ' — remove the field'),
      });
    } else if (canonical !== slot) {
      issues.push({ code: 'reorderable_slot', message: `static ${REORDERABLE_SLOTS_FIELD} must spell the slot as the group does: '${canonical}', not '${slot}'` });
    }
  }

  const offeredData = new Set(dataEntries(facts).map((entry) => entry.property));
  const listed = readStaticList(source, DATA_ATTRIBUTES_FIELD) ?? [];
  const reads = new Set(readDataAttributeReads(source));
  for (const name of listed) {
    if (!offeredData.has(name)) {
      issues.push({ code: 'data_attribute', message: `static ${DATA_ATTRIBUTES_FIELD} names '${name}', which is not a configuration attribute of the group` });
    } else if (!reads.has(name)) {
      issues.push({ code: 'data_attribute', message: `static ${DATA_ATTRIBUTES_FIELD} names '${name}', but the molecule never reads it with getAttribute` });
    }
  }
  for (const name of reads) {
    if (offeredData.has(name) && !listed.includes(name)) {
      issues.push({ code: 'data_attribute', message: `the molecule reads '${name}' — list it: static ${DATA_ATTRIBUTES_FIELD} = [..., '${name}']` });
    }
  }
  return issues;
}

/** The declared names an edit took away: `{ field, name }` for each one present before and gone after. */
export function removedClassFacts(before: string, after: string): { field: string; name: string }[] {
  const removed: { field: string; name: string }[] = [];
  for (const field of [REORDERABLE_SLOTS_FIELD, DATA_ATTRIBUTES_FIELD]) {
    const now = new Set((readStaticList(after, field) ?? []).map((name) => name.toLowerCase()));
    for (const name of readStaticList(before, field) ?? []) {
      if (!now.has(name.toLowerCase())) removed.push({ field, name });
    }
  }
  return removed;
}

/** The group's configuration and slot order, loaded on demand; both empty when it has none. */
export async function loadGroupClassFacts(group: string): Promise<IGroupClassFacts> {
  try {
    const mod = await import(`/_102020_/l2/aura/molecules/skills/${group}/configuration.js`);
    return {
      configuration: Array.isArray(mod.configuration) ? mod.configuration : [],
      slotOrder: Array.isArray(mod.slotOrder) ? mod.slotOrder : [],
    };
  } catch {
    return { configuration: [], slotOrder: [] };
  }
}
