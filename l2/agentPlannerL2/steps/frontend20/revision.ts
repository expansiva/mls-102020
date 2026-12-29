/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/revision.ts" enhancement="_blank"/>

/**
 * The first round of a module whose L4 changed: the request to revise the plan and how the answer changes it.
 * PURE, as `rounds.ts`: the new L4, the plan from before, what changed, what no longer holds, the prompts and
 * the schemas all come in. The check of the whole plan lives in `mls-102035`.
 */

import { withRules, type FrontendRequest } from '/_102020_/l2/agentPlannerL2/steps/frontend20/prompt.js';
import {
  buildChangeTool,
  mergeScreens,
  screenIssues,
  type FrontendScreenChanges,
  type LostActCheck,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/rounds.js';
import { wholeL4Text, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { changedPlanActions } from '/_102035_/l2/solution/plan/changed.js';
import {
  L4_PLAN_WARN_AFTER_ONE_RETURN,
  L4_PLAN_WARN_ONLY,
  type L4PlanIssue,
} from '/_102035_/l2/solution/plan/check.js';
import { planAnswerId, type FrontendPlanDraft, type PlanFrontendRound, type PlanWarning } from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';

export const FRONTEND_REVISION_TOOL_NAME = 'submitP2FrontendRevision';

/** One act the model says must obey a rule added to the L4. */
export interface RevisionNewRuleAct {
  pageId: string;
  actionId: string;
  why: string;
}

/** The model's row. `acts` empty means the rule passes through no screen. */
export interface RevisionNewRule {
  ruleId: string;
  acts: RevisionNewRuleAct[];
}

/** One row of `PlanFrontendRound.newRules`, the shape the What side reads. */
export type P2NewRule = NonNullable<PlanFrontendRound['newRules']>[number];

/** `pages` only the ones that change, whole; `withoutScreen` only a new row or a new reason. */
export interface FrontendRevisionAnswer extends FrontendScreenChanges {
  removeActs: { pageId: string; actionId: string; why: string }[];
  newRules: RevisionNewRule[];
}

/** What `revisionNewRules` keeps. `newRules` is absent when the version added no rule. */
export interface RevisionNewRules {
  newRules?: P2NewRule[];
  /** Warnings only: they do not send the question back. */
  dropped: PlanWarning[];
  /** `answerId` of each act that stays, once. */
  reachIds: string[];
}

/** `revise.md`, `rules.md` and the two schema files, as read by the caller. */
export interface FrontendRevisionFiles {
  revisePrompt: string;
  rules: string;
  frontendSchema: Record<string, unknown>;
  revisionSchema: Record<string, unknown>;
}

export type FrontendRevisionResult =
  | { ok: true; plan: FrontendPlanDraft; changed: string[] }
  | { ok: false; issues: PlanWarning[] };

/**
 * `plan` is the one from before, without `contract`; `problems` is `checkFrontendPlan` of it against the new L4.
 * Null when nothing changed in the L4 and nothing in the plan is wrong: no call, the plan stays as it is.
 */
export function buildRevisionRequest(
  l4: WholeL4,
  plan: FrontendPlanDraft,
  changes: readonly L4DiffItem[],
  problems: readonly L4PlanIssue[],
  files: FrontendRevisionFiles,
): FrontendRequest | null {
  // A code of the warn list is what an accepted plan may still carry: alone it asks for nothing.
  if (!changes.length && problems.every(problem => L4_PLAN_WARN_AFTER_ONE_RETURN.has(problem.code))) return null;
  const sections = [
    `# L4\n\n${wholeL4Text(l4)}`,
    `# Your plan\n\n${JSON.stringify(plan)}`,
    `# What changed in the L4\n\n${changes.map(change => JSON.stringify(change)).join('\n') || 'None.'}`,
    `# What in your plan no longer holds\n\n${problems.filter(problem => !L4_PLAN_WARN_ONLY.has(problem.code)).map(problem => `- ${problem.where}: ${problem.message}`).join('\n') || 'None.'}`,
  ];
  return {
    systemPrompt: withRules(files.revisePrompt, files.rules),
    humanPrompt: sections.join('\n\n'),
    tool: buildChangeTool(files.revisionSchema, files.frontendSchema, l4, {
      name: FRONTEND_REVISION_TOOL_NAME,
      description: 'Submit the screens that change and, with the reason, what leaves them.',
    }),
  };
}

/**
 * A page that did not come back is the same object. An act only leaves with its reason, and a `withoutScreen`
 * row whose address the new L4 no longer has leaves with it. An answer with an issue changes nothing.
 */
export function applyRevision(
  plan: FrontendPlanDraft,
  answer: FrontendRevisionAnswer,
  problems: readonly L4PlanIssue[],
  frontend: string,
  entitiesOf: (from: string) => readonly string[],
): FrontendRevisionResult {
  const issues = [...screenIssues(plan, answer, unlistedActs(plan, answer)), ...removedActIssues(plan, answer)];
  if (issues.length) return { ok: false, issues };

  const merged = mergeScreens(plan, answer);
  const gone = goneRows(problems);
  const next: FrontendPlanDraft = { ...merged, withoutScreen: merged.withoutScreen.filter(row => !gone.has(row.from)) };
  return { ok: true, plan: next, changed: changedPlanActions(plan.pages, next.pages, frontend, entitiesOf) };
}

const NEW_RULE = 'P2_REVISION_NEW_RULE';

/** The id of a rule the diff added: `rule:<id>`, or the `changeId` when it has no prefix. */
function addedRuleId(change: L4DiffItem): string | undefined {
  if (change.kind !== 'rule' || change.op !== 'added') return undefined;
  const id = change.changeId.startsWith('rule:') ? change.changeId.slice('rule:'.length) : change.changeId;
  return id || undefined;
}

/**
 * Keeps a row only for a rule the diff added, and an act only when the plan after the answer still has it.
 * An act that is not there, a rule that is not new, and a new rule with no row are warnings. An empty `acts`
 * stays, with `reaches` empty. A row whose acts are all missing does not stay: the model named screens, with
 * the wrong names. A new rule the model left out gets no row.
 */
export function revisionNewRules(
  changes: readonly L4DiffItem[],
  rows: readonly RevisionNewRule[],
  plan: FrontendPlanDraft,
  frontend: string,
): RevisionNewRules {
  const added: string[] = [];
  for (const change of changes) {
    const id = addedRuleId(change);
    if (id && !added.includes(id)) added.push(id);
  }
  const has = (pageId: string, actionId: string): boolean =>
    (plan.pages.find(page => page.pageId === pageId)?.does ?? []).some(action => action.actionId === actionId);

  const dropped: PlanWarning[] = [];
  const warn = (where: string, message: string): void => { dropped.push({ code: NEW_RULE, where, message }); };
  const kept: P2NewRule[] = [];
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const where = `newRules[${index}]`;
    if (!added.includes(row.ruleId)) {
      warn(where, `rule '${row.ruleId}' is not a rule added to the L4.`);
      return;
    }
    if (seen.has(row.ruleId)) {
      warn(where, `rule '${row.ruleId}' already has a row. Keep one.`);
      return;
    }
    seen.add(row.ruleId);
    const reaches: P2NewRule['reaches'] = [];
    const acts = new Set<string>();
    for (const act of row.acts) {
      const at = `${where}.acts[${act.pageId}.${act.actionId}]`;
      if (!has(act.pageId, act.actionId)) {
        warn(at, `the plan has no act '${act.actionId}' in page '${act.pageId}'.`);
        continue;
      }
      const answerId = planAnswerId(frontend, act.pageId, act.actionId);
      if (acts.has(answerId)) continue;
      acts.add(answerId);
      reaches.push({ answerId, why: act.why });
    }
    if (row.acts.length === 0 || reaches.length > 0) kept.push({ ruleId: row.ruleId, reaches });
  });

  for (const ruleId of added) {
    if (!seen.has(ruleId)) warn('newRules', `rule '${ruleId}' was added to the L4 and has no row in newRules.`);
  }
  const reachIds = [...new Set(kept.flatMap(row => row.reaches.map(reach => reach.answerId)))];
  return added.length ? { newRules: kept, dropped, reachIds } : { dropped, reachIds: [] };
}

