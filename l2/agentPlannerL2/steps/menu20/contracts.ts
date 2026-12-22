/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/contracts.ts" enhancement="_blank"/>

import {
  P2_MENU_DEVICE,
  readReadyL2Manifest,
  type P2MenuDevice,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import {
  collectP2WorkspaceCandidates,
  isDdmEntity,
  type P2JourneyView,
  type P2L4Sources,
  type P2WorkspaceCandidate,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import type {
  MenuGroupNode,
  MenuHubNode,
  MenuNode,
  MenuOrganism,
  MenuPageNode,
  MenuPlacement,
  MenuStampedNode,
  PoolMenuFile,
  PoolMenuMeta,
  PoolNeedsPage,
} from '/_102035_/l2/solution/poolPlan.js';
import { isLucideIcon } from '/_102035_/l2/solution/lucideIcons.js';
import { IMPROVE_NOTES_SCHEMA_PROPERTY, withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import {
  readNs5WorkflowTasks,
  type Ns5AutomaticWorkflowTask,
  type Ns5WorkflowTasksProcess,
  type Ns5WorkflowTaskView,
} from '/_102035_/l2/solution/workflowTasks.js';
import {
  MENU_PLACEMENTS,
  MENU_ACTIONS as POOL_MENU_ACTIONS,
  MENU_NODE_KINDS as POOL_MENU_NODE_KINDS,
  MENU_ORGANISM_KINDS as POOL_MENU_ORGANISM_KINDS,
  MENU_SCHEMA_VERSION as POOL_MENU_SCHEMA_VERSION,
} from '/_102035_/l2/solution/poolPlan.js';
import { transitionAllowedFor, transitionGroups } from '/_102020_/l2/agentPlannerL2/helpers/p2Transitions.js';
import { collectP2NeedsPages } from '/_102020_/l2/helpers/needs/build.js';

// Lists and version of menu.json come from the pool's one type (p2_34).
export const P2_MENU_SCHEMA_VERSION = POOL_MENU_SCHEMA_VERSION;
export const MENU_NODE_KINDS = POOL_MENU_NODE_KINDS;
export type MenuNodeKind = typeof MENU_NODE_KINDS[number];
export const MENU_ORGANISM_KINDS = POOL_MENU_ORGANISM_KINDS;
export type MenuOrganismKind = typeof MENU_ORGANISM_KINDS[number];
export const MENU_MECHANICAL_EFFECTS = ['transition', 'create', 'update'] as const;
export const MENU_ACTIONS = POOL_MENU_ACTIONS;
export type MenuAction = typeof MENU_ACTIONS[number];

const NODE_ID = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const MEMBER_ID = /^[a-z][A-Za-z0-9]*$/;
const ENTITY_ID = /^[A-Z][A-Za-z0-9]*$/;
const ACTOR_KEY = /^actor:([a-z][A-Za-z0-9]*)$/;

export interface MenuV2 {
  tree: MenuNode[];
  authorities: Record<string, string[]>;
  meta: PoolMenuMeta;
}

export interface P2GrantView {
  grantId: string;
  actorRef: string;
  title: string;
  description: string;
  entityRefs: string[];
  dataScope: { mode: string; anchorEntity: string; description: string };
  disclosure: { mode: string; description: string; allowedFields?: string[]; deniedFields?: string[] };
}

export interface P2MenuHubCandidate {
  entityRef: string;
  actorRefs: string[];
}

export interface P2ActorMustSeeTask {
  processId: string;
  taskId: string;
  description: string;
  /** Set for a human task, one row per distinct `act` entity of its journey. Absent when the journey has none. */
  entityRef?: string;
}

/** An alert names no entity. */
export interface P2ActorMustSeeAlert {
  processId: string;
  taskId: string;
  description: string;
}

export interface P2ActorMustSeeEffect extends P2ActorMustSeeTask {
  entityRef: string;
  effect: string;
}

export interface P2ActorMustSeeDerived {
  entityRef: string;
  fieldId?: string;
  title: string;
}

/** Per actor, what the person must see beyond journeys (classes 1–4). */
export interface P2ActorMustSee {
  actorRef: string;
  human: P2ActorMustSeeTask[];
  alerts: P2ActorMustSeeAlert[];
  mechanicalEffects: P2ActorMustSeeEffect[];
  derived: P2ActorMustSeeDerived[];
}

export interface P2RecordKeptGrant {
  actorRef: string;
  dataScope: { mode: string };
  disclosure: { mode: string };
  description: string;
}

export interface P2RecordKept {
  entityRef: string;
  grants: P2RecordKeptGrant[];
}

export interface P2MenuCandidates {
  hubs: P2MenuHubCandidate[];
  pages: P2WorkspaceCandidate[];
  beyondJourneys: P2ActorMustSee[];
  recordsKept: P2RecordKept[];
}

export function isMenuNodeKind(value: string): value is MenuNodeKind {
  return (MENU_NODE_KINDS as readonly string[]).includes(value);
}

export function isMenuOrganismKind(value: string): value is MenuOrganismKind {
  return (MENU_ORGANISM_KINDS as readonly string[]).includes(value);
}

export function isMenuAction(value: string): value is MenuAction {
  return (MENU_ACTIONS as readonly string[]).includes(value);
}

export function actorAuthorityKey(actorRef: string): string {
  return `actor:${actorRef}`;
}

export function parseP2Grants(access: unknown): P2GrantView[] {
  return list(record(access).grants).map(item => {
    const grant = record(item);
    const dataScope = record(grant.dataScope);
    const disclosure = record(grant.disclosure);
    return {
      grantId: memberId(text(grant.grantId)),
      actorRef: memberId(text(grant.actorRef)),
      title: text(grant.title),
      description: text(grant.description),
      entityRefs: uniqueIds(grant.entityRefs, entityId),
      dataScope: {
        mode: text(dataScope.mode),
        anchorEntity: text(dataScope.anchorEntity),
        description: text(dataScope.description),
      },
      disclosure: {
        mode: text(disclosure.mode),
        description: text(disclosure.description),
        allowedFields: stringList(disclosure.allowedFields),
        deniedFields: stringList(disclosure.deniedFields),
      },
    };
  }).filter(grant => grant.grantId);
}

/** The workflows file, read only by the L4 reader. A bad file stops the step. */
export function readP2Processes(workflows: unknown): readonly Ns5WorkflowTasksProcess[] {
  const read = readNs5WorkflowTasks(workflows);
  if (!read.ok) {
    const lines = read.problems.map(problem => `${problem.path}: ${problem.message}`);
    throw new Error(`P2_WORKFLOWS_UNREADABLE:\n${lines.join('\n')}`);
  }
  return read.file.processes;
}

/** Hubs = grant anchors; pages = (entity, actor) groups from workspaces20. Candidates, not the answer. */
export function menuCandidates(
  sources: P2L4Sources,
  grants: readonly P2GrantView[],
  processes: readonly Ns5WorkflowTasksProcess[] = [],
): P2MenuCandidates {
  const hubActors = new Map<string, Set<string>>();
  for (const grant of grants) {
    const anchor = grant.dataScope.anchorEntity;
    if (!anchor) continue;
    let actors = hubActors.get(anchor);
    if (!actors) {
      actors = new Set();
      hubActors.set(anchor, actors);
    }
    if (grant.actorRef) actors.add(grant.actorRef);
  }
  const hubs = [...hubActors.entries()]
    .map(([entityRef, actors]) => ({ entityRef, actorRefs: [...actors].sort((a, b) => a.localeCompare(b)) }))
    .sort((left, right) => left.entityRef.localeCompare(right.entityRef));
  return {
    hubs,
    pages: collectP2WorkspaceCandidates(sources),
    beyondJourneys: collectBeyondJourneys(sources, grants, processes),
    recordsKept: collectRecordsKept(sources, grants),
  };
}

/** Pure. Per `writer: crud` entity, the grants that reach it. Description as-is. */
export function collectRecordsKept(
  sources: P2L4Sources,
  grants: readonly P2GrantView[],
): P2RecordKept[] {
  const crudIds = new Set(
    sources.entities.filter(entity => entity.writer === 'crud' && entity.entityId).map(entity => entity.entityId),
  );
  const byEntity = new Map<string, P2RecordKeptGrant[]>();
  for (const grant of grants) {
    if (!grant.actorRef) continue;
    for (const entityRef of grant.entityRefs) {
      if (!entityRef || !crudIds.has(entityRef)) continue;
      let rows = byEntity.get(entityRef);
      if (!rows) {
        rows = [];
        byEntity.set(entityRef, rows);
      }
      rows.push({
        actorRef: grant.actorRef,
        dataScope: { mode: grant.dataScope.mode },
        disclosure: { mode: grant.disclosure.mode },
        description: grant.description,
      });
    }
  }
  return [...byEntity.entries()]
    .map(([entityRef, entityGrants]) => ({
      entityRef,
      grants: entityGrants.sort((left, right) => {
        const actor = left.actorRef.localeCompare(right.actorRef);
        return actor !== 0 ? actor : left.description.localeCompare(right.description);
      }),
    }))
    .sort((left, right) => left.entityRef.localeCompare(right.entityRef));
}

const MENU_WRITE_EFFECTS = new Set<string>(MENU_MECHANICAL_EFFECTS);

/** One row per write effect (`create`, `update`, `transition`) of each `entityEffects` entry. */
export function mechanicalWriteRows(task: Ns5WorkflowTaskView): { entityRef: string; effect: string }[] {
  if (task.kind !== 'mechanical' && task.kind !== 'llm') return [];
  const rows: { entityRef: string; effect: string }[] = [];
  for (const entry of task.entityEffects) {
    if (!entry.entityId) continue;
    for (const effect of entry.effects) {
      if (!MENU_WRITE_EFFECTS.has(effect)) continue;
      rows.push({ entityRef: entry.entityId, effect });
    }
  }
  return rows;
}

export function isMechanicalEffectTask(task: Ns5WorkflowTaskView): task is Ns5AutomaticWorkflowTask {
  return (task.kind === 'mechanical' || task.kind === 'llm') && mechanicalWriteRows(task).length > 0;
}

/** Distinct `act` entities of the human task's journey, in journey order. One console line when there is none. */
function humanActEntities(sources: P2L4Sources, task: { taskId: string; journeyRef: string }, processId: string): string[] {
  const where = `${processId}/${task.taskId}`;
  if (!task.journeyRef) {
    console.info(`P2_HUMAN_TASK_NO_ENTITY: ${where}: no journeyRef`);
    return [];
  }
  const journey = sources.journeys.find(item => item.journeyId === task.journeyRef);
  if (!journey) {
    console.info(`P2_HUMAN_TASK_NO_ENTITY: ${where}: journey ${task.journeyRef} not in sources`);
    return [];
  }
  const entities: string[] = [];
  const seen = new Set<string>();
  for (const step of journey.steps) {
    if (step.kind !== 'act' || !step.entity || seen.has(step.entity)) continue;
    seen.add(step.entity);
    entities.push(step.entity);
  }
  if (!entities.length) {
    console.info(`P2_HUMAN_TASK_NO_ENTITY: ${where}: journey ${task.journeyRef} has no act step`);
  }
  return entities;
}

/** Pure. Per actor: human stages, alerts, mechanical effects, derived/ddm their grant reaches. */
export function collectBeyondJourneys(
  sources: P2L4Sources,
  grants: readonly P2GrantView[],
  processes: readonly Ns5WorkflowTasksProcess[],
): P2ActorMustSee[] {
  const grantEntities = new Map<string, Set<string>>();
  for (const grant of grants) {
    if (!grant.actorRef) continue;
    let entities = grantEntities.get(grant.actorRef);
    if (!entities) {
      entities = new Set();
      grantEntities.set(grant.actorRef, entities);
    }
    for (const entityRef of grant.entityRefs) {
      if (entityRef) entities.add(entityRef);
    }
  }
  const ddmIds = new Set(sources.entities.filter(isDdmEntity).map(entity => entity.entityId));
  const derivedByEntity = new Map<string, P2ActorMustSeeDerived[]>();
  for (const entity of sources.ontologyEntities) {
    const entityId = text(record(entity).entityId);
    if (!entityId) continue;
    derivedByEntity.set(entityId, collectDerivedOfEntity(entity, ddmIds.has(entityId)));
  }
  const byActor = new Map<string, P2ActorMustSee>();
  const actorOf = (actorRef: string): P2ActorMustSee => {
    let row = byActor.get(actorRef);
    if (!row) {
      row = { actorRef, human: [], alerts: [], mechanicalEffects: [], derived: [] };
      byActor.set(actorRef, row);
    }
    return row;
  };
  for (const actor of sources.actors) {
    if (actor.actorId) actorOf(actor.actorId);
  }
  for (const process of processes) {
    for (const task of process.tasks) {
      if (task.kind === 'human' && task.actorRef) {
        const entities = humanActEntities(sources, task, process.processId);
        const base = {
          processId: process.processId,
          taskId: task.taskId,
          description: task.description,
        };
        if (!entities.length) {
          actorOf(task.actorRef).human.push(base);
          continue;
        }
        for (const entityRef of entities) {
          actorOf(task.actorRef).human.push({ ...base, entityRef });
        }
      }
      if (task.kind === 'alert' && task.actorRef) {
        actorOf(task.actorRef).alerts.push({
          processId: process.processId,
          taskId: task.taskId,
          description: task.description,
        });
      }
      if (isMechanicalEffectTask(task)) {
        for (const row of mechanicalWriteRows(task)) {
          for (const [actorRef, entities] of grantEntities) {
            if (!entities.has(row.entityRef)) continue;
            actorOf(actorRef).mechanicalEffects.push({
              processId: process.processId,
              taskId: task.taskId,
              description: task.description,
              entityRef: row.entityRef,
              effect: row.effect,
            });
          }
        }
      }
    }
  }
  for (const [actorRef, entities] of grantEntities) {
    const row = actorOf(actorRef);
    const derived: P2ActorMustSeeDerived[] = [];
    for (const entityRef of [...entities].sort((left, right) => left.localeCompare(right))) {
      derived.push(...(derivedByEntity.get(entityRef) || []));
    }
    row.derived = derived;
  }
  return [...byActor.values()].sort((left, right) => left.actorRef.localeCompare(right.actorRef));
}

export function normalizeMenuV2(value: unknown): MenuV2 {
  // d2_380: `notes` is for the Improve notebook. It stays in the recorded answer only.
  const root = asRecord(withoutImproveNotes(value), '$');
  exactKeys(root, ['tree', 'authorities', 'meta'], '$');
  const meta = asRecord(root.meta, '$.meta');
  // Model answers must name a place for every journey. A menu.json written before the field never comes through here.
  exactKeys(meta, ['journeys', 'processes', 'records', 'placements'], '$.meta');
  return {
    tree: list(root.tree, '$.tree').map((item, index) => normalizeNode(item, `$.tree[${index}]`, 'model')),
    authorities: normalizeAuthorities(root.authorities, '$.authorities'),
    meta: {
      journeys: normalizeIdPagesMap(meta.journeys, '$.meta.journeys', 'journeyId'),
      processes: normalizeIdPagesMap(meta.processes, '$.meta.processes', 'processId'),
      records: normalizeIdPagesMap(meta.records, '$.meta.records', 'entityId'),
      placements: normalizePlacements(meta.placements, '$.meta.placements'),
    },
  };
}

const SPLIT_PAGE_ID = /^[a-z][A-Za-z0-9_]*$/;
interface PageSplitGroup { actors: string[]; pageId: string }
interface PageSplit { from: string; groups: PageSplitGroup[]; dropped: string[] }
interface PageSplitInput {
  grants: readonly P2GrantView[];
  journeys: readonly P2JourneyView[];
  processes: readonly Ns5WorkflowTasksProcess[];
  sources: P2L4Sources;
}

/**
 * After the model answer is normalized: a page whose actors do not share L4 access
 * (scope, visible fields, or who has a grant — not the grant id) becomes one page per
 * access group. The entities are the reads and writes needs30 already gives that page.
 * `P_<actor>` is used only when two or more groups still read or write. Equal access stays on one page.
 * A role that needs30 leaves with nothing leaves the page when another group still reads or writes.
 * When only one group remains, there is no split: the page keeps `P`, and the empty role leaves authorities and meta.
 * When no group keeps a read or a write and a role is named on the page, that is `P2_MENU_SPLIT_EMPTY`.
 * When nobody is named, the page stays as the model wrote it.
 */
/**
 * A journey linked to page P gives that page to `journey.actorRef` when the
 * actor does not already reach P (the page id itself or a group that contains it).
 * A missing actor entry is created.
 * Process tasks are not copied onto pages here.
 */
function grantJourneyActorPages(draft: MenuV2, journeys: readonly P2JourneyView[]): MenuV2 {
  const actorOf = new Map(journeys.map(journey => [journey.journeyId, journey.actorRef]));
  const reached = actorsByPage(draft);
  const pages = new Set<string>();
  for (const [id, node] of indexMenuNodes(draft.tree)) {
    if (node.kind === 'page') pages.add(id);
  }
  const authorities: Record<string, string[]> = {};
  for (const [key, ids] of Object.entries(draft.authorities)) authorities[key] = [...ids];
  let changed = false;
  for (const [journeyId, linked] of Object.entries(draft.meta.journeys)) {
    const actor = actorOf.get(journeyId);
    if (!actor) continue;
    const key = actorAuthorityKey(actor);
    const listed = authorities[key] ?? [];
    const next = [...listed];
    for (const pageId of linked) {
      if (!pages.has(pageId) || next.includes(pageId)) continue;
      if ((reached.get(pageId) ?? []).includes(actor)) continue;
      next.push(pageId);
    }
    if (!(key in authorities) || next.length !== listed.length) {
      authorities[key] = next;
      changed = true;
    }
  }
  return changed ? { ...draft, authorities } : draft;
}

/** Transition ids an act writes, plus those a decide offers that no act of the journey already writes. */
function writtenTransitionRefs(journey: P2JourneyView, sources: P2L4Sources): Array<{ entity: string; transitionId: string }> {
  const out: Array<{ entity: string; transitionId: string }> = [];
  for (const [index, step] of journey.steps.entries()) {
    if (!step.entity) continue;
    if (step.kind === 'act' && step.effect === 'transition' && step.transitionRef) {
      out.push({ entity: step.entity, transitionId: step.transitionRef });
      continue;
    }
    if (step.kind !== 'decide') continue;
    for (const transitionId of decideTransitionRefs(journey, index, sources)) {
      out.push({ entity: step.entity, transitionId });
    }
  }
  return out;
}

function decideTransitionRefs(journey: P2JourneyView, stepIndex: number, sources: P2L4Sources): string[] {
  const step = journey.steps[stepIndex];
  if (!step.entity) return [];
  if (sources.entities.find(item => item.entityId === step.entity)?.kind === 'external') return [];
  const groups = transitionGroups(step.entity, sources);
  const written = new Set(journey.steps.filter(item => item.kind === 'act' && item.entity === step.entity && item.transitionRef).map(item => item.transitionRef!));
  const following = journey.steps.slice(stepIndex + 1).find(item => item.kind === 'act' && item.entity === step.entity);
  if (following?.effect && following.effect !== 'transition' && !following.transitionRef) return [];
  const next = journey.steps.slice(stepIndex + 1).find(item => item.kind === 'act' && item.entity === step.entity && item.transitionRef);
  const candidates = next
    ? groups.filter(group => group.some(item => item.transitionId === next.transitionRef))
    : groups.filter(group => group.length >= 2 && group.every(item => transitionAllowedFor(item, journey.actorRef)));
  if (candidates.length !== 1) return [];
  return candidates[0].filter(item => !written.has(item.transitionId) && transitionAllowedFor(item, journey.actorRef)).map(item => item.transitionId);
}

/** Roles in `by` of a transition an act or decide step writes, other than the journey actor. They are not added to authorities. */
function byRolesOfJourneyWrites(
  journeys: readonly P2JourneyView[],
  sources: P2L4Sources,
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const journey of journeys) {
    const roles: string[] = [];
    for (const item of writtenTransitionRefs(journey, sources)) {
      const transition = sources.entities.find(entity => entity.entityId === item.entity)?.transitions
        .find(row => row.transitionId === item.transitionId);
      for (const role of transition?.by ?? []) {
        if (role === journey.actorRef || roles.includes(role)) continue;
        roles.push(role);
      }
    }
    out.set(journey.journeyId, roles);
  }
  return out;
}

/**
 * A page whose needs30 reads include no L4 entity with `class: 'event'` loses
 * its `timeline` organisms. Other organisms, `meta` and `authorities` stay.
 * Runs on the whole menu, before access splits.
 */
export function dropTimelinesWithoutEventRead(draft: MenuV2, input: PageSplitInput): MenuV2 {
  const eventIds = new Set(
    input.sources.entities.filter(entity => entity.class === 'event').map(entity => entity.entityId),
  );
  const readsEvent = new Set<string>();
  for (const page of needsOfMenu(draft, input)) {
    if (page.reads.some(read => eventIds.has(read.entity))) readsEvent.add(page.pageId);
  }
  let changed = false;
  const walk = (nodes: readonly MenuNode[]): MenuNode[] => nodes.map(node => {
    if (node.kind === 'page') {
      if (readsEvent.has(node.id) || !node.organisms.some(item => item.kind === 'timeline')) return node;
      changed = true;
      return { ...node, organisms: node.organisms.filter(item => item.kind !== 'timeline') };
    }
    return { ...node, children: walk(node.children) };
  });
  const tree = walk(draft.tree);
  return changed ? { ...draft, tree } : draft;
}

export function splitMenuPagesByAccess(draft: MenuV2, input: PageSplitInput): MenuV2 {
  const withActors = grantJourneyActorPages(draft, input.journeys);
  const byRoles = byRolesOfJourneyWrites(input.journeys, input.sources);
  const journeyById = new Map(input.journeys.map(journey => [journey.journeyId, journey]));
  const processById = new Map(input.processes.map(process => [process.processId, process]));
  const actorsOf = actorsByPage(withActors);
  const byId = indexMenuNodes(withActors.tree);
  const taken = new Set<string>();
  collectNodeIds(withActors.tree, taken);
  const splits = new Map<string, PageSplit>();
  const needsBefore = needsOfMenu(withActors, input);
  const entitiesOf = new Map(needsBefore.map(page => [page.pageId, needsEntityIds(page)]));

  for (const [pageId, actors] of actorsOf) {
    if (actors.length < 2) continue;
    const node = byId.get(pageId);
    if (!node || node.kind !== 'page') continue;
    const entities = entitiesOf.get(pageId) ?? [];
    const bySig = new Map<string, string[]>();
    for (const actor of actors) {
      const sig = accessSignature(actor, entities, input.grants);
      const row = bySig.get(sig) ?? [];
      row.push(actor);
      bySig.set(sig, row);
    }
    if (bySig.size < 2) continue;
    const groups: PageSplitGroup[] = [...bySig.values()]
      .map(row => [...row].sort((left, right) => left.localeCompare(right)))
      .sort((left, right) => left[0].localeCompare(right[0]))
      .map(row => {
        const pageIdNext = row.length === 1 ? `${pageId}_${row[0]}` : `${pageId}_${row.join('_')}`;
        if (!SPLIT_PAGE_ID.test(pageIdNext)) {
          throw new Error(`P2_MENU_SPLIT_ID: ${pageIdNext} from ${pageId} is not a page id.`);
        }
        if (taken.has(pageIdNext)) throw new Error(`P2_MENU_SPLIT_ID: ${pageIdNext} from ${pageId} is already used.`);
        taken.add(pageIdNext);
        return { actors: row, pageId: pageIdNext };
      });
    splits.set(pageId, { from: pageId, groups, dropped: [] });
  }
  if (!splits.size) return withActors;

  const drafted = applyPageSplits(withActors, splits, byId, journeyById, processById, input.grants, byRoles);
  const needsAfter = new Map(needsOfMenu(drafted, input).map(page => [page.pageId, page]));
  for (const [pageId, split] of [...splits]) {
    const kept: PageSplitGroup[] = [];
    const empty: PageSplitGroup[] = [];
    for (const group of split.groups) {
      const page = needsAfter.get(group.pageId);
      if (page && (page.reads.length > 0 || page.writes.length > 0)) kept.push(group);
      else empty.push(group);
    }
    // Another group still reads or writes: the empty role leaves the page, named or only reached through a hub.
    // One group left is not a split: the page keeps its id. Two or more keep `P_<actor>`.
    if (kept.length > 0) {
      split.dropped = empty.flatMap(group => group.actors);
      split.groups = kept.length === 1 ? [{ ...kept[0], pageId }] : kept;
      continue;
    }
    const named = empty.some(group => group.actors.some(actor => (withActors.authorities[actorAuthorityKey(actor)] ?? []).includes(pageId)));
    if (named) {
      const group = empty[0];
      throw new Error(`P2_MENU_SPLIT_EMPTY: page ${group.pageId} from ${pageId} has nothing to read or write for ${group.actors.join(', ')}.`);
    }
    splits.delete(pageId);
  }
  if (!splits.size) return withActors;
  return applyPageSplits(withActors, splits, byId, journeyById, processById, input.grants, byRoles);
}

function needsOfMenu(draft: MenuV2, input: PageSplitInput): PoolNeedsPage[] {
  const file: PoolMenuFile = {
    schemaVersion: P2_MENU_SCHEMA_VERSION,
    moduleName: input.sources.moduleName,
    userLanguage: input.sources.userLanguage,
    device: P2_MENU_DEVICE,
    tree: stampAllNew(draft.tree, null),
    authorities: draft.authorities,
    meta: {
      journeys: draft.meta.journeys,
      processes: draft.meta.processes,
      records: draft.meta.records,
      ...(draft.meta.placements !== undefined ? { placements: draft.meta.placements } : {}),
      removed: [],
    },
  };
  return collectP2NeedsPages({
    menu: file,
    sources: input.sources,
    grants: input.grants,
    processes: input.processes,
    now: new Date(0),
  });
}

function needsEntityIds(page: PoolNeedsPage): string[] {
  const ids = new Set<string>();
  for (const read of page.reads) ids.add(read.entity);
  for (const write of page.writes) ids.add(write.entity);
  return [...ids].sort((left, right) => left.localeCompare(right));
}

function applyPageSplits(
  draft: MenuV2,
  splits: ReadonlyMap<string, PageSplit>,
  byId: ReadonlyMap<string, MenuNode>,
  journeyById: ReadonlyMap<string, P2JourneyView>,
  processById: ReadonlyMap<string, Ns5WorkflowTasksProcess>,
  grants: readonly P2GrantView[],
  byRoles: ReadonlyMap<string, readonly string[]>,
): MenuV2 {
  const pageFor = (pageId: string, actor: string): string | undefined => {
    const split = splits.get(pageId);
    if (!split) return undefined;
    return split.groups.find(group => group.actors.includes(actor))?.pageId;
  };

  const tree = rewriteSplitTree(draft.tree, splits);
  const authorities: Record<string, string[]> = {};
  for (const [key, ids] of Object.entries(draft.authorities)) {
    const actor = ACTOR_KEY.exec(key)?.[1] ?? '';
    const next: string[] = [];
    for (const id of ids) for (const item of narrowAuthority(id, actor, byId, splits)) {
      if (!next.includes(item)) next.push(item);
    }
    authorities[key] = next;
  }

  const journeys: Record<string, string[]> = {};
  for (const [journeyId, pages] of Object.entries(draft.meta.journeys)) {
    const journey = journeyById.get(journeyId);
    const next: string[] = [];
    for (const pageId of pages) {
      if (!splits.has(pageId)) {
        next.push(pageId);
        continue;
      }
      const actor = journey?.actorRef ?? '';
      // A `by` role already on P receives the journey on that role's split page. A role who is not on P is skipped by `pageFor` and gains no page.
      const roles = [actor, ...(byRoles.get(journeyId) ?? [])];
      let placed = false;
      for (const role of roles) {
        const target = pageFor(pageId, role);
        if (!target) {
          if (role !== actor) continue;
          const split = splits.get(pageId);
          if (split?.dropped.includes(actor)) {
            placed = true;
            continue;
          }
          throw new Error(`P2_MENU_SPLIT_JOURNEY: journey ${journeyId} actor ${actor || '?'} is not on page ${pageId}.`);
        }
        placed = true;
        if (!next.includes(target)) next.push(target);
      }
      if (!placed) continue;
    }
    journeys[journeyId] = next;
  }

  const records: Record<string, string[]> = {};
  for (const [entityId, pages] of Object.entries(draft.meta.records)) {
    records[entityId] = remapGrantPages(pages, splits, grants, [entityId]);
  }
  const processes: Record<string, string[]> = {};
  for (const [processId, pages] of Object.entries(draft.meta.processes)) {
    const entities = processEntityIds(processById.get(processId), journeyById);
    processes[processId] = remapGrantPages(pages, splits, grants, entities);
  }

  const placements = draft.meta.placements?.flatMap(row => {
    if (!splits.has(row.pageId)) return [row];
    const target = pageFor(row.pageId, row.actorRef);
    if (!target) {
      const split = splits.get(row.pageId);
      if (split?.dropped.includes(row.actorRef)) return [];
      throw new Error(`P2_MENU_SPLIT_PLACEMENT: placement of ${row.journeyId} actor ${row.actorRef} is not on page ${row.pageId}.`);
    }
    return [{ ...row, pageId: target }];
  });

  const meta = { ...draft.meta, journeys, processes, records, ...(placements !== undefined ? { placements } : {}) };
  return { ...draft, tree, authorities, meta };
}

function remapGrantPages(
  pages: readonly string[],
  splits: ReadonlyMap<string, PageSplit>,
  grants: readonly P2GrantView[],
  entities: readonly string[],
): string[] {
  const next: string[] = [];
  for (const pageId of pages) {
    const split = splits.get(pageId);
    if (!split) {
      next.push(pageId);
      continue;
    }
    // A process with no entity stays on every split page; otherwise only actors who have a grant.
    const keepAll = entities.length === 0;
    for (const group of split.groups) {
      const granted = keepAll || group.actors.some(actor => entities.some(entity => actorHasGrant(actor, entity, grants)));
      if (!granted || next.includes(group.pageId)) continue;
      next.push(group.pageId);
    }
  }
  return next;
}

function processEntityIds(
  process: Ns5WorkflowTasksProcess | undefined,
  journeyById: ReadonlyMap<string, P2JourneyView>,
): string[] {
  if (!process) return [];
  const entities = new Set<string>();
  for (const task of process.tasks) {
    for (const row of mechanicalWriteRows(task)) entities.add(row.entityRef);
    if (task.kind === 'human' && task.journeyRef) {
      const journey = journeyById.get(task.journeyRef);
      for (const step of journey?.steps ?? []) if (step.entity) entities.add(step.entity);
    }
  }
  return [...entities];
}

/** Scope, disclosure and who has a grant. The grant id is not part of the signature. */
function accessSignature(actor: string, entities: readonly string[], grants: readonly P2GrantView[]): string {
  const rows = entities.map(entity => {
    const mine = grants
      .filter(grant => grant.actorRef === actor && grant.entityRefs.includes(entity))
      .map(grant => ({
        scope: grant.dataScope.mode,
        mode: grant.disclosure.mode,
        allowed: [...(grant.disclosure.allowedFields ?? [])].sort(),
        denied: [...(grant.disclosure.deniedFields ?? [])].sort(),
      }))
      .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
    return { entity, grants: mine };
  });
  return JSON.stringify(rows);
}

function actorHasGrant(actor: string, entity: string, grants: readonly P2GrantView[]): boolean {
  return grants.some(grant => grant.actorRef === actor && grant.entityRefs.includes(entity));
}

function actorsByPage(draft: MenuV2): Map<string, string[]> {
  const byId = indexMenuNodes(draft.tree);
  const out = new Map<string, string[]>();
  const walk = (node: MenuNode | undefined, into: Set<string>) => {
    if (!node) return;
    if (node.kind === 'page') into.add(node.id);
    else for (const child of node.children) walk(child, into);
  };
  for (const node of byId.values()) if (node.kind === 'page') out.set(node.id, []);
  for (const [key, listed] of Object.entries(draft.authorities)) {
    const actor = ACTOR_KEY.exec(key)?.[1];
    if (!actor) continue;
    const seen = new Set<string>();
    for (const id of listed) walk(byId.get(id), seen);
    for (const pageId of seen) {
      const row = out.get(pageId);
      if (row && !row.includes(actor)) row.push(actor);
    }
  }
  return out;
}

function indexMenuNodes(nodes: readonly MenuNode[]): Map<string, MenuNode> {
  const byId = new Map<string, MenuNode>();
  const walk = (list: readonly MenuNode[]) => {
    for (const node of list) {
      byId.set(node.id, node);
      if (node.kind !== 'page') walk(node.children);
    }
  };
  walk(nodes);
  return byId;
}

function rewriteSplitTree(nodes: readonly MenuNode[], splits: ReadonlyMap<string, PageSplit>): MenuNode[] {
  const out: MenuNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'page') {
      const split = splits.get(node.id);
      if (!split) {
        out.push(node);
        continue;
      }
      for (const group of split.groups) out.push({ ...structuredClone(node), id: group.pageId });
      continue;
    }
    out.push({ ...node, children: rewriteSplitTree(node.children, splits) });
  }
  return out;
}

