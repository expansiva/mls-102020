/// <mls fileReference="_102020_/l2/helpers/contractRules.ts" enhancement="_blank"/>

// Page id to the rules its contract cites. Read-only: no agent, step, prompt or def changes.

import { parseD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';
import { readSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';

/** Page id to the rules its contract cites, each once, sorted. A page with no contract is not in it. */
export async function readContractRules(identity: { project: number; module: string }): Promise<Record<string, string[]>> {
  const root = `l2/${identity.module}/web/contracts/`;
  const found: Array<{ file: mls.stor.IFileInfo; path: string }> = [];
  for (const file of Object.values(mls.stor.files)) {
    if (file.project !== identity.project || file.status === 'deleted') continue;
    const path = `l${file.level}/${file.folder}/${file.shortName}${file.extension}`;
    if (path.startsWith(root) && path.endsWith('.defs.ts')) found.push({ file, path });
  }
  found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const out: Record<string, string[]> = {};
  for (const { file, path } of found) {
    let source: string;
    try {
      source = (await readSourceText(file as Ns5FileInfo)).replaceAll('\r\n', '\n');
    } catch (error) {
      throw unreadable(path, error);
    }
    let definition: ReturnType<typeof parseD2ContractV2>;
    try {
      definition = parseD2ContractV2(source);
    } catch (error) {
      throw unreadable(path, error);
    }
    out[definition.pageId] = [...new Set(definition.routes.flatMap(route => route.rules))].sort();
  }
  return out;
}

function unreadable(path: string, error: unknown): Error {
  const reason = error instanceof Error ? error.message : String(error);
  return new Error(`CONTRACT_RULES_UNREADABLE: ${path}: ${reason}`);
}
