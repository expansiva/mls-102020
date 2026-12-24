/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { helpFileWithLanguage, helpSourceBlock, helpTranslateSteps, parseHelpBlock } from '/_102020_/l2/agentMaterializeL2/helpers/helpTranslate.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import {
  configInfo, helpInfo, menuInfo, moduleDefsInfo, navigationTextInfo, type M4FinalizePort,
} from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { HELP_SCHEMA_VERSION, type HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { nav67SourceBlock, navFileWithLanguage, parseNavBlock, type NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { L5_NOT_RECOMPOSED } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';
import { helpWithoutLanguage, navWithoutLanguage, refuseSourceLanguage, removeMenuHelpThenFinalize, removeOpeningIntents, removeStatusIntent, removeStatusText } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.js';

const SLACK_NAV = new URL('../../../agentMaterializeL2/helpers/fixtures/d2_305/slack/navigation.json', import.meta.url);
const SLACK_HELP = new URL('../../../agentMaterializeL2/helpers/fixtures/d2_305/slack/help.json', import.meta.url);
const root = new URL('../../../agentMaterializeL2/steps/finalize70/fixtures/reembolsoDespesas/', import.meta.url);
const disk = (path: string) => readFileSync(new URL(path, root), 'utf8');
const identity = { project: 102047, module: 'reembolsoDespesas' };
const pageId = 'minhas_despesas';
const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder}/${info.shortName}${info.extension}`;

function answerBlock(source: string, lines: string[]): string {
  const decl = ['const pageMessage_es = {', ...lines, '};'].join('\n');
  return source
    .replace('/// **collab_i18n_end**', `${decl}\n/// **collab_i18n_end**`)
    .replace(
      "const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en };",
      "const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'es': pageMessage_es };",
    );
}

function listFromNav(file: NavFile): Nav67List {
  return {
    items: Object.entries(file.items).map(([id, item]) => {
      const row: Nav67List['items'][number] = { id, label: item.label.en };
      if (item.description?.en) row.description = item.description.en;
      return row;
    }),
    pages: Object.entries(file.pages).map(([id, page]) => ({ pageId: id, title: page.title.en })),
  };
}

test('removing es and putting it back leaves the slack menu and help equal', () => {
  const navExisting = JSON.parse(readFileSync(SLACK_NAV, 'utf8')) as NavFile;
  const list = listFromNav(navExisting);
  const navSource = nav67SourceBlock({ moduleTitle: 'slack', userLanguage: 'en', missing: ['es'], items: list.items, pages: list.pages });
  const navLines: string[] = [];
  for (const item of list.items) {
    navLines.push(`${item.id}Label: ${JSON.stringify(`ES ${item.label}`)},`);
    if (item.description) navLines.push(`${item.id}Description: ${JSON.stringify(`ES ${item.description}`)},`);
  }
  for (const page of list.pages) navLines.push(`${page.pageId}Title: ${JSON.stringify(`ES ${page.title}`)},`);
  const navParsed = parseNavBlock({ type: 'flexible', result: { i18n: answerBlock(navSource, navLines), fileReference: 'l2/web/navigation.json' } }, list, ['es']);
  assert.ok(!('error' in navParsed));
  if ('error' in navParsed) return;
  const navWithEs = navFileWithLanguage(navExisting, ['en', 'pt-BR', 'es'], 'en', list, navParsed);
  const navBack = navFileWithLanguage(navWithoutLanguage(navWithEs, ['es']), navWithEs.languages, 'en', list, navParsed);
  assert.deepEqual(navBack, navWithEs);
  assert.equal(navWithoutLanguage(navWithEs, ['es']).items.bot.label.es, undefined);
  assert.equal(navWithoutLanguage(navWithEs, ['en']).items.bot.label.en, navWithEs.items.bot.label.en);

  const helpExisting = JSON.parse(readFileSync(SLACK_HELP, 'utf8')) as HelpFile;
  const steps = helpTranslateSteps(helpExisting, 'en');
  const helpSource = helpSourceBlock('en', steps);
  const helpLines = steps.flatMap(step => [
    `${step.pageId}__${step.stepId}Title: ${JSON.stringify(`ES ${step.title}`)},`,
    `${step.pageId}__${step.stepId}Text: ${JSON.stringify(`ES ${step.text}`)},`,
  ]);
  const helpParsed = parseHelpBlock({ type: 'flexible', result: { i18n: answerBlock(helpSource, helpLines), fileReference: 'l2/web/help.json' } }, steps, ['es']);
  assert.ok(!('error' in helpParsed));
  if ('error' in helpParsed) return;
  const helpWithEs = helpFileWithLanguage(helpExisting, 'en', helpParsed);
  const helpBack = helpFileWithLanguage(helpWithoutLanguage(helpWithEs, 'en', ['es']), 'en', helpParsed);
  assert.deepEqual(helpBack, helpWithEs);
  assert.equal(refuseSourceLanguage('en', ['es', 'en']), 'refused: en is the source language and is not removed');
  const refusal = /^(?:refused|failed):/u;
  assert.match(refuseSourceLanguage('en', ['es', 'en']) ?? '', refusal);
  assert.match(refuseSourceLanguage('', ['es']) ?? '', refusal);
  assert.equal(refuseSourceLanguage('', ['es']), 'refused: the module has no source language');
});

