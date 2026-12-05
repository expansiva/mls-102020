/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_277.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { parseD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { d2PagesPromptPage, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import type { D2RecordOpenFacts } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';

const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_277');
const read = (name: string): string => readFileSync(path.join(FIXTURE, name), 'utf8');
const menu = JSON.parse(read('menu.json')) as { tree: Array<{ id?: string; kind?: string; label?: string; organisms?: unknown[]; children?: Array<{ id?: string; kind?: string; label?: string; organisms?: unknown[] }> }>; userLanguage?: string };
const needs = JSON.parse(read('needs.json')) as { pages: Array<{ pageId: string; actors: string[]; reads: unknown[]; writes: unknown[] }> };
const access = parseNs4ClassicDefsSource<unknown>(read('access.defs.ts'));

function paramsOf(name: string): D2RecordOpenFacts['paramsByPage'][string] {
  const source = `${read(name).replace(/\r\n/gu, '\n').replace(/\n*$/u, '')}\n`;
  return parseD2SharedV2(source).definition.entry.params;
}

function findPage(pageId: string): { label: string; organisms: unknown[] } {
  const walk = (nodes: typeof menu.tree): { label: string; organisms: unknown[] } | undefined => {
    for (const node of nodes) {
      if (node.kind === 'page' && node.id === pageId && node.organisms) return { label: node.label ?? pageId, organisms: node.organisms };
      const child = walk(node.children ?? []);
      if (child) return child;
    }
    return undefined;
  };
  const found = walk(menu.tree);
  if (!found) throw new Error(`fixture page ${pageId}`);
  return found;
}

function context(facts: D2RecordOpenFacts): D2PagesContext {
  const pageId = 'produtos_lista';
  const node = findPage(pageId);
  const need = needs.pages.find(item => item.pageId === pageId);
  if (!need) throw new Error('fixture needs produtos_lista');
  const page = {
    pageId, label: node.label, actors: need.actors, authorityRefs: [], ancestors: [], journeyRefs: [],
    organisms: node.organisms, reads: need.reads, writes: need.writes, endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const,
  };
  return {
    identity: { project: 102047, module: 'controleEstoque' },
    snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu, needs, access, journeys: {}, entities: {} } as unknown as D2PagesContext['artifacts'],
    page, recordOpenFacts: facts,
  } as D2PagesContext;
}

void test('d2_277: produtos_lista hash ignores the shareds; the prompt still names produto_estoque', async () => {
  assert.ok(access);
  const empty = context({ paramsByPage: {} });
  const withShareds = context({
    paramsByPage: {
      produto_estoque: paramsOf('produto_estoque.defs.ts'),
      produtos_lista: paramsOf('produtos_lista.defs.ts'),
    },
  });
  assert.equal(withShareds.recordOpenFacts?.paramsByPage.produto_estoque.productId.required, true);
  assert.equal(withShareds.recordOpenFacts?.paramsByPage.produtos_lista.productId.required, false);
  assert.equal(await pageUnitInputHash(empty), await pageUnitInputHash(withShareds));
  const prompt = d2PagesPromptPage(withShareds);
  const opens = prompt.opensRecordPages as Array<{ page: string }>;
  assert.deepEqual(opens.map(item => item.page), ['produto_estoque']);
  const hashed = { ...prompt };
  delete hashed.opensRecordPages;
  assert.deepEqual(hashed, d2PagesPromptPage(empty));
});