function narrowAuthority(
  id: string,
  actor: string,
  byId: ReadonlyMap<string, MenuNode>,
  splits: ReadonlyMap<string, PageSplit>,
): string[] {
  const node = byId.get(id);
  if (!node) return [id];
  if (node.kind === 'page') {
    const split = splits.get(node.id);
    if (!split) return [node.id];
    const group = split.groups.find(item => item.actors.includes(actor));
    return group ? [group.pageId] : [];
  }
  const contains = node.children.some(child => subtreeSplits(child, splits));
  if (!contains) return [id];
  return node.children.flatMap(child => narrowAuthority(child.id, actor, byId, splits));
}

function subtreeSplits(node: MenuNode, splits: ReadonlyMap<string, PageSplit>): boolean {
  if (node.kind === 'page') return splits.has(node.id);
  return node.children.some(child => subtreeSplits(child, splits));
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function buildP2MenuFile(input: {
  moduleName: string;
  userLanguage: string;
  draft: MenuV2;
  device?: P2MenuDevice;
  /** When both are set, a selection page is inserted for a marked hub. */
  grants?: readonly P2GrantView[];
  journeys?: readonly P2JourneyView[];
  /** When set with grants, a page whose actors see different L4 access is split before the file is written. */
  sources?: P2L4Sources;
  processes?: readonly Ns5WorkflowTasksProcess[];
}): PoolMenuFile {
  const device = input.device || P2_MENU_DEVICE;
  const ready = readReadyL2Manifest(input.moduleName, device);
  let draft = input.grants !== undefined && input.journeys !== undefined
    ? ensureHubSelection(input.draft, input.grants, input.journeys)
    : input.draft;
  if (input.sources && input.grants) {
    const splitInput = {
      grants: input.grants,
      journeys: input.journeys ?? input.sources.journeys,
      processes: input.processes ?? [],
      sources: input.sources,
    };
    draft = dropTimelinesWithoutEventRead(draft, splitInput);
    draft = splitMenuPagesByAccess(draft, splitInput);
  }
  return {
    schemaVersion: P2_MENU_SCHEMA_VERSION,
    moduleName: input.moduleName,
    userLanguage: input.userLanguage,
    device,
    tree: stampAllNew(draft.tree, ready),
    authorities: draft.authorities,
    meta: {
      journeys: draft.meta.journeys,
      processes: draft.meta.processes,
      records: draft.meta.records,
      ...(draft.meta.placements !== undefined ? { placements: draft.meta.placements } : {}),
      removed: [],
    },
  };
}

export function menuActionCounts(file: PoolMenuFile): Record<MenuAction, number> {
  const counts: Record<MenuAction, number> = { new: 0, change: 0, keep: 0, remove: 0 };
  const visit = (nodes: readonly MenuStampedNode[]) => {
    for (const node of nodes) {
      counts[node.action] += 1;
      if (node.kind === 'hub' || node.kind === 'group') visit(node.children);
    }
  };
  visit(file.tree);
  visit(file.meta.removed);
  return counts;
}

/**
 * A hub whose context is E gets a selection page when it has an "a escolher"
 * actor, at least one child with `actsOnChosen`, no child that creates E, and
 * somebody without a list to start from (`hubStarts`). The older dispense by a
 * child that already is E's selection (`childIsHubSelection`) holds only for an
 * actor with no journey that locates E in the hub.
 * "Creates E" is a journey step `act`/`create` on E whose journey already
 * points at that child.
 * Only the journeys that do not start get the new page. Its text is the hub's,
 * or, when other journeys of the hub already start, the `locate` descriptions of
 * the ones it serves.
 * The new page is also listed on the authority of an actor who receives those
 * children one by one.
 */
function ensureHubSelection(
  draft: MenuV2,
  grants: readonly P2GrantView[],
  journeys: readonly P2JourneyView[],
): MenuV2 {
  const journeyById = new Map(journeys.map(journey => [journey.journeyId, journey]));
  const taken = new Set<string>();
  collectNodeIds(draft.tree, taken);
  const journeysOut: Record<string, string[]> = {};
  for (const [journeyId, pages] of Object.entries(draft.meta.journeys)) {
    journeysOut[journeyId] = [...pages];
  }
  const authorities: Record<string, string[]> = {};
  for (const [key, ids] of Object.entries(draft.authorities)) authorities[key] = [...ids];
  const nodesById = indexMenuNodes(draft.tree);

  const walk = (nodes: readonly MenuNode[]): MenuNode[] => nodes.map(node => {
    if (node.kind === 'page') return node;
    const children = walk(node.children);
    if (node.kind !== 'hub') return { ...node, children };
    const entity = node.context;
    const childPages = pageIdsOf(children);
    const creates = [...childPages].some(pageId => pageCreatesEntity(pageId, entity, journeysOut, journeyById));
    const recognized = [...childPages].some(pageId => {
      const page = pageNodeById(children, pageId);
      return page !== undefined && childIsHubSelection(page, entity, journeysOut, journeyById);
    });
    const marked = markedPageIds(children);
    const choosers = chooserActors(node, children, draft, grants);
    if (creates || !marked.length || !choosers.length) return { ...node, children };
    const reachable = actorReachableIds(draft);
    const starts = hubStarts(entity, childPages, choosers, nodesById, reachable, journeysOut, journeyById);
    if (!starts.waiting.length && (recognized || !starts.idle.length)) return { ...node, children };
    const ownText = starts.waiting.length && starts.waiting.length < starts.served.length
      ? locateDescriptions(starts.waiting, entity)
      : '';
    const id = nextSelectionId(node.id, taken);
    taken.add(id);
    const page: MenuPageNode = {
      id,
      kind: 'page',
      label: node.label,
      organisms: [{ kind: 'list', text: ownText || node.text }],
    };
    for (const actor of choosers) {
      const key = actorAuthorityKey(actor);
      const list = authorities[key];
      if (!list || list.includes(node.id) || list.includes(id)) continue;
      if (!list.some(pageId => childPages.has(pageId))) continue;
      list.push(id);
    }
    for (const { journeyId } of starts.waiting) journeysOut[journeyId] = [id, ...journeysOut[journeyId]];
    return { ...node, children: [page, ...children] };
  });

  const tree = walk(draft.tree);
  return { ...draft, tree, authorities, meta: { ...draft.meta, journeys: journeysOut } };
}

/** Model error: a marked child of an "a escolher" hub that no selection reaches for that actor. */
export function hubSelectionIssues(
  draft: MenuV2,
  grants: readonly P2GrantView[],
  journeys: readonly P2JourneyView[],
): Array<{ code: string; message: string }> {
  const next = ensureHubSelection(structuredClone(draft), grants, journeys);
  const journeyById = new Map(journeys.map(journey => [journey.journeyId, journey]));
  const issues: Array<{ code: string; message: string }> = [];
  const reachable = actorReachableIds(next);
  const nodesById = indexMenuNodes(next.tree);
  const visit = (nodes: readonly MenuNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'page') continue;
      if (node.kind === 'hub') {
        const marked = markedPageIds(node.children);
        const choosers = chooserActors(node, node.children, next, grants);
        if (marked.length && choosers.length) {
          const selection = new Set<string>();
          for (const pageId of pageIdsOf(node.children)) {
            const page = pageNodeById(node.children, pageId);
            if (
              pageCreatesEntity(pageId, node.context, next.meta.journeys, journeyById)
              || isHubSelectionPageId(node.id, pageId)
              || (page !== undefined && childIsHubSelection(page, node.context, next.meta.journeys, journeyById))
            ) {
              selection.add(pageId);
            }
          }
          const hubPages = pageIdsOf(node.children);
          const starts = hubStarts(node.context, hubPages, choosers, nodesById, reachable, next.meta.journeys, journeyById);
          for (const actor of choosers) {
            const seen = reachable.get(actor) || new Set<string>();
            if (!marked.some(pageId => seen.has(pageId))) continue;
            if ([...selection].some(pageId => seen.has(pageId))) continue;
            if (!starts.idle.includes(actor) && !starts.waiting.some(journey => journey.actorRef === actor)) continue;
            issues.push({
              code: 'P2_MENU_HUB_NO_SELECTION',
              message: `P2_MENU_HUB_NO_SELECTION: hub ${node.id} (context ${node.context}) has no selection page reachable by actor ${actor}.`,
            });
          }
        }
      }
      visit(node.children);
    }
  };
  visit(next.tree);
  return issues;
}

