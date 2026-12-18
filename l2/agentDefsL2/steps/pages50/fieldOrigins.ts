/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.ts" enhancement="_blank"/>

import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2FieldOrigin, D2FieldOriginAnswer, D2UncoveredCreateField } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';
import type { D2MoleculeGroup } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';

/**
 * d2_286 s1b: the question of the `origins` stage of the pages50 worker. One closed question per required field of an
 * `E.create` that the form does not edit (helpers/d2FieldOrigins.ts finds them): where does the value come from?
 * Nothing here names a field, module, page, entity or molecule group: the groups and tags are the catalog the caller read.
 */

export const D2_FIELD_ORIGINS_TOOL = 'submitD2FieldOrigins';
export const D2_FIELD_ORIGIN_VALUES: readonly D2FieldOrigin[] = ['form', 'context', 'session', 'system'];

export const D2_FIELD_ORIGINS_SYSTEM_PROMPT = `<!-- modelType: reasoning -->
<!-- reasoningEffort: low -->
<!-- x-tool-strict: true -->

A create command needs required fields that its form does not edit. For each question decide where the value comes from. Call submitD2FieldOrigins once with exactly one answer per question.
Origins: form (the person types or chooses it in this form), context (it is the record the page works on, chosen before the page opens, only for a field that points to a record (relationTargets not empty)), session (it is the signed-in actor or what the actor is anchored to), system (the system fills it: generated, computed, defaulted or stamped).
Decide from the L4 description, the type, the actors and their grants, not from the field name alone. When the origin is form, choose the molecule group whose purpose serves this kind of input, and one tag of that group. For any other origin, groupId and tag are empty strings. reason is one short sentence.`;

/** The part of a receipt that records one answer; `groupId` and `tag` only for `form` (a regeneration applies them again). */
export interface D2FieldOriginRecord { pageField: string; origin: D2FieldOrigin; reason: string; inputHash: string; groupId?: string; tag?: string }

export interface D2FieldOriginGroup { groupId: string; tags: readonly string[] }
export type D2FieldOriginAnswers = Record<string, D2FieldOriginAnswer & { reason: string }>;

function questionOf(field: D2UncoveredCreateField): Record<string, unknown> {
  return { field: field.path, page: field.pageId, command: field.write, entity: field.entityId, type: field.fieldType,
    relationTargets: field.relationTargets, description: field.description ?? '', actors: field.actors, grants: field.grants };
}

/**
 * The hash of what the question says about the field, never the answer. The organism and the intent are the names the
 * page decision gave, so they stay out: a regeneration that renames them asks nothing again.
 */
export async function d2FieldOriginInputHash(field: D2UncoveredCreateField): Promise<string> {
  return sha256Text(JSON.stringify(questionOf(field)));
}

/** The first row of each `Entity.path`: one question per field, whatever number of forms create the entity. */
export function d2FieldOriginQuestions(fields: readonly D2UncoveredCreateField[]): D2UncoveredCreateField[] {
  const seen = new Set<string>();
  return fields.filter(field => !seen.has(field.path) && !!seen.add(field.path));
}

/**
 * Splits the fields into those the receipt of the page already answered for this very input (kept, not asked again) and
 * those still to ask. An answer `form` whose group or tag left the catalog is asked again. An answer `context` on a field
 * that points to no record is asked again (d2_301: context is only the record the page works on).
 */
export async function partitionD2FieldOrigins(fields: readonly D2UncoveredCreateField[], previous: readonly D2FieldOriginRecord[] | undefined, groups: readonly D2FieldOriginGroup[]): Promise<{ asked: D2UncoveredCreateField[]; known: D2FieldOriginAnswers }> {
  const known: D2FieldOriginAnswers = {};
  const asked: D2UncoveredCreateField[] = [];
  for (const field of d2FieldOriginQuestions(fields)) {
    const record = (previous ?? []).find(item => item.pageField === field.path);
    const valid = record && D2_FIELD_ORIGIN_VALUES.includes(record.origin) && record.inputHash === await d2FieldOriginInputHash(field)
      && (record.origin !== 'context' || field.relationTargets.length > 0)
      && (record.origin !== 'form' || (!!record.groupId && !!record.tag && !!groups.find(group => group.groupId === record.groupId)?.tags.includes(record.tag)));
    if (valid) known[field.path] = { origin: record.origin, reason: record.reason, ...(record.origin === 'form' ? { groupId: record.groupId, tag: record.tag } : {}) };
    else asked.push(field);
  }
  return { asked, known };
}

