/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/plan.ts" enhancement="_blank"/>

// help65, the part without a model (l2_d2_292 s4). The L4 keeps the intent of an explain step; this step
// is the only reader that still sees those steps. It binds each one to a page by the menu, never by a name.
// A module with no explain step plans nothing: no call and no file.

import { sha256Text, stableJson } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { onboardingKind } from '/_102020_/l2/helpers/onboardingJourneys.js';

export const HELP_STEP_NO_PAGE = 'HELP_STEP_NO_PAGE' as const;
/** The entry of help.json that holds the `aboutModule` steps. It is not a page of the menu. */
export const HELP_ABOUT_PAGE_ID = 'about' as const;

export interface HelpJourneyStep {
  stepId: string;
  kind: string;
  entity: string;
  title: string;
  /** The intent the L4 wrote in `description`. */
  description: string;
  /** What an `act` step does (`create`…). Only the link reads it: it never reaches the model input. */
  effect?: string;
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
  /** Set on onboarding steps only: `title` and `intent` are the final text, copied by code. Absent keeps today's hash;
   * `help65ModelInput` takes it away when there is nothing to copy. */
  onboarding?: true;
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

function metaPageIds(menu: unknown, map: 'journeys' | 'records', id: string): string[] {
  const byId = (menu as { meta?: Record<string, unknown> } | null)?.meta?.[map];
  if (!byId || typeof byId !== 'object' || Array.isArray(byId)) return [];
  const raw = (byId as Record<string, unknown>)[id];
  return Array.isArray(raw) ? raw.map(str).filter(Boolean) : [];
}

function journeyPageIds(menu: unknown, journeyId: string): string[] {
  return metaPageIds(menu, 'journeys', journeyId);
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

function onboardingOf(journey: HelpJourney): ReturnType<typeof onboardingKind> {
  return onboardingKind({ journeyId: journey.journeyId, business: { steps: journey.steps } });
}

/**
 * `gettingStarted…` over E, among the pages its actor sees, the first that exists: the page that keeps E
 * (`meta.records`), a page of a business journey that creates E, then the explain-only rule.
 */
function pageOfGettingStarted(step: HelpLinkedStep, journeys: readonly HelpJourney[], menu: unknown): string | null {
  const seen = helpActorPages(menu, step.actorRef);
  const creators = journeys.filter(journey => !onboardingOf(journey)
    && journey.steps.some(item => item.kind === 'act' && item.effect === 'create' && item.entity === step.entity));
  return firstListedInTree(metaPageIds(menu, 'records', step.entity), seen)
    ?? firstListedInTree(creators.flatMap(journey => journeyPageIds(menu, journey.journeyId)), seen)
    ?? pageOfExplainOnly(step, journeys, menu);
}

/** Explain steps of the module, in the order of `journeys` and of each journey. */
export function collectExplainSteps(journeys: readonly HelpJourney[]): HelpLinkedStep[] {
  const steps: HelpLinkedStep[] = [];
  for (const journey of journeys) {
    const onboarding = !!onboardingOf(journey);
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
        ...(onboarding ? { onboarding: true as const } : {}),
      });
    }
  }
  return steps;
}

/**
 * Bind each explain step to a page.
 * Onboarding first: `aboutModule` goes to the `about` entry, `gettingStarted…` follows `pageOfGettingStarted`.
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
    const onboarding = journey ? onboardingOf(journey) : null;
    const pageId = onboarding === 'about' ? HELP_ABOUT_PAGE_ID
      : onboarding === 'gettingStarted' ? pageOfGettingStarted(step, journeys, menu)
        : journey && mixed ? pageOfMixedJourney(journey, menu, tree) : pageOfExplainOnly(step, journeys, menu);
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

/** The stepId of the step that carries a page's `explain` of `frontend_web.json`. */
export const HELP_PAGE_STEP_ID = 'page' as const;

export interface HelpPlanPage { pageId: string; actors: readonly string[]; explain?: { short: string; more: string } }

/**
 * Put the approved explanation of each screen first in its list, marked as final text (`onboarding`): the code copies
 * it in the module language and the model only translates it. Pages stay in the plan order; `about` stays after them.
 */
export function addPageExplainSteps(plan: HelpPlan, planPages: readonly HelpPlanPage[]): HelpPlan {
  const lists = new Map(plan.pages.map(page => [page.pageId, page.steps]));
  for (const page of planPages) {
    const title = str(page.explain?.short);
    const intent = str(page.explain?.more);
    if (!title && !intent) continue;
    const step: HelpLinkedStep = { journeyId: '', stepId: HELP_PAGE_STEP_ID, title, intent, entity: page.pageId, actorRef: page.actors[0] ?? '', order: 0, onboarding: true };
    lists.set(page.pageId, [step, ...(lists.get(page.pageId) ?? [])]);
  }
  const ids = planPages.map(page => page.pageId).filter(pageId => lists.has(pageId));
  for (const pageId of lists.keys()) if (!ids.includes(pageId)) ids.push(pageId);
  let order = 0;
  return { pages: ids.map(pageId => ({ pageId, steps: lists.get(pageId)!.map(step => ({ ...step, order: ++order })) })), findings: plan.findings };
}

/** What the model will see. s5 fills the page facts; the hash already has their shape. */
export interface HelpModelInput {
  moduleTitle: string;
  languages: string[];
  pages: HelpPageFacts[];
  steps: HelpLinkedStep[];
  promptText: string;
  /** The language the L4 is written in. Not hashed. */
  userLanguage?: string;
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

/**
 * d2_395: with no receipt, help.json must hold exactly the steps of the plan (a step that left would stay forever), and
 * the copied ones (`onboarding`) today's L4 text in the user language. Steps the model writes are not compared: a
 * changed intent there needs `web/help.json` removed.
 */
export function help65FileIsToday(
  file: { pages?: Record<string, ReadonlyArray<{ stepId: string; title: Record<string, string>; text: Record<string, string> }>> } | null,
  userLanguage: string,
  linked: HelpPlan['pages'],
): boolean {
  const written = Object.entries(file?.pages ?? {}).flatMap(([pageId, steps]) => steps.map(step => `${pageId}/${step.stepId}`));
  const planned = linked.flatMap(page => page.steps.map(step => `${page.pageId}/${step.stepId}`));
  if (stableJson(written.sort()) !== stableJson(planned.sort())) return false;
  return linked.every(page => page.steps.every(step => {
    if (!step.onboarding) return true;
    const stored = file?.pages?.[page.pageId]?.find(item => item.stepId === step.stepId);
    return stored?.title?.[userLanguage] === step.title && stored.text?.[userLanguage] === step.intent;
  }));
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
