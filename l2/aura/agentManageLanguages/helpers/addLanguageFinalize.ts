/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.ts" enhancement="_blank"/>

// l2_d2_305 s3. After a page, menu or help item finishes, decide whether every requested
// language is on disk. Only then does runM4Finalize rewrite the module entry in l5.

import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { runM4Finalize, type M4FinalizePort } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { cleanAgentPipeline, hasAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import type { NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import { collectPending, type PageSource } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageCore.js';
import { helpQueueItem, menuQueueItem } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.js';

export const L5_NOT_RECOMPOSED = 'l5 not recomposed: the module has no Materialize receipt; the menu and titles stay as they are';

/**
 * d2_395: recompose l5 for a language change. A module with no run folder ends with none: what finalize70 wrote there
 * is removed, so a new language does not look like an open run. Returns what could not be removed, or nothing.
 */
export async function finalizeForLanguage(identity: M4RunIdentity, port: M4FinalizePort = studioPagePort): Promise<string | undefined> {
  const hadRun = port.exists(m4OwnedFile(identity, 'input')) || hasAgentPipeline(identity, 'agentMaterializeL2');
  await runM4Finalize(identity, port);
  if (hadRun) return undefined;
  const left = await cleanAgentPipeline(identity, 'agentMaterializeL2');
  return left ? `Pipeline not cleaned: ${left}` : undefined;
}

export function identityFromPageReference(fileReference: string): M4RunIdentity | null {
  const match = /^_(\d+)_\/l\d+\/([^/]+)\/web\//u.exec(fileReference);
  if (!match) return null;
  const project = Number(match[1]);
  if (!Number.isInteger(project) || project < 1 || !match[2]) return null;
  return { project, module: match[2] };
}

export function addLanguageFinalizeDecision(input: {
  stepFailed: boolean;
  pagesStillPending: boolean;
  menuStillMissing: boolean;
  helpStillMissing: boolean;
  materialized: boolean;
}): { run: false; report?: string } | { run: true } {
  if (input.stepFailed || input.pagesStillPending || input.menuStillMissing || input.helpStillMissing) return { run: false };
  if (!input.materialized) return { run: false, report: L5_NOT_RECOMPOSED };
  return { run: true };
}

export async function recomposeAfterAddLanguage(input: {
  identity: M4RunIdentity;
  requested: readonly string[];
  pages: readonly PageSource[];
  materialized: boolean;
  list: Nav67List | null;
  navigation: NavFile | null;
  help: HelpFile | null;
  stepFailed: boolean;
  port?: M4FinalizePort;
}): Promise<{ ran: boolean; report?: string }> {
  const decision = addLanguageFinalizeDecision({
    stepFailed: input.stepFailed,
    pagesStillPending: collectPending([...input.pages], [...input.requested]).pending.length > 0,
    menuStillMissing: menuQueueItem({
      ...input.identity, requested: input.requested, materialized: input.materialized,
      list: input.list, navigation: input.navigation,
    }) !== null,
    helpStillMissing: helpQueueItem({ ...input.identity, requested: input.requested, help: input.help }) !== null,
    materialized: input.materialized,
  });
  if (!decision.run) return { ran: false, ...(decision.report ? { report: decision.report } : {}) };
  const report = await finalizeForLanguage(input.identity, input.port);
  return { ran: true, ...(report ? { report } : {}) };
}
