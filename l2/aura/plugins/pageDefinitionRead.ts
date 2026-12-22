/// <mls fileReference="_102020_/l2/aura/plugins/pageDefinitionRead.ts" enhancement="_blank"/>
// The `definition` of a page's shared defs, for the "States" tab (pluginPageStates). A def is data: it is read as TEXT
// and never imported.
//
// THREE RESULTS
//   definition  — the object declared by `export const definition`;
//   none        — there is no file, or the file declares no `definition`;
//   unreadable  — the file is there and could not be read, or declares a `definition` that does not parse.

import { getContentByMlsPath } from '/_102020_/l2/agentMaterializeL2/helpers/cfeMaterializeStudio.js';
import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';

declare const mls: any;

export type PageDefinitionRead =
  | { kind: 'definition'; definition: object }
  | { kind: 'none' }
  | { kind: 'unreadable' };

export async function readPageDefinition(path: string): Promise<PageDefinitionRead> {
  // Asked first: getContentByMlsPath answers null both for a missing file and for one that fails to read.
  const file = mls.stor.files[mls.stor.getKeyToFile(mls.stor.convertFileReferenceToFile(path))];
  if (!file || file.status === 'deleted') return { kind: 'none' };
  const source = await getContentByMlsPath(path);
  if (source === null) return unreadable(path, 'the content of the file could not be read');
  const declared = source.search(/^export\s+const\s+definition\b/mu);
  if (declared < 0) return { kind: 'none' };
  // From the declaration on: the reader takes the first exported const it finds.
  const definition = parseNs4ClassicDefsSource<object>(source.slice(declared));
  return definition ? { kind: 'definition', definition } : unreadable(path, '`export const definition` does not parse');
}

function unreadable(path: string, reason: string): PageDefinitionRead {
  console.error(`[page states] ${path}: ${reason}`);
  return { kind: 'unreadable' };
}
