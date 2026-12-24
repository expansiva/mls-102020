/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.ts" enhancement="_blank"/>

/** d2_395: a def that changes deletes the `.ts` generated from it, so the pair of files says what is left to do. */

import { displayPath, indexedFile } from '/_102035_/l2/solution/fs.js';
import type { D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';

/** A device: its page11 def. `pageDefs`: the shared or the contract def, which every screen of the page is made from. */
export type D2ChangedDef = D2Page11Device | 'pageDefs';

export type D2DropTs = (identity: { project: number; module: string }, pageId: string, changed: D2ChangedDef) => Promise<void>;

/** Deletes the generated files of one page that the changed def feeds. Call it before writing the def: a throw keeps the old one. */
export const dropGeneratedTs: D2DropTs = async (identity, pageId, changed) => {
  const web = `${identity.module}/web/`;
  const feeds = (folder: string, shortName: string, extension: string): boolean => {
    if (changed !== 'pageDefs') return folder === `${changed}/page11` && shortName === pageId && extension === '.ts';
    if (folder === 'shared') return (shortName === pageId && extension === '.ts') || (shortName === `${pageId}Dts` && extension === '.txt');
    return /^(?:desktop|mobile)\/page\d+$/u.test(folder) && shortName === pageId && extension === '.ts';
  };
  const files = Object.values(mls.stor.files).filter(file => !!file && file.project === identity.project && file.level === 2
    && file.status !== 'deleted' && String(file.folder || '').startsWith(web) && feeds(file.folder.slice(web.length), file.shortName, file.extension));
  for (const file of files) {
    const indexed = indexedFile(file);
    if (!indexed) continue;
    try {
      const { deleteFile } = await import('/_102027_/l2/libStor.js');
      await deleteFile(indexed);
    } catch (error) {
      throw new Error(`D2_DROP_TS_FAILED: ${displayPath(file)} could not be deleted: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
};
