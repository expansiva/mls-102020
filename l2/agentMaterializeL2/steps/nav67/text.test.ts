/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/text.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { nav67Skip, type Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { navAddLanguageSystemPrompt } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import {
  NAV_LABEL_MAX, gateNav, nav67AfterGate, nav67Failure, nav67HumanPrompt, nav67MissingLanguages, nav67SourceBlock, navFileFromAnswer, parseNavBlock, type NavAnswer, type NavModelInput,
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

const input: NavModelInput = {
  moduleTitle: 'Orders',
  userLanguage: 'en',
  missing: nav67MissingLanguages(['en', 'pt-BR'], 'en'),
  items: list.items,
  pages: [{ pageId: 'orders', title: 'Orders', intent: 'See open orders.' }],
};

test('the source block names every item and every page', () => {
  const block = nav67SourceBlock(input);
  assert.match(block, /const pageMessage_en = \{/u);
  assert.match(block, /ordersLabel: "Orders · Clerk"/u);
  assert.match(block, /ordersDescription: "Open orders\."/u);
  assert.match(block, /external_systemsLabel: "Systems"/u);
  assert.doesNotMatch(block, /external_systemsDescription/u);
  assert.match(block, /ordersTitle: "Orders"/u);
  assert.match(block, /collab_i18n_start/u);
  assert.match(block, /collab_i18n_end/u);
});

test('a recorded block with pageMessage_pt_BR becomes the pt-BR maps', () => {
  const recorded = JSON.parse(readFileSync(new URL('../../../../../../todo/projetos/rebuildAll/evidencias/how_s0/d2_297_s7/responses/attempt-1.json', import.meta.url), 'utf8')) as { raw: unknown };
  const menu: Nav67List = {
    items: [
      { id: 'my_tasks', label: 'My tasks', description: 'See tasks.' },
      { id: 'task', label: 'Task', description: 'Open one task.' },
      { id: 'follow_up', label: 'All tasks', description: 'Follow every task.' },
      { id: 'lists', label: 'Lists', description: 'Keep the lists.' },
      { id: 'participants', label: 'Participants', description: 'Show the users.' },
    ],
    pages: [
      { pageId: 'my_tasks', title: 'My tasks' },
      { pageId: 'task', title: 'Task' },
      { pageId: 'follow_up', title: 'All tasks' },
      { pageId: 'lists', title: 'Lists' },
      { pageId: 'participants', title: 'Participants' },
    ],
  };
  const parsed = parseNavBlock(recorded.raw, menu, missing);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateNav(menu, missing, parsed), []);
  assert.equal(Object.keys(parsed.items).length, 5);
  assert.equal(Object.keys(parsed.pages).length, 5);
  assert.equal(parsed.items.my_tasks.label['pt-BR'], 'Minhas tarefas');
  assert.equal(parsed.items.task.label['pt-BR'], 'Tarefa');
  assert.equal(parsed.items.follow_up.label['pt-BR'], 'Todas as tarefas');
  assert.equal(parsed.items.lists.label['pt-BR'], 'Listas');
  assert.equal(parsed.items.participants.label['pt-BR'], 'Participantes');
  assert.equal(parsed.pages.my_tasks.title['pt-BR'], 'Minhas tarefas');
  assert.equal(parsed.pages.task.title['pt-BR'], 'Tarefa');
  assert.equal(parsed.pages.follow_up.title['pt-BR'], 'Todas as tarefas');
  assert.equal(parsed.pages.lists.title['pt-BR'], 'Listas');
  assert.equal(parsed.pages.participants.title['pt-BR'], 'Participantes');
});

test('a recorded block, in the shape of the probe, becomes the maps', () => {
  const source = nav67SourceBlock(input);
  const translated = source.replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'ordersLabel: \'Pedidos · Atendente\',',
      'ordersDescription: \'Pedidos abertos.\',',
      'external_systemsLabel: \'Sistemas\',',
      'ordersTitle: \'Pedidos\',',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: translated, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateNav(list, missing, parsed), []);
  const file = navFileFromAnswer(['en', 'pt-BR'], 'en', list, parsed);
  assert.equal(file.items.orders.label['pt-BR'], 'Pedidos · Atendente');
  assert.equal(file.items.orders.description?.['pt-BR'], 'Pedidos abertos.');
  assert.equal(file.items.external_systems.label['pt-BR'], 'Sistemas');
  assert.equal(file.pages.orders.title['pt-BR'], 'Pedidos');
  assert.equal(file.items.orders.label.en, 'Orders · Clerk');
});

test('a block whose line breaks were escaped twice becomes the same maps', () => {
  const source = nav67SourceBlock(input);
  const translated = source.replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'ordersLabel: \'Pedidos · Atendente\',',
      'ordersDescription: \'Pedidos abertos.\',',
      'external_systemsLabel: \'Sistemas\',',
      'ordersTitle: \'Pedidos\',',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const flat = JSON.stringify(translated).slice(1, -1);
  assert.equal(flat.includes('\n'), false);
  assert.match(flat, /\\n/u);
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: translated, fileReference: 'l2/web/navigation.json' } }, list, missing);
  const fromFlat = parseNavBlock({ type: 'flexible', result: { i18n: flat, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.deepEqual(fromFlat, parsed);
  assert.ok(!('error' in fromFlat));
});

test('a line comment after a value is ignored', () => {
  const source = nav67SourceBlock(input).replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'ordersLabel: \'Pedidos · Atendente\', // untranslated',
      'ordersDescription: \'Pedidos abertos.\', /* keep */',
      'external_systemsLabel: \'Sistemas\',',
      'ordersTitle: \'Pedidos\',',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: source, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateNav(list, missing, parsed), []);
  assert.equal(parsed.items.orders.label['pt-BR'], 'Pedidos · Atendente');
  assert.equal(parsed.items.orders.description?.['pt-BR'], 'Pedidos abertos.');
});

