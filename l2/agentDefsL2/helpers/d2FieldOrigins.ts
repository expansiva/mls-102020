/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.ts" enhancement="_blank"/>

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import type { D2Page11Definition, D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { filledOutsideForm, type FilledBy } from '/_102020_/l2/helpers/defsInput/filledBy.js';
import { parseD2WriteKey } from '/_102020_/l2/helpers/defsInput/writeKey.js';
import { createRegistersPerson } from '/_102020_/l2/helpers/createRegistersPerson.js';

/**
 * d2_286 s1a: the create of a form completes the form. Pure functions, no model call, no name of any field, module,
 * page, entity or molecule group: everything is read from the L4 (fields, relationships, grants, lifecycleStates), from
 * the page11 draft and from the molecule catalog the caller passes in.
 *
 * - `findUncoveredCreateFields`: required input of an `Entity.create` that no form edits and that nothing else supplies.
 * - `completeFormField`: the answer `form` puts the field in the edits, the reads and the molecules of the form.
 * - `addGroupAssessment`: the chosen molecule group becomes relevant for the form organism, in the receipt.
 */

type Devices<T> = Record<D2Page11Device, T>;
const DEVICES: readonly D2Page11Device[] = ['desktop', 'mobile'];

interface Field {
  type?: string; required?: boolean; owner?: string; derived?: boolean; filledBy?: FilledBy; unique?: boolean;
  to?: string[]; description?: string; collection?: boolean;
  values?: Array<string | { value?: string }>;
  fields?: Record<string, Field>; groups?: Record<string, Field>; items?: { fields?: Record<string, Field> };
}
interface EntityView {
  record?: { fields?: Record<string, Field> };
  lifecycleStates?: Array<{ state?: string }>;
  capabilities?: Record<string, unknown>;
}
interface GrantView { grantId?: string; actorRef?: string; entityRefs?: string[]; dataScope?: { mode?: string; anchorEntity?: string } }

export interface D2FieldOriginGrant { grantId: string; actorRef: string; entityRefs: string[]; dataScope?: { mode: string; anchorEntity?: string } }
export interface D2UncoveredCreateField {
  pageId: string;
  organismId: string;
  intentId: string;
  /** The write key of the submit (`Entity.create`). */
  write: string;
  entityId: string;
  /** `Entity.path`, as the needs write it. */
  path: string;
  fieldType: string;
  /** The entities a relation field points to (L4 `to`); empty when the field is not a relation. */
  relationTargets: string[];
  /** The first of `relationTargets`. */
  relationTarget?: string;
  description?: string;
  actors: string[];
  /** The grants of the page actors over the entity. */
  grants: D2FieldOriginGrant[];
}
export interface D2FindUncoveredInput {
  pageId: string;
  definitions: Devices<D2Page11Definition>;
  needs: Devices<D2Page11Needs>;
  entities: Record<string, Ns5OntologyAnyEntity>;
  /** `access.grants` of the L4. */
  grants: readonly unknown[];
  /** The menu ancestors of the page (`D2SelectedPage.ancestors`); a hub's `context` is the selection the page works on. */
  ancestors: ReadonlyArray<{ kind: string; context: string }>;
  actors: readonly string[];
  /** `Entity.path` already answered with a valid receipt (the caller checks the hash of the question, s1b). */
  answered?: readonly string[];
  /**
   * Module journeys and needs pages. When set, a required fk of a create that registers that person is not a question:
   * the command asks for the person's identification instead (d2_317).
   */
  registration?: {
    journeys?: readonly unknown[];
    pages?: readonly { pageId?: string; writes?: readonly { entity?: string; operation?: string }[] }[];
  };
}

export type D2FieldOrigin = 'form' | 'context' | 'session' | 'system';
export interface D2FieldOriginAnswer { origin: D2FieldOrigin; reason?: string; groupId?: string; tag?: string }

export interface D2GroupAssessment { organismId: string; groups: Array<{ groupId: string; relevant: boolean; reason?: string }> }

const valueOf = (item: string | { value?: string }): string | undefined => typeof item === 'string' ? item : item.value;

/** The required, person-typed leaves of an entity: the walk of `d2CreateRequiredInput`, keeping the required foreign keys. */
function requiredLeaves(entity: Ns5OntologyAnyEntity | undefined, entityId: string): Array<{ path: string; field: Field }> {
  const view = entity as EntityView | undefined;
  if (!view?.record?.fields) return [];
  const states = new Set((view.lifecycleStates ?? []).map(item => item.state).filter(Boolean));
  const sequence = Boolean(view.capabilities?.['sequence.next']);
  const out: Array<{ path: string; field: Field }> = [];
  const walk = (fields: Record<string, Field>, prefix: string): void => {
    for (const [key, field] of Object.entries(fields)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (path === 'id' || path === 'version') continue;
      const sub = field.fields ?? field.groups ?? field.items?.fields;
      if (sub) {
        // The children of a collection do not count; those of a group count only when the group is required. An optional
        // group (owned by the platform or not) covers its children: its ancestor is not required.
        if (field.collection || field.type === 'array') continue;
        if (field.required) walk(sub, path);
        continue;
      }
      if (!field.required || field.derived || filledOutsideForm(field.filledBy)) continue;
      if (field.type === 'enum' && states.size && [...states].every(state => (field.values ?? []).some(item => valueOf(item) === state))) continue;
      if (sequence && field.unique && field.type === 'integer') continue;
      out.push({ path: `${entityId}.${path}`, field });
    }
  };
  walk(view.record.fields, '');
  return out;
}

/**
 * The records the page hands to the form by selection: the entity of every `T.id` read by an organism that, through its
 * `selects` (directly or through other organisms), selects the form. `selects` is one organism id, so the chain is a
 * walk; a cycle ends the walk without reaching the form.
 */
function selectedIntoForm(needs: Devices<D2Page11Needs>, formId: string): Set<string> {
  const out = new Set<string>();
  for (const device of DEVICES) {
    const organisms = needs[device].organisms;
    for (const [id, organism] of Object.entries(organisms)) {
      if (id === formId) continue;
      const seen = new Set<string>([id]);
      let next = organism.selects;
      let reached = false;
      while (next && !seen.has(next)) {
        if (next === formId) { reached = true; break; }
        seen.add(next);
        next = organisms[next]?.selects ?? '';
      }
      if (!reached) continue;
      for (const read of organism.reads) if (read.endsWith('.id') && read.indexOf('.') === read.length - 3) out.add(read.slice(0, -3));
    }
  }
  return out;
}

/**
 * Required fields of the entity of each `E.create` submit of a form organism that the form does not edit and that no
 * other source covers: the selection (a relation to the `context` of a hub ancestor), the session (a relation to the
 * `anchorEntity` of a grant of a page actor), the record the page selects into the form (an organism that reads `T.id`
 * and selects the form, directly or in a chain), the lifecycle state. Empty when there is none.
 */
export function findUncoveredCreateFields(input: D2FindUncoveredInput): D2UncoveredCreateField[] {
  const hubContexts = new Set(input.ancestors.filter(item => item.kind === 'hub' && item.context).map(item => item.context));
  const actors = new Set(input.actors);
  const pageGrants: GrantView[] = input.grants.map(raw => raw as GrantView).filter(grant => typeof grant.actorRef === 'string' && actors.has(grant.actorRef));
  const anchors = new Set(pageGrants.map(grant => grant.dataScope?.anchorEntity).filter((item): item is string => !!item));
  const answered = new Set(input.answered ?? []);

  // One row per form submit; the edits of the organism count in either device.
  const submits = new Map<string, { organismId: string; intentId: string; write: string; edits: string[] }>();
  for (const device of DEVICES) {
    for (const [organismId, organism] of Object.entries(input.definitions[device].organisms)) {
      if (organism.kind !== 'form') continue;
      const needs = input.needs[device].organisms[organismId];
      if (!needs) continue;
      for (const intent of organism.intents) {
        if (intent.kind !== 'submit') continue;
        const submit = needs.submits.find(item => item.intentId === intent.id);
        if (!submit) continue;
        let parsed: { entity: string; operation: string };
        try { parsed = parseD2WriteKey(submit.write); } catch { continue; }
        if (parsed.operation !== 'create') continue;
        const key = `${organismId}\u0000${intent.id}`;
        const row = submits.get(key) ?? { organismId, intentId: intent.id, write: `${parsed.entity}.create`, edits: [] };
        row.edits.push(...needs.edits);
        submits.set(key, row);
      }
    }
  }

  const out: D2UncoveredCreateField[] = [];
  for (const row of submits.values()) {
    const entityId = row.write.slice(0, row.write.indexOf('.'));
    const entity = input.entities[entityId];
    const selected = selectedIntoForm(input.needs, row.organismId);
    for (const { path, field } of requiredLeaves(entity, entityId)) {
      if (row.edits.some(edit => edit === path || edit.startsWith(`${path}.`))) continue;
      if (answered.has(path)) continue;
      const relationTargets = field.type === 'record' ? (field.to ?? []).filter(item => typeof item === 'string') : [];
      if (relationTargets.some(target => hubContexts.has(target) || anchors.has(target) || selected.has(target))) continue;
      if (input.registration && relationTargets.some(target => createRegistersPerson({
        written: entity, role: input.entities[target], roleId: target,
        journeys: input.registration?.journeys, pages: input.registration?.pages, pageId: input.pageId,
        routeReceivesFk: true,
      }))) continue;
      out.push({
        pageId: input.pageId, organismId: row.organismId, intentId: row.intentId, write: row.write, entityId, path,
        fieldType: field.type ?? '', relationTargets, ...(relationTargets.length ? { relationTarget: relationTargets[0] } : {}),
        ...(field.description ? { description: field.description } : {}),
        actors: [...input.actors],
        grants: pageGrants.filter(grant => (grant.entityRefs ?? []).includes(entityId)).map(grant => ({
          grantId: grant.grantId ?? '', actorRef: grant.actorRef ?? '', entityRefs: [...(grant.entityRefs ?? [])],
          ...(grant.dataScope?.mode ? { dataScope: { mode: grant.dataScope.mode, ...(grant.dataScope.anchorEntity ? { anchorEntity: grant.dataScope.anchorEntity } : {}) } } : {}),
        })),
      });
    }
  }
  return out;
}

/** What `completeFormField` reads about the page and the L4: the entities the page needs read (`context.page.reads`) and the L4 entities. */
export interface D2FieldOriginPage { readEntities: readonly string[]; entities: Record<string, Ns5OntologyAnyEntity> }

/** The entity of each row of `D2SelectedPage.reads` (the `needs.json` of the L4). */
export function d2PageReadEntities(reads: readonly unknown[]): string[] {
  return reads.map(row => (row as { entity?: unknown } | null)?.entity).filter((item): item is string => typeof item === 'string' && item.length > 0);
}

/** The read of the display field of the entity as the needs write it (`Entity.path`); null when the L4 entity has none. */
function displayRead(entityId: string, entity: Ns5OntologyAnyEntity | undefined): string | null {
  const displayField = (entity as { displayField?: unknown } | undefined)?.displayField;
  if (typeof displayField !== 'string' || !displayField.trim()) return null;
  const path = displayField.trim();
  return path.startsWith(`${entityId}.`) ? path : `${entityId}.${path}`;
}

/**
 * The answer `form` puts the field in the edits and the reads of the form organism, in both devices, with a molecule role
 * whose tag is a tag of the chosen group (`groups` is the catalog the caller read). Any other answer returns the form
 * untouched (same objects). A relation puts in the reads of the form the id and the `displayField` of its target T, as
 * the L4 gives it; the role of the molecule is the field (`Entity.path`), not its description (d2_291). It needs T in the needs of the page (`page.readEntities`), whose authority it uses. When the page does
 * not need T the page stops: no read is invented.
 */
export function completeFormField(definitions: Devices<D2Page11Definition>, needs: Devices<D2Page11Needs>, field: D2UncoveredCreateField, answer: D2FieldOriginAnswer,
  groups: ReadonlyArray<{ groupId: string; tags: readonly string[] }>, page: D2FieldOriginPage): { definitions: Devices<D2Page11Definition>; needs: Devices<D2Page11Needs> } {
  if (answer.origin !== 'form') return { definitions, needs };
  if (!answer.groupId || !answer.tag) throw new Error(`D2_FIELD_ORIGIN_ANSWER: ${field.pageId}/${field.path} answered form without a molecule group and tag`);
  const group = groups.find(item => item.groupId === answer.groupId);
  if (!group || !group.tags.includes(answer.tag)) throw new Error(`D2_FIELD_ORIGIN_TAG: ${field.pageId}/${field.path} ${answer.groupId}/${answer.tag} is not a tag of the chosen group`);
  const extraReads: string[] = [];
  if (field.relationTargets.length) {
    const target = field.relationTargets.find(item => page.readEntities.includes(item));
    if (!target) throw new Error(`D2_FIELD_ORIGIN_TARGET_NOT_READ: ${field.pageId}/${field.path} points to ${field.relationTargets.join(', ')}, which the page does not read`);
    const display = displayRead(target, page.entities[target]);
    extraReads.push(`${target}.id`, ...(display ? [display] : []));
  }
  const nextDefinitions = { ...definitions };
  const nextNeeds = { ...needs };
  let touched = false;
  for (const device of DEVICES) {
    const organism = needs[device].organisms[field.organismId];
    if (!organism || definitions[device].organisms[field.organismId]?.kind !== 'form') continue;
    touched = true;
    nextNeeds[device] = { organisms: { ...needs[device].organisms, [field.organismId]: { ...organism,
      reads: [...organism.reads, ...[field.path, ...extraReads].filter((path, index, all) => !organism.reads.includes(path) && all.indexOf(path) === index)],
      edits: organism.edits.includes(field.path) ? organism.edits : [...organism.edits, field.path] } } };
    const roles = definitions[device].molecules[field.organismId] ?? [];
    nextDefinitions[device] = { ...definitions[device], molecules: { ...definitions[device].molecules, [field.organismId]: [...roles, { role: field.path, preferred: answer.tag }] } };
  }
  if (!touched) throw new Error(`D2_FIELD_ORIGIN_ORGANISM: ${field.pageId}/${field.path} organism ${field.organismId} is not a form of the page`);
  return { definitions: nextDefinitions, needs: nextNeeds };
}

/**
 * Makes the group relevant for the organism, once. `organismId` is the id of the assessments (`organism<N>`, the position
 * of the organism in the menu), not the name the page11 gives the organism.
 */
export function addGroupAssessment(assessments: readonly D2GroupAssessment[] | undefined, organismId: string, groupId: string): D2GroupAssessment[] {
  if (!/^organism[1-9][0-9]*$/u.test(organismId)) throw new Error(`D2_FIELD_ORIGIN_ASSESSMENT_ORGANISM: ${organismId}`);
  const rows = (assessments ?? []).map(item => ({ ...item, groups: item.groups.map(group => ({ ...group })) }));
  const row = rows.find(item => item.organismId === organismId);
  if (!row) return [...rows, { organismId, groups: [{ groupId, relevant: true }] }];
  const group = row.groups.find(item => item.groupId === groupId);
  if (!group) row.groups.push({ groupId, relevant: true });
  else group.relevant = true;
  return rows;
}
