/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/l4AddedFields.ts" enhancement="_blank"/>

import { readSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { systemFilledPath } from '/_102020_/l2/agentDefsL2/helpers/d2SystemFilled.js';
import type { D2ApprovedPage11, D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { pageActorsSeePath, type PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';

/** One `kind: field`, `op: added` row of `l4/<module>/pool/l2/web/l4diff.json`. */
export interface L4AddedField { entity: string; fieldId: string; title: string; derived: boolean }

export function l4DiffInfo(project: number, module: string): Ns5FileInfo {
  return { project, level: 4, folder: `${module}/pool/l2/web`, shortName: 'l4diff', extension: '.json' };
}

export function l4DiffPath(module: string): string {
  return `l4/${module}/pool/l2/web/l4diff.json`;
}

/** Added fields. An empty `items` array adds nothing. Invalid JSON names the file. */
export function parseL4AddedFields(raw: string, module: string): L4AddedField[] {
  const path = l4DiffPath(module);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error(`${path} is not readable`); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(`${path} is not readable`);
  const items = (parsed as { items?: unknown }).items;
  if (!Array.isArray(items)) throw new Error(`${path} is not readable`);
  const out: L4AddedField[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`${path} is not readable`);
    const row = item as { kind?: unknown; op?: unknown; entity?: unknown; after?: unknown };
    if (typeof row.kind !== 'string' || typeof row.op !== 'string') throw new Error(`${path} is not readable`);
    if (row.kind !== 'field' || row.op !== 'added') continue;
    const after = row.after && typeof row.after === 'object' && !Array.isArray(row.after) ? row.after as { fieldId?: unknown; title?: unknown; derived?: unknown } : null;
    if (typeof row.entity !== 'string' || !row.entity.trim() || !after || typeof after.fieldId !== 'string' || !after.fieldId.trim() || typeof after.title !== 'string') {
      throw new Error(`${path} is not readable`);
    }
    out.push({ entity: row.entity.trim(), fieldId: after.fieldId.trim(), title: after.title, derived: after.derived === true });
  }
  return out;
}

/** Missing file: nothing. Present and unreadable: an error that names the file. */
export async function readL4AddedFields(project: number, module: string): Promise<L4AddedField[]> {
  let raw: string;
  try {
    raw = await readSourceText(l4DiffInfo(project, module));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('file not found')) return [];
    throw error;
  }
  return parseL4AddedFields(raw, module);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }

function grantsOf(access: unknown, actors: readonly string[]): PathGrant[] {
  const out: PathGrant[] = [];
  for (const raw of (record(access).grants as unknown[] | undefined) ?? []) {
    const row = record(raw);
    const actorRef = text(row.actorRef);
    if (!actors.includes(actorRef)) continue;
    const disclosure = record(row.disclosure);
    const mode = text(disclosure.mode);
    if (!mode) continue;
    out.push({
      actorRef,
      entityRefs: Array.isArray(row.entityRefs) ? row.entityRefs.map(text).filter(Boolean) : [],
      disclosure: {
        mode,
        ...(Array.isArray(disclosure.allowedFields) ? { allowedFields: disclosure.allowedFields.map(text) } : {}),
        ...(Array.isArray(disclosure.deniedFields) ? { deniedFields: disclosure.deniedFields.map(text) } : {}),
      },
    });
  }
  return out;
}

function ofEntity(path: string, entity: string): boolean {
  return path === entity || path.startsWith(`${entity}.`);
}

function leafDerived(entities: Readonly<Record<string, unknown>>, path: string): boolean {
  const dot = path.indexOf('.');
  if (dot <= 0) return false;
  const root = entities[path.slice(0, dot)] as { record?: { fields?: Record<string, unknown> }; fields?: Record<string, unknown> } | undefined;
  let fields = root?.record?.fields ?? root?.fields;
  for (const key of path.slice(dot + 1).split('.')) {
    const field = fields?.[key] as { derived?: boolean; fields?: Record<string, unknown> } | undefined;
    if (!field) return false;
    if (field.derived === true) return true;
    fields = field.fields;
  }
  return false;
}

/**
 * Lines for fields an approved organism already edits or shows. The line names the field and the record
 * from `l4diff.json` and whether it joins `edits` or `reads`. A derived or system-filled field joins `reads` only.
 */
export function l4AddedFieldLines(context: D2PagesContext, approved: D2ApprovedPage11): string[] {
  const items = context.l4AddedFields ?? [];
  if (!items.length) return [];
  const actors = context.page.actors.map(text).filter(Boolean);
  const grants = grantsOf(context.artifacts.access, actors);
  const entities = context.artifacts.entities as Readonly<Record<string, unknown>>;
  const lines: string[] = [];
  for (const item of items) {
    const path = `${item.entity}.${item.fieldId}`;
    const edits = new Set<string>();
    const reads = new Set<string>();
    let formEdits = false;
    let shown = false;
    let touched = false;
    for (const device of ['desktop', 'mobile'] as const) {
      const definition = approved.definitions[device];
      const needs = approved.needs[device];
      for (const [id, unit] of Object.entries(needs.organisms)) {
        const editsEntity = unit.edits.some(entry => ofEntity(entry, item.entity));
        const showsEntity = unit.reads.some(entry => ofEntity(entry, item.entity));
        if (editsEntity || showsEntity) touched = true;
        if (definition.organisms[id]?.kind === 'form' && editsEntity) {
          formEdits = true;
          for (const entry of unit.edits) edits.add(entry);
        }
        if (showsEntity) {
          shown = true;
          for (const entry of unit.reads) reads.add(entry);
        }
      }
    }
    if (!touched) continue;
    if (!actors.some(actor => pageActorsSeePath(path, [actor], grants))) continue;
    const named = `L4 added ${path} ("${item.title}") to the ${item.entity} record`;
    const editable = !item.derived && !leafDerived(entities, path) && !systemFilledPath(entities, path);
    if (formEdits && editable && !edits.has(path)) lines.push(`${named} that this form edits; include it in its edits`);
    if (shown && !reads.has(path)) lines.push(`${named} that this organism shows; include it in its reads`);
  }
  return lines;
}
