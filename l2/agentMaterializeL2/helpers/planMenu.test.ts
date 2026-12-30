/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/planMenu.test.ts" enhancement="_blank"/>

/** d2_394: menu, actors, explanation and outside systems of the invented tool club of frontend20. No model. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { frontendPlanInfo, m4MenuFromPlan, readM4Menu, readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { m4OutsideSystemsSection, pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { configInfo, loadM4Finalize, menuInfo, type M4FinalizePort } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { help65Link, help65ModelInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/input.js';
import { help65HumanPrompt, help65NeedsModel, helpFileFromAnswer } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { BACKEND_PLAN_FILE, FRONTEND_PLAN_FILE, type FrontendPlanFile, type PlanPage } from '/_102035_/l2/solution/plan/types.js';

const answer = JSON.parse(readFileSync(new URL('../../agentPlannerL2/steps/frontend20/fixtures/toolClub/answer.json', import.meta.url), 'utf8'));
const defs = (folder: string) => readFileSync(new URL(`../steps/finalize70/fixtures/reembolsoDespesas/l2/reembolsoDespesas/web/${folder}/inicio.defs.ts`, import.meta.url), 'utf8');
const identity = { project: 900001, module: 'toolClub' };
const pages = planFromAnswer(answer.pages as FrontendAnswerPage[]).pages as PlanPage[];
const plan: FrontendPlanFile = { schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages, withoutScreen: [] };
const IDS = pages.map(page => page.pageId);
const key = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;

/** An in-memory module, also installed as `mls.stor` for the readers that use the Studio port. */
function studio(files: Array<[Ns5FileInfo, string]>): M4FinalizePort {
  const stored = new Map(files.map(([info, text]) => [key(info), { ...info, text }]));
  (globalThis as any).mls = {
    actualProject: identity.project,
    stor: { files: Object.fromEntries([...stored].map(([name, file]) => [name, { ...file, getValueInfo: async () => ({ content: file.text }) }])), getKeyToFile: key },
  };
  return {
    exists: info => stored.has(key(info)),
    read: async info => stored.get(key(info))!.text,
    readJson: async <T>(info: Ns5FileInfo) => (stored.has(key(info)) ? JSON.parse(stored.get(key(info))!.text) as T : null),
    writeText: async () => { throw new Error('nothing is written'); },
    writeJson: async () => { throw new Error('nothing is written'); },
  };
}

const l4 = (shortName: string, extension: '.json' | '.defs.ts', folder = 'toolClub'): Ns5FileInfo => ({ project: identity.project, level: 4, folder, shortName, extension });
const moduleDefs = (languages: string[]): [Ns5FileInfo, string] => [l4('module', '.defs.ts'), `export const data = ${JSON.stringify({ productLanguages: languages, userLanguage: languages[0], title: 'Club' })} as const;\n`];
const planFile: [Ns5FileInfo, string] = [frontendPlanInfo(identity), JSON.stringify(plan)];

function finalizeFiles(extra: Array<[Ns5FileInfo, string]>): Array<[Ns5FileInfo, string]> {
  return [
    [m4OwnedFile(identity, 'input'), JSON.stringify({ accepted: IDS, pages: [] })],
    ...IDS.flatMap(pageId => [
      [m4DefsInfo(identity, 'desktop', pageId), defs('desktop/page11')],
      [m4DefsInfo(identity, 'shared', pageId), defs('shared')],
      [pageSourceInfo(identity, pageId, 'desktop'), '// page\n'],
    ] as Array<[Ns5FileInfo, string]>),
    [configInfo(identity.project), JSON.stringify({ projects: { 900001: { modules: [] } } })],
    moduleDefs(['pt-BR']),
    ...extra,
  ];
}

test('the plan gives order, label, icon, actors and journeys in the shape of menu.json', () => {
  const menu = m4MenuFromPlan(plan);
  assert.deepEqual(menu.tree, pages.map(page => ({ id: page.pageId, kind: 'page', label: page.label, icon: page.icon })));
  assert.equal(IDS.at(-1), 'settings');
  for (const [key_, ids] of Object.entries(menu.authorities)) {
    assert.deepEqual(ids, pages.filter(page => page.actors.includes(key_.slice('actor:'.length))).map(page => page.pageId));
  }
  assert.ok(pages.some(page => page.actors.length === 2));
  for (const page of pages) for (const action of page.does) for (const ref of action.steps) assert.ok(menu.meta.journeys[ref.split('.')[0]].includes(page.pageId));
});

