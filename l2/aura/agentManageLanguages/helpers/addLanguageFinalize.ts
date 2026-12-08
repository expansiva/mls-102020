/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.ts" enhancement="_blank"/>

// l2_d2_305 s3. After a page, menu or help item finishes, decide whether every requested
// language is on disk. Only then does runM4Finalize rewrite the module entry in l5.

import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { runM4Finalize, type M4FinalizePort } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import type { NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import { collectPending, type PageSource } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageCore.js';
import { helpQueueItem, menuQueueItem } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.js';

export const L5_NOT_RECOMPOSED = 'l5 não recomposto: o módulo não tem recibo do Materialize; o menu e os títulos ficam como estão';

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
  hasMaterializeReceipt: boolean;
}): { run: false; report?: string } | { run: true } {
  if (input.stepFailed || input.pagesStillPending || input.menuStillMissing || input.helpStillMissing) return { run: false };
  if (!input.hasMaterializeReceipt) return { run: false, report: L5_NOT_RECOMPOSED };
  return { run: true };
}

export async function recomposeAfterAddLanguage(input: {
  identity: M4RunIdentity;
  requested: readonly string[];
  pages: readonly PageSource[];
  hasMaterializeReceipt: boolean;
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
      ...input.identity, requested: input.requested, hasMaterializeReceipt: input.hasMaterializeReceipt,
      list: input.list, navigation: input.navigation,
    }) !== null,
    helpStillMissing: helpQueueItem({ ...input.identity, requested: input.requested, help: input.help }) !== null,
    hasMaterializeReceipt: input.hasMaterializeReceipt,
  });
  if (!decision.run) return { ran: false, ...(decision.report ? { report: decision.report } : {}) };
  await runM4Finalize(input.identity, input.port);
  return { ran: true };
}
