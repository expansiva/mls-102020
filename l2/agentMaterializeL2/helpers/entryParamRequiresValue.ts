/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.ts" enhancement="_blank"/>

// One rule for "the page requires this entry param's value". A required param whose sources include
// the url is missing when the page is opened with no query (the menu). The name and the effect do not matter.

export interface EntryParamValueRule {
  required?: boolean;
  sources?: readonly string[];
}

/** True when the shared entry param is required and one of its sources is the url. */
export function entryParamRequiresValue(row: EntryParamValueRule | undefined): boolean {
  return row?.required === true && (row.sources ?? []).includes('url');
}
