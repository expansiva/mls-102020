/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/helpTranslate.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { navAddLanguageSystemPrompt } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import { gateHelpTranslate, helpFileWithLanguage, helpSourceBlock, helpTranslateSteps, parseHelpBlock } from '/_102020_/l2/agentMaterializeL2/helpers/helpTranslate.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { NAV_SCHEMA_VERSION, gateNav, nav67SourceBlock, navFileWithLanguage, parseNavBlock, type NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

const SLACK_NAV = new URL('../../../../mls-102047/l2/slack/web/navigation.json', import.meta.url);
const SLACK_HELP = new URL('../../../../mls-102047/l2/slack/web/help.json', import.meta.url);
const AGENDA_NAV = new URL('../../../../mls-102047/l2/agendaClinica/web/navigation.json', import.meta.url);
/** sha256 of `navAddLanguageSystemPrompt()` before this step. The model still receives this text. */
const SYSTEM_PROMPT_SHA = 'b9683f10fa581d462586b85f817a9c8d622e9647b58483503dfe08d45a4939d3';

function listFromNav(file: NavFile): Nav67List {
  return {
    items: Object.entries(file.items).map(([id, item]) => {
      const row: Nav67List['items'][number] = { id, label: item.label.en };
      if (item.description?.en) row.description = item.description.en;
      return row;
    }),
    pages: Object.entries(file.pages).map(([pageId, page]) => ({ pageId, title: page.title.en })),
  };
}

function answerBlock(source: string, lines: string[]): string {
  const decl = ['const pageMessage_es = {', ...lines, '};'].join('\n');
  return source
    .replace('/// **collab_i18n_end**', `${decl}\n/// **collab_i18n_end**`)
    .replace(
      "const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en };",
      "const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'es': pageMessage_es };",
    );
}

test('the translator and nav67 read one system prompt, the same text as before', () => {
  const prompt = navAddLanguageSystemPrompt();
  assert.equal(createHash('sha256').update(prompt).digest('hex'), SYSTEM_PROMPT_SHA);
  const agent = readFileSync(new URL('../../aura/agentManageLanguages/agentAddLanguage.ts', import.meta.url), 'utf8');
  assert.equal(agent.includes('const system1'), false);
  assert.match(agent, /addLanguageSystemPrompt\(skilli18n\)/u);
});

test('the slack menu gains es and keeps en and pt-BR', () => {
  const existing = JSON.parse(readFileSync(SLACK_NAV, 'utf8')) as NavFile;
  const list = listFromNav(existing);
  const source = nav67SourceBlock({ moduleTitle: 'slack', userLanguage: 'en', missing: ['es'], items: list.items, pages: list.pages });
  const lines: string[] = [];
  for (const item of list.items) {
    lines.push(`${item.id}Label: ${JSON.stringify(`ES ${item.label}`)},`);
    if (item.description) lines.push(`${item.id}Description: ${JSON.stringify(`ES ${item.description}`)},`);
  }
  for (const page of list.pages) lines.push(`${page.pageId}Title: ${JSON.stringify(`ES ${page.title}`)},`);
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: answerBlock(source, lines), fileReference: 'l2/web/navigation.json' } }, list, ['es']);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateNav(list, ['es'], parsed), []);
  const file = navFileWithLanguage(existing, ['en', 'pt-BR', 'es'], 'en', list, parsed);
  assert.equal(file.items.bot.label.en, existing.items.bot.label.en);
  assert.equal(file.items.bot.label['pt-BR'], existing.items.bot.label['pt-BR']);
  assert.equal(file.items.bot.label.es, `ES ${existing.items.bot.label.en}`);
  assert.equal(file.items.bot.description?.['pt-BR'], existing.items.bot.description?.['pt-BR']);
  assert.equal(file.pages.conversations.title['pt-BR'], existing.pages.conversations.title['pt-BR']);
  assert.equal(file.pages.conversations.title.es, `ES ${existing.pages.conversations.title.en}`);
  assert.deepEqual(file.languages, ['en', 'pt-BR', 'es']);
});

