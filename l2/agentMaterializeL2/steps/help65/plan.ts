/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/plan.ts" enhancement="_blank"/>

// help65, the part without a model (l2_d2_292 s4). The L4 keeps the intent of an explain step; this step
// is the only reader that still sees those steps. It binds each one to a page by the menu, never by a name.
// A module with no explain step plans nothing: no call and no file.

import { sha256Text, stableJson } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';

export const HELP_STEP_NO_PAGE = 'HELP_STEP_NO_PAGE' as const;

export interface HelpJourneyStep {
  stepId: string;
  kind: string;
  entity: string;
  title: string;
  /** The intent the L4 wrote in `description`. */
  description: string;
}

export interface HelpJourney {
  journeyId: string;
  actorRef: string;
  steps: HelpJourneyStep[];
}

/** One explain step kept for the model, in journey order (`order` is 1-based across the module). */
export interface HelpLinkedStep {
  journeyId: string;
  stepId: string;
  title: string;
  intent: string;
  entity: string;
  actorRef: string;
  order: number;
}

export interface HelpPageFacts {
  pageId: string;
  label: string;
  intent: string;
  sections: string[];
  organisms: string[];
  actions: string[];
  fields: string[];
}

export interface HelpFinding {
  code: typeof HELP_STEP_NO_PAGE;
  journeyId: string;
  stepId: string;
}

export interface HelpPlan {
  /** Linked pages in tree order. Steps inside a page stay in journey order. */
  pages: Array<{ pageId: string; steps: HelpLinkedStep[] }>;
  findings: HelpFinding[];
}

interface MenuNode { id?: unknown; kind?: unknown; label?: unknown; children?: unknown }

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function nodes(value: unknown): MenuNode[] {
  return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') as MenuNode[] : [];
}

/** Page ids in menu tree order (depth first). Hubs are not pages. */
export function helpTreePageIds(menu: unknown): string[] {
  const order: string[] = [];
  const walk = (list: MenuNode[]) => {
    for (const node of list) {
      const id = str(node.id);
      if (id && str(node.kind) === 'page') order.push(id);
      walk(nodes(node.children));
    }
  };
  walk(nodes((menu as { tree?: unknown } | null)?.tree));
  return order;
}

/** Hub id → descendant page ids, in tree order. */
function helpHubPages(menu: unknown): Map<string, string[]> {
  const hubs = new Map<string, string[]>();
  const walk = (list: MenuNode[], ancestors: string[]) => {
    for (const node of list) {
      const id = str(node.id);
      if (!id) continue;
      const children = nodes(node.children);
      if (str(node.kind) === 'page') {
        for (const hub of ancestors) hubs.set(hub, [...(hubs.get(hub) ?? []), id]);
      }
      if (children.length) walk(children, str(node.kind) === 'page' ? ancestors : [...ancestors, id]);
    }
  };
  walk(nodes((menu as { tree?: unknown } | null)?.tree), []);
  return hubs;
}

function authorityIds(menu: unknown, actor: string): string[] {
  const authorities = (menu as { authorities?: unknown } | null)?.authorities;
  if (!authorities || typeof authorities !== 'object' || Array.isArray(authorities)) return [];
  const raw = (authorities as Record<string, unknown>)[`actor:${actor}`] ?? (authorities as Record<string, unknown>)[actor];
  return Array.isArray(raw) ? raw.map(str).filter(Boolean) : [];
}

/** Pages of an actor, in tree order. A hub in `authorities` contributes its descendant pages. */
export function helpActorPages(menu: unknown, actor: string): string[] {
  const tree = helpTreePageIds(menu);
  const index = new Map(tree.map((id, position) => [id, position]));
  const hubs = helpHubPages(menu);
  const pages = new Set<string>();
  for (const id of authorityIds(menu, actor)) {
    const expanded = hubs.get(id) ?? (index.has(id) ? [id] : []);
    for (const pageId of expanded) pages.add(pageId);
  }
  return [...pages].sort((a, b) => (index.get(a) ?? 0) - (index.get(b) ?? 0));
}

function journeyPageIds(menu: unknown, journeyId: string): string[] {
  const journeys = (menu as { meta?: { journeys?: unknown } } | null)?.meta?.journeys;
  if (!journeys || typeof journeys !== 'object' || Array.isArray(journeys)) return [];
  const raw = (journeys as Record<string, unknown>)[journeyId];
  return Array.isArray(raw) ? raw.map(str).filter(Boolean) : [];
}

function firstListedInTree(listed: string[], tree: string[]): string | null {
  const set = new Set(listed);
  return tree.find(id => set.has(id)) ?? null;
}

function pageOfMixedJourney(journey: HelpJourney, menu: unknown, tree: string[]): string | null {
  return firstListedInTree(journeyPageIds(menu, journey.journeyId), tree);
}

/**
 * A journey of explain steps only, actor A, entity E: each page of A scores 1 per journey of A with a step other than
 * `explain` on E that `meta.journeys` gives to that page. The page with the most points wins; a tie goes to the first
 * in tree order; no point at all: no page.
 */
