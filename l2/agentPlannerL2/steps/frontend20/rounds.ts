/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/rounds.ts" enhancement="_blank"/>

/**
 * The second and third rounds with the backend planner: the request and how the answer changes the plan.
 * PURE: the L4, the prompt, the two schemas, the plan and the open file all come in; `agentP2Frontend` reads them.
 * The check of the whole plan lives in `mls-102035`; here is only what a round alone can get wrong.
 */

import {
  buildFrontendTool,
  withFrontendEnums,
  type FrontendRequest,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/prompt.js';
import { wholeL4Text, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { planAnswerId } from '/_102035_/l2/solution/plan/types.js';
import type {
  FrontendPlanDraft,
  PlanAction,
  PlanAnswer,
  PlanDoubt,
  PlanOpenFile,
  PlanPageDraft,
  PlanReply,
  PlanWarning,
  PlanWithoutScreen,
} from '/_102035_/l2/solution/plan/types.js';

export const FRONTEND_ROUND_TOOL_NAME = 'submitP2FrontendRound';

export interface FrontendRoundAnswer {
  /** Only the pages that change, whole. */
  pages: PlanPageDraft[];
  removePages: { pageId: string; why: string }[];
  /** Only what is added; a `from` already listed gets the new reason. */
  withoutScreen: PlanWithoutScreen[];
  /** One for each open item. */
  replies: PlanReply[];
}

export interface FrontendRoundInput {
  l4: WholeL4;
  frontend: string;
  plan: FrontendPlanDraft;
  open: PlanOpenFile;
}

/** `rounds.md` and the two schema files, as read by the caller. */
export interface FrontendRoundFiles {
  systemPrompt: string;
  frontendSchema: Record<string, unknown>;
  roundsSchema: Record<string, unknown>;
}

/** The part of an answer that changes screens; the revision returns it too. */
export type FrontendScreenChanges = Pick<FrontendRoundAnswer, 'pages' | 'removePages' | 'withoutScreen'>;

/** What a page takes out and may not; `returned` is the page as it came back, absent when it is removed. */
export type LostActCheck = (where: string, pageId: string, returned?: PlanPageDraft) => PlanWarning[];

export type FrontendRoundResult =
  | { ok: true; plan: FrontendPlanDraft; changed: string[]; replies: PlanReply[] }
  | { ok: false; issues: PlanWarning[] };

interface RoundSchema {
  [key: string]: unknown;
  required: string[];
  properties: Record<string, unknown>;
  $defs: Record<string, unknown>;
}

interface PlacedAction {
  page: PlanPageDraft;
  action: PlanAction;
}

export function buildRoundRequest(input: FrontendRoundInput, files: FrontendRoundFiles): FrontendRequest {
  return {
    systemPrompt: files.systemPrompt,
    humanPrompt: roundHumanPrompt(input),
    tool: buildChangeTool(files.roundsSchema, files.frontendSchema, input.l4, {
      name: FRONTEND_ROUND_TOOL_NAME,
      description: 'Submit the screens that change and one reply for each open act.',
    }),
  };
}

/** The page, the closed lists and `notes` are the ones of the first round. */
export function buildChangeTool(
  changeSchema: Record<string, unknown>,
  frontendSchema: Record<string, unknown>,
  l4: WholeL4,
  submit: { name: string; description: string },
): mls.msg.LLMTool {
  const first = withFrontendEnums(frontendSchema, l4) as RoundSchema;
  const round = changeSchema as RoundSchema;
  const tool = buildFrontendTool({
    ...round,
    required: [...round.required, 'notes'],
    properties: { ...round.properties, notes: first.properties.notes },
    $defs: { ...first.$defs, ...round.$defs },
  });
  return { ...tool, function: { ...tool.function, ...submit } };
}

function roundHumanPrompt(input: FrontendRoundInput): string {
  const actions = actionsById(input.plan, input.frontend);
  const sections = [
    `# L4\n\n${wholeL4Text(input.l4)}`,
    `# Your plan\n\n${JSON.stringify(input.plan)}`,
    `# Open acts\n\n${input.open.items.map(item => openText(item, actions.get(item.answerId))).join('\n\n') || 'None.'}`,
  ];
  if (input.open.offers.length) {
    sections.push(`# Offers\n\n${input.open.offers.map(offer => JSON.stringify(offer)).join('\n')}`);
  }
  return sections.join('\n\n');
}

function openText(item: PlanAnswer | PlanDoubt, placed: PlacedAction | undefined): string {
  const act = placed ? `page ${placed.page.pageId}, ${JSON.stringify(placed.action)}` : 'no screen act of your plan has this id';
  const answer = 'first' in item
    ? [`first answer: ${JSON.stringify(item.first)}`, `second answer: ${JSON.stringify(item.second)}`]
    : [`answer: ${JSON.stringify(item)}`];
  return [`## ${item.answerId}`, `why it is open: ${openReason(item)}`, `act: ${act}`, ...answer].join('\n');
}

function openReason(item: PlanAnswer | PlanDoubt): string {
  if ('first' in item) return 'the backend gave two answers that do not agree';
  if (item.answer === 'cannot') return `cannot: ${item.missing.whyNot}`;
  if (item.answer === 'canIf') return `can, if: ${item.condition.text}`;
  return 'can';
}

/** An answer with an issue changes nothing. */
export function applyRound(
  plan: FrontendPlanDraft,
  answer: FrontendRoundAnswer,
  open: PlanOpenFile,
  frontend: string,
): FrontendRoundResult {
  const issues = roundIssues(plan, answer, open, frontend);
  if (issues.length) return { ok: false, issues };

  const next = mergeScreens(plan, answer);
  return { ok: true, plan: next, changed: changedActions(plan, next, frontend), replies: answer.replies };
}

/**
 * The returned pages take the place of the ones with the same `pageId`, the removed ones leave and new ones go
 * last. A page that did not come back is the same object.
 */
export function mergeScreens(plan: FrontendPlanDraft, answer: FrontendScreenChanges): FrontendPlanDraft {
  const sent = new Map(answer.pages.map(page => [page.pageId, page]));
  const removed = new Set(answer.removePages.map(row => row.pageId));
  const had = new Set(plan.pages.map(page => page.pageId));
  const reasons = new Map(answer.withoutScreen.map(row => [row.from, row]));
  const listed = new Set(plan.withoutScreen.map(row => row.from));
  const next: FrontendPlanDraft = {
    pages: [
      ...plan.pages.filter(page => !removed.has(page.pageId)).map(page => sent.get(page.pageId) ?? page),
      ...answer.pages.filter(page => !had.has(page.pageId)),
    ],
    withoutScreen: [
      ...plan.withoutScreen.map(row => reasons.get(row.from) ?? row),
      ...answer.withoutScreen.filter(row => !listed.has(row.from)),
    ],
  };
  next.withoutScreen = stillWithoutScreen(next);
  return next;
}

/** A row that an act now cites leaves: the screen covers it, and the two together contradict each other. */
function stillWithoutScreen(plan: FrontendPlanDraft): PlanWithoutScreen[] {
  const cited = new Set(plan.pages.flatMap(page => page.does.flatMap(action => [...action.from, ...action.steps])));
  return plan.withoutScreen.filter(row => !cited.has(row.from));
}

function roundIssues(
  plan: FrontendPlanDraft,
  answer: FrontendRoundAnswer,
  open: PlanOpenFile,
  frontend: string,
): PlanWarning[] {
  const issues: PlanWarning[] = [];
  const add = (code: string, where: string, message: string): void => { issues.push({ code, where, message }); };
  const openIds = new Set(open.items.map(item => item.answerId));
  const offered = new Set(open.offers.map(offer => offer.answerId));

  const replied = new Set<string>();
  for (const { answerId, reply } of answer.replies) {
    const at = `replies[${answerId}]`;
    if (!openIds.has(answerId) && !offered.has(answerId)) {
      add('P2_ROUND_UNKNOWN_REPLY', at, `'${answerId}' is not an open act. Open acts: ${[...openIds].join(', ') || 'none'}.`);
    } else if (replied.has(answerId)) {
      add('P2_ROUND_DUPLICATE', at, `'${answerId}' has two replies. Keep one.`);
    }
    if (reply.trim()) replied.add(answerId);
  }
  for (const answerId of openIds) {
    if (replied.has(answerId)) continue;
    add('P2_ROUND_NO_REPLY', `replies[${answerId}]`, `the open act '${answerId}' has no reply. Say what changed on the screen, or where the L4 shows it can be done.`);
  }

  /** Acts of a page of the plan that the backend already accepted: the ones that are not open. */
  const closedActs = (page: PlanPageDraft | undefined): PlanAction[] =>
    (page?.does ?? []).filter(action => !openIds.has(planAnswerId(frontend, page?.pageId ?? '', action.actionId)));
  const lostClosed: LostActCheck = (where, pageId, returned) => {
    const kept = new Set(returned?.does.map(action => action.actionId));
    const lost = closedActs(plan.pages.find(row => row.pageId === pageId)).filter(action => !kept.has(action.actionId));
    if (!lost.length) return [];
    return [{ code: 'P2_ROUND_CLOSED_ACT_REMOVED', where, message: `page '${pageId}' holds acts the backend already accepted: ${lost.map(action => action.actionId).join(', ')}. Keep the page and change only the open acts.` }];
  };
  return [...issues, ...screenIssues(plan, answer, lostClosed)];
}

/** What only an answer can get wrong about the pages and the rows it hands back. */
export function screenIssues(plan: FrontendPlanDraft, answer: FrontendScreenChanges, lost: LostActCheck): PlanWarning[] {
  const issues: PlanWarning[] = [];
  const add = (code: string, where: string, message: string): void => { issues.push({ code, where, message }); };

  const sent = new Set<string>();
  for (const { pageId } of answer.pages) {
    if (sent.has(pageId)) add('P2_ROUND_DUPLICATE', `pages[${pageId}]`, `page '${pageId}' came twice. Return it once, whole.`);
    sent.add(pageId);
  }

  const removed = new Set<string>();
  for (const { pageId, why } of answer.removePages) {
    const at = `removePages[${pageId}]`;
    const page = plan.pages.find(row => row.pageId === pageId);
    if (!page) add('P2_ROUND_UNKNOWN_PAGE', at, `the plan has no page '${pageId}'. Pages: ${plan.pages.map(row => row.pageId).join(', ') || 'none'}.`);
    if (removed.has(pageId)) add('P2_ROUND_DUPLICATE', at, `page '${pageId}' is removed twice. Keep one row.`);
    if (sent.has(pageId)) add('P2_ROUND_PAGE_AND_REMOVAL', at, `page '${pageId}' is both returned and removed. Choose one.`);
    if (!why.trim()) add('P2_ROUND_NO_WHY', at, `page '${pageId}' is removed with no reason. Say why.`);
    removed.add(pageId);
    issues.push(...lost(at, pageId));
  }

  for (const page of answer.pages) {
    if (removed.has(page.pageId)) continue;
    issues.push(...lost(`pages[${page.pageId}]`, page.pageId, page));
  }

  const reasons = new Set<string>();
  for (const { from } of answer.withoutScreen) {
    if (reasons.has(from)) add('P2_ROUND_DUPLICATE', `withoutScreen[${from}]`, `'${from}' is listed twice. Keep one reason.`);
    reasons.add(from);
  }
  return issues;
}

/**
 * The `answerId` of the new or different acts, which the backend answers again. An act is different when any
 * of its keys is, or who does it; a `see` act also when what its page shows of an entity of its `from` is.
 * A removed act is not listed: the backend sees it in the plan file.
 */
export function changedActions(before: FrontendPlanDraft, after: FrontendPlanDraft, frontend: string): string[] {
  const old = actionsById(before, frontend);
  return [...actionsById(after, frontend)]
    .filter(([answerId, placed]) => {
      const prior = old.get(answerId);
      return !prior || isDifferent(prior, placed);
    })
    .map(([answerId]) => answerId);
}

function isDifferent(prior: PlacedAction, next: PlacedAction): boolean {
  if (canonical(asAnswered(prior)) !== canonical(asAnswered(next))) return true;
  if (next.action.kind !== 'see') return false;
  return next.action.from.some(ref => {
    const entity = ref.split('.')[0];
    return canonical(shownOf(prior.page, entity)) !== canonical(shownOf(next.page, entity));
  });
}

/** An act that names no actor is done by the ones of its page, as the check of the plan reads it. */
function asAnswered({ page, action }: PlacedAction): PlanAction {
  return action.actors.length ? action : { ...action, actors: page.actors };
}

function shownOf(page: PlanPageDraft, entity: string): PlanPageDraft['shows'] {
  return page.shows.filter(row => row.entity === entity);
}

function actionsById(plan: FrontendPlanDraft, frontend: string): Map<string, PlacedAction> {
  return new Map(plan.pages.flatMap(page => page.does.map((action): [string, PlacedAction] =>
    [planAnswerId(frontend, page.pageId, action.actionId), { page, action }])));
}

/** Key order is not a change; list order is. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, node: unknown) => node && typeof node === 'object' && !Array.isArray(node)
    ? Object.fromEntries(Object.entries(node).sort(([a], [b]) => a.localeCompare(b)))
    : node);
}