test('a module without navigation.json is born from the source list', () => {
  assert.equal(existsSync(AGENDA_NAV), false);
  const list: Nav67List = {
    items: [{ id: 'agenda', label: 'Agenda', description: 'Day view.' }],
    pages: [{ pageId: 'agenda', title: 'Agenda' }],
  };
  const source = nav67SourceBlock({ moduleTitle: 'agendaClinica', userLanguage: 'en', missing: ['es'], items: list.items, pages: list.pages });
  const lines = [
    'agendaLabel: "Agenda del día",',
    'agendaDescription: "Vista del día.",',
    'agendaTitle: "Agenda del día",',
  ];
  const parsed = parseNavBlock({ type: 'flexible', result: { i18n: answerBlock(source, lines), fileReference: 'l2/web/navigation.json' } }, list, ['es']);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  const file = navFileWithLanguage(null, ['en', 'es'], 'en', list, parsed);
  assert.equal(file.schemaVersion, NAV_SCHEMA_VERSION);
  assert.equal(file.userLanguage, 'en');
  assert.deepEqual(file.languages, ['en', 'es']);
  assert.equal(file.items.agenda.label.en, 'Agenda');
  assert.equal(file.items.agenda.label.es, 'Agenda del día');
  assert.equal(file.items.agenda.description?.en, 'Day view.');
  assert.equal(file.pages.agenda.title.en, 'Agenda');
});

test('the slack help gains es and keeps the languages already in the file', () => {
  const existing = JSON.parse(readFileSync(SLACK_HELP, 'utf8')) as HelpFile;
  const steps = helpTranslateSteps(existing, 'en');
  assert.ok(steps.length > 1);
  const source = helpSourceBlock('en', steps);
  const lines = steps.flatMap(step => [
    `${step.pageId}__${step.stepId}Title: ${JSON.stringify(`ES ${step.title}`)},`,
    `${step.pageId}__${step.stepId}Text: ${JSON.stringify(`ES ${step.text}`)},`,
  ]);
  const parsed = parseHelpBlock({ type: 'flexible', result: { i18n: answerBlock(source, lines), fileReference: 'l2/web/help.json' } }, steps, ['es']);
  assert.ok(!('error' in parsed));
  if ('error' in parsed) return;
  assert.deepEqual(gateHelpTranslate(steps, ['es'], parsed), []);
  const file = helpFileWithLanguage(existing, 'en', parsed);
  const bot = file.pages.bot[0];
  const prior = existing.pages.bot[0];
  assert.equal(bot.title.en, prior.title.en);
  assert.equal(bot.title['pt-BR'], prior.title['pt-BR']);
  assert.equal(bot.title.es, `ES ${prior.title.en}`);
  assert.equal(bot.text['pt-BR'], prior.text['pt-BR']);
  assert.equal(bot.text.es, `ES ${prior.text.en}`);
  assert.equal(file.pages.conversations.length, existing.pages.conversations.length);
});

test('an answer that still carries the untranslated marker is refused', () => {
  const list: Nav67List = { items: [{ id: 'agenda', label: 'Agenda' }], pages: [{ pageId: 'agenda', title: 'Agenda' }] };
  const source = nav67SourceBlock({ moduleTitle: 'agendaClinica', userLanguage: 'en', missing: ['es'], items: list.items, pages: list.pages });
  const marked = answerBlock(source, ['agendaLabel: "Agenda",', 'agendaTitle: "Agenda",']).replace(
    'const pageMessage_es = {',
    'const pageMessage_es = { // collab_untranslated',
  );
  const nav = parseNavBlock({ type: 'flexible', result: { i18n: marked, fileReference: 'l2/web/navigation.json' } }, list, ['es']);
  assert.ok('error' in nav);
  if (!('error' in nav)) return;
  assert.match(nav.error, /NAV_UNTRANSLATED/u);

  const helpSteps = [{ pageId: 'bot', stepId: 'registerTheBot', title: 'Register the bot', text: 'Register it here.' }];
  const helpSource = helpSourceBlock('en', helpSteps);
  const helpMarked = answerBlock(helpSource, [
    'bot__registerTheBotTitle: "Registrar",',
    'bot__registerTheBotText: "Regístralo aquí.",',
  ]).replace('const pageMessage_es = {', 'const pageMessage_es = { // collab_untranslated');
  const help = parseHelpBlock({ type: 'flexible', result: { i18n: helpMarked, fileReference: 'l2/web/help.json' } }, helpSteps, ['es']);
  assert.ok('error' in help);
  if (!('error' in help)) return;
  assert.match(help.error, /HELP_UNTRANSLATED/u);
});