function markedPageIds(nodes: readonly MenuNode[]): string[] {
  const ids: string[] = [];
  const walk = (list: readonly MenuNode[]) => {
    for (const node of list) {
      if (node.kind === 'page') {
        if ((node as MenuPageNode & { actsOnChosen?: boolean }).actsOnChosen === true) ids.push(node.id);
      } else walk(node.children);
    }
  };
  walk(nodes);
  return ids;
}

/**
 * Who has no list to start from on a hub whose context is E. One rule for the
 * inserted page and for the gate.
 * `served`: journeys of an "a escolher" actor with `locate` on E and a page
 * inside the hub. `waiting`: the served ones that cite no page their actor
 * reaches, inside or outside the hub, that lists before a choice.
 * `idle`: choosers with no served journey and no `locate` page outside the hub.
 */
function hubStarts(
  entity: string,
  hubPages: ReadonlySet<string>,
  choosers: readonly string[],
  nodesById: ReadonlyMap<string, MenuNode>,
  reachable: ReadonlyMap<string, ReadonlySet<string>>,
  journeys: Record<string, string[]>,
  journeyById: ReadonlyMap<string, P2JourneyView>,
): { served: P2JourneyView[]; waiting: P2JourneyView[]; idle: string[] } {
  const served: P2JourneyView[] = [];
  const waiting: P2JourneyView[] = [];
  for (const [journeyId, pages] of Object.entries(journeys)) {
    const journey = journeyById.get(journeyId);
    if (!journey || !choosers.includes(journey.actorRef)) continue;
    if (!journey.steps.some(step => step.kind === 'locate' && step.entity === entity)) continue;
    if (!pages.some(pageId => hubPages.has(pageId))) continue;
    served.push(journey);
    const seen = reachable.get(journey.actorRef);
    const starts = pages.some(pageId => {
      const node = nodesById.get(pageId);
      return node?.kind === 'page' && listsBeforeChoice(node) && seen?.has(pageId) === true;
    });
    if (!starts) waiting.push(journey);
  }
  const idle = choosers.filter(actor => !served.some(journey => journey.actorRef === actor)
    && !actorHasOutsideLocate(actor, entity, hubPages, reachable, journeys, journeyById));
  return { served, waiting, idle };
}

