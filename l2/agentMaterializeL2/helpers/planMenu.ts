/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/planMenu.ts" enhancement="_blank"/>

// Menu, actors and journeys of a module planned as `l4/<module>/frontend_web.json` (form 4.0), in the shape the readers of
// the pool `menu.json` already know. A module without the plan keeps reading `menu.json`.

import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { BACKEND_PLAN_FILE, FRONTEND_PLAN_FILE, FRONTEND_PLAN_SCHEMA_VERSION, type FrontendPlanFile } from '/_102035_/l2/solution/plan/types.js';
import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { menuInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';

export interface M4PlanMenu {
  tree: Array<{ id: string; kind: 'page'; label: string; icon: string }>;
  /** `actor:<id>` → its pages, in the order of the file. */
  authorities: Record<string, string[]>;
  /** `journeys`: journeyId → the pages whose actions cite a step of it. `records`: entity → the pages that keep it. */
  meta: { journeys: Record<string, string[]>; records?: Record<string, string[]> };
}

export interface M4PlanPort {
  exists(info: Ns5FileInfo): boolean;
  readJson<T>(info: Ns5FileInfo): Promise<T | null>;
}

export function frontendPlanInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: FRONTEND_PLAN_FILE, extension: '.json' };
}

/** Presence only. L2 does not open `backend.json`; that file belongs to L1. */
function backendPlanInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: BACKEND_PLAN_FILE, extension: '.json' };
}

export function m4MenuFromPlan(plan: FrontendPlanFile): M4PlanMenu {
  const authorities: M4PlanMenu['authorities'] = {};
  const journeys: M4PlanMenu['meta']['journeys'] = {};
  const records: Record<string, string[]> = {};
  const add = (map: Record<string, string[]>, key: string, pageId: string) => {
    const list = (map[key] ??= []);
    if (!list.includes(pageId)) list.push(pageId);
  };
  for (const page of plan.pages) {
    for (const actor of page.actors) add(authorities, `actor:${actor}`, page.pageId);
    for (const register of page.registers ?? []) add(records, register.entity, page.pageId);
    for (const action of page.does) for (const ref of action.steps) add(journeys, ref.split('.')[0], page.pageId);
  }
  return {
    tree: plan.pages.map(page => ({ id: page.pageId, kind: 'page' as const, label: page.label, icon: page.icon })),
    authorities,
    meta: { journeys, ...(Object.keys(records).length ? { records } : {}) },
  };
}

/** `frontend_web.json`, or null when it is absent. Missing it while `backend.json` exists is `M4_PLAN_MISSING`: the two are written together. L2 only asks whether that file is there. Another schema version is an error that names the file. */
export async function readM4Plan(identity: M4RunIdentity, port: M4PlanPort): Promise<FrontendPlanFile | null> {
  const info = frontendPlanInfo(identity);
  if (!port.exists(info)) {
    if (port.exists(backendPlanInfo(identity))) throw new Error(`M4_PLAN_MISSING: ${displayPath(info)}`);
    return null;
  }
  const plan = await port.readJson<FrontendPlanFile>(info);
  if (plan?.schemaVersion !== FRONTEND_PLAN_SCHEMA_VERSION) {
    throw new Error(`M4_PLAN_VERSION: ${displayPath(info)} is '${plan?.schemaVersion ?? ''}', expected ${FRONTEND_PLAN_SCHEMA_VERSION}.`);
  }
  return plan;
}

/** The menu of the module: from the plan; without it, the pool `menu.json`; without either, null. `M4_PLAN_MISSING` is only when `backend.json` exists and the plan does not. */
export async function readM4Menu(identity: M4RunIdentity, port: M4PlanPort): Promise<unknown> {
  const plan = await readM4Plan(identity, port);
  if (plan) return m4MenuFromPlan(plan);
  return port.exists(menuInfo(identity)) ? port.readJson<unknown>(menuInfo(identity)) : null;
}