function pageOfExplainOnly(step: HelpLinkedStep, journeys: readonly HelpJourney[], menu: unknown): string | null {
  const own = journeys.filter(journey => journey.actorRef === step.actorRef
    && journey.steps.some(item => item.kind !== 'explain' && item.entity === step.entity));
  let best: string | null = null;
  let bestPoints = 0;
  for (const pageId of helpActorPages(menu, step.actorRef)) {
    const points = own.filter(journey => journeyPageIds(menu, journey.journeyId).includes(pageId)).length;
    if (points > bestPoints) { best = pageId; bestPoints = points; }
  }
  return best;
}

/** Explain steps of the module, in the order of `journeys` and of each journey. */
export function collectExplainSteps(journeys: readonly HelpJourney[]): HelpLinkedStep[] {
  const steps: HelpLinkedStep[] = [];
  for (const journey of journeys) {
    for (const step of journey.steps) {
      if (step.kind !== 'explain' || !step.stepId) continue;
      steps.push({
        journeyId: journey.journeyId,
        stepId: step.stepId,
        title: step.title,
        intent: step.description,
        entity: step.entity,
        actorRef: journey.actorRef,
        order: steps.length + 1,
      });
    }
  }
  return steps;
}

/**
 * Bind each explain step to a page.
 * 1. A journey that also has other steps: the first of its `meta.journeys` pages in tree order.
 * 2. A journey of only explain steps, actor A and entity E: the page of A (authorities) with the most journeys of A
 *    that have a non-explain step on E and that `meta.journeys` gives to it; a tie goes to the first in tree order.
 * 3. No page: the step stays out, with `HELP_STEP_NO_PAGE`. The run does not fail.
 */
export function linkExplainSteps(journeys: readonly HelpJourney[], menu: unknown): HelpPlan {
  const tree = helpTreePageIds(menu);
  const byJourney = new Map(journeys.map(journey => [journey.journeyId, journey]));
  const grouped = new Map<string, HelpLinkedStep[]>();
  const findings: HelpFinding[] = [];
  for (const step of collectExplainSteps(journeys)) {
    const journey = byJourney.get(step.journeyId);
    const mixed = !!journey && journey.steps.some(item => item.kind !== 'explain');
    const pageId = journey && mixed ? pageOfMixedJourney(journey, menu, tree) : pageOfExplainOnly(step, journeys, menu);
    if (!pageId) {
      findings.push({ code: HELP_STEP_NO_PAGE, journeyId: step.journeyId, stepId: step.stepId });
      continue;
    }
    const list = grouped.get(pageId) ?? [];
    list.push(step);
    grouped.set(pageId, list);
  }
  const pages = tree.filter(pageId => grouped.has(pageId)).map(pageId => ({ pageId, steps: grouped.get(pageId)! }));
  for (const [pageId, steps] of grouped) {
    if (!tree.includes(pageId)) pages.push({ pageId, steps });
  }
  return { pages, findings };
}

/** What the model will see. s5 fills the page facts; the hash already has their shape. */
export interface HelpModelInput {
  moduleTitle: string;
  languages: string[];
  pages: HelpPageFacts[];
  steps: HelpLinkedStep[];
  promptText: string;
}

export async function help65DataHash(input: HelpModelInput): Promise<string> {
  const promptHash = await sha256Text(input.promptText);
  return sha256Text(stableJson({
    moduleTitle: input.moduleTitle,
    languages: input.languages,
    pages: input.pages,
    steps: input.steps,
    promptHash,
  }));
}

/** Same facts as `help65DataHash`, without `languages`. A language-only change keeps this hash. */
export async function help65FactsHash(input: HelpModelInput): Promise<string> {
  const promptHash = await sha256Text(input.promptText);
  return sha256Text(stableJson({
    moduleTitle: input.moduleTitle,
    pages: input.pages,
    steps: input.steps,
    promptHash,
  }));
}

/**
 * Skip the model when today's `dataHash` matches.
 * A receipt that also stores `dataHashWithoutLanguages` skips a language-only change when `help.json`
 * already has every requested language. A receipt without that field keeps today's decision.
 */
export function help65SkipsCall(
  receiptDataHash: string | undefined,
  dataHash: string,
  translated?: { receiptFactsHash?: string; factsHash: string; helpHasLanguages: boolean },
): boolean {
  if (!!receiptDataHash && receiptDataHash === dataHash) return true;
  if (!translated?.receiptFactsHash) return false;
  return translated.receiptFactsHash === translated.factsHash && translated.helpHasLanguages;
}

export function helpPageFacts(menu: unknown, pageIds: readonly string[]): HelpPageFacts[] {
  const labels = new Map<string, string>();
  const walk = (list: MenuNode[]) => {
    for (const node of list) {
      const id = str(node.id);
      if (id && str(node.kind) === 'page') labels.set(id, str(node.label) || id);
      walk(nodes(node.children));
    }
  };
  walk(nodes((menu as { tree?: unknown } | null)?.tree));
  return pageIds.map(pageId => ({
    pageId,
    label: labels.get(pageId) || pageId,
    intent: '',
    sections: [],
    organisms: [],
    actions: [],
    fields: [],
  }));
}
