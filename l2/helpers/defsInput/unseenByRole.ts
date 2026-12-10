/// <mls fileReference="_102020_/l2/helpers/defsInput/unseenByRole.ts" enhancement="_blank"/>

// d2_347: L4 leaves the page actors cannot see. The same list and the same sentence feed bff55 and pages50.
// An object node is not a leaf, including an open organization group that declares no child field.
// Identity and platform paths stay visible through derivedPathStays.
// The field description is a calculation only when the leaf is derived. A stored field keeps its path and no calculation label.

import { derivedPathStays, type PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';

export const UNSEEN_BY_ROLE_NOTE = 'Omit every field listed here from the contract and from the page. Do not expose it directly, through a filtered subset, or as a highlight.';

export interface UnseenFieldSource {
  path: string;
  description?: string;
  derived?: boolean;
}

export interface UnseenByRoleField {
  path: string;
  calculation?: string;
}

/** Leaves in `fields` that `derivedPathStays` rejects for `actors`. No grants: nothing to say. */
export function unseenByRoleFields(
  fields: readonly UnseenFieldSource[],
  actors: readonly string[],
  grants: readonly PathGrant[] | undefined,
): UnseenByRoleField[] {
  if (!grants) return [];
  const out: UnseenByRoleField[] = [];
  for (const field of fields) {
    if (derivedPathStays(field.path, actors, grants)) continue;
    out.push({
      path: field.path,
      ...(field.derived && field.description ? { calculation: field.description } : {}),
    });
  }
  out.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return out;
}