/** A page that lists and does not act on a record the person already chose. */
function listsBeforeChoice(page: MenuPageNode & { actsOnChosen?: boolean }): boolean {
  return page.actsOnChosen !== true && page.organisms.some(organism => organism.kind === 'list');
}

/** What the `locate` steps on E of these journeys say, one sentence each, without repeats. */
function locateDescriptions(journeys: readonly P2JourneyView[], entity: string): string {
  const texts = journeys.flatMap(journey => journey.steps
    .filter(step => step.kind === 'locate' && step.entity === entity)
    .flatMap(step => step.description ? [step.description] : []));
  return [...new Set(texts)].join(' ');
}

/** The actor reaches a page outside the hub that a journey with `locate` on E already lists. */
function actorHasOutsideLocate(
  actor: string,
  entity: string,
  hubPages: ReadonlySet<string>,
  reachable: ReadonlyMap<string, ReadonlySet<string>>,
  journeys: Record<string, string[]>,
  journeyById: ReadonlyMap<string, P2JourneyView>,
): boolean {
  const seen = reachable.get(actor);
  if (!seen) return false;
  for (const [journeyId, pages] of Object.entries(journeys)) {
    const journey = journeyById.get(journeyId);
    if (!journey?.steps.some(step => step.kind === 'locate' && step.entity === entity)) continue;
    if (pages.some(pageId => !hubPages.has(pageId) && seen.has(pageId))) return true;
  }
  return false;
}

