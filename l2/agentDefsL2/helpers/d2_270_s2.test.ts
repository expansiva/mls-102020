/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_270_s2.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { D2RecordOpenFacts } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';
import { opensRecordPagesFor } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';
import { d2PagesPromptPage, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/d2_270');
const json = <T>(mod: string, name: string): T => JSON.parse(readFileSync(path.join(FIXTURE, mod, name), 'utf8')) as T;

interface MenuNode { id?: string; kind?: string; label?: string; organisms?: unknown[]; children?: MenuNode[] }

function pack(mod: string): { menu: { tree: MenuNode[]; userLanguage?: string }; needs: { pages: Array<{ pageId: string; actors: string[]; reads: unknown[]; writes: unknown[] }> }; access: { grants: unknown[] }; facts: D2RecordOpenFacts } {
  return {
    menu: json(mod, 'menu.json'),
    needs: json(mod, 'needs.json'),
    access: { grants: json(mod, 'grants.json') },
    facts: { paramsByPage: json(mod, 'paramsByPage.json') },
  };
}

function findPage(tree: MenuNode[], pageId: string): MenuNode | undefined {
  for (const node of tree) {
    if (node.kind === 'page' && node.id === pageId) return node;
    const child = findPage(node.children ?? [], pageId);
    if (child) return child;
  }
  return undefined;
}

function contextOf(mod: string, pageId: string, facts?: D2RecordOpenFacts): D2PagesContext {
  const data = pack(mod);
  const node = findPage(data.menu.tree, pageId);
  const need = data.needs.pages.find(item => item.pageId === pageId);
  if (!node?.organisms || !need) throw new Error(`fixture page ${mod}/${pageId}`);
  const page = {
    pageId, label: node.label ?? pageId, actors: need.actors, authorityRefs: [], ancestors: [], journeyRefs: [],
    organisms: node.organisms, reads: need.reads, writes: need.writes, endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const,
  };
  return {
    identity: { project: 102047, module: mod },
    snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu: data.menu, needs: data.needs, access: data.access, journeys: {}, entities: {} } as unknown as D2PagesContext['artifacts'],
    page, recordOpenFacts: facts ?? data.facts,
  } as D2PagesContext;
}

void test('d2_270 s2: the list pages of the two modules receive the record page they can open', async () => {
  const dining = pack('comandaRestaurante');
  const host = pack('repoHost');
  assert.deepEqual(opensRecordPagesFor('inicio_garcom', dining.menu, dining.needs, dining.access, dining.facts).map(item => [item.page, item.entity]), [['comanda', 'Table']]);
  assert.deepEqual(opensRecordPagesFor('inicio_caixa', dining.menu, dining.needs, dining.access, dining.facts).map(item => [item.page, item.entity]), [['fechar_comanda', 'Tab']]);
  assert.deepEqual(opensRecordPagesFor('configuracao_repositorio', host.menu, host.needs, host.access, host.facts).map(item => [item.page, item.entity]), [['conteudo_repositorio', 'Repository']]);
  assert.deepEqual(opensRecordPagesFor('mudancas_repositorio', host.menu, host.needs, host.access, host.facts).map(item => [item.page, item.entity]), [['conteudo_repositorio', 'Repository']]);
  const hintedContext = contextOf('comandaRestaurante', 'inicio_garcom');
  const hinted = d2PagesPromptPage(hintedContext);
  const phrase = (hinted.opensRecordPages as { how: string }[])[0].how;
  assert.equal(phrase, "If this page lists Table records, each one opens comanda: the organism that lists them carries a navigate intent with to: comanda and the record's id. If this page does not list Table records, ignore this.");
  const withoutKey = contextOf('comandaRestaurante', 'inicio_garcom');
  delete withoutKey.recordOpenFacts;
  assert.equal('opensRecordPages' in hinted, true);
  assert.equal(await pageUnitInputHash(hintedContext), await pageUnitInputHash(withoutKey));
});

void test('d2_270 s2c: a list that requires a url param, named id or otherwise, receives nothing', () => {
  const dining = pack('comandaRestaurante');
  const orden: D2RecordOpenFacts = {
    paramsByPage: { ...dining.facts.paramsByPage, inicio_garcom: { id: { required: true, sources: ['url'] } } },
  };
  assert.deepEqual(opensRecordPagesFor('inicio_garcom', dining.menu, dining.needs, dining.access, orden), []);
  const otherName: D2RecordOpenFacts = {
    paramsByPage: { ...dining.facts.paramsByPage, inicio_caixa: { codigo: { required: true, sources: ['url'] } } },
  };
  assert.deepEqual(opensRecordPagesFor('inicio_caixa', dining.menu, dining.needs, dining.access, otherName), []);
});

void test('d2_270 s2: a list that already navigates to the record page still receives the key', () => {
  const buying = pack('compras');
  const open = (pageId: string) => opensRecordPagesFor(pageId, buying.menu, buying.needs, buying.access, buying.facts).map(item => [item.page, item.entity]);
  const record = [['produtos_precos_fornecedor', 'Fornecedor']];
  // fixtures/d2_270/compras/navigateToByPage.json already has fornecedores → produtos_precos_fornecedor.
  // The hint no longer reads that file: the three lists that read Fornecedor still receive the key.
  assert.deepEqual(open('fornecedores'), record);
  assert.deepEqual(open('solicitacoes_comprador'), record);
  assert.deepEqual(open('pedidos_compra'), record);
  for (const pageId of ['inicio_comprador', 'painel_compras', 'produtos_precos_fornecedor', 'solicitacoes_gerente', 'pedidos_almoxarife']) {
    assert.deepEqual(open(pageId), []);
  }
  const hinted = d2PagesPromptPage(contextOf('compras', 'fornecedores'));
  assert.equal('opensRecordPages' in hinted, true);
});

void test('d2_270 s2: a page without the hint keeps the prompt object recorded before the key existed', () => {
  const hinted = contextOf('compras', 'pedidos_almoxarife');
  const before = contextOf('compras', 'pedidos_almoxarife', undefined);
  delete before.recordOpenFacts;
  const withFacts = d2PagesPromptPage(hinted);
  const without = d2PagesPromptPage(before);
  assert.equal('opensRecordPages' in withFacts, false);
  assert.deepEqual(withFacts, without);
  assert.deepEqual(withFacts, json('compras', 'baselinePromptPage.json'));
});

void test('d2_270 s2: with nothing approved yet every record page under a hub is hinted', () => {
  const dining = pack('comandaRestaurante');
  const first: D2RecordOpenFacts = { paramsByPage: {} };
  assert.deepEqual(opensRecordPagesFor('inicio_garcom', dining.menu, dining.needs, dining.access, first).map(item => item.page), ['comanda']);
});
