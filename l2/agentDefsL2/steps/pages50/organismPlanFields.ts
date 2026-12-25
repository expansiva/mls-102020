/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.ts" enhancement="_blank"/>

import type { PlanAction, PlanPage } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2PlanAnswer } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { fieldAt, mdmShape, systemFilledPath, type D2SliceShapePart } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

/** What a list or a detail shows, what a search asks, and what a record asks. */
export const ORGANISM_PLAN_FIELDS_HOW = 'shows is what the list or the detail shows; finds is what the person gives to look; asks is what the person gives to record.';

/** Said only by a block that carries `refuses`. */
export const ORGANISM_PLAN_REFUSES_HOW = 'refuses is what the server refuses, and what it says to the person.';

export interface OrganismPlanField {
  path: string;
  title?: string;
  type?: string;
  required?: boolean;
  values?: string[];
  maxLength?: number;
  collection?: boolean;
  parts?: OrganismPlanField[];
}

export interface OrganismPlanShow {
  entity: string;
  maintenance?: 'CRUD';
  fields: OrganismPlanField[];
}

export interface OrganismPlanText { what: string }

export interface OrganismPlanExtras {
  shows?: OrganismPlanShow[];
  finds?: Array<OrganismPlanField | OrganismPlanText>;
  asks?: Array<OrganismPlanField | OrganismPlanText>;
  how?: string;
  refuses?: D2PlanAnswer['refuses'];
}

function entityId(path: string): string {
  return path.split('.')[0] ?? '';
}

function fromPlatform(parent: string, part: D2SliceShapePart): OrganismPlanField {
  const path = `${parent}.${part.name}`;
  return {
    path,
    ...(part.type ? { type: part.type } : {}),
    ...(part.required ? { required: true } : {}),
    ...(part.values?.length ? { values: part.values } : {}),
    ...(part.collection ? { collection: true } : {}),
    ...(part.shape?.length ? { parts: part.shape.map(child => fromPlatform(path, child)) } : {}),
  };
}

function described(path: string, entities: Record<string, Ns5OntologyAnyEntity>, required?: boolean): OrganismPlanField {
  const field = fieldAt(entities[entityId(path)], path);
  if (!field) {
    console.info(`pages50: ontology has no field ${path}`);
    return { path };
  }
  const values = field.values?.map(item => (typeof item === 'string' ? item : (item as { title?: string; value: string }).title ?? item.value));
  const maxLength = (field as { maxLength?: unknown }).maxLength;
  const closed = systemFilledPath(entities, path);
  const platform = !closed && field.type === 'object' && field.of ? mdmShape(field.of) : [];
  const parts = platform.length
    ? platform.map(part => fromPlatform(path, part))
    : !closed && field.fields
      ? Object.entries(field.fields).map(([name, child]) => described(`${path}.${name}`, entities, child.required === true ? true : undefined))
      : undefined;
  return {
    path,
    ...(field.title ? { title: field.title } : {}),
    ...(field.type ? { type: field.type } : {}),
    ...(required === undefined ? {} : { required }),
    ...(values?.length ? { values } : {}),
    ...(typeof maxLength === 'number' && maxLength > 0 ? { maxLength } : {}),
    ...(field.collection ? { collection: true } : {}),
    ...(parts?.length ? { parts } : {}),
  };
}

function actionsOf(plan: PlanPage, ids: readonly string[]): PlanAction[] {
  const byId = new Map(plan.does.map(action => [action.actionId, action]));
  return ids.flatMap(id => {
    const action = byId.get(id);
    return action ? [action] : [];
  });
}

function rows(actions: readonly PlanAction[], kind: PlanAction['kind'], entities: Record<string, Ns5OntologyAnyEntity>): Array<OrganismPlanField | OrganismPlanText> {
  const seen = new Set<string>();
  const out: Array<OrganismPlanField | OrganismPlanText> = [];
  for (const action of actions) {
    if (action.kind !== kind) continue;
    for (const inform of action.informs) {
      if (!inform.field) {
        out.push({ what: inform.what ?? '' });
        continue;
      }
      if (seen.has(inform.field)) continue;
      seen.add(inform.field);
      out.push(described(inform.field, entities, inform.required));
    }
  }
  return out;
}

/** What the server refuses for the acts of one block, each pair once. */
function refusalsOf(answers: readonly D2PlanAnswer[], actionIds: readonly string[]): D2PlanAnswer['refuses'] {
  const rows = actionIds.flatMap(id => answers.filter(answer => answer.actionId === id).flatMap(answer => answer.refuses));
  return [...new Map(rows.map(({ when, says }) => [JSON.stringify({ when, says }), { when, says }])).values()];
}

/** Fields of one menu block. Absent keys stay absent, so a block with nothing to add matches the block of today. */
export function organismPlanExtras(plan: PlanPage, actionIds: readonly string[], entities: Record<string, Ns5OntologyAnyEntity>, answers: readonly D2PlanAnswer[] = []): OrganismPlanExtras {
  const actions = actionsOf(plan, actionIds);
  const seen = new Set(actions.filter(action => action.kind === 'see').flatMap(action => action.from.map(entityId)));
  const shows = plan.shows.filter(row => seen.has(row.entity)).map(row => ({
    entity: row.entity,
    ...(row.maintenance ? { maintenance: row.maintenance } : {}),
    fields: row.fields.map(path => described(path, entities)),
  }));
  const finds = rows(actions, 'see', entities);
  const asks = rows(actions, 'do', entities);
  const extras: OrganismPlanExtras = {
    ...(shows.length ? { shows } : {}),
    ...(finds.length ? { finds } : {}),
    ...(asks.length ? { asks } : {}),
  };
  const shown: OrganismPlanExtras = Object.keys(extras).length ? { ...extras, how: ORGANISM_PLAN_FIELDS_HOW } : {};
  const refuses = refusalsOf(answers, actionIds);
  if (!refuses.length) return shown;
  return { ...shown, refuses, how: shown.how ? `${shown.how} ${ORGANISM_PLAN_REFUSES_HOW}` : ORGANISM_PLAN_REFUSES_HOW };
}