function helpFile(): HelpFile {
  return {
    schemaVersion: HELP_SCHEMA_VERSION,
    pages: {
      [pageId]: [{ stepId: 'enviar', title: { 'pt-BR': 'Enviar', 'es-ES': 'Enviar gasto' }, text: { 'pt-BR': 'Envie.', 'es-ES': 'Envíe.' } }],
    },
  };
}

async function memory(): Promise<M4FinalizePort & { files: Map<string, string> }> {
  const files = new Map<string, string>();
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  put(m4OwnedFile(identity, 'input'), JSON.stringify({ accepted: [pageId], pages: [] }));
  put(m4DefsInfo(identity, 'desktop', pageId), disk(`l2/reembolsoDespesas/web/desktop/page11/${pageId}.defs.ts`));
  put(m4DefsInfo(identity, 'shared', pageId), disk(`l2/reembolsoDespesas/web/shared/${pageId}.defs.ts`));
  put(pageSourceInfo(identity, pageId, 'desktop'), `// ${pageId}\n`);
  put(menuInfo(identity), disk('l4/reembolsoDespesas/pool/l2/web/menu.json'));
  put(moduleDefsInfo(identity), disk('l4/reembolsoDespesas/module.defs.ts'));
  const label = { 'pt-BR': 'Minhas despesas', 'es-ES': 'Mis gastos' };
  const nav: NavFile = {
    schemaVersion: '2026-12-07-nav-v1',
    languages: ['pt-BR', 'es-ES'],
    userLanguage: 'pt-BR',
    items: { [pageId]: { label, description: { 'pt-BR': 'Lista', 'es-ES': 'Lista de gastos' } } },
    pages: { [pageId]: { title: { ...label } } },
  };
  put(navigationTextInfo(identity), JSON.stringify(nav));
  put(helpInfo(identity), JSON.stringify(helpFile()));
  const config = { projects: { 102047: { type: 'client', modules: [{ moduleId: 'reembolsoDespesas', basePath: '/reembolsoDespesas', languages: ['pt-BR'] }] } } };
  put(configInfo(102047), `${JSON.stringify(config, null, 2)}\n`);
  return {
    files,
    exists: info => files.has(key(info)),
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`missing ${key(info)}`); return text; },
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
  };
}

test('after the maps lose es-ES, runM4Finalize drops that language from the menu', async () => {
  const port = await memory();
  const result = await removeMenuHelpThenFinalize(identity, ['es-ES'], port);
  assert.equal(result.ran, true);
  const nav = JSON.parse(port.files.get(key(navigationTextInfo(identity)))!) as NavFile;
  assert.equal(nav.items[pageId].label['es-ES'], undefined);
  assert.equal(nav.items[pageId].label['pt-BR'], 'Minhas despesas');
  const help = JSON.parse(port.files.get(key(helpInfo(identity)))!) as HelpFile;
  assert.equal(help.pages[pageId][0].title['es-ES'], undefined);
  assert.equal(help.pages[pageId][0].title['pt-BR'], 'Enviar');
  const entry = JSON.parse(port.files.get(key(configInfo(102047)))!).projects['102047'].modules[0];
  const item = entry.navigation.find((row: { id: string }) => row.id === pageId);
  assert.equal(item.labels['es-ES'], undefined);
  assert.equal(item.labels['pt-BR'], 'Minhas despesas');
});

