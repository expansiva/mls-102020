/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/text.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { nav67Skip, type Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import {
  NAV_LABEL_MAX, gateNav, nav67AfterGate, nav67Failure, nav67HumanPrompt, nav67MissingLanguages, navFileFromAnswer, navToolSchema, parseNavTool, type NavAnswer,
} from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';

const list: Nav67List = {
  items: [
    { id: 'orders', label: 'Orders · Clerk', description: 'Open orders.' },
    { id: 'external_systems', label: 'Systems' },
  ],
  pages: [{ pageId: 'orders', title: 'Orders' }],
};
const missing = ['pt-BR'];

function answer(over: Partial<NavAnswer> = {}): NavAnswer {
  return {
    items: {
      orders: { label: { 'pt-BR': 'Pedidos · Atendente' }, description: { 'pt-BR': 'Pedidos abertos.' } },
      external_systems: { label: { 'pt-BR': 'Sistemas' } },
    },
    pages: { orders: { title: { 'pt-BR': 'Pedidos' } } },
    ...over,
  };
}

test('a recorded answer passes the gate and the user language is written by the code', () => {
  const body = answer();
  assert.deepEqual(gateNav(list, missing, body), []);
  const file = navFileFromAnswer(['en', 'pt-BR'], 'en', list, body);
  assert.equal(file.schemaVersion, '2026-12-07-nav-v1');
  assert.deepEqual(file.languages, ['en', 'pt-BR']);
  assert.equal(file.items.orders.label.en, 'Orders · Clerk');
  assert.equal(file.items.orders.label['pt-BR'], 'Pedidos · Atendente');
  assert.equal(file.items.orders.description?.en, 'Open orders.');
  assert.equal(file.items.external_systems.description, undefined);
  assert.equal(file.pages.orders.title.en, 'Orders');
});

test('each gate miss is named', () => {
  const dropped = answer();
  delete dropped.items.orders;
  assert.match(gateNav(list, missing, dropped)[0], /^NAV_ITEM: orders is missing/u);
  const droppedPage = answer();
  delete droppedPage.pages.orders;
  assert.match(gateNav(list, missing, droppedPage)[0], /^NAV_PAGE: orders is missing/u);
  const empty = answer();
  empty.items.orders.label['pt-BR'] = '';
  assert.match(gateNav(list, missing, empty)[0], /^NAV_LANG: orders is missing pt-BR/u);
  const huge = answer();
  huge.items.orders.label['pt-BR'] = 'x'.repeat(NAV_LABEL_MAX + 1);
  assert.match(gateNav(list, missing, huge)[0], /^NAV_LABEL_LIMIT: orders/u);
  const extra = answer();
  extra.items.nope = { label: { 'pt-BR': 'Nada' } };
  assert.match(gateNav(list, missing, extra)[0], /^NAV_ITEM: nope is not in the list/u);
  const extraLang = answer();
  extraLang.items.external_systems.label.es = 'Sistemas';
  assert.match(gateNav(list, missing, extraLang)[0], /^NAV_LANG_EXTRA: external_systems has es/u);
  const withDescription = answer();
  withDescription.items.external_systems.description = { 'pt-BR': 'Extra.' };
  assert.match(gateNav(list, missing, withDescription)[0], /^NAV_DESCRIPTION: external_systems has no description/u);
  const without = answer();
  delete without.items.orders.description;
  assert.match(gateNav(list, missing, without)[0], /^NAV_DESCRIPTION: orders is missing a description/u);
});

test('the repair is scheduled once and the second miss fails', () => {
  assert.equal(nav67AfterGate(1, []), 'accept');
  assert.equal(nav67AfterGate(1, ['NAV_LANG: orders is missing pt-BR.']), 'repair');
  assert.equal(nav67AfterGate(2, ['NAV_LANG: orders is missing pt-BR.']), 'fail');
  const failure = nav67Failure('NAV_LANG: orders is missing pt-BR.');
  assert.match(failure.report, /^nav67 failed: NAV_LANG/u);
  assert.equal(failure.step.status, 'failed');
});

test('reuse does not call', () => {
  const file = navFileFromAnswer(['en', 'pt-BR'], 'en', list, answer());
  assert.equal(nav67Skip(['en', 'pt-BR'], 'en', list, file), 'reused');
  const changed = navFileFromAnswer(['en', 'pt-BR'], 'en', list, answer());
  changed.items.orders.label.en = 'Other';
  assert.equal(nav67Skip(['en', 'pt-BR'], 'en', list, changed), null);
});

test('the human prompt carries the desktop intent and the missing languages only', () => {
  const text = nav67HumanPrompt({
    moduleTitle: 'Orders',
    userLanguage: 'en',
    missing: nav67MissingLanguages(['en', 'pt-BR'], 'en'),
    items: list.items,
    pages: [{ pageId: 'orders', title: 'Orders', intent: 'See open orders.' }],
  });
  assert.match(text, /Missing languages: pt-BR/u);
  assert.match(text, /Intent: See open orders/u);
  assert.match(text, /Orders · Clerk/u);
});

test('the tool answer is read from a flexible payload', () => {
  const args = answer();
  const parsed = parseNavTool({ type: 'flexible', result: { toolName: 'submitNavText', arguments: args } });
  assert.ok(!('error' in parsed));
  assert.equal('error' in parseNavTool({ type: 'flexible', result: { toolName: 'other', arguments: {} } }), true);
  assert.equal('error' in parseNavTool({ type: 'flexible', result: { toolName: 'submitNavText', arguments: { items: [] } } }), true);
});

function strictProblems(node: unknown, at = '$'): string[] {
  if (Array.isArray(node)) return node.flatMap((item, index) => strictProblems(item, `${at}[${index}]`));
  if (!node || typeof node !== 'object') return [];
  const schema = node as Record<string, unknown>;
  const problems: string[] = [];
  if (schema.type === 'object') {
    const properties = schema.properties as Record<string, unknown> | undefined;
    if (!properties) problems.push(`${at}: object without properties`);
    if (schema.additionalProperties !== false) problems.push(`${at}: additionalProperties is not false`);
    if (properties && JSON.stringify([...(schema.required as string[] ?? [])].sort()) !== JSON.stringify(Object.keys(properties).sort())) problems.push(`${at}: required is not every property`);
  }
  for (const [key, value] of Object.entries(schema)) problems.push(...strictProblems(value, `${at}.${key}`));
  return problems;
}

const PLATFORM_STRICT = new URL('../../../../../../../collab-workspace/collab-llm/src/helpers/strictToolSchema.ts', import.meta.url);

test('the submitNavText schema requires each id and each missing language, and an item without a description has no description key', async () => {
  const schema = navToolSchema(missing, list) as any;
  assert.deepEqual(strictProblems(schema), []);
  assert.deepEqual(schema.properties.items.required, ['orders', 'external_systems']);
  assert.deepEqual(schema.properties.items.properties.orders.required, ['label', 'description']);
  assert.deepEqual(Object.keys(schema.properties.items.properties.external_systems.properties), ['label']);
  assert.deepEqual(schema.properties.items.properties.orders.properties.label.required, ['pt-BR']);
  assert.equal(schema.properties.pages.properties.orders.properties.title.additionalProperties, false);
  if (existsSync(PLATFORM_STRICT)) {
    const { strictIncompatibilityReason } = await import(PLATFORM_STRICT.href) as { strictIncompatibilityReason: (schema: Record<string, unknown>) => string | null };
    assert.equal(strictIncompatibilityReason(schema), null);
  }
  const prompt = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');
  const repair = readFileSync(new URL('./promptRepair.md', import.meta.url), 'utf8');
  assert.match(prompt, /^<!-- modelType: general -->/u);
  assert.match(prompt, /x-tool-strict: true/u);
  assert.match(repair, /^<!-- modelType: general -->/u);
});
