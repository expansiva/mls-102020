/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/plan.ts" enhancement="_blank"/>

/**
 * From the answer of the model to the plan. PURE. The strict tool returns every field, empty when there is
 * none; the plan keeps only what says something. It runs before any check of `mls-102035`.
 */

import type { ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';
import { planSettingsActor, planSettingsPages } from '/_102035_/l2/solution/plan/actors.js';
import { PLAN_SETTINGS_PAGE_ID, type PlanAction, type PlanInform, type PlanPageDraft, type PlanWarning } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5AccessActor, Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';

/** A page as the strict tool returns it: `detail`, `order` and `what` always present, empty when there is none. */
export interface FrontendAnswerPage extends Omit<PlanPageDraft, 'does'> {
  does: (Omit<PlanAction, 'order' | 'detail' | 'informs'> & {
    order: string[];
    detail: string;
    informs: { what: string; field: string | null; required: boolean }[];
  })[];
}

/** Drops the empty `detail`, `order` and `what`, and a `what` beside a `field` (with a warning). */
export function planFromAnswer(pages: readonly FrontendAnswerPage[]): { pages: PlanPageDraft[]; warnings: PlanWarning[] } {
  const warnings: PlanWarning[] = [];
  const plan = pages.map((page): PlanPageDraft => ({
    ...page,
    does: page.does.map(({ order, detail, informs, ...action }): PlanAction => ({
      ...action,
      informs: informs.map(({ what, field, required }): PlanInform => {
        if (field === null) return what.trim() ? { field, what, required } : { field, required };
        if (what.trim()) {
          warnings.push({
            code: 'P2_FRONTEND_WHAT',
            where: `pages[${page.pageId}].does[${action.actionId}]`,
            message: `'what' dropped beside the field '${field}'.`,
          });
        }
        return { field, required };
      }),
      ...(order.length ? { order } : {}),
      ...(detail.trim() ? { detail } : {}),
    })),
  }));
  return { pages: plan, warnings };
}

/** A screen the answer brought, enough for `planSettingsActor` and for the label. */
type SettingsAnswerPage = {
  pageId: string;
  label: string;
  does: readonly Pick<PlanPageDraft['does'][number], 'steps'>[];
};

const SETTINGS_MARK = ' · ';

/** The actor's title in the access; the actor id when that title is empty. */
function actorTitle(actorRef: string, actors: readonly Pick<Ns5AccessActor, 'actorId' | 'title'>[]): string {
  const title = actors.find(actor => actor.actorId === actorRef)?.title.trim();
  return title ? title : actorRef;
}

/**
 * The id and the label of each screen of Settings in the answer, before it joins the plan.
 * A screen is one actor of settings journeys (`planSettingsActor`); the id is the one `planSettingsPages`
 * gives, so a screen already in `ready` keeps its id. A screen of two actors is not one and stays as it came.
 * A screen whose id is not `settings` ends with ` · ` and the actor title, once.
 */
export function assignSettingsPages<T extends SettingsAnswerPage>(
  pages: readonly T[],
  journeys: readonly Ns5JourneyArtifact[],
  actors: readonly Pick<Ns5AccessActor, 'actorId' | 'title'>[],
  ready: readonly Pick<PlanPageDraft, 'pageId' | 'does'>[] = [],
): T[] {
  const pageIdOf = new Map(planSettingsPages(journeys, actors, ready).map(row => [row.actorRef, row.pageId]));
  return pages.map(page => {
    const actorRef = planSettingsActor(page, journeys);
    const pageId = actorRef && pageIdOf.get(actorRef);
    if (!actorRef || !pageId) return page;
    if (pageId === PLAN_SETTINGS_PAGE_ID) return page.pageId === pageId ? page : { ...page, pageId };
    const suffix = `${SETTINGS_MARK}${actorTitle(actorRef, actors)}`;
    const label = page.label.endsWith(suffix) ? page.label : `${page.label}${suffix}`;
    return page.pageId === pageId && page.label === label ? page : { ...page, pageId, label };
  });
}

/**
 * The screens of Settings go last, in the order of `planSettingsPages`. A page whose id is `settings` and is
 * not in that list still goes last: a plan with no settings journey keeps the one slot.
 */
export function settingsLast<T extends Pick<PlanPageDraft, 'pageId'>>(
  pages: readonly T[],
  settingsPageIds: readonly string[] = [PLAN_SETTINGS_PAGE_ID],
): T[] {
  const order = new Map(settingsPageIds.map((pageId, index) => [pageId, index]));
  const slot = (pageId: string): number | undefined => {
    if (order.has(pageId)) return order.get(pageId);
    return pageId === PLAN_SETTINGS_PAGE_ID ? order.size : undefined;
  };
  const rest: T[] = [];
  const settings: T[] = [];
  for (const page of pages) (slot(page.pageId) === undefined ? rest : settings).push(page);
  settings.sort((left, right) => slot(left.pageId)! - slot(right.pageId)!);
  return [...rest, ...settings];
}

/** `# Notes already left`, or '' when there is none. */
export function notesSection(notes: readonly ImproveNoteDraft[]): string {
  if (!notes.length) return '';
  return `# Notes already left\n\nWrite only what these do not say.\n\n${notes.map(note => JSON.stringify(note)).join('\n')}`;
}
