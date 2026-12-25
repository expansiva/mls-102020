/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.ts" enhancement="_blank"/>

/**
 * d2_395: a def that changes deletes the `.ts` generated from it, so the pair of files says what is left to do.
 * d2_397: a page the plan removes leaves with all its files.
 */

import { displayPath, indexedFile } from '/_102035_/l2/solution/fs.js';
import type { D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';

/** A device: its page11 def. `pageDefs`: the shared or the contract def, which every screen of the page is made from. */
export type D2ChangedDef = D2Page11Device | 'pageDefs';

export type D2DropTs = (identity: { project: number; module: string }, pageId: string, changed: D2ChangedDef) => Promise<void>;

/** Deletes the generated files of one page that the changed def feeds. Call it before writing the def: a throw keeps the old one. */
export const dropGeneratedTs: D2DropTs = async (identity, pageId, changed) => {
  await deleteWebFiles(identity, 'D2_DROP_TS_FAILED', (folder, shortName, extension) => {
    if (changed !== 'pageDefs') return folder === `${changed}/page11` && shortName === pageId && extension === '.ts';
    return isD2GeneratedFile(pageId, folder, shortName, extension);
  });
};

/** A file of the page generated from its definitions; `folder` is below `<module>/web/`. */
export function isD2GeneratedFile(pageId: string, folder: string, shortName: string, extension: string): boolean {
  if (folder === 'shared') return (shortName === pageId && extension === '.ts') || (shortName === `${pageId}Dts` && extension === '.txt');
  return SCREEN_FOLDER.test(folder) && shortName === pageId && extension === '.ts';
}

/** d2_397: deletes the files of a page that left the plan: contract, shared and every screen of the two devices. */
export async function dropRemovedPage(identity: { project: number; module: string }, pageId: string): Promise<void> {
  await deleteWebFiles(identity, 'D2_DROP_PAGE_FAILED', (folder, shortName, extension) =>
    (folder === 'contracts' || folder === 'shared' || SCREEN_FOLDER.test(folder))
    && ((shortName === pageId && (extension === '.ts' || extension === '.defs.ts' || extension === '.test.ts')) || (shortName === `${pageId}Dts` && extension === '.txt')));
}

const SCREEN_FOLDER = /^(?:desktop|mobile)\/page\d+$/u;

/** `feeds` receives the folder below `<module>/web/`. */
async function deleteWebFiles(identity: { project: number; module: string }, code: string, feeds: (folder: string, shortName: string, extension: string) => boolean): Promise<void> {
  const web = `${identity.module}/web/`;
  const files = Object.values(mls.stor.files).filter(file => !!file && file.project === identity.project && file.level === 2
    && file.status !== 'deleted' && String(file.folder || '').startsWith(web) && feeds(file.folder.slice(web.length), file.shortName, file.extension));
  for (const file of files) {
    const indexed = indexedFile(file);
    if (!indexed) continue;
    try {
      const { deleteFile } = await import('/_102027_/l2/libStor.js');
      await deleteFile(indexed);
    } catch (error) {
      throw new Error(`${code}: ${displayPath(file)} could not be deleted: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