test('a backtick value without interpolation is a string', () => {
  const source = nav67SourceBlock(input).replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'ordersLabel: `Pedidos · Atendente`,',
      'ordersDescription: `Pedidos\\nabertos.`,',
      'external_systemsLabel: `Sistemas`,',
      'ordersTitle: `Pedidos`,',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: source, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateNav(list, missing, parsed), []);
  assert.equal(parsed.items.orders.label['pt-BR'], 'Pedidos · Atendente');
  assert.equal(parsed.items.orders.description?.['pt-BR'], 'Pedidos\nabertos.');
});

test('a backtick value with interpolation is not read and fails the gate', () => {
  const source = nav67SourceBlock(input).replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'ordersLabel: `Pedidos ${x}`,',
      'ordersDescription: \'Pedidos abertos.\',',
      'external_systemsLabel: \'Sistemas\',',
      'ordersTitle: \'Pedidos\',',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: source, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  const errors = gateNav(list, missing, parsed);
  assert.match(errors.join('\n'), /NAV_LANG: orders is missing pt-BR/u);
  assert.equal(nav67AfterGate(1, errors), 'repair');
});

test('a block without a language or without an id fails the gate and schedules the one repair', () => {
  const source = nav67SourceBlock(input);
  const noLanguage = parseNavBlock({ type: 'flexible', result: { i18n: source, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in noLanguage));
  if ('error' in noLanguage) return;
  const languageErrors = gateNav(list, missing, noLanguage);
  assert.match(languageErrors.join('\n'), /NAV_LANG: orders is missing pt-BR/u);
  assert.equal(nav67AfterGate(1, languageErrors), 'repair');
  const droppedId = source.replace(
    '/// **collab_i18n_end**',
    [
      'const pageMessage_pt_br: PageMessageType = {',
      'external_systemsLabel: \'Sistemas\',',
      'ordersTitle: \'Pedidos\',',
      '};',
      '/// **collab_i18n_end**',
    ].join('\n'),
  );
  const noId = parseNavBlock({ type: 'flexible', result: { i18n: droppedId, fileReference: 'l2/web/navigation.json' } }, list, missing);
  assert.ok(!('error' in noId));
  if ('error' in noId) return;
  const idErrors = gateNav(list, missing, noId);
  assert.match(idErrors.join('\n'), /NAV_LANG: orders is missing pt-BR/u);
  assert.equal(nav67AfterGate(1, idErrors), 'repair');
  assert.equal(nav67AfterGate(2, idErrors), 'fail');
});

test('the human message asks for the missing languages and the system prompt is the translator', () => {
  const text = nav67HumanPrompt(input);
  assert.match(text, /Add languages: pt-BR/u);
  assert.match(text, /ordersLabel: "Orders · Clerk"/u);
  const system = navAddLanguageSystemPrompt();
  assert.match(system, /<!-- modelType: translate -->/u);
  assert.match(system, /"type":"flexible"/u);
  assert.match(system, /collab_i18n_start/u);
  const prompt = readFileSync(new URL('./prompt.md', import.meta.url), 'utf8');
  const repair = readFileSync(new URL('./promptRepair.md', import.meta.url), 'utf8');
  assert.match(prompt, /^<!-- modelType: translate -->/u);
  assert.match(repair, /^<!-- modelType: translate -->/u);
});
