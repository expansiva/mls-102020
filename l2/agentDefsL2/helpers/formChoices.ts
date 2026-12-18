/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/formChoices.ts" enhancement="_blank"/>

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { recordFkTargets } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { filledOutsideForm } from '/_102020_/l2/helpers/defsInput/filledBy.js';
import { pageActorsSeePath, type PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';

/** A relation the form that maintains `entity` can choose: the record field `path` points at `to`. */
export interface D2FormChoice { entity: string; path: string; to: string }

interface PageFacts {
  writes: readonly unknown[];
  actors: readonly string[];
  ancestors: readonly { kind?: string; context?: string }[];
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }

/**
 * Relations to tell the page about. Only a create or update that comes from the form, and only a record field
 * the page can choose: not derived, not filled by the system, not the hub context, not a session anchor, and
 * visible to at least one actor of the page. Empty when the page maintains no such record.
 */
export function formChoicesFor(page: PageFacts, entities: Record<string, Ns5OntologyAnyEntity>, grants: readonly unknown[]): D2FormChoice[] {
  const maintained = new Set<string>();
  for (const raw of page.writes) {
    const row = record(raw);
    const operation = text(row.operation);
    const from = Array.isArray(row.from) ? row.from.map(text) : [];
    if ((operation === 'create' || operation === 'update') && from.includes('organism:form')) {
      const entity = text(row.entity);
      if (entity) maintained.add(entity);
    }
  }
  const actors = page.actors.map(text).filter(Boolean);
  const hubs = new Set(page.ancestors.filter(item => item.kind === 'hub' && item.context).map(item => item.context as string));
  const anchors = new Set<string>();
  const visible: PathGrant[] = [];
  for (const raw of grants) {
    const row = record(raw);
    const actorRef = text(row.actorRef);
    if (!actors.includes(actorRef)) continue;
    const anchor = text(record(row.dataScope).anchorEntity);
    if (anchor) anchors.add(anchor);
    const disclosure = record(row.disclosure);
    const mode = text(disclosure.mode);
    if (!mode) continue;
    visible.push({
      actorRef,
      entityRefs: Array.isArray(row.entityRefs) ? row.entityRefs.map(text).filter(Boolean) : [],
      disclosure: {
        mode,
        ...(Array.isArray(disclosure.allowedFields) ? { allowedFields: disclosure.allowedFields.map(text) } : {}),
        ...(Array.isArray(disclosure.deniedFields) ? { deniedFields: disclosure.deniedFields.map(text) } : {}),
      },
    });
  }
  const out: D2FormChoice[] = [];
  const seen = new Set<string>();
  for (const entity of [...maintained].sort()) {
    for (const fk of recordFkTargets(entities[entity], entity, field => !field.derived && !filledOutsideForm(field.filledBy))) {
      if (hubs.has(fk.to) || anchors.has(fk.to)) continue;
      if (!actors.some(actor => pageActorsSeePath(fk.path, [actor], visible))) continue;
      const key = `${entity}\u0000${fk.path}\u0000${fk.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ entity, path: fk.path, to: fk.to });
    }
  }
  return out;
}
