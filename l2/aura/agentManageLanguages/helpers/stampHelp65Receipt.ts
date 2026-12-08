/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/stampHelp65Receipt.ts" enhancement="_blank"/>

import { help65DataHash, help65FactsHash, type HelpModelInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';

export const HELP65_FACTS_CHANGED = 'the help will be rewritten by the model at the next Materialize: the facts changed since the receipt';

export type Help65ReceiptDecision =
  | { kind: 'skip' }
  | { kind: 'notice'; notice: string }
  | { kind: 'write'; value: Record<string, unknown> };

/** Decide whether an old help65 receipt gains `dataHashWithoutLanguages`. Does not read or write disk. */
export async function help65ReceiptDecision(receiptText: string, input: HelpModelInput): Promise<Help65ReceiptDecision> {
  if (!receiptText.trim()) throw new Error('[agentAddLanguage] help65.json is empty');
  let receipt: unknown;
  try {
    receipt = JSON.parse(receiptText);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[agentAddLanguage] help65.json is not valid JSON: ${message}`);
  }
  if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) {
    throw new Error('[agentAddLanguage] help65.json is not a JSON object');
  }
  const row = receipt as Record<string, unknown>;
  if (typeof row.dataHashWithoutLanguages === 'string') return { kind: 'skip' };
  const dataHash = await help65DataHash(input);
  if (row.dataHash !== dataHash) return { kind: 'notice', notice: HELP65_FACTS_CHANGED };
  return { kind: 'write', value: { ...row, dataHashWithoutLanguages: await help65FactsHash(input) } };
}
