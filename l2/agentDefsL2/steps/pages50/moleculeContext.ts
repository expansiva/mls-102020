/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.ts" enhancement="_blank"/>

import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2PageSelectedTemplate } from '/_102020_/l2/agentDefsL2/steps/pages50/templateContext.js';

export interface D2MoleculeGroupSummary { groupId: string; purpose: string; indexReference: string; count: number }
export interface D2MoleculeGroup {
  groupId: string;
  purpose: string;
  indexReference: string;
  usageReference: string;
  tags: string[];
  scenarios: Array<{ scenario: string; recommended: string[] }>;
  indexSource: string;
  indexText: string;
  usageSource: string;
  usageText: string;
}
export interface D2MoleculeCatalogPort {
  discover(project: number): Promise<{ catalogProject: number | null; selectedBy: 'local' | 'dependency' | null; directDependencies: number[]; groups: D2MoleculeGroupSummary[]; source: string }>;
  readGroup(summary: D2MoleculeGroupSummary): Promise<D2MoleculeGroup>;
}
export interface D2MoleculeInventory {
  catalogProject: number | null;
  selectedBy: 'local' | 'dependency' | null;
  directDependencies: number[];
  groups: D2MoleculeGroupSummary[];
  sourceHash: string;
}

/** Phase one sends group purposes only. No group index or usage text enters this prompt. */
export async function buildD2MoleculeInventory(port: D2MoleculeCatalogPort, project: number): Promise<D2MoleculeInventory> {
  const found = await port.discover(project);
  if (new Set(found.groups.map(group => group.groupId)).size !== found.groups.length) throw new Error('D2_MOLECULE_GROUP_DUPLICATE');
  return { catalogProject: found.catalogProject, selectedBy: found.selectedBy, directDependencies: found.directDependencies,
    groups: found.groups, sourceHash: await sha256Text(found.source) };
}

/** A template known before the answer, as both molecule questions carry it. */
export interface D2MoleculeTemplateBrief { experience: string; text: string; how: string }
export type D2KnownMoleculeTemplate = Pick<D2PageSelectedTemplate, 'experience' | 'content'>;

const TEMPLATE_HOW = 'This page follows this template: choose the groups and the molecules that let it work as the text says, reading what each molecule does. A list and its form may be one molecule when the template edits the record in the list or in its place. When a molecule outside what the template asks serves this page better, choose it and say why in the `role` of that choice.';

export function d2MoleculeTemplateBrief(template: D2KnownMoleculeTemplate): D2MoleculeTemplateBrief {
  return { experience: template.experience, text: template.content, how: TEMPLATE_HOW };
}

export function moleculeGroupPrompt(inventory: D2MoleculeInventory, organisms: Array<{ id: string; kind: string; text: string }>, template?: D2KnownMoleculeTemplate, rules?: Record<string, string>): string {
  return JSON.stringify({ organisms, groups: inventory.groups, instruction: 'For each organism, return only the relevant catalog group ids. Omit the organism or return an empty list when none apply. Do not return a reason. Do not infer from group name. No match is valid.',
    ...(template ? { template: d2MoleculeTemplateBrief(template) } : {}),
    ...(rules && Object.keys(rules).length ? { rules } : {}) });
}

/** Phase two reads only selected indexes and usage contracts. */
export async function readD2MoleculeShortlist(port: D2MoleculeCatalogPort, inventory: D2MoleculeInventory, selected: Record<string, string[]>): Promise<{ groups: D2MoleculeGroup[]; tags: Set<string>; hashes: Record<string, string> }> {
  const known = new Map(inventory.groups.map(group => [group.groupId, group]));
  const ids = new Set(Object.values(selected).flat());
  for (const id of ids) if (!known.has(id)) throw new Error(`D2_MOLECULE_GROUP_UNKNOWN: ${id}`);
  const groups: D2MoleculeGroup[] = [];
  const hashes: Record<string, string> = {};
  for (const id of ids) {
    const summary = known.get(id)!;
    const group = await port.readGroup(summary);
    if (group.groupId !== id || group.indexReference !== summary.indexReference || !group.usageText.trim()) throw new Error(`D2_MOLECULE_GROUP_UNREADABLE: ${id}`);
    if (new Set(group.tags).size !== group.tags.length) throw new Error(`D2_MOLECULE_TAG_DUPLICATE: ${id}`);
    hashes[group.indexReference] = await sha256Text(group.indexSource);
    hashes[group.usageReference] = await sha256Text(group.usageSource);
    groups.push(group);
  }
  return { groups, tags: new Set(groups.flatMap(group => group.tags)), hashes };
}
