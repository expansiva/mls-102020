/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/plan.ts" enhancement="_blank"/>

/**
 * From the answer of the model to the plan. PURE. The strict tool returns every field, empty when there is
 * none; the plan keeps only what says something. It runs before any check of `mls-102035`.
 */

import type { ImproveNoteDraft } from '/_102035_/l2/solution/improve/notes.js';
import { PLAN_SETTINGS_PAGE_ID, type PlanAction, type PlanInform, type PlanPageDraft, type PlanWarning } from '/_102035_/l2/solution/plan/types.js';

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

/** The `settings` screen is the last of the menu; the others keep their order. */
export function settingsLast<T extends Pick<PlanPageDraft, 'pageId'>>(pages: readonly T[]): T[] {
  return [...pages.filter(page => page.pageId !== PLAN_SETTINGS_PAGE_ID), ...pages.filter(page => page.pageId === PLAN_SETTINGS_PAGE_ID)];
}

/** `# Notes already left`, or '' when there is none. */
export function notesSection(notes: readonly ImproveNoteDraft[]): string {
  if (!notes.length) return '';
  return `# Notes already left\n\nWrite only what these do not say.\n\n${notes.map(note => JSON.stringify(note)).join('\n')}`;
}