test('the source language is refused and the files stay', async () => {
  const port = await memory();
  const beforeNav = port.files.get(key(navigationTextInfo(identity)));
  await assert.rejects(() => removeMenuHelpThenFinalize(identity, ['pt-BR'], port), /refused: pt-BR is the source language and is not removed/u);
  assert.equal(port.files.get(key(navigationTextInfo(identity))), beforeNav);
});

const removeContext = { message: { orderAt: 'm1', threadId: 'thread-1', content: 'user said' } } as mls.msg.ExecutionContext;

test('maps written and no screen returns the status message and a completed result step', () => {
  const text = removeStatusText(['es'], true, true, true);
  assert.equal(text, 'es removed from navigation.json and help.json. l5 recomposed');
  const status = removeStatusIntent('agentRemoveLanguage', 'thread-1', 'user said', text);
  const screens = { type: 'add-message-ai' as const, request: { action: 'addMessageAI' as const, agentName: 'agentRemoveLanguage', inputAI: [], taskTitle: 'Remove language', threadId: 'thread-1', userMessage: 'user said', longTermMemory: {} } };
  const intents = removeOpeningIntents([], true, status, screens, removeContext);
  assert.equal(intents.length, 2);
  assert.equal(intents[0], status);
  assert.equal(status.skipRootLLM, true);
  assert.equal(status.request.inputAI[0].content, `<!-- modelType: general -->\n${text}`);
  assert.equal(status.request.inputAI[1].content, text);
  assert.equal(status.request.taskTitle, 'Remove language');
  assert.deepEqual(status.request.longTermMemory, { statusOnly: 'true' });
  const step = intents[1];
  assert.equal(step.type, 'add-step');
  if (step.type !== 'add-step') return;
  assert.equal(step.parentStepId, 1);
  assert.equal(step.messageId, '');
  assert.equal(step.step.type, 'result');
  assert.equal(step.step.status, 'completed');
  assert.equal(step.step.type === 'result' ? step.step.result : '', text);
  const notRecomposed = removeStatusText(['es'], true, false, false);
  assert.equal(notRecomposed, `es removed from navigation.json. ${L5_NOT_RECOMPOSED}`);
});

test('with screens the opening stays the screen intent', () => {
  const status = removeStatusIntent('agentRemoveLanguage', 'thread-1', 'user said', 'ignored');
  const screens = { type: 'add-message-ai' as const, request: { action: 'addMessageAI' as const, agentName: 'agentRemoveLanguage', inputAI: [], taskTitle: 'Remove language', threadId: 'thread-1', userMessage: 'user said', longTermMemory: {} } };
  const path = { languages: ['es'], fileReference: 'l2/web/page.ts' };
  assert.deepEqual(removeOpeningIntents([path], true, status, screens, removeContext), [screens]);
  assert.equal('skipRootLLM' in screens, false);
  assert.throws(() => removeOpeningIntents([], false, status, screens, removeContext), /No find files to remove language/);
});

test('with no screen .ts the maps change and l5 does not', async () => {
  const port = await memory();
  port.files.delete(key(m4OwnedFile(identity, 'input')));
  for (const device of ['desktop', 'mobile'] as const) port.files.delete(key(pageSourceInfo(identity, pageId, device)));
  port.listDefs = () => [pageId];
  const before = port.files.get(key(configInfo(102047)));
  const result = await removeMenuHelpThenFinalize(identity, ['es-ES'], port);
  assert.equal(result.ran, false);
  assert.equal(result.report, L5_NOT_RECOMPOSED);
  assert.equal(port.files.get(key(configInfo(102047))), before);
  const nav = JSON.parse(port.files.get(key(navigationTextInfo(identity)))!) as NavFile;
  assert.equal(nav.items[pageId].label['es-ES'], undefined);
});
