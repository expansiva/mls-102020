/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/input.ts" enhancement="_blank"/>

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { readM4Menu, readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { m4DefsInfo, studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4ModuleLanguages, moduleDefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { addPageExplainSteps, helpPageFacts, linkExplainSteps, type HelpJourney, type HelpJourneyStep, type HelpModelInput, type HelpPlan } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { helpFactsFromDefs } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { onboardingKind } from '/_102020_/l2/helpers/onboardingJourneys.js';

export const promptInfo: Ns5FileInfo = { project: 102020, level: 2, folder: 'agentMaterializeL2/steps/help65', shortName: 'prompt', extension: '.md' };

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function journeysFromRows(rows: Array<Record<string, unknown>>): HelpJourney[] {
  const journeys: HelpJourney[] = [];
  for (const row of rows) {
    const business = row.business && typeof row.business === 'object' ? row.business as Record<string, unknown> : {};
    const steps: HelpJourneyStep[] = (Array.isArray(business.steps) ? business.steps : []).map(item => {
      const step = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      return { stepId: str(step.stepId), kind: str(step.kind), entity: str(step.entity), title: str(step.title), description: str(step.description), effect: str(step.effect) };
    });
    const journeyId = str(row.journeyId);
    if (journeyId) journeys.push({ journeyId, actorRef: str(business.actorRef), steps });
  }
  return journeys;
}

/**
 * Files are read by name. The onboarding journeys swap places among the positions they already hold, to follow
 * `journeys/index.defs.ts`; business journeys stay where they are. No readable index: nothing moves.
 */
function onboardingInIndexOrder(rows: Array<Record<string, unknown>>, index: Record<string, unknown> | null): Array<Record<string, unknown>> {
  const listed = (Array.isArray(index?.journeys) ? index.journeys : []).map(item => str((item as { journeyId?: unknown } | null)?.journeyId));
  const position = (row: Record<string, unknown>) => {
    const at = listed.indexOf(str(row.journeyId));
    return at < 0 ? listed.length : at;
  };
  const sorted = rows.filter(row => onboardingKind(row)).sort((a, b) => position(a) - position(b));
  return rows.map(row => (onboardingKind(row) ? sorted.shift()! : row));
}

export async function readJourneys(identity: M4RunIdentity): Promise<HelpJourney[]> {
  const folder = `${identity.module}/journeys`;
  const names = studioInputPort.listDefs(identity.project, folder, 4).filter(name => name !== 'index').sort();
  const rows: Array<Record<string, unknown>> = [];
  for (const shortName of names) {
    const info: Ns5FileInfo = { project: identity.project, level: 4, folder, shortName, extension: '.defs.ts' };
    if (!studioInputPort.exists(info)) continue;
    const row = parseL4Literal(await studioInputPort.read(info));
    if (row) rows.push(row);
  }
  const indexInfo: Ns5FileInfo = { project: identity.project, level: 4, folder, shortName: 'index', extension: '.defs.ts' };
  const index = studioInputPort.exists(indexInfo) ? parseL4Literal(await studioInputPort.read(indexInfo)) : null;
  return journeysFromRows(onboardingInIndexOrder(rows, index));
}

/**
 * An onboarding step with nothing to copy (no title, no description, or a `userLanguage` outside the module languages)
 * loses the mark on the plan itself: the model writes it, under the ceiling, as any explain step.
 */
function unmarkWithoutSource(plan: HelpPlan, languages: readonly string[], userLanguage: string): void {
  const marked = plan.pages.flatMap(page => page.steps).filter(step => step.onboarding);
  if (!marked.length) return;
  const known = languages.includes(userLanguage);
  if (!known) console.warn(`[help65] userLanguage ${userLanguage || '(none)'} is not in productLanguages: the model writes the onboarding steps.`);
  for (const step of marked) {
    if (known && step.title && step.intent) continue;
    if (known) console.warn(`[help65] ${step.journeyId}/${step.stepId} has no title or no description: the model writes it.`);
    delete step.onboarding;
  }
}

/** Same assembly the help65 run hashes. `languages`, when passed, replaces the list in `module.defs.ts` and keeps the caller's order. */
export async function help65ModelInput(identity: M4RunIdentity, plan: HelpPlan, promptText: string, languages?: readonly string[]): Promise<HelpModelInput> {
  const moduleSource = studioInputPort.exists(moduleDefsInfo(identity)) ? await studioInputPort.read(moduleDefsInfo(identity)) : '';
  const declared = m4ModuleLanguages(moduleSource);
  const chosen = languages ? [...languages] : declared.productLanguages;
  const moduleTitle = str((moduleSource ? parseL4Literal(moduleSource) : null)?.title);
  unmarkWithoutSource(plan, chosen, declared.userLanguage);
  const pages = [];
  for (const page of plan.pages) {
    const label = page.pageId;
    let page11: { intent?: string; sections?: Array<{ id?: string; purpose?: string }>; organisms?: Record<string, { kind?: string; text?: string }> } | null = null;
    let shared: { entry?: { params?: Record<string, unknown> }; requests?: Record<string, unknown> } | null = null;
    const pageInfo = m4DefsInfo(identity, 'desktop', page.pageId);
    const sharedInfo = m4DefsInfo(identity, 'shared', page.pageId);
    if (studioInputPort.exists(pageInfo)) {
      try { page11 = parseL2Page11(await studioInputPort.read(pageInfo)).definition; } catch { page11 = null; }
    }
    if (studioInputPort.exists(sharedInfo)) {
      try { shared = parseL2Shared(await studioInputPort.read(sharedInfo)).definition; } catch { shared = null; }
    }
    pages.push(helpFactsFromDefs(page.pageId, label, page11, shared));
  }
  const menu = await readM4Menu(identity, studioInputPort);
  const withLabels = helpPageFacts(menu, plan.pages.map(page => page.pageId));
  return {
    moduleTitle,
    languages: chosen,
    userLanguage: declared.userLanguage,
    pages: pages.map(page => ({ ...page, label: withLabels.find(item => item.pageId === page.pageId)?.label || page.label })),
    steps: plan.pages.flatMap(page => page.steps),
    promptText,
  };
}

/** The explain steps bound to their pages, and, with `frontend_web.json`, the explanation of each screen. */
export async function help65Link(identity: M4RunIdentity, journeys: readonly HelpJourney[]): Promise<HelpPlan> {
  const linked = linkExplainSteps(journeys, await readM4Menu(identity, studioInputPort));
  const frontend = await readM4Plan(identity, studioInputPort);
  return frontend ? addPageExplainSteps(linked, frontend.pages) : linked;
}

/** Facts of today, with `prompt.md`, for a caller that only needs the hash. */
export async function help65FactsInput(identity: M4RunIdentity, languages?: readonly string[]): Promise<HelpModelInput> {
  const journeys = await readJourneys(identity);
  const plan = await help65Link(identity, journeys);
  const promptText = await studioPagePort.read(promptInfo);
  return help65ModelInput(identity, plan, promptText, languages);
}
