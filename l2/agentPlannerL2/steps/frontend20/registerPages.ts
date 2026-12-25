/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/registerPages.ts" enhancement="_blank"/>

/**
 * A module with `crud` or `crudDeactivate` in a settings journey: the Settings screens come from `planRegisters`,
 * written by code, and the model does not read those steps. PURE. A module without them gets null and nothing
 * of the planner changes for it.
 */

import { settingsLast, assignSettingsPages } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import type { WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { planSettingsPages, type PlanReadyPage } from '/_102035_/l2/solution/plan/actors.js';
import { planWorkJourneyIssues, type L4PlanIssue } from '/_102035_/l2/solution/plan/check.js';
import { planRegisterKindOf, planRegisters } from '/_102035_/l2/solution/plan/registers.js';
import { planRegisterTexts } from '/_102035_/l2/solution/plan/registerTexts.js';
import type {
  FrontendPlanDraft,
  PlanPageDraft,
  PlanPageRegister,
  PlanRegister,
  PlanRemoved,
  PlanWarning,
} from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';

export interface RegisterSide {
  /** The L4 without the register steps: what the model reads and what its plan is checked against. */
  l4: WholeL4;
  /** The Settings screens code writes, one for each actor who keeps a register. */
  pages: PlanPageDraft[];
  /** The ids of every Settings screen of the whole L4, in menu order. */
  ids: string[];
  /** Settings steps that are not registers stay with the model, as do the rules about them. */
  modelSettings: boolean;
  /** Journeys that were only registers, so the model does not have them. */
  gone: ReadonlySet<string>;
  /**
   * `<Entity>.<capability>` of the platform for the records of the register steps, also of one that did not fit
   * the form (the log says it): they need no place in the model's plan. The module's own capabilities do.
   */
  kept: ReadonlySet<string>;
  /** The section the request carries. */
  note: string;
}

/** `ready` are the screens of the plan before, so an actor keeps the id of its Settings screen. */
export function registerSide(
  moduleName: string,
  l4: WholeL4,
  ready: readonly PlanReadyPage[] = [],
): RegisterSide | null {
  const journeys = l4.journeys.map(file => file.content);
  if (!journeys.some(journey => journey.group === 'settings' && journey.business.steps.some(planRegisterKindOf))) return null;

  const actors = l4.access.content.actors;
  const entities = l4.entities.map(file => file.content);
  const { registers } = planRegisters({ moduleName, sources: { access: l4.access.content, journeys, entities }, ready });
  const gone = new Set<string>();
  const rest = l4.journeys.flatMap(file => {
    const { content } = file;
    if (content.group !== 'settings') return [file];
    const steps = content.business.steps.filter(step => !planRegisterKindOf(step));
    if (steps.length === content.business.steps.length) return [file];
    if (!steps.length) {
      gone.add(content.journeyId);
      return [];
    }
    return [{ ...file, content: { ...content, business: { ...content.business, steps } } }];
  });
  const index = l4.journeyIndex;
  const reduced: WholeL4 = {
    ...l4,
    journeys: rest,
    journeyIndex: { ...index, content: { ...index.content, journeys: index.content.journeys.filter(row => !gone.has(row.journeyId)) } },
  };

  const texts = planRegisterTexts(l4.module.content.userLanguage);
  const titleOf = new Map(entities.map(entity => [entity.entityId, entity.title]));
  const stepOf = (register: PlanRegister) => {
    const journey = journeys.find(row => register.step.startsWith(`${row.journeyId}.`))!;
    return { journey, step: journey.business.steps.find(row => register.step === `${journey.journeyId}.${row.stepId}`)! };
  };
  const settings = planSettingsPages(journeys, actors, ready);
  const drafts = settings.flatMap((row): PlanPageDraft[] => {
    const own = registers.filter(register => register.pageId === row.pageId);
    if (!own.length) return [];
    const { journey } = stepOf(own[0]);
    return [{
      pageId: row.pageId,
      label: texts.settingsLabel,
      icon: 'settings',
      actors: [row.actorRef],
      explain: {
        short: journey.business.goal,
        more: [journey.business.title, ...own.map(register => stepOf(register).step.description)].join('\n\n'),
      },
      shows: [],
      // Only to tell `assignSettingsPages` whose screen it is; taken out below.
      does: own.map(register => ({ actionId: '', kind: 'do', steps: [register.step], from: [], informs: [] })),
      registers: own.map(register => {
        const { step } = stepOf(register);
        return {
          entity: register.entity,
          title: step.title,
          singular: titleOf.get(register.entity) || register.entity,
          explain: step.description,
          confirm: register.kind === 'crud' ? texts.confirmDelete : step.deactivate?.confirm ?? '',
        };
      }),
    }];
  });
  // The label takes the actor the same way the model's screens do when there are two or more.
  const pages = assignSettingsPages(drafts, journeys, actors, ready).map(page => ({ ...page, does: [] }));

  const names = new Set(registers.map(register => register.entity));
  const asked = new Set(journeys.flatMap(journey => journey.group === 'settings'
    ? journey.business.steps.filter(planRegisterKindOf).map(step => step.entity)
    : []));
  const kept = new Set(entities.flatMap(entity => asked.has(entity.entityId) && 'capabilities' in entity
    ? Object.keys(entity.capabilities ?? {})
      .filter(capability => !capability.startsWith(`${moduleName}.`))
      .map(capability => `${entity.entityId}.${capability}`)
    : []));
  const modelSettings = rest.some(file => file.content.group === 'settings');

  return { l4: reduced, pages, ids: settings.map(row => row.pageId), modelSettings, gone, kept, note: note(moduleName, [...names], modelSettings) };
}

function note(moduleName: string, entities: readonly string[], modelSettings: boolean): string {
  if (!entities.length) return '';
  return [
    '# Records code already keeps',
    `Code writes the screens where these records are listed, added, changed and taken out: ${entities.join(', ')}. Do not draw a screen or an act only to keep one of them, and do not list in \`withoutScreen\` the platform capabilities of these records. A capability whose name starts with \`${moduleName}.\` is the module's own: it needs its place as any other. A journey step of the work that reads or creates one of them is still an act of its screen.`,
    ...(modelSettings ? ['Plan a screen of Settings only for the settings steps in the L4 above.'] : []),
  ].join('\n\n');
}

/**
 * What `checkFrontendPlan` found against `side.l4`, as it holds with registers: a capability of a register has its
 * place on the screen code writes, and every journey of the work still needs a screen of its own, which the check
 * only asks of an L4 with register steps. `plan` is the one before the code screens; the journeys are the whole
 * L4's, so the register steps are seen.
 */
export function registerPlanIssues(
  issues: L4PlanIssue[],
  plan: FrontendPlanDraft,
  full: WholeL4,
  side: RegisterSide | null,
): L4PlanIssue[] {
  if (!side) return issues;
  return [
    ...issues.filter(issue => issue.code !== 'L4PLAN_NO_PLACE' || !side.kept.has(issue.where)),
    ...planWorkJourneyIssues(plan.pages, full.journeys.map(file => file.content)),
  ];
}

/** A screen of the model under the id of a code screen is only right when it has settings steps of its own. */
export function registerPageIssues(plan: FrontendPlanDraft, side: RegisterSide | null): PlanWarning[] {
  if (!side) return [];
  const settings = new Set(side.l4.journeys.flatMap(({ content }) => content.group === 'settings'
    ? content.business.steps.map(step => `${content.journeyId}.${step.stepId}`)
    : []));
  const taken = new Set(side.pages.map(page => page.pageId));
  return plan.pages
    .filter(page => taken.has(page.pageId) && !page.does.some(action => action.steps.some(step => settings.has(step))))
    .map(page => ({
      code: 'P2_FRONTEND_REGISTER_PAGE',
      where: `pages[${page.pageId}]`,
      message: `'${page.pageId}' is the pageId of a screen code writes. Take this page out, or give it another pageId.`,
    }));
}

/** The plan with the code screens: a screen the model made for the same actor takes the registers and the label. */
export function addRegisterPages(plan: FrontendPlanDraft, side: RegisterSide | null): FrontendPlanDraft {
  if (!side) return plan;
  const code = new Map(side.pages.map(page => [page.pageId, page]));
  const pages: PlanPageDraft[] = plan.pages.map(page => {
    const own = code.get(page.pageId);
    if (!own) return page;
    code.delete(page.pageId);
    return { ...page, label: own.label, registers: own.registers };
  });
  return { ...plan, pages: settingsLast([...pages, ...code.values()], side.ids) };
}

/**
 * The plan before as the model reads it: without `registers`, and without a screen that was only that. With
 * register steps in the L4, also without a screen of Settings whose every step left the model's L4 (one the
 * module had before its registers). `removed` are the screens code no longer writes.
 */
export function withoutRegisterPages(
  plan: FrontendPlanDraft,
  side: RegisterSide | null,
): { plan: FrontendPlanDraft; removed: PlanRemoved[] } {
  const steps = new Set(side?.l4.journeys.flatMap(({ content }) => content.business.steps.map(step => `${content.journeyId}.${step.stepId}`)));
  const written = new Set(side?.pages.map(page => page.pageId));
  const removed: PlanRemoved[] = [];
  const pages = plan.pages.flatMap((page): PlanPageDraft[] => {
    if ('registers' in page) {
      const { registers: _registers, ...rest } = page;
      if (rest.does.length) return [rest];
      if (!written.has(page.pageId)) removed.push({ id: page.pageId, why: 'the L4 has no register for this screen any more' });
      return [];
    }
    const old = written.has(page.pageId) && page.does.every(action => action.steps.every(step => !steps.has(step)));
    return old ? [] : [page];
  });
  return { plan: { ...plan, pages }, removed };
}

/** What changed only in a register is not the model's to follow. */
export function withoutRegisterChanges(changes: L4DiffItem[], side: RegisterSide | null): L4DiffItem[] {
  if (!side) return changes;
  return changes.filter(change => {
    const value = (change.after ?? change.before) as { kind?: 'crud'; journeyId?: string } | undefined;
    if (change.kind === 'step') return !(value && planRegisterKindOf(value as { kind: 'crud' }));
    return !(change.kind === 'journey' && value?.journeyId && side.gone.has(value.journeyId));
  });
}
