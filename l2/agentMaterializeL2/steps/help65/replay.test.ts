/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/replay.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { parseL2Page11 } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { m4ModuleLanguages } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { help65DataHash, help65SkipsCall, helpPageFacts, linkExplainSteps, type HelpJourney, type HelpJourneyStep, type HelpModelInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { helpFactsFromDefs } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

const app = new URL('../../../../../mls-102047/', import.meta.url);
const promptText = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');

function read(url: URL): string {
  return readFileSync(url, 'utf8');
}

function journeysOf(module: string): HelpJourney[] {
  const dir = new URL(`l4/${module}/journeys/`, app);
  const names = readdirSync(dir).filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts').sort();
  const journeys: HelpJourney[] = [];
  for (const name of names) {
    const row = parseL4Literal(read(new URL(name, dir)));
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
  return journeys;
}

/** Same assembly as `modelInput` in agentM4Help, over the files on disk. */
function modelInputOf(module: string): HelpModelInput {
  const moduleSource = read(new URL(`l4/${module}/module.defs.ts`, app));
  const languages = m4ModuleLanguages(moduleSource).productLanguages;
  const moduleRow = parseL4Literal(moduleSource);
  const moduleTitle = typeof moduleRow?.title === 'string' ? moduleRow.title.trim() : '';
  const menuUrl = new URL(`l4/${module}/pool/l2/web/menu.json`, app);
  const menu = existsSync(menuUrl) ? JSON.parse(read(menuUrl)) : null;
  const plan = linkExplainSteps(journeysOf(module), menu);
  const pages = plan.pages.map(page => {
    const pageUrl = new URL(`l2/${module}/web/desktop/page11/${page.pageId}.defs.ts`, app);
    const sharedUrl = new URL(`l2/${module}/web/shared/${page.pageId}.defs.ts`, app);
    let page11: { intent?: string; sections?: Array<{ id?: string; purpose?: string }>; organisms?: Record<string, { kind?: string; text?: string }> } | null = null;
    let shared: { entry?: { params?: Record<string, unknown> }; requests?: Record<string, unknown> } | null = null;
    if (existsSync(pageUrl)) {
      try { page11 = parseL2Page11(read(pageUrl)).definition; } catch { page11 = null; }
    }
    if (existsSync(sharedUrl)) {
      try { shared = parseL2Shared(read(sharedUrl)).definition; } catch { shared = null; }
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
  test(`today's help65 receipt still skips ${module} with no change`, async () => {
    const receipt = JSON.parse(read(new URL(`l2/${module}/pipeline/agentMaterializeL2/help65.json`, app))) as { dataHash?: string };
    const input = modelInputOf(module);
    const dataHash = await help65DataHash(input);
    assert.equal(help65SkipsCall(receipt.dataHash, dataHash), true, `${module} dataHash ${dataHash} vs receipt ${receipt.dataHash}`);
  });
}