/** Actors who reach the hub or one of its pages, minus those with own+anchor on the context. */
function chooserActors(
  hub: MenuHubNode,
  children: readonly MenuNode[],
  draft: MenuV2,
  grants: readonly P2GrantView[],
): string[] {
  const inside = new Set<string>([hub.id, ...pageIdsOf(children)]);
  collectNodeIds(children, inside);
  const reachable = actorReachableIds(draft);
  const actors: string[] = [];
  for (const [actor, ids] of reachable) {
    let hits = false;
    for (const id of ids) {
      if (inside.has(id)) { hits = true; break; }
    }
    if (!hits) continue;
    const own = grants.some(grant =>
      grant.actorRef === actor
      && grant.dataScope.mode === 'own'
      && grant.dataScope.anchorEntity === hub.context);
    if (!own) actors.push(actor);
  }
  return actors;
}

/**
 * A hub child is that hub's selection when it is a page that lists (an organism
 * of kind `list`), it does not act on a record the person already chose, and a
 * journey with a `locate` step on the hub context points at it. A form the
 * journey only locates is not that page. The child that creates the entity and
 * the page named `<hub>_selecao` stay selections by their own tests.
 */
function childIsHubSelection(
  page: MenuPageNode & { actsOnChosen?: boolean },
  entity: string,
  journeys: Record<string, string[]>,
  journeyById: ReadonlyMap<string, P2JourneyView>,
): boolean {
  if (!listsBeforeChoice(page)) return false;
  for (const [journeyId, pages] of Object.entries(journeys)) {
    if (!pages.includes(page.id)) continue;
    const journey = journeyById.get(journeyId);
    if (journey?.steps.some(step => step.kind === 'locate' && step.entity === entity)) return true;
  }
  return false;
}

