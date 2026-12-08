/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/stampHelp65Receipt.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { m4ModuleLanguages } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { help65DataHash, help65FactsHash, help65SkipsCall, helpPageFacts, linkExplainSteps, type HelpJourney, type HelpJourneyStep, type HelpModelInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { helpFactsFromDefs } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { HELP65_FACTS_CHANGED, help65ReceiptDecision } from '/_102020_/l2/aura/agentManageLanguages/helpers/stampHelp65Receipt.js';

const kept = new URL('./fixtures/d2_305/help65-with-field.json', import.meta.url);

const input: HelpModelInput = {
  moduleTitle: 'Orders',
  languages: ['en'],
  pages: [{ pageId: 'home', label: 'Home', intent: 'See orders', sections: [], organisms: [], actions: [], fields: [] }],
  steps: [{ journeyId: 'j', stepId: 'open', title: 'Open', intent: 'Open the list', entity: 'Order', actorRef: 'A', order: 1 }],
  promptText: 'prompt v1',
};

test('an old receipt with the same facts gains the field, and help65 skips es', async () => {
  const dataHash = await help65DataHash(input);
  const receipt = { schemaVersion: 'v', project: 1, module: 'm', dataHash, cost: 1, tokens: 2, previous: { pages: {} } };
  const decision = await help65ReceiptDecision(JSON.stringify(receipt), input);
  assert.equal(decision.kind, 'write');
  if (decision.kind !== 'write') return;
  assert.equal(decision.value.dataHash, dataHash);
  assert.equal(decision.value.cost, 1);
  assert.equal(decision.value.tokens, 2);
  assert.deepEqual(decision.value.previous, { pages: {} });
  assert.equal(decision.value.dataHashWithoutLanguages, await help65FactsHash(input));
  const withEs: HelpModelInput = { ...input, languages: ['en', 'es'] };
  assert.equal(help65SkipsCall(dataHash, await help65DataHash(withEs), {
    receiptFactsHash: String(decision.value.dataHashWithoutLanguages),
    factsHash: await help65FactsHash(withEs),
    helpHasLanguages: true,
  }), true);
});

test('an old receipt with a changed fact is left alone and the notice is the result', async () => {
  const receipt = { schemaVersion: 'v', dataHash: await help65DataHash(input), cost: 1, tokens: 2 };
  const text = JSON.stringify(receipt);
  const changed: HelpModelInput = { ...input, moduleTitle: 'Orders edited' };
  const decision = await help65ReceiptDecision(text, changed);
  assert.deepEqual(decision, { kind: 'notice', notice: HELP65_FACTS_CHANGED });
  assert.equal(JSON.stringify(receipt), text);
});

test('a receipt that already has the field stays byte for byte', async () => {
  const text = readFileSync(kept, 'utf8');
  const decision = await help65ReceiptDecision(text, input);
  assert.deepEqual(decision, { kind: 'skip' });
  assert.equal(readFileSync(kept, 'utf8'), text);
});

test('empty or broken help65.json throws', async () => {
  await assert.rejects(() => help65ReceiptDecision('   ', input), /empty/);
  await assert.rejects(() => help65ReceiptDecision('{', input), /not valid JSON/);
});

const app = new URL('../../../../../mls-102047/', import.meta.url);
const promptText = readFileSync(new URL('../../../agentMaterializeL2/steps/help65/prompt.md', import.meta.url), 'utf8');

function modelInputOf(module: string, languages: string[]): HelpModelInput | null {
  const moduleUrl = new URL(`l4/${module}/module.defs.ts`, app);
  if (!existsSync(moduleUrl)) return null;
  const moduleSource = readFileSync(moduleUrl, 'utf8');
  const moduleRow = parseL4Literal(moduleSource);
  const moduleTitle = typeof moduleRow?.title === 'string' ? moduleRow.title.trim() : '';
  const menuUrl = new URL(`l4/${module}/pool/l2/web/menu.json`, app);
  const menu = existsSync(menuUrl) ? JSON.parse(readFileSync(menuUrl, 'utf8')) : null;
  const dir = new URL(`l4/${module}/journeys/`, app);
  const journeys: HelpJourney[] = [];
  for (const name of readdirSync(dir).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts').sort()) {
    const row = parseL4Literal(readFileSync(new URL(name, dir), 'utf8'));
    if (!row) continue;
    const business = row.business && typeof row.business === 'object' ? row.business as Record<string, unknown> : {};
    const steps: HelpJourneyStep[] = (Array.isArray(business.steps) ? business.steps : []).map(item => {
      const step = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      const str = (value: unknown) => typeof value === 'string' ? value.trim() : '';
      return { stepId: str(step.stepId), kind: str(step.kind), entity: str(step.entity), title: str(step.title), description: str(step.description) };
    });
    const journeyId = typeof row.journeyId === 'string' ? row.journeyId.trim() : '';
    if (journeyId) journeys.push({ journeyId, actorRef: typeof business.actorRef === 'string' ? business.actorRef.trim() : '', steps });
  }
  const plan = linkExplainSteps(journeys, menu);
  const pages = plan.pages.map(page => {
    const pageUrl = new URL(`l2/${module}/web/desktop/page11/${page.pageId}.defs.ts`, app);
    const sharedUrl = new URL(`l2/${module}/web/shared/${page.pageId}.defs.ts`, app);
    let page11: { intent?: string; sections?: Array<{ id?: string; purpose?: string }>; organisms?: Record<string, { kind?: string; text?: string }> } | null = null;
    let shared: { entry?: { params?: Record<string, unknown> }; requests?: Record<string, unknown> } | null = null;
    if (existsSync(pageUrl)) {
      try { page11 = parseL2Page11(readFileSync(pageUrl, 'utf8')).definition; } catch { page11 = null; }
    }
    if (existsSync(sharedUrl)) {
      try { shared = parseL2Shared(readFileSync(sharedUrl, 'utf8')).definition; } catch { shared = null; }
    }
    return helpFactsFromDefs(page.pageId, page.pageId, page11, shared);
  });
  const withLabels = helpPageFacts(menu, plan.pages.map(page => page.pageId));
  return {
    moduleTitle,
    languages,
    pages: pages.map(page => ({ ...page, label: withLabels.find(item => item.pageId === page.pageId)?.label || page.label })),
    steps: plan.pages.flatMap(page => page.steps),
    promptText,
  };
}

for (const module of ['slack', 'reembolsoDespesas']) {
  test(`replay ${module} with es asked: equal hash, then skip`, async (t) => {
    const receiptUrl = new URL(`l2/${module}/pipeline/agentMaterializeL2/help65.json`, app);
    const defsUrl = new URL(`l4/${module}/module.defs.ts`, app);
    if (!existsSync(receiptUrl) || !existsSync(defsUrl)) {
      t.skip(`${module} is not on disk`);
      return;
    }
    const receiptText = readFileSync(receiptUrl, 'utf8');
    const receipt = JSON.parse(receiptText) as { dataHash?: string };
    const today = m4ModuleLanguages(readFileSync(defsUrl, 'utf8')).productLanguages;
    const prior = today.filter(code => code !== 'es');
    const inputPrior = modelInputOf(module, prior);
    assert.ok(inputPrior);
    const decision = await help65ReceiptDecision(receiptText, inputPrior!);
    assert.equal(decision.kind, 'write', `${module} ${decision.kind === 'notice' ? decision.notice : decision.kind}`);
    if (decision.kind !== 'write') return;
    const withEs = modelInputOf(module, prior.includes('es') ? prior : [...prior, 'es']);
    assert.ok(withEs);
    const skips = help65SkipsCall(receipt.dataHash, await help65DataHash(withEs!), {
      receiptFactsHash: String(decision.value.dataHashWithoutLanguages),
      factsHash: await help65FactsHash(withEs!),
      helpHasLanguages: true,
    });
    assert.equal(skips, true);
    assert.equal(readFileSync(receiptUrl, 'utf8'), receiptText);
    console.info(`[s5b replay] ${module}: igual, pula`);
  });
}
