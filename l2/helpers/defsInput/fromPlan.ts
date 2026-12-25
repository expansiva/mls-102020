/// <mls fileReference="_102020_/l2/helpers/defsInput/fromPlan.ts" enhancement="_blank"/>

/**
 * d2_393: the input of a module planned as `l4/<module>/frontend.json` + `tobe_frontend.json`, in the shapes the
 * gate reads from the pool files of `poolPlan.ts`. PURE: everything comes in as objects and nothing is written.
 * No text is written here: what an organism says is the title and description of the cited steps and the `detail`.
 */

import { parseP2Grants } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { parseP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { finishPage, pushRead, pushWrite, type P2NeedsOperation, type P2NeedsWrite } from '/_102020_/l2/helpers/needs/build.js';
import { d2CallSetsByStep, d2CallsForFrom, type D2CallConnection } from '/_102020_/l2/helpers/defsInput/writeCalls.js';
import { planActionActors } from '/_102035_/l2/solution/plan/actors.js';
import { isReadOnlyCapability } from '/_102035_/l2/solution/plan/capabilities.js';
import {
  BACKEND_PLAN_SCHEMA_VERSION,
  FRONTEND_PLAN_SCHEMA_VERSION,
  TOBE_PLAN_SCHEMA_VERSION,
  planPageItem,
  planRegisterItem,
  type BackendPlanFile,
  type FrontendPlanFile,
  type PlanAction,
  type PlanPage,
  type PlanTaskDo,
  type PlanTobeFile,
} from '/_102035_/l2/solution/plan/types.js';
import type { Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';
import {
  MENU_SCHEMA_VERSION,
  POOL_BACKEND_SCHEMA_VERSION,
  POOL_EFFORT_SCHEMA_VERSION,
  POOL_NEEDS_SCHEMA_VERSION,
  type MenuOrganism,
  type PoolBackendFile,
  type PoolEffortFile,
  type PoolEffortTotalsBucket,
  type PoolMenuFile,
  type PoolNeedsFile,
  type PoolNeedsPage,
  type PoolNeedsRead,
  type PoolPlanStatus,
} from '/_102035_/l2/solution/poolPlan.js';
import type { D2PlanAnswer } from '/_102020_/l2/helpers/defsInput/contracts.js';

export interface D2FromPlanInput {
  frontend: unknown;
  tobe: unknown;
  module: unknown;
  access: unknown;
  journeyIndex: unknown;
  journeys: Record<string, unknown>;
  ontologyIndex: unknown;
  entities: Record<string, unknown>;
  integration: unknown;
}

export interface D2FromPlan {
  menu: PoolMenuFile;
  needs: PoolNeedsFile;
  effort: PoolEffortFile;
  backend: PoolBackendFile;
  plan: Record<string, PlanPage>;
  /** Action ids of each menu block, by page, in the same order as `menu.tree[].organisms`. */
  blockActions: Record<string, string[][]>;
  changeWhy: Record<string, string>;
}

/** What one `from` of an action writes. `entity` alone is a read: the `from` of a `see`. */
interface FromTarget {
  entity: string;
  operation: P2NeedsOperation | '';
  transitionRef: string;
  byId: boolean;
}

const TASK_STATUS: Record<PlanTaskDo, PoolPlanStatus> = { create: 'toCreate', change: 'toUpdate', remove: 'toRemove' };

/** d2_398: the `web.<page>.<action>` operations of `backend.json`, by page. PURE. */
export function d2PlanAnswers(value: unknown, moduleName: string): Record<string, D2PlanAnswer[]> {
  const backend = value as BackendPlanFile;
  if (backend?.schemaVersion !== BACKEND_PLAN_SCHEMA_VERSION) throw new Error(`D2_PLAN_VERSION: backend.json is '${text(backend?.schemaVersion)}', expected ${BACKEND_PLAN_SCHEMA_VERSION}`);
  if (backend.moduleName !== moduleName) throw new Error(`D2_PLAN_MODULE: backend.json is of '${text(backend.moduleName)}', expected '${moduleName}'`);
  const out: Record<string, D2PlanAnswer[]> = {};
  for (const operation of backend.operations) {
    const [frontend, pageId, actionId, ...rest] = operation.operationId.split('.');
    if (frontend !== 'web' || !pageId || !actionId || rest.length) continue;
    (out[pageId] ??= []).push({ actionId, does: operation.does, refuses: operation.refuses });
  }
  return out;
}

export function d2InputFromPlan(input: D2FromPlanInput): D2FromPlan {
  const frontend = input.frontend as FrontendPlanFile;
  const tobe = input.tobe as PlanTobeFile;
  if (frontend?.schemaVersion !== FRONTEND_PLAN_SCHEMA_VERSION) throw new Error(`D2_PLAN_VERSION: frontend.json is '${text(frontend?.schemaVersion)}', expected ${FRONTEND_PLAN_SCHEMA_VERSION}`);
  if (tobe?.schemaVersion !== TOBE_PLAN_SCHEMA_VERSION) throw new Error(`D2_PLAN_VERSION: tobe_frontend.json is '${text(tobe?.schemaVersion)}', expected ${TOBE_PLAN_SCHEMA_VERSION}`);
  const module = record(input.module);
  const moduleName = text(module.moduleName);
  if (tobe.moduleName !== moduleName) throw new Error(`D2_PLAN_MODULE: tobe_frontend.json is of '${text(tobe.moduleName)}', expected '${moduleName}'`);
  const journeys = input.journeys as unknown as Record<string, Ns5JourneyArtifact>;
  const journeyList = Object.values(journeys).filter(Boolean);
  const sources = parseP2L4Sources({
    moduleName,
    userLanguage: text(module.userLanguage),
    journeyIndex: input.journeyIndex,
    journeys: journeyList,
    access: input.access,
    ontologyIndex: input.ontologyIndex,
    ontologyEntities: Object.values(input.entities).filter(item => item != null),
  });
  const grants = parseP2Grants(input.access);
  const entityById = new Map(sources.entities.map(entity => [entity.entityId, entity]));
  const rows = record(input.integration).connections;
  const connections = (Array.isArray(rows) ? rows : []) as Array<D2CallConnection & Record<string, unknown>>;
  const callSets = d2CallSetsByStep(connections);

  const tasks = new Map(tobe.tasks.map(task => [task.item, task.do]));
  // l2_d2_409 (the tasks of the form, section 3): the task of the page wins; without one, any task of a register it
  // shows changes the page. A register that left is not in the list, and the plan then always brings the page's task.
  const registerChange = (pageId: string) => {
    const shown = frontend.pages.find(page => page.pageId === pageId)?.registers ?? [];
    const items = new Set(shown.map(register => planRegisterItem(register.entity)));
    return tobe.tasks.find(task => items.has(task.item));
  };
  const statusOf = (pageId: string): PoolPlanStatus => {
    const task = tasks.get(planPageItem(pageId));
    if (task) return TASK_STATUS[task];
    return registerChange(pageId) ? 'toUpdate' : 'done';
  };
  const removed = tobe.tasks.filter(task => task.do === 'remove' && task.item.startsWith(planPageItem('')))
    .map(task => task.item.slice(planPageItem('').length));
  const live = frontend.pages.filter(page => !removed.includes(page.pageId));

  const resolve = (page: PlanPage, action: PlanAction, from: string): FromTarget => {
    const dot = from.indexOf('.');
    const head = from.slice(0, dot);
    const tail = from.slice(dot + 1);
    const entity = entityById.get(head);
    let target: FromTarget | null = null;
    if (entity?.transitions.some(item => item.transitionId === tail)) {
      target = { entity: head, operation: 'transition', transitionRef: tail, byId: false };
    } else if (entity?.capabilities?.includes(tail)) {
      target = { entity: head, operation: capabilityOperation(tail), transitionRef: '', byId: tail === 'read.byId' };
    } else {
      const row = connections.find(item => item.direction === 'call' && `${text(item.connectionId)}.${text(item.operationId)}` === from);
      const refs = row && Array.isArray(row.entityRefs) ? row.entityRefs.map(text).filter(Boolean) : [];
      const effect = text(row?.effect);
      if (refs.length) {
        const operation = effect === 'create' || effect === 'update' ? effect : effect === 'remove' ? 'delete' : '';
        target = { entity: refs[0], operation, transitionRef: '', byId: effect === 'read' };
      }
    }
    if (!target || (action.kind === 'do' && !target.operation)) {
      throw new Error(`D2_PLAN_FROM_UNRESOLVED: page ${page.pageId} action ${action.actionId} from '${from}' is not a ${action.kind === 'do' ? 'writing ' : ''}capability, transition or connection operation`);
    }
    return target;
  };

  const stepText = (ref: string): string[] => {
    const dot = ref.indexOf('.');
    const step = journeys[ref.slice(0, dot)]?.business.steps.find(item => item.stepId === ref.slice(dot + 1));
    return step ? [text(step.title), text(step.description)] : [];
  };
  const organismText = (actions: readonly PlanAction[]): string => unique(actions
    .flatMap(action => [...action.steps.flatMap(stepText), text(action.detail)])).join('\n');

  const organismsOf = (page: PlanPage): { organisms: MenuOrganism[]; blockActions: string[][] } => {
    const lists: Array<{ kind: 'list' | 'detail'; entity: string; actions: PlanAction[] }> = [];
    const forms = new Map<string, PlanAction[]>();
    const others = new Map<string, PlanAction[]>();
    const push = (map: Map<string, PlanAction[]>, key: string, action: PlanAction) => map.set(key, [...(map.get(key) ?? []), action]);
    const crud = new Set(page.shows.filter(row => row.maintenance === 'CRUD').map(row => row.entity));
    // A `see` also cites the steps of writing: those a `do` of the page cites are told there, not in the list.
    const written = new Set(page.does.filter(item => item.kind === 'do').flatMap(item => item.steps));
    for (const action of page.does.filter(item => item.kind === 'see')) {
      const read = action.steps.filter(ref => !written.has(ref));
      const targets = action.from.map(from => resolve(page, action, from));
      lists.push({ kind: targets.length && targets.every(item => item.byId) ? 'detail' : 'list', entity: targets[0]?.entity ?? '', actions: [read.length ? { ...action, steps: read } : action] });
    }
    for (const action of page.does.filter(item => item.kind === 'do')) {
      for (const target of action.from.map(from => resolve(page, action, from))) {
        if ((target.operation === 'create' || target.operation === 'update') && action.informs.length) {
          push(forms, target.entity, action);
          continue;
        }
        // The list and the form of a CRUD table are one grid: its other acts belong to the list.
        const list = crud.has(target.entity) ? lists.find(item => item.entity === target.entity) : undefined;
        if (list) list.actions.push(action);
        else push(others, target.entity, action);
      }
    }
    const blocks = [
      ...lists.map(row => ({ kind: row.kind, actions: row.actions })),
      ...[...forms.values()].map(actions => ({ kind: 'form' as const, actions })),
      ...[...others.values()].map(actions => ({ kind: 'actions' as const, actions })),
    ];
    return {
      organisms: blocks.map(block => ({ kind: block.kind, text: organismText(block.actions) })),
      blockActions: blocks.map(block => unique(block.actions.map(action => action.actionId))),
    };
  };

  const needsOf = (page: PlanPage): PoolNeedsPage => {
    const actors = page.actors;
    const reads = new Map<string, PoolNeedsRead>();
    const writes = new Map<string, P2NeedsWrite>();
    const addRead = (entityId: string, from: string) => pushRead(reads, entityId, from, entityById, grants, actors, sources);
    // Two acts that write the same record in the same way are two commands: the line carries the act.
    const lineOf = (target: FromTarget) => `${target.entity}\0${target.operation}`;
    const lines = page.does.filter(action => action.kind === 'do').flatMap(action =>
      unique(action.from.map(from => resolve(page, action, from)).filter(target => target.operation !== 'transition').map(lineOf)));
    const shared = (target: FromTarget) => target.operation !== 'transition' && lines.filter(line => line === lineOf(target)).length > 1;
    for (const action of page.does) {
      // Only the steps this action cites: a journey on two pages gives neither the writes of the other.
      const steps = action.steps.filter(ref => stepText(ref).length);
      const froms = steps.map(ref => `journey:${ref.replace('.', '/')}`);
      const actionActors = planActionActors(steps, journeyList);
      for (const target of action.from.map(from => resolve(page, action, from))) {
        for (const from of froms) {
          addRead(target.entity, from);
          if (action.kind === 'do' && target.operation) {
            pushWrite(writes, target.entity, target.operation, target.transitionRef, from, shared(target) ? [action.actionId] : d2CallsForFrom(from, callSets), actionActors);
          }
        }
      }
      for (const inform of action.informs) {
        if (!inform.field) continue;
        for (const linked of linkedEntities(input.entities, inform.field)) for (const from of froms) addRead(linked, from);
      }
    }
    for (const shown of page.shows) addRead(shown.entity, '');

    // Same settling as needs30: the suffix (calls, or the act) only tells apart two lines, and a write keeps the actors on the page.
    const rowsOfPage = [...writes.values()];
    const key = (write: P2NeedsWrite) => `${write.entity}\0${write.operation}\0${write.transitionRef}`;
    for (const write of rowsOfPage) {
      if (rowsOfPage.filter(item => key(item) === key(write)).length < 2) delete write.calls;
      write.actors = write.actors.filter(actorRef => actors.includes(actorRef));
      if (!write.actors.length) throw new Error(`D2_PLAN_WRITE_ACTORS_EMPTY: page ${page.pageId} ${write.entity}.${write.operation} has no actor on the page`);
    }
    return finishPage(page.pageId, actors, [...reads.values()], rowsOfPage);
  };

  const authorities: Record<string, string[]> = {};
  const journeyPages: Record<string, string[]> = {};
  for (const page of live) {
    for (const actor of page.actors) (authorities[`actor:${actor}`] ??= []).push(page.pageId);
    for (const ref of page.does.flatMap(action => action.steps)) {
      const journeyId = ref.slice(0, ref.indexOf('.'));
      if (journeys[journeyId]) journeyPages[journeyId] = unique([...(journeyPages[journeyId] ?? []), page.pageId]);
    }
  }
  const blocksOf = new Map(live.map(page => [page.pageId, organismsOf(page)]));
  const menu = {
    schemaVersion: MENU_SCHEMA_VERSION,
    moduleName: frontend.moduleName,
    userLanguage: text(module.userLanguage),
    device: 'web',
    tree: live.map(page => ({ id: page.pageId, kind: 'page', label: page.label, icon: page.icon, organisms: blocksOf.get(page.pageId)!.organisms })),
    authorities,
    meta: {
      journeys: journeyPages,
      processes: {},
      records: {},
      removed: removed.map(pageId => ({ id: pageId, kind: 'page', label: pageId, organisms: [] })),
    },
  } as unknown as PoolMenuFile;

  const needs: PoolNeedsFile = {
    schemaVersion: POOL_NEEDS_SCHEMA_VERSION,
    moduleName: frontend.moduleName,
    device: 'web',
    menuSchema: MENU_SCHEMA_VERSION,
    pages: live.map(needsOf),
    meta: { sourceMenu: 'frontend.json', generatedAt: '' },
  };

  const screens = [
    ...live.map(page => ({ pageId: page.pageId, label: page.label, actors: page.actors, status: statusOf(page.pageId), endpoints: [] })),
    ...removed.map(pageId => ({ pageId, label: pageId, actors: [], status: 'toRemove' as const, endpoints: [] })),
  ];
  const bucket = (statuses: readonly PoolPlanStatus[]): PoolEffortTotalsBucket => {
    const count = (status: PoolPlanStatus) => statuses.filter(item => item === status).length;
    return { toCreate: count('toCreate'), toUpdate: count('toUpdate'), toRemove: count('toRemove'), done: count('done') };
  };
  const effort: PoolEffortFile = {
    schemaVersion: POOL_EFFORT_SCHEMA_VERSION,
    moduleName: frontend.moduleName,
    device: 'web',
    totals: { screens: bucket(screens.map(screen => screen.status)), endpoints: bucket([]), usecases: bucket([]), tables: bucket([]) },
    screens,
    endpoints: [], usecases: [], tables: [], removed: [], testSupport: [], unattributed: [],
    meta: { sourceMenu: 'frontend.json', sourceBackend: '', sourceVersion: frontend.schemaVersion, generatedAt: '' },
  };
  const backend: PoolBackendFile = {
    schemaVersion: POOL_BACKEND_SCHEMA_VERSION,
    moduleName: frontend.moduleName,
    device: 'web',
    sourceNeeds: 'frontend.json',
    inventoryPresent: false,
    endpoints: [], usecases: [], ports: [], tables: [], removed: [], changes: [], testSupport: [],
    meta: { pages: {}, generatedAt: '', llmCalled: false, unmappedChanges: [] },
  };
  const changeWhy = Object.fromEntries([
    ...live.flatMap(page => { const task = registerChange(page.pageId); return task ? [[page.pageId, task.why]] : []; }),
    ...tobe.tasks.filter(task => task.do === 'change' && task.item.startsWith(planPageItem('')))
      .map(task => [task.item.slice(planPageItem('').length), task.why]),
  ]);
  return {
    menu, needs, effort, backend,
    plan: Object.fromEntries(live.map(page => [page.pageId, page])),
    blockActions: Object.fromEntries(live.map(page => [page.pageId, blocksOf.get(page.pageId)!.blockActions])),
    changeWhy,
  };
}

/** What the plan takes as a write: whatever does not only read. It makes a record, removes it, or changes it. */
function capabilityOperation(capability: string): P2NeedsOperation | '' {
  if (capability === 'create' || capability.startsWith('register.')) return 'create';
  if (capability === 'delete') return 'delete';
  return isReadOnlyCapability(capability) ? '' : 'update';
}

/** The records `Entity.path` points to; empty when the field is not a link. */
function linkedEntities(entities: Record<string, unknown>, ref: string): string[] {
  const [entityId, ...path] = ref.split('.');
  let fields = record(record(record(entities[entityId]).record).fields);
  let field: Record<string, unknown> = {};
  for (const part of path) {
    field = record(fields[part]);
    fields = record(field.fields);
  }
  if (text(field.type) !== 'record') return [];
  return (Array.isArray(field.to) ? field.to : [field.to]).map(text).filter(Boolean);
}

function unique(values: readonly string[]): string[] { return [...new Set(values.filter(Boolean))]; }
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
