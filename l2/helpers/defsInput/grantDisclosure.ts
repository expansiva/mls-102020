/// <mls fileReference="_102020_/l2/helpers/defsInput/grantDisclosure.ts" enhancement="_blank"/>

export function grantShowsPath(
  disclosure: { mode: string; allowedFields?: readonly string[]; deniedFields?: readonly string[] },
  path: string,
): boolean {
  if ((disclosure.deniedFields ?? []).some(item => covers(item, path))) return false;
  if (disclosure.mode === 'fullRecord') return true;
  if (disclosure.mode === 'fieldsOnly' || disclosure.mode === 'summaryOnly') {
    const allowed = disclosure.allowedFields ?? [];
    if (allowed.length === 0) return true;
    return allowed.some(item => covers(item, path));
  }
  return false;
}

export interface PathGrant {
  actorRef: string;
  entityRefs: readonly string[];
  disclosure: { mode: string; allowedFields?: readonly string[]; deniedFields?: readonly string[] };
}

/**
 * True when every actor sees `path` by some grant on its entity.
 * `skipAggregateOnly`: an actor whose grants on that entity are all `aggregateOnly` is not required to see it.
 */
export function pageActorsSeePath(
  path: string,
  actors: readonly string[],
  grants: readonly PathGrant[],
  skipAggregateOnly = false,
): boolean {
  const entity = path.split('.')[0];
  return actors.every(actor => {
    const onEntity = grants.filter(grant => grant.actorRef === actor && grant.entityRefs.includes(entity));
    if (skipAggregateOnly && onEntity.length > 0 && onEntity.every(grant => grant.disclosure.mode === 'aggregateOnly')) return true;
    return onEntity.some(grant => grantShowsPath(grant.disclosure, path));
  });
}

/** `Entity.id` and `Entity.version`. The origin gate and the page filter share this. */
export const isIdentity = (path: string): boolean => { const [, field, extra] = path.split('.'); return !extra && (field === 'id' || field === 'version'); };
/** `<Entity>.details.identification…` and `<Entity>.details.base…`. The origin gate does not spare these. */
export const isMdmPlatformPath = (path: string): boolean => {
  const rest = path.slice(path.indexOf('.') + 1);
  return rest === 'details.identification' || rest.startsWith('details.identification.') || rest === 'details.base' || rest.startsWith('details.base.');
};
/** Needs and the ontology slice keep identity and MDM platform paths. The origin gate does not call this. */
export function derivedPathStays(path: string, actors: readonly string[], grants: readonly PathGrant[]): boolean {
  return isIdentity(path) || isMdmPlatformPath(path) || pageActorsSeePath(path, actors, grants, true);
}

function covers(item: string, path: string): boolean {
  return item === path || path.startsWith(`${item}.`);
}
