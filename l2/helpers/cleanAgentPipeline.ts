/// <mls fileReference="_102020_/l2/helpers/cleanAgentPipeline.ts" enhancement="_blank"/>

/** d2_395: each L2 agent deletes only its own folder in `l2/<module>/pipeline/`. */

import { displayPath, hostRemoveDir } from '/_102035_/l2/solution/fs.js';

/** Whether `l2/<module>/pipeline/<agentName>/` holds any file. */
export function hasAgentPipeline(identity: { project: number; module: string }, agentName: 'agentDefsL2' | 'agentMaterializeL2'): boolean {
  return agentPipelineFiles(identity, agentName).length > 0;
}

function agentPipelineFiles(identity: { project: number; module: string }, agentName: string): mls.stor.IFileInfo[] {
  const folder = `${identity.module}/pipeline/${agentName}`;
  return Object.values(mls.stor.files).filter(file => !!file && file.project === identity.project && file.level === 2
    && file.status !== 'deleted' && (file.folder === folder || String(file.folder || '').startsWith(`${folder}/`)));
}

/**
 * Deletes the files of `l2/<module>/pipeline/<agentName>/`, `pipeline.json` last, then the agent folder and
 * `pipeline/` where the program can remove folders (another file of `pipeline/` keeps it). `keepState` leaves
 * `pipeline.json` and the folders. Never throws: what stayed comes back as text, empty when nothing did.
 */
export async function cleanAgentPipeline(
  identity: { project: number; module: string },
  agentName: 'agentDefsL2' | 'agentMaterializeL2',
  options: { keepState?: boolean } = {},
): Promise<string> {
  const root = `${identity.module}/pipeline`;
  const folder = `${root}/${agentName}`;
  const isState = (file: mls.stor.IFileInfo) => file.folder === folder && file.shortName === 'pipeline' && file.extension === '.json';
  const files = agentPipelineFiles(identity, agentName).filter(file => !(options.keepState && isState(file)));
  files.sort((left, right) => Number(isState(left)) - Number(isState(right)));
  let current = `l2/${folder}/`;
  try {
    const { deleteFile } = await import('/_102027_/l2/libStor.js');
    for (const file of files) {
      current = displayPath(file);
      await deleteFile(file);
    }
    const removeDir = options.keepState ? undefined : hostRemoveDir();
    if (!removeDir) return '';
    current = `l2/${folder}/`;
    const held = await removeDir(identity.project, 2, folder);
    if (held.length) return `${current} stays: ${held.join(', ')}`;
    current = `l2/${root}/`;
    await removeDir(identity.project, 2, root);
    return '';
  } catch (error) {
    return `${current} could not be deleted: ${error instanceof Error ? error.message : String(error)}`;
  }
}