function pageNodeById(
  nodes: readonly MenuNode[],
  pageId: string,
): (MenuPageNode & { actsOnChosen?: boolean }) | undefined {
  for (const node of nodes) {
    if (node.kind === 'page') {
      if (node.id === pageId) return node as MenuPageNode & { actsOnChosen?: boolean };
    } else {
      const found = pageNodeById(node.children, pageId);
      if (found) return found;
    }
  }
  return undefined;
}

function pageCreatesEntity(
  pageId: string,
  entity: string,
  journeys: Record<string, string[]>,
  journeyById: ReadonlyMap<string, P2JourneyView>,
): boolean {
  for (const [journeyId, pages] of Object.entries(journeys)) {
    if (!pages.includes(pageId)) continue;
    const journey = journeyById.get(journeyId);
    if (!journey) continue;
    if (journey.steps.some(step => step.kind === 'act' && step.effect === 'create' && step.entity === entity)) return true;
  }
  return false;
}

function actorReachableIds(draft: MenuV2): Map<string, Set<string>> {
  const byId = new Map<string, MenuNode>();
  const index = (nodes: readonly MenuNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      if (node.kind !== 'page') index(node.children);
    }
  };
  index(draft.tree);
  const out = new Map<string, Set<string>>();
  for (const [key, nodeIds] of Object.entries(draft.authorities)) {
    const match = ACTOR_KEY.exec(key);
    if (!match) continue;
    const ids = new Set<string>();
    for (const id of nodeIds) {
      const node = byId.get(id);
      if (node) collectNodeIds([node], ids);
    }
    out.set(match[1], ids);
  }
  return out;
}

function pageIdsOf(nodes: readonly MenuNode[]): Set<string> {
  const ids = new Set<string>();
  const walk = (list: readonly MenuNode[]) => {
    for (const node of list) {
      if (node.kind === 'page') ids.add(node.id);
      else walk(node.children);
    }
  };
  walk(nodes);
  return ids;
}

function collectNodeIds(nodes: readonly MenuNode[], into: Set<string>): void {
  for (const node of nodes) {
    into.add(node.id);
    if (node.kind !== 'page') collectNodeIds(node.children, into);
  }
}

function nextSelectionId(hubId: string, taken: ReadonlySet<string>): string {
  const base = hubSelectionBaseId(hubId);
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}

function hubSelectionBaseId(hubId: string): string {
  return `${hubId}_selecao`;
}

/** The id `ensureHubSelection` gives the page it inserts for that hub (`<hub>_selecao` or `<hub>_selecao_<n>`). */
export function isHubSelectionPageId(hubId: string, pageId: string): boolean {
  const base = hubSelectionBaseId(hubId);
  return pageId === base || pageId.startsWith(`${base}_`);
}

export interface P2HubSelectionPage {
  pageId: string;
  context: string;
}

/**
 * Selection pages already in a menu.json: each hub's `<hub>_selecao` page and that hub's context.
 * A page counts when some authority reaches it (the hub id reaches its children).
 */
