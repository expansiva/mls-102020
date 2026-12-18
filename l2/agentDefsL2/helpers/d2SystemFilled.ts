/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2SystemFilled.ts" enhancement="_blank"/>

import { filledOutsideForm, type FilledBy } from '/_102020_/l2/helpers/defsInput/filledBy.js';

/** A field the platform fills. The person never types it, so a write input and a page edit do not offer the path. */
interface SystemFilledField {
  filledBy?: FilledBy;
  derived?: boolean;
  owner?: string;
  fields?: Record<string, SystemFilledField>;
}

/**
 * True when `path` (`Entity.a.b`) is filled by the platform: `filledBy` system, platform or module on a leaf (no `fields`; an `object of` leaf still covers paths under it; a group mark does not hide its children), or `derived: true`
 * inside a group whose `owner` is `platform` (that group, or an ancestor, on the way down).
 * A `derived` field outside a platform group stays an edit (a page filter). An unknown path is false.
 * Walks `record.fields` the same way the create input does.
 */
export function systemFilledPath(entities: Readonly<Record<string, unknown>>, path: string): boolean {
  const dot = path.indexOf('.');
  if (dot <= 0) return false;
  const entity = entities[path.slice(0, dot)] as { record?: { fields?: Record<string, SystemFilledField> } } | undefined;
  let fields = entity?.record?.fields;
  let inPlatform = false;
  for (const key of path.slice(dot + 1).split('.')) {
    const field = fields?.[key];
    if (!field) return false;
    if (field.owner === 'platform') inPlatform = true;
    if (filledOutsideForm(field.filledBy) && field.fields == null) return true;
    if (field.derived === true && inPlatform) return true;
    fields = field.fields;
  }
  return false;
}