/** Tool schema of the question: every choice is an enum of a list the code knows. `''` stands for "no group" and "no tag". */
export function d2FieldOriginsSchema(fields: readonly D2UncoveredCreateField[], groups: readonly D2FieldOriginGroup[]): Record<string, unknown> {
  return { type: 'object', additionalProperties: false, required: ['answers'], properties: { answers: { description: 'One row per question, each field once.', type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['field', 'origin', 'reason', 'groupId', 'tag'],
    properties: {
      field: { description: 'Path of the required create field the question names.', type: 'string', enum: d2FieldOriginQuestions(fields).map(field => field.path) },
      origin: { description: 'Where the value comes from: form, context, session or system.', type: 'string', enum: [...D2_FIELD_ORIGIN_VALUES] },
      reason: { description: 'One short sentence that states why this origin fits.', type: 'string' },
      groupId: { description: 'Catalog group for a form origin, or empty for any other origin.', type: 'string', enum: ['', ...groups.map(group => group.groupId)] },
      tag: { description: 'Tag of the chosen group for a form origin, or empty otherwise.', type: 'string', enum: ['', ...new Set(groups.flatMap(group => group.tags))] },
    },
  } } } };
}

export function d2FieldOriginsPrompt(fields: readonly D2UncoveredCreateField[], groups: ReadonlyArray<Pick<D2MoleculeGroup, 'groupId' | 'purpose' | 'tags' | 'scenarios'>>, repair?: { diagnostic: string; previous: unknown }): string {
  return JSON.stringify({
    questions: d2FieldOriginQuestions(fields).map(questionOf),
    groups: groups.map(group => ({ groupId: group.groupId, purpose: group.purpose, tags: group.tags, scenarios: group.scenarios })),
    repair: repair ?? null,
  });
}

/** The answer of the model, closed: every question once, an origin from the list, a tag of the chosen group for `form`. */
export function parseD2FieldOrigins(value: unknown, fields: readonly D2UncoveredCreateField[], groups: readonly D2FieldOriginGroup[]): D2FieldOriginAnswers {
  const root = value && typeof value === 'object' && !Array.isArray(value) ? value as { answers?: unknown } : null;
  if (!root || !Array.isArray(root.answers)) throw new Error('D2_FIELD_ORIGIN_RESPONSE: answers is not a list');
  const questions = d2FieldOriginQuestions(fields);
  const asked = new Set(questions.map(field => field.path));
  const out: D2FieldOriginAnswers = {};
  for (const raw of root.answers) {
    const row = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
    const path = typeof row?.field === 'string' ? row.field : '';
    if (!row || !asked.has(path)) throw new Error(`D2_FIELD_ORIGIN_RESPONSE: ${path || 'an answer'} is not one of the questions`);
    if (out[path]) throw new Error(`D2_FIELD_ORIGIN_RESPONSE: ${path} answered twice`);
    const origin = D2_FIELD_ORIGIN_VALUES.find(item => item === row.origin);
    if (!origin) throw new Error(`D2_FIELD_ORIGIN_RESPONSE: ${path} origin must be one of ${D2_FIELD_ORIGIN_VALUES.join(', ')}`);
    const reason = typeof row.reason === 'string' ? row.reason.trim() : '';
    if (!reason) throw new Error(`D2_FIELD_ORIGIN_RESPONSE: ${path} has no reason`);
    if (origin === 'context' && !(questions.find(field => field.path === path)?.relationTargets.length)) {
      throw new Error(`D2_FIELD_ORIGIN_CONTEXT_NOT_RELATION: ${path}: context is the record the page works on, so it only fits a field that points to a record. A value the person types for this new record is form; a value the system fills is system.`);
    }
    if (origin !== 'form') { out[path] = { origin, reason }; continue; }
    const groupId = typeof row.groupId === 'string' ? row.groupId : '';
    const tag = typeof row.tag === 'string' ? row.tag : '';
    const group = groups.find(item => item.groupId === groupId);
    if (!group) throw new Error(`D2_FIELD_ORIGIN_GROUP: ${path} answered form with group "${groupId}", which is not a catalog group`);
    if (!group.tags.includes(tag)) throw new Error(`D2_FIELD_ORIGIN_TAG: ${path} tag "${tag}" is not a tag of group ${groupId}`);
    out[path] = { origin, reason, groupId, tag };
  }
  for (const path of asked) if (!out[path]) throw new Error(`D2_FIELD_ORIGIN_RESPONSE: ${path} has no answer`);
  return out;
}
