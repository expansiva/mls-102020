/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Before.ts" enhancement="_blank"/>

/**
 * l2_d2_410 s1b: a page that changes and fails goes back to what it was. Before the first write or delete, its
 * four definitions and the files generated from them are kept in `pipeline/agentDefsL2/before/<pageId>.json`;
 * finalize80 puts them back.
 */

import { displayPath, fileExists, indexedFile, readJson, readSourceText, writeJson, writeSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { isD2GeneratedFile } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';

type Identity = { project: number; module: string };
/** `folder` is below `<module>/web/`. */
interface D2BeforeFile { folder: string; shortName: string; extension: string; content: string }
export interface D2Before { schemaVersion: '2026-12-25-agent-defs-l2-before-v1'; pageId: string; files: D2BeforeFile[] }

const DEF_FOLDERS = ['contracts', 'shared', 'desktop/page11', 'mobile/page11'];

export function d2BeforeFile(identity: Identity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/before`, shortName: pageId, extension: '.json' };
}

export async function readD2Before(identity: Identity, pageId: string): Promise<D2Before | null> {
  return readJson<D2Before>(d2BeforeFile(identity, pageId));
}

/** The files of the page that are there now: its definitions and what is generated from them. */
function pageFiles(identity: Identity, pageId: string): Array<{ info: Ns5FileInfo; folder: string }> {
  const web = `${identity.module}/web/`;
  return Object.values(mls.stor.files).flatMap(file => {
    if (!file || file.project !== identity.project || file.level !== 2 || file.status === 'deleted' || !String(file.folder || '').startsWith(web)) return [];
    const folder = file.folder.slice(web.length);
    const definition = file.extension === '.defs.ts' && file.shortName === pageId && DEF_FOLDERS.includes(folder);
    if (!definition && !isD2GeneratedFile(pageId, folder, file.shortName, file.extension)) return [];
    return [{ info: { project: file.project, level: 2, folder: file.folder, shortName: file.shortName, extension: file.extension }, folder }];
  });
}

/** Only a screen that worked has generated files: a new one left half-done has none. */
export function hasD2GeneratedFiles(identity: Identity, pageId: string): boolean {
  return pageFiles(identity, pageId).some(file => file.info.extension !== '.defs.ts');
}

/** Keeps the page as it is now. A resumed run keeps the oldest; a page without its four definitions never existed. */
export async function saveD2Before(identity: Identity, pageId: string): Promise<void> {
  // An empty or broken copy is kept again: the page was not taken yet.
  const kept = await readD2Before(identity, pageId);
  if (kept?.schemaVersion === '2026-12-25-agent-defs-l2-before-v1' && kept.files?.length) return;
  const found = pageFiles(identity, pageId);
  if (!DEF_FOLDERS.every(folder => found.some(file => file.folder === folder && file.info.extension === '.defs.ts'))) return;
  const files: D2BeforeFile[] = [];
  for (const { info, folder } of found) files.push({ folder, shortName: info.shortName, extension: info.extension, content: await readSourceText(info) });
  await writeJson(d2BeforeFile(identity, pageId), { schemaVersion: '2026-12-25-agent-defs-l2-before-v1', pageId, files } satisfies D2Before);
}

/** Puts the page back and deletes what was not there. False when nothing was kept of it. */
export async function restoreD2Before(identity: Identity, pageId: string): Promise<boolean> {
  const before = await readD2Before(identity, pageId);
  if (!before) return false;
  const kept = new Set<string>();
  let current: Ns5FileInfo | undefined;
  try {
    for (const { folder, shortName, extension, content } of before.files) {
      current = { project: identity.project, level: 2, folder: `${identity.module}/web/${folder}`, shortName, extension };
      kept.add(displayPath(current));
      if (!fileExists(current) || await readSourceText(current) !== content) await writeSourceText(current, content);
    }
    const added = pageFiles(identity, pageId).filter(file => !kept.has(displayPath(file.info)));
    if (added.length) {
      const { deleteFile } = await import('/_102027_/l2/libStor.js');
      for (const { info } of added) {
        current = info;
        await deleteFile(indexedFile(info)!);
      }
    }
  } catch (error) {
    throw new Error(`D2_RESTORE_FAILED: ${current ? displayPath(current) : pageId}: ${error instanceof Error ? error.message : String(error)}`);
  }
  return true;
}

/** A run that ended keeps nothing: the next one starts from what is on disk. */
export async function dropD2Before(identity: Identity): Promise<void> {
  const folder = `${identity.module}/pipeline/agentDefsL2/before`;
  const files = Object.values(mls.stor.files).filter(file => !!file && file.project === identity.project && file.level === 2
    && file.status !== 'deleted' && file.folder === folder);
  if (!files.length) return;
  const { deleteFile } = await import('/_102027_/l2/libStor.js');
  for (const file of files) await deleteFile(file);
}