test('another schema version is an error with the file name; without the plan, menu.json is read as it is; without either, null', async () => {
  await assert.rejects(readM4Plan(identity, studio([[frontendPlanInfo(identity), '{"schemaVersion":"x"}']])), new RegExp(`M4_PLAN_VERSION: .*${FRONTEND_PLAN_FILE}\\.json`, 'u'));
  const menu = { tree: [], authorities: {} };
  const withMenu = studio([[menuInfo(identity), JSON.stringify(menu)]]);
  assert.equal(await readM4Plan(identity, withMenu), null);
  assert.deepEqual(await readM4Menu(identity, withMenu), menu);
  const empty = studio([]);
  assert.equal(await readM4Plan(identity, empty), null);
  assert.equal(await readM4Menu(identity, empty), null);
});

test('without the plan, backend.json present names the missing frontend plan', async () => {
  const withBackend = studio([[l4(BACKEND_PLAN_FILE, '.json'), '']]);
  const missing = new RegExp(`M4_PLAN_MISSING: .*${FRONTEND_PLAN_FILE}\\.json`, 'u');
  await assert.rejects(readM4Plan(identity, withBackend), missing);
  await assert.rejects(readM4Menu(identity, withBackend), missing);
  await assert.rejects(loadM4Finalize(identity, studio(finalizeFiles([[l4(BACKEND_PLAN_FILE, '.json'), '']]))), missing);
});

test('finalize70: menu, landings and short description come from the plan', async () => {
  const loaded = await loadM4Finalize(identity, studio(finalizeFiles([planFile])));
  const navigation = loaded.entry.navigation as Array<{ id: string; label: string; icon: string; description: string; actors: string[] }>;
  assert.deepEqual(navigation.map(item => [item.id, item.label.split(' · ')[0], item.icon, item.description, [...item.actors].sort()]),
    pages.map(page => [page.pageId, page.label, page.icon, page.explain.short, [...page.actors].sort()]));
  for (const landing of loaded.entry.landings as Array<{ actorId: string; pageId: string }>) {
    assert.equal(landing.pageId, pages.find(page => page.actors.includes(landing.actorId))!.pageId);
  }
  assert.ok(!loaded.problems.includes('M4_MENU_MISSING'));
});

test('finalize70: without plan and without menu it warns', async () => {
  const loaded = await loadM4Finalize(identity, studio(finalizeFiles([])));
  assert.ok(loaded.problems.includes('M4_MENU_MISSING'));
});

test('help65: with one language the explanation is copied and there is no call', async () => {
  studio([planFile, moduleDefs(['pt-BR'])]);
  const linked = await help65Link(identity, []);
  const input = await help65ModelInput(identity, linked, 'prompt');
  assert.equal(help65NeedsModel(linked.pages, input.languages), false);
  const file = helpFileFromAnswer(linked.pages, { pages: [] }, input.userLanguage);
  assert.deepEqual(Object.keys(file.pages), IDS);
  assert.deepEqual(file.pages[IDS[0]], [{ stepId: 'page', title: { 'pt-BR': pages[0].explain.short }, text: { 'pt-BR': pages[0].explain.more } }]);
});

test('help65: with two languages the explanation goes into the translation request', async () => {
  studio([planFile, moduleDefs(['pt-BR', 'en-US'])]);
  const linked = await help65Link(identity, []);
  const input = await help65ModelInput(identity, linked, 'prompt');
  assert.equal(help65NeedsModel(linked.pages, input.languages), true);
  const human = help65HumanPrompt(input, linked.pages);
  assert.ok(human.includes(pages[0].explain.more));
  assert.ok(human.includes(`- 1. page of page ${IDS[0]}`));
});

test('outside systems come from the see actions of the plan', () => {
  const integration = `export const data = ${JSON.stringify({
    externalSystems: [{ id: 'maps', title: 'Maps' }, { id: 'pay', title: 'Pay' }],
    connections: [
      { connectionId: 'maps', operationId: 'find', direction: 'call', effect: 'read', entityRefs: ['Place'] },
      { connectionId: 'pay', operationId: 'charge', direction: 'call', effect: 'list', entityRefs: ['Invoice'] },
    ],
  })} as const;\n`;
  const of = (sees: string[]) => m4OutsideSystemsSection('toolClub', 'lend', null, integration, sees).join('\n');
  assert.match(of(['maps.find']), /- Maps;/u);
  assert.doesNotMatch(of(['maps.find']), /Pay/u);
  assert.match(of(['Invoice.locate.byText']), /- Pay;/u);
  assert.equal(of(['Implement.locate.byText']), '');
});
