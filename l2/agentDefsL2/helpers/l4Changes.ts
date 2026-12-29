/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/l4Changes.ts" enhancement="_blank"/>

import { readSourceText } from '/_102035_/l2/solution/fs.js';
import { l4DiffInfo, l4DiffPath } from '/_102020_/l2/agentDefsL2/helpers/l4AddedFields.js';

/** One change of the L4 the task of a page names, as `l4diff.json` holds it. `before` is absent in an added item, `after` in a removed one. */
export interface D2L4Change { change: string; before?: unknown; after?: unknown }

/** The page task this lookup reads. */
export interface D2L4ChangePage { status: string; why?: string }

/** Items of `l4diff.json` named by `why`. A new page names nothing. Invalid JSON names the file. */
export function parsePageL4Changes(raw: string, module: string, page: D2L4ChangePage): D2L4Change[] {
  if (page.status !== 'toUpdate') return [];
  const path = l4DiffPath(module);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error(`${path} is not readable`); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(`${path} is not readable`);
  const items = (parsed as { items?: unknown }).items;
  if (!Array.isArray(items)) throw new Error(`${path} is not readable`);
  const byCite = new Map<string, D2L4Change>();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`${path} is not readable`);
    const row = item as { op?: unknown; changeId?: unknown; before?: unknown; after?: unknown };
    if (typeof row.op !== 'string' || !row.op.trim() || typeof row.changeId !== 'string' || !row.changeId.trim()) {
      throw new Error(`${path} is not readable`);
    }
    const op = row.op.trim();
    const change = row.changeId.trim();
    const named: D2L4Change = { change };
    if (op !== 'added' && 'before' in row) named.before = row.before;
    if (op !== 'removed' && 'after' in row) named.after = row.after;
    byCite.set(`${op} ${change}`, named);
  }
  const out: D2L4Change[] = [];
  const seen = new Set<string>();
  for (const part of (page.why ?? '').split('; ')) {
    const named = byCite.get(part);
    if (!named || seen.has(part)) continue;
    seen.add(part);
    out.push(named);
  }
  return out;
}

/** Missing file: nothing. Present and unreadable: an error that names the file. A new page does not read it. */
export async function readPageL4Changes(project: number, module: string, page: D2L4ChangePage): Promise<D2L4Change[]> {
  if (page.status !== 'toUpdate') return [];
  let raw: string;
  try {
    raw = await readSourceText(l4DiffInfo(project, module));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('file not found')) return [];
    throw error;
  }
  return parsePageL4Changes(raw, module, page);
}
