/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2SystemFilled.ts" enhancement="_blank"/>

/** A field the platform fills. The person never types it, so a write input and a page edit do not offer the path. */
interface SystemFilledField { filledBy?: 'system'; fields?: Record<string, SystemFilledField> }

/**
 * True when `path` (`Entity.a.b`) or an ancestor object is `filledBy: system`.
 * Walks `record.fields` the same way the create input does. An unknown path is false.
 */
export function systemFilledPath(entities: Readonly<Record<string, unknown>>, path: string): boolean {
  const dot = path.indexOf('.');
  if (dot <= 0) return false;
  const entity = entities[path.slice(0, dot)] as { record?: { fields?: Record<string, SystemFilledField> } } | undefined;
  let fields = entity?.record?.fields;
  for (const key of path.slice(dot + 1).split('.')) {
    const field = fields?.[key];
    if (!field) return false;
    if (field.filledBy === 'system') return true;
    fields = field.fields;
  }
  return false;
}