/** A returned page keeps every act it had, unless `removeActs` says why it left. A removed page has its `why`. */
function unlistedActs(plan: FrontendPlanDraft, answer: FrontendRevisionAnswer): LostActCheck {
  return (where, pageId, returned) => {
    if (!returned) return [];
    const kept = new Set([
      ...returned.does.map(action => action.actionId),
      ...answer.removeActs.filter(row => row.pageId === pageId).map(row => row.actionId),
    ]);
    const lost = (plan.pages.find(page => page.pageId === pageId)?.does ?? []).filter(action => !kept.has(action.actionId));
    if (!lost.length) return [];
    return [{
      code: 'P2_REVISION_ACT_LOST',
      where,
      message: `page '${pageId}' came back without acts it had: ${lost.map(action => action.actionId).join(', ')}. Copy them back, or list each one in removeActs with the reason.`,
    }];
  };
}

function removedActIssues(plan: FrontendPlanDraft, answer: FrontendRevisionAnswer): PlanWarning[] {
  const issues: PlanWarning[] = [];
  const add = (code: string, where: string, message: string): void => { issues.push({ code, where, message }); };
  const removedPages = new Set(answer.removePages.map(row => row.pageId));
  const listed = new Set<string>();

  for (const { pageId, actionId, why } of answer.removeActs) {
    const at = `removeActs[${pageId}.${actionId}]`;
    const acts = plan.pages.find(page => page.pageId === pageId)?.does ?? [];
    if (!acts.some(action => action.actionId === actionId)) {
      add('P2_REVISION_UNKNOWN_ACT', at, `the plan has no act '${actionId}' in page '${pageId}'. Acts of the page: ${acts.map(action => action.actionId).join(', ') || 'none'}.`);
      continue;
    }
    if (listed.has(at)) add('P2_ROUND_DUPLICATE', at, `act '${actionId}' of page '${pageId}' is listed twice. Keep one row.`);
    listed.add(at);
    if (!why.trim()) add('P2_ROUND_NO_WHY', at, `act '${actionId}' of page '${pageId}' is removed with no reason. Say why.`);
    if (removedPages.has(pageId)) continue;
    const returned = answer.pages.find(page => page.pageId === pageId);
    if (!returned || returned.does.some(action => action.actionId === actionId)) {
      add('P2_REVISION_ACT_STILL_THERE', at, `act '${actionId}' is in removeActs and still on page '${pageId}'. Return the page, whole, without it, or take the row out of removeActs.`);
    }
  }
  return issues;
}

/** The `withoutScreen` rows whose address `checkFrontendPlan` did not find in the new L4. */
function goneRows(problems: readonly L4PlanIssue[]): Set<string> {
  return new Set(problems.flatMap(problem => {
    const row = problem.code === 'L4PLAN_UNKNOWN_FROM' ? /^withoutScreen\[(.+)\]$/u.exec(problem.where) : null;
    return row ? [row[1]] : [];
  }));
}
