/// <mls fileReference="_102020_/l2/agentEffortL2/helpers/effortList.ts" enhancement="_blank"/>

import { displayPath } from '/_102035_/l2/solution/fs.js';
import { effortTestFile } from '/_102035_/l2/solution/plan/effortList.js';
import {
  PLAN_MENU_ITEM,
  planPageItem,
  planRegisterItem,
  type FrontendPlanFile,
  type PlanEffortItem,
  type PlanEffortList,
  type PlanPage,
  type PlanTaskDo,
  type TobeFrontendFile,
} from '/_102035_/l2/solution/plan/types.js';

/**
 * One screen the model draws costs US$ 0.70, for its defs and its code.
 * Measured on 28 and 29/12/2026 in a module of 3 screens: US$ 0.43 of defs and US$ 0.28 of code per screen; 4 min 20 s of defs and 9 min of code.
 * The screens of a list run together, so the minutes are the whole list.
 */
const USD_PER_LLM_SCREEN_TENTHS = 7;
const MINUTES_FOR_THE_LIST = 13;

export interface L2EffortListInput {
  moduleName: string;
  frontend: FrontendPlanFile;
  tobe: TobeFrontendFile;
  why: string;
  /** Absent: every item. Present, even empty: only these, in this order. */
  testItems?: readonly string[];
}

/** The whole screen list, or the rows a test file keeps. Settings stays; a screen with `registers` is not estimated. */
export function buildL2EffortList(input: L2EffortListInput): PlanEffortList {
  const full = fullList(input.frontend, input.tobe, input.why);
  const shown = shownRegisters(input.frontend.pages);
  const items = input.testItems === undefined
    ? full
    : input.testItems.map(name => resolveListed(name, full, shown, input.why));
  const llm = new Set(input.frontend.pages.filter(page => !page.registers?.length).map(page => planPageItem(page.pageId)));
  const screens = items.filter(row => (row.do === 'create' || row.do === 'change') && llm.has(row.item)).length;
  return {
    side: 'l2',
    all: input.testItems === undefined,
    items,
    ...(screens > 0 ? { estimate: { usd: (screens * USD_PER_LLM_SCREEN_TENTHS) / 10, minutes: MINUTES_FOR_THE_LIST } } : {}),
    ...(input.testItems === undefined ? {} : {
      testFile: {
        path: displayPath(effortTestFile(input.moduleName)),
        left: closeLeft(input.tobe, input.testItems),
      },
    }),
  };
}

function fullList(frontend: FrontendPlanFile, tobe: TobeFrontendFile, why: string): PlanEffortItem[] {
  const close = closeDo(tobe);
  const inPlan = new Set(frontend.pages.map(page => page.pageId));
  const items: PlanEffortItem[] = frontend.pages.map(page => ({
    item: planPageItem(page.pageId),
    do: pageDo(close.get(planPageItem(page.pageId))),
    why,
  }));
  for (const task of tobe.tasks) {
    if (task.do !== 'remove' || !task.item.startsWith('page:')) continue;
    if (inPlan.has(task.item.slice('page:'.length))) continue;
    items.push({ item: task.item, do: 'remove', why });
  }
  for (const task of tobe.tasks) {
    if (task.item !== PLAN_MENU_ITEM && !task.item.startsWith('register:')) continue;
    items.push({ item: task.item, do: task.do, why });
  }
  return items;
}

function pageDo(fromClose: PlanTaskDo | undefined): PlanTaskDo {
  if (fromClose === 'create' || fromClose === 'remove') return fromClose;
  return 'change';
}

function closeDo(tobe: TobeFrontendFile): Map<string, PlanTaskDo> {
  const out = new Map<string, PlanTaskDo>();
  for (const task of tobe.tasks) out.set(task.item, task.do);
  return out;
}

function shownRegisters(pages: readonly PlanPage[]): Set<string> {
  const out = new Set<string>();
  for (const page of pages) {
    for (const register of page.registers ?? []) out.add(planRegisterItem(register.entity));
  }
  return out;
}

function resolveListed(name: string, full: readonly PlanEffortItem[], shown: ReadonlySet<string>, why: string): PlanEffortItem {
  const found = full.find(row => row.item === name);
  if (found) return { item: found.item, do: found.do, why: found.why };
  if (name === PLAN_MENU_ITEM || shown.has(name)) return { item: name, do: 'change', why };
  throw new Error(`'${name}' is not a screen of the plan, the menu, or a register a screen shows.`);
}

function closeLeft(tobe: TobeFrontendFile, listed: readonly string[]): string[] {
  const keep = new Set(listed);
  const left: string[] = [];
  const seen = new Set<string>();
  for (const task of tobe.tasks) {
    if (keep.has(task.item) || seen.has(task.item)) continue;
    seen.add(task.item);
    left.push(task.item);
  }
  return left;
}
