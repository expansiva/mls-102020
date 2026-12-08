/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyHelpAnswer, applyMenuAnswer, helpHumanPrompt, helpQueueItem, menuHumanPrompt, menuQueueItem,
} from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { NAV_SCHEMA_VERSION, type NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';

const list: Nav67List = {
  items: [{ id: 'home', label: 'Home', description: 'Start' }],
  pages: [{ pageId: 'home', title: 'Home' }],
};

const navigation: NavFile = {
  schemaVersion: NAV_SCHEMA_VERSION,
  languages: ['en'],
  userLanguage: 'en',
  items: { home: { label: { en: 'Home' }, description: { en: 'Start' } } },
  pages: { home: { title: { en: 'Home' } } },
};

const help: HelpFile = {
  schemaVersion: '2026-12-06-help-v1',
  pages: { home: [{ stepId: 'open', title: { en: 'Open' }, text: { en: 'Open the page.' } }] },
};

const base = { project: 102047, module: 'slack', requested: ['es'] };

function esBlock(sourceKey: string, lines: string[]): string {
  const decl = ['const pageMessage_es = {', ...lines, '};'].join('\n');
  return [
    '/// **collab_i18n_start**',
    `const pageMessage_en = { ${sourceKey}: 'x' };`,
    decl,
    'type PageMessageType = typeof pageMessage_en;',
    "const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'es': pageMessage_es };",
    '/// **collab_i18n_end**',
  ].join('\n');
}

test('the queue gains a menu when the module has the Materialize receipt, and help when help.json exists', () => {
  const menu = menuQueueItem({ ...base, hasMaterializeReceipt: true, list, navigation });
  const helpItem = helpQueueItem({ ...base, help });
  assert.equal(menu?.kind, 'menu');
  assert.deepEqual(menu?.languages, ['es']);
  assert.equal(menu?.project, 102047);
  assert.equal(menu?.module, 'slack');
  assert.equal(helpItem?.kind, 'help');
  assert.deepEqual(helpItem?.languages, ['es']);
});

test('without the receipt and without help.json the queue gains neither', () => {
  assert.equal(menuQueueItem({ ...base, hasMaterializeReceipt: false, list, navigation: null }), null);
  assert.equal(helpQueueItem({ ...base, help: null }), null);
});

test('a menu already in es, and a help already in es, stay out of the queue', () => {
  const doneNav: NavFile = {
    ...navigation,
    languages: ['en', 'es'],
    items: { home: { label: { en: 'Home', es: 'Inicio' }, description: { en: 'Start', es: 'Começo' } } },
    pages: { home: { title: { en: 'Home', es: 'Inicio' } } },
  };
  const doneHelp: HelpFile = {
    ...help,
    pages: { home: [{ stepId: 'open', title: { en: 'Open', es: 'Abrir' }, text: { en: 'Open the page.', es: 'Abra a página.' } }] },
  };
  assert.equal(menuQueueItem({ ...base, hasMaterializeReceipt: true, list, navigation: doneNav }), null);
  assert.equal(helpQueueItem({ ...base, help: doneHelp }), null);
});

test('a good menu answer writes es and keeps en; a good help answer does the same', () => {
  const menuPayload = {
    type: 'flexible',
    result: { i18n: esBlock("homeLabel: 'Home', homeDescription: 'Start', homeTitle: 'Home'", ["homeLabel: 'Inicio',", "homeDescription: 'Começo',", "homeTitle: 'Inicio',"]) },
  };
  const menu = applyMenuAnswer({
    attempt: 1, payload: menuPayload, project: 102047, module: 'slack', list, missing: ['es'],
    existing: navigation, productLanguages: ['en', 'es'], userLanguage: 'en',
  });
  assert.equal(menu.action, 'write');
  if (menu.action !== 'write') return;
  const nav = menu.file as NavFile;
  assert.equal(nav.items.home.label.es, 'Inicio');
  assert.equal(nav.items.home.label.en, 'Home');
  assert.equal(nav.pages.home.title.en, 'Home');

  const helpPayload = {
    type: 'flexible',
    result: { i18n: esBlock("home__openTitle: 'Open', home__openText: 'Open the page.'", ["home__openTitle: 'Abrir',", "home__openText: 'Abra a página.',"]) },
  };
  const helped = applyHelpAnswer({
    attempt: 1, payload: helpPayload, project: 102047, module: 'slack',
    steps: [{ pageId: 'home', stepId: 'open', title: 'Open', text: 'Open the page.' }],
    missing: ['es'], existing: help, userLanguage: 'en',
  });
  assert.equal(helped.action, 'write');
  if (helped.action !== 'write') return;
  const file = helped.file as HelpFile;
  assert.equal(file.pages.home[0].title.es, 'Abrir');
  assert.equal(file.pages.home[0].title.en, 'Open');
});

test('a bad answer repairs once and fails on the second try', () => {
  const payload = { type: 'flexible', result: { i18n: 'not a block' } };
  const first = applyMenuAnswer({
    attempt: 1, payload, project: 102047, module: 'slack', list, missing: ['es'],
    existing: navigation, productLanguages: ['en', 'es'], userLanguage: 'en',
  });
  assert.equal(first.action, 'repair');
  if (first.action !== 'repair') return;
  assert.equal(first.call.attempt, 2);
  assert.ok(first.call.diagnostic.length > 0);
  const second = applyMenuAnswer({
    attempt: first.call.attempt, payload, project: 102047, module: 'slack', list, missing: ['es'],
    existing: navigation, productLanguages: ['en', 'es'], userLanguage: 'en',
  });
  assert.equal(second.action, 'fail');
  if (second.action !== 'fail') return;
  assert.equal(second.diagnostic, first.call.diagnostic);

  const helpFirst = applyHelpAnswer({
    attempt: 1, payload, project: 102047, module: 'slack',
    steps: [{ pageId: 'home', stepId: 'open', title: 'Open', text: 'Open the page.' }],
    missing: ['es'], existing: help, userLanguage: 'en',
  });
  assert.equal(helpFirst.action, 'repair');
  const helpSecond = applyHelpAnswer({
    attempt: 2, payload, project: 102047, module: 'slack',
    steps: [{ pageId: 'home', stepId: 'open', title: 'Open', text: 'Open the page.' }],
    missing: ['es'], existing: help, userLanguage: 'en',
  });
  assert.equal(helpSecond.action, 'fail');
});

test('the prompt is the block from s1', () => {
  const menu = menuHumanPrompt('en', list, ['es']);
  assert.match(menu, /homeLabel: "Home"/u);
  assert.match(menu, /Add languages: es/u);
  const helped = helpHumanPrompt('en', [{ pageId: 'home', stepId: 'open', title: 'Open', text: 'Open the page.' }], ['es']);
  assert.match(helped, /home__openTitle: "Open"/u);
  assert.match(helped, /Add languages: es/u);
});
