/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.ts" enhancement="_blank"/>

// The query criterion: a required entry param whose sources include the url. The page's opening
// query does not run without that value. Whether the page may be entered without it is a separate rule.

export interface EntryParamValueRule {
  required?: boolean;
  sources?: readonly string[];
  /** Id of the query that lists the record. Present when the page shows that choice. */
  choice?: string;
}

/** True when the shared entry param is required and one of its sources is the url. */
export function entryParamRequiresValue(row: EntryParamValueRule | undefined): boolean {
  return row?.required === true && (row.sources ?? []).includes('url');
}

/** True when the page cannot be entered without this param. A page that chooses the record itself does not. */
export function entryParamNeedsValueToEnter(row: EntryParamValueRule | undefined, pageChoosesRecord: boolean): boolean {
  return entryParamRequiresValue(row) && !pageChoosesRecord;
}