export function hubSelectionPages(menu: {
  tree: readonly MenuNode[] | readonly MenuStampedNode[];
  authorities: Readonly<Record<string, readonly string[]>>;
}): P2HubSelectionPage[] {
  const byId = new Map<string, MenuNode | MenuStampedNode>();
  const index = (nodes: readonly MenuNode[] | readonly MenuStampedNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      if (node.kind !== 'page') index(node.children);
    }
  };
  index(menu.tree);
  const reachable = new Set<string>();
  const collect = (node: MenuNode | MenuStampedNode) => {
    reachable.add(node.id);
    if (node.kind !== 'page') {
      for (const child of node.children) collect(child);
    }
  };
  for (const ids of Object.values(menu.authorities)) {
    for (const id of ids) {
      const node = byId.get(id);
      if (node) collect(node);
    }
  }
  const out: P2HubSelectionPage[] = [];
  const walk = (nodes: readonly MenuNode[] | readonly MenuStampedNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'page') continue;
      if (node.kind === 'hub') {
        const pages = new Set<string>();
        const pageIds = (list: readonly MenuNode[] | readonly MenuStampedNode[]) => {
          for (const child of list) {
            if (child.kind === 'page') pages.add(child.id);
            else pageIds(child.children);
          }
        };
        pageIds(node.children);
        for (const pageId of pages) {
          if (!isHubSelectionPageId(node.id, pageId) || !reachable.has(pageId)) continue;
          out.push({ pageId, context: node.context });
        }
      }
      walk(node.children);
    }
  };
  walk(menu.tree);
  return out;
}

function stampAllNew(nodes: readonly MenuNode[], ready: null): MenuStampedNode[] {
  void ready;
  return nodes.map((node): MenuStampedNode => {
    if (node.kind === 'page') {
      const { icon, actsOnChosen, ...page } = node as MenuPageNode & { actsOnChosen?: boolean };
      void actsOnChosen;
      return icon ? { ...page, icon, action: 'new' } : { ...page, action: 'new' };
    }
    return { ...node, action: 'new', children: stampAllNew(node.children, ready) };
  });
}

/** Unknown Lucide names become `""`. Hubs, groups and every other field stay as they are. */
export function dropUnknownMenuIcons(draft: MenuV2): { draft: MenuV2; dropped: Array<{ pageId: string; icon: string }> } {
  const dropped: Array<{ pageId: string; icon: string }> = [];
  const walk = (nodes: readonly MenuNode[]): MenuNode[] => nodes.map(node => {
    if (node.kind === 'hub' || node.kind === 'group') return { ...node, children: walk(node.children) };
    const icon = node.icon ?? '';
    if (icon !== '' && !isLucideIcon(icon)) {
      dropped.push({ pageId: node.id, icon });
      return { ...node, icon: '' };
    }
    return node;
  });
  return { draft: { ...draft, tree: walk(draft.tree) }, dropped };
}

export function menuIconDropWarnings(dropped: readonly { pageId: string; icon: string }[]): string[] {
  return dropped.map(row => `icon dropped: ${row.pageId} ${row.icon}`);
}

/** Read a stamped menu tree, stripping `action` so the node shape matches the draft. */
export function parsePreviousMenuTree(value: unknown): MenuNode[] {
  const root = asRecord(value, '$');
  return list(root.tree, '$.tree').map((item, index) => (
    normalizeNode(stripAction(item), `$.tree[${index}]`)
  ));
}

/** Enum lists the menu schema and the input hash share. Order is first-seen, with blanks dropped. */
export interface P2MenuEnumValues {
  hubContext: readonly string[];
  actorRef: readonly string[];
  journeyId: readonly string[];
  processId: readonly string[];
  recordEntityId: readonly string[];
}

function uniqueEnumIds(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function p2MenuEnumValues(
  sources: P2L4Sources,
  grants: readonly P2GrantView[],
  processes: readonly Ns5WorkflowTasksProcess[],
): P2MenuEnumValues {
  return {
    hubContext: uniqueEnumIds(sources.entities.map(entity => entity.entityId)),
    actorRef: uniqueEnumIds(sources.actors.map(actor => actor.actorId)),
    journeyId: uniqueEnumIds(sources.journeys.map(journey => journey.journeyId)),
    processId: uniqueEnumIds(processes.map(process => process.processId)),
    recordEntityId: uniqueEnumIds(collectRecordsKept(sources, grants).map(row => row.entityRef)),
  };
}

/** Ids the code knows (entities, actors, journeys, processes, kept records) become enums of the menu schema (d2_67). */
export function withP2MenuEnums(schema: Record<string, unknown>, sources: P2L4Sources, grants: readonly P2GrantView[], processes: readonly Ns5WorkflowTasksProcess[]): Record<string, unknown> {
  const copy = structuredClone(schema) as { required: string[]; properties: Record<string, unknown>; $defs: Record<string, { properties: Record<string, Record<string, unknown>> }> };
  const values = p2MenuEnumValues(sources, grants, processes);
  const limit = (def: string, field: string, values: readonly string[]) => {
    const target = copy.$defs[def]?.properties?.[field];
    if (!target) throw new Error(`menu.schema.json has no $defs.${def}.properties.${field}.`);
    if (values.length) target.enum = [...values];
  };
  let hubDefs = 0;
  for (const [name, def] of Object.entries(copy.$defs)) {
    const kindEnum = def?.properties?.kind?.enum;
    if (Array.isArray(kindEnum) && kindEnum.length === 1 && kindEnum[0] === 'hub') {
      hubDefs += 1;
      limit(name, 'context', values.hubContext);
    }
  }
  if (hubDefs === 0) throw new Error('menu.schema.json has no $defs hub node.');
  limit('authority', 'actorRef', values.actorRef);
  limit('journeyPages', 'journeyId', values.journeyId);
  limit('processPages', 'processId', values.processId);
  limit('recordPages', 'entityId', values.recordEntityId);
  const page = copy.$defs.pageNode;
  if (!page?.properties) throw new Error('menu.schema.json has no $defs.pageNode.properties.');
  page.properties.actsOnChosen = { type: 'boolean', description: 'True when this page acts on one record of its hub that the person already chose.' };
  copy.properties.notes = IMPROVE_NOTES_SCHEMA_PROPERTY;
  copy.required = [...copy.required, 'notes'];
  return copy;
}

export function buildP2MenuTool(schema: Record<string, unknown>): mls.msg.LLMTool {
  return createP2ArtifactTool(
    'submitP2Menu',
    'Submit the module menu tree: hubs, pages with organisms, authorities by actor, and journey/process mapping.',
    schema,
  );
}

function normalizeNode(value: unknown, path: string, mode: 'model' | 'file' = 'file'): MenuNode {
  const source = asRecord(value, path);
  const kind = text(source.kind);
  if (kind === 'hub') return normalizeHub(source, path, mode);
  if (kind === 'page') return normalizePage(source, path, mode);
  if (kind === 'group') return normalizeGroup(source, path, mode);
  throw new Error(`${path}.kind must be hub, page or group.`);
}

function normalizeHub(source: Record<string, unknown>, path: string, mode: 'model' | 'file'): MenuHubNode {
  exactKeys(source, ['id', 'kind', 'label', 'context', 'text', 'children'], path);
  const children = list(source.children, `${path}.children`);
  return {
    id: nodeId(source.id, `${path}.id`),
    kind: 'hub',
    label: requiredText(source.label, `${path}.label`),
    context: entityIdRequired(source.context, `${path}.context`),
    text: requiredText(source.text, `${path}.text`),
    children: children.map((item, index) => normalizeNode(item, `${path}.children[${index}]`, mode)),
  };
}

function normalizePage(source: Record<string, unknown>, path: string, mode: 'model' | 'file'): MenuPageNode {
  const keys = ['id', 'kind', 'label', 'organisms'];
  if (mode === 'model' || Object.prototype.hasOwnProperty.call(source, 'icon')) keys.push('icon');
  const marked = Object.prototype.hasOwnProperty.call(source, 'actsOnChosen');
  if (marked) keys.push('actsOnChosen');
  exactKeys(source, keys, path);
  const page: MenuPageNode & { actsOnChosen?: boolean } = {
    id: nodeId(source.id, `${path}.id`),
    kind: 'page',
    label: requiredText(source.label, `${path}.label`),
    organisms: list(source.organisms, `${path}.organisms`).map((item, index) => (
      normalizeOrganism(item, `${path}.organisms[${index}]`)
    )),
  };
  if (marked) {
    if (typeof source.actsOnChosen !== 'boolean') throw new Error(`${path}.actsOnChosen must be a boolean.`);
    page.actsOnChosen = source.actsOnChosen;
  }
  if (mode === 'model' || Object.prototype.hasOwnProperty.call(source, 'icon')) {
    if (typeof source.icon !== 'string') throw new Error(`${path}.icon must be a string.`);
    page.icon = source.icon.trim();
  }
  return page;
}

function normalizeGroup(source: Record<string, unknown>, path: string, mode: 'model' | 'file'): MenuGroupNode {
  exactKeys(source, ['id', 'kind', 'label', 'text', 'children'], path);
  const children = list(source.children, `${path}.children`);
  return {
    id: nodeId(source.id, `${path}.id`),
    kind: 'group',
    label: requiredText(source.label, `${path}.label`),
    text: requiredText(source.text, `${path}.text`),
    children: children.map((item, index) => normalizeNode(item, `${path}.children[${index}]`, mode)),
  };
}

function normalizeOrganism(value: unknown, path: string): MenuOrganism {
  const source = asRecord(value, path);
  exactKeys(source, ['kind', 'text'], path);
  const kind = text(source.kind);
  if (!isMenuOrganismKind(kind)) {
    throw new Error(`${path}.kind must be one of ${MENU_ORGANISM_KINDS.join(', ')}.`);
  }
  return { kind, text: requiredText(source.text, `${path}.text`) };
}

function normalizeAuthorities(value: unknown, path: string): Record<string, string[]> {
  if (Array.isArray(value)) {
    const out: Record<string, string[]> = {};
    value.forEach((item, index) => {
      const row = asRecord(item, `${path}[${index}]`);
      exactKeys(row, ['actorRef', 'nodes'], `${path}[${index}]`);
      const actorRef = memberIdRequired(row.actorRef, `${path}[${index}].actorRef`);
      const key = actorAuthorityKey(actorRef);
      if (out[key]) throw new Error(`${path}[${index}]: duplicate actorRef ${actorRef}.`);
      out[key] = stringIdList(row.nodes, `${path}[${index}].nodes`, nodeId);
    });
    return out;
  }
  const source = asRecord(value, path);
  const out: Record<string, string[]> = {};
  for (const [key, nodes] of Object.entries(source)) {
    if (!ACTOR_KEY.test(key)) throw new Error(`${path}.${key}: authority key must be actor:<lowerCamel>.`);
    out[key] = stringIdList(nodes, `${path}[${JSON.stringify(key)}]`, nodeId);
  }
  return out;
}

function normalizeIdPagesMap(value: unknown, path: string, idKey: 'journeyId' | 'processId' | 'entityId'): Record<string, string[]> {
  const idOf = idKey === 'entityId' ? entityIdRequired : memberIdRequired;
  if (Array.isArray(value)) {
    const out: Record<string, string[]> = {};
    value.forEach((item, index) => {
      const row = asRecord(item, `${path}[${index}]`);
      exactKeys(row, [idKey, 'pages'], `${path}[${index}]`);
      const id = idOf(row[idKey], `${path}[${index}].${idKey}`);
      if (out[id]) throw new Error(`${path}[${index}]: duplicate ${idKey} ${id}.`);
      out[id] = stringIdList(row.pages, `${path}[${index}].pages`, nodeId);
    });
    return out;
  }
  const source = asRecord(value, path);
  const out: Record<string, string[]> = {};
  for (const [key, pages] of Object.entries(source)) {
    const id = idOf(key, `${path}.${key}`);
    out[id] = stringIdList(pages, `${path}.${id}`, nodeId);
  }
  return out;
}

function collectDerivedOfEntity(entity: unknown, isDdm: boolean): P2ActorMustSeeDerived[] {
  const root = record(entity);
  const entityRef = text(root.entityId);
  if (!entityRef) return [];
  const title = text(root.title) || entityRef;
  if (isDdm) return [{ entityRef, title }];
  const out: P2ActorMustSeeDerived[] = [];
  walkDerivedFields(record(record(root.record).fields), false, '', (fieldId, fieldTitle) => {
    out.push({ entityRef, fieldId, title: fieldTitle });
  });
  return out;
}

function walkDerivedFields(
  fields: Record<string, unknown>,
  platform: boolean,
  prefix: string,
  visit: (fieldId: string, title: string) => void,
): void {
  for (const [id, raw] of Object.entries(fields)) {
    const field = record(raw);
    const nextPlatform = platform || text(field.owner) === 'platform';
    const path = prefix ? `${prefix}.${id}` : id;
    const nested = field.fields;
    const container = isRecord(nested) && Object.keys(nested).length > 0;
    if (!nextPlatform && field.derived === true && id !== 'id' && id !== 'version' && !container) {
      visit(path, text(field.title) || path);
    }
    if (isRecord(nested)) walkDerivedFields(nested, nextPlatform, path, visit);
  }
}

function createP2ArtifactTool(
  toolName: string,
  description: string,
  artifactSchema: Record<string, unknown>,
): mls.msg.LLMTool {
  const result: Record<string, unknown> = { ...artifactSchema };
  const defs = result.$defs;
  delete result.$defs;
  delete result.$id;
  delete result.$schema;
  const parameters: Record<string, unknown> = {
    type: 'object',
    additionalProperties: false,
    required: ['type', 'result'],
    properties: {
      type: { type: 'string', const: 'flexible' },
      result,
    },
  };
  if (isRecord(defs)) parameters.$defs = defs;
  return { type: 'function', function: { name: toolName, description, parameters } } as mls.msg.LLMTool;
}

function stringIdList(
  value: unknown,
  path: string,
  normalize: (raw: unknown, at: string) => string,
): string[] {
  return list(value, path).map((item, index) => normalize(item, `${path}[${index}]`));
}

function uniqueIds(value: unknown, normalize: (raw: string) => string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const id = normalize(typeof item === 'string' ? item : text(record(item).id));
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function exactKeys(source: Record<string, unknown>, allowed: readonly string[], path: string): void {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(source)) {
    if (!allowedSet.has(key)) throw new Error(`${path}: unexpected field '${key}'.`);
  }
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) throw new Error(`${path}: missing field '${key}'.`);
  }
}

function normalizePlacements(value: unknown, path: string): MenuPlacement[] {
  return list(value, path).map((item, index) => {
    const row = asRecord(item, `${path}[${index}]`);
    exactKeys(row, ['journeyId', 'actorRef', 'placement', 'pageId', 'reason'], `${path}[${index}]`);
    const placement = text(row.placement);
    if (!MENU_PLACEMENTS.includes(placement as typeof MENU_PLACEMENTS[number])) {
      throw new Error(`${path}[${index}].placement must be ${MENU_PLACEMENTS.join(', ')}.`);
    }
    return {
      journeyId: memberIdRequired(row.journeyId, `${path}[${index}].journeyId`),
      actorRef: memberIdRequired(row.actorRef, `${path}[${index}].actorRef`),
      placement: placement as typeof MENU_PLACEMENTS[number],
      pageId: nodeId(row.pageId, `${path}[${index}].pageId`),
      reason: requiredText(row.reason, `${path}[${index}].reason`),
    };
  });
}

function stripAction(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripAction);
  if (!isRecord(value)) return value;
  const { action: _action, ...rest } = value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(rest)) out[key] = stripAction(item);
  return out;
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${path} must be an object.`);
  return value;
}

function list(value: unknown, path?: string): unknown[] {
  if (Array.isArray(value)) return value;
  if (path) throw new Error(`${path} must be an array.`);
  return [];
}

function nodeId(value: unknown, path: string): string {
  const id = text(value);
  if (!NODE_ID.test(id)) throw new Error(`${path} must be snake_case.`);
  return id;
}

function memberIdRequired(value: unknown, path: string): string {
  const id = text(value);
  if (!MEMBER_ID.test(id)) throw new Error(`${path} must be lowerCamel.`);
  return id;
}

function entityIdRequired(value: unknown, path: string): string {
  const id = text(value);
  if (!ENTITY_ID.test(id)) throw new Error(`${path} must be an l4 entity id.`);
  return id;
}

function requiredText(value: unknown, path: string): string {
  const trimmed = text(value);
  if (!trimmed) throw new Error(`${path} must be a non-empty string.`);
  return trimmed;
}

function memberId(value: string): string {
  const trimmed = value.trim();
  return MEMBER_ID.test(trimmed) ? trimmed : trimmed;
}

function entityId(value: string): string {
  return value.trim();
}

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
