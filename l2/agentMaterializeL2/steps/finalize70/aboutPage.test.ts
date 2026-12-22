/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/aboutPage.test.ts" enhancement="_blank"/>

// l2_d2_376 s4: the "About" page and its menu item, over the real reembolsoDespesas fixtures in memory.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { buildRoutesFromModuleConfig } from '/_102034_/l1/server/layer_1_external/frontend/appRegistry.js';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { aboutJourneyInfo, configInfo, helpInfo, menuInfo, moduleDefsInfo, runM4Finalize, type M4FinalizePort } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { navigationInfo, nav67ListFromEntry } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { recomposeAfterAddLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';
import { applyMenuAnswer } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.js';
import { removeMenuHelpThenFinalize } from '/_102020_/l2/aura/agentManageLanguages/helpers/removeLanguageMaps.js';
import { p2NavigationOfModule } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';

const root = new URL('./fixtures/reembolsoDespesas/', import.meta.url);
const disk = (path: string) => readFileSync(new URL(path, root), 'utf8');
const identity = { project: 102047, module: 'reembolsoDespesas' };
const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder}/${info.shortName}${info.extension}`;
const PAGES = ['despesas_aprovadas', 'despesas_da_equipe', 'inicio', 'minhas_despesas'];
const DESKTOP = key(pageSourceInfo(identity, 'about', 'desktop'));
const MOBILE = key(pageSourceInfo(identity, 'about', 'mobile'));
const CONFIG = key(configInfo(102047));

const HARD = 'Uma `crase`, ${nada}, \\ barra, \\n literal, <script>x</script> e </p>.\nSegunda linha.';
const literal = (name: string, value: unknown) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const;\n`;
const journey = (kind = 'explain') => literal('aboutModuleJourney', {
  journeyId: 'aboutModule',
  business: { actorRef: 'colaborador', title: 'Sobre', steps: [{ stepId: 'why', kind, title: 'Para quê', description: HARD }] },
});
const help = (languages: Record<string, { title: string; text: string }>) => ({
  schemaVersion: '2026-12-06-help-v1',
  pages: {
    about: [{
      stepId: 'why',
      title: Object.fromEntries(Object.entries(languages).map(([code, row]) => [code, row.title])),
      text: Object.fromEntries(Object.entries(languages).map(([code, row]) => [code, row.text])),
    }],
  },
});
const PT = { title: 'Para quê', text: HARD };

type Memory = M4FinalizePort & { files: Map<string, string>; writes: string[] };

/** The module in memory, with every page approved and a config without the frontend. */
function memory(): Memory {
  const files = new Map<string, string>();
  const writes: string[] = [];
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  put(m4OwnedFile(identity, 'input'), JSON.stringify({ accepted: PAGES, pages: [] }));
  for (const pageId of PAGES) {
    put(m4DefsInfo(identity, 'desktop', pageId), disk(`l2/reembolsoDespesas/web/desktop/page11/${pageId}.defs.ts`));
    put(m4DefsInfo(identity, 'shared', pageId), disk(`l2/reembolsoDespesas/web/shared/${pageId}.defs.ts`));
    put(pageSourceInfo(identity, pageId, 'desktop'), `// page ${pageId}\n`);
  }
  put(menuInfo(identity), disk('l4/reembolsoDespesas/pool/l2/web/menu.json'));
  put(moduleDefsInfo(identity), disk('l4/reembolsoDespesas/module.defs.ts'));
  put(configInfo(102047), `${JSON.stringify({ projects: { 102047: { type: 'client', modules: [{ moduleId: identity.module }] } } }, null, 2)}\n`);
  return {
    files, writes,
    exists: info => files.has(key(info)),
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`missing ${key(info)}`); return text; },
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { writes.push(key(info)); files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
  };
}

function onboarded(): Memory {
  const port = memory();
  port.files.set(key(aboutJourneyInfo(identity)), journey());
  port.files.set(key(helpInfo(identity)), JSON.stringify(help({ 'pt-BR': PT })));
  return port;
}

const entryOf = (port: Memory) => JSON.parse(port.files.get(CONFIG)!).projects['102047'].modules[0];
const ids = (rows: Array<{ id?: string; pageId?: string }>) => rows.map(row => row.id ?? row.pageId);
const messagesOf = (source: string) => JSON.parse(source.slice(source.indexOf('= {') + 2, source.indexOf('\n};\n') + 2)) as Record<string, { title: string; steps: Array<{ title: string; text: string }> }>;

test('writes both pages and the first menu item, for everybody, without help or landing; a second run writes nothing', async () => {
  const port = onboarded();
  const { receipt } = await runM4Finalize(identity, port);
  assert.deepEqual(port.writes, [DESKTOP, MOBILE, CONFIG]);
  assert.deepEqual(receipt.problems, []);
  assert.equal(receipt.navigationAdded.at(-1), 'about');
  const entry = entryOf(port);
  assert.deepEqual(entry.navigation[0], { id: 'about', label: 'Sobre', href: '/reembolsoDespesas/about', description: '', actors: [], onboarding: 'about' });
  assert.deepEqual(entry.frontend.pages.at(-1), {
    pageId: 'about', route: '/reembolsoDespesas/about', source: 'l2/reembolsoDespesas/web/desktop/page11/about.ts',
    componentTag: 'reembolso-despesas--web--desktop--page11--about-102047', title: 'Sobre', actors: [], onboarding: 'about',
  });
  assert.equal(entry.landings.some((landing: { pageId: string }) => landing.pageId === 'about'), false);
  const source = port.files.get(DESKTOP)!;
  assert.equal(source.includes('collab_i18n'), false);
  assert.deepEqual(messagesOf(source), { 'pt-br': { title: 'Sobre', steps: [PT] } });
  assert.ok(port.files.get(MOBILE)!.includes("@customElement('reembolso-despesas--web--mobile--page11--about-102047')"));
  port.writes.length = 0;
  const second = await runM4Finalize(identity, port);
  assert.equal(second.receipt.written, false);
  assert.deepEqual(port.writes, []);
});

test('About is first only on the menu: the pages, the landings and the screen /<module> opens stay', async () => {
  const plain = memory();
  await runM4Finalize(identity, plain);
  const port = onboarded();
  await runM4Finalize(identity, port);
  const without = entryOf(plain);
  const entry = entryOf(port);
  assert.equal(entry.navigation[0].id, 'about');
  assert.deepEqual(entry.navigation.slice(1), without.navigation);
  assert.equal(entry.frontend.pages.at(-1).pageId, 'about');
  assert.deepEqual(entry.frontend.pages[0], without.frontend.pages[0]);
  assert.deepEqual(entry.landings, without.landings);
  // The server's own routes: the shortcut of the module is the first of frontend.pages, whatever the menu says.
  const home = (moduleConfig: Parameters<typeof buildRoutesFromModuleConfig>[1]) =>
    buildRoutesFromModuleConfig('102047', moduleConfig).filter(route => route.aliases?.includes(`/${identity.module}`)).map(route => route.path);
  assert.equal(home(without).length, 1);
  assert.deepEqual(home(entry), home(without));
});

test('without aboutModule, or with a business journey of that id, the config is the same as without the file', async () => {
  const plain = memory();
  await runM4Finalize(identity, plain);
  const business = memory();
  business.files.set(key(aboutJourneyInfo(identity)), journey('act'));
  business.files.set(key(helpInfo(identity)), JSON.stringify({ schemaVersion: 'v', pages: {} }));
  await runM4Finalize(identity, business);
  assert.equal(business.files.get(CONFIG), plain.files.get(CONFIG));
  assert.deepEqual(business.writes, plain.writes);
});

test('aboutModule leaves the L4: the item and the page leave l5, and nothing else changes', async () => {
  const plain = memory();
  await runM4Finalize(identity, plain);
  const port = onboarded();
  await runM4Finalize(identity, port);
  port.files.delete(key(aboutJourneyInfo(identity)));
  port.files.delete(key(helpInfo(identity)));
  await runM4Finalize(identity, port);
  assert.equal(port.files.get(CONFIG), plain.files.get(CONFIG));
});

test('help.json without the about entry: nothing is written on the first run, what was written stays on the next', async () => {
  const empty = JSON.stringify({ schemaVersion: 'v', pages: {} });
  const first = onboarded();
  first.files.set(key(helpInfo(identity)), empty);
  const { receipt } = await runM4Finalize(identity, first);
  assert.deepEqual(receipt.problems, ['M4_ABOUT_TEXT_MISSING']);
  assert.deepEqual(first.writes, [CONFIG]);
  assert.equal(ids(entryOf(first).navigation).includes('about'), false);

  const port = onboarded();
  await runM4Finalize(identity, port);
  const config = port.files.get(CONFIG);
  port.files.set(key(helpInfo(identity)), empty);
  port.writes.length = 0;
  const again = await runM4Finalize(identity, port);
  assert.deepEqual(again.receipt.problems, ['M4_ABOUT_TEXT_MISSING']);
  assert.equal(port.files.get(CONFIG), config);
  assert.deepEqual(port.writes, []);
});

test('a new page enters after About on the menu and before it in the pages', async () => {
  const port = onboarded();
  port.files.set(key(m4OwnedFile(identity, 'input')), JSON.stringify({ accepted: PAGES.filter(id => id !== 'inicio'), pages: [] }));
  await runM4Finalize(identity, port);
  port.files.set(key(m4OwnedFile(identity, 'input')), JSON.stringify({ accepted: PAGES, pages: [] }));
  await runM4Finalize(identity, port);
  const entry = entryOf(port);
  assert.equal(ids(entry.navigation)[0], 'about');
  assert.equal(ids(entry.navigation).at(-1), 'inicio');
  assert.deepEqual(ids(entry.frontend.pages).slice(-2), ['inicio', 'about']);
});

test('a module with About last on the menu gets it first; the next run writes nothing', async () => {
  const port = onboarded();
  await runM4Finalize(identity, port);
  const written = port.files.get(CONFIG)!;
  const config = JSON.parse(written);
  const old = config.projects['102047'].modules[0];
  old.navigation = [...old.navigation.slice(1), old.navigation[0]];
  port.files.set(key(configInfo(102047)), `${JSON.stringify(config, null, 2)}\n`);
  port.writes.length = 0;
  const { receipt } = await runM4Finalize(identity, port);
  assert.deepEqual(receipt.changes, ['navigation']);
  assert.deepEqual(port.writes, [CONFIG]);
  assert.equal(port.files.get(CONFIG), written);
  port.writes.length = 0;
  assert.equal((await runM4Finalize(identity, port)).receipt.written, false);
  assert.deepEqual(port.writes, []);
});

test('a module that already has a page "about" stops the step and keeps every file', async () => {
  const cases: Array<[Ns5FileInfo, string]> = [
    [pageSourceInfo(identity, 'about', 'mobile'), '// my page\n'],
    [m4DefsInfo(identity, 'desktop', 'about'), 'export const definition = {};\n'],
    [configInfo(102047), JSON.stringify({ projects: { 102047: { modules: [{ moduleId: identity.module, navigation: [{ id: 'about', label: 'x', actors: [] }] }] } } })],
  ];
  for (const [info, text] of cases) {
    const port = onboarded();
    port.files.set(key(info), text);
    const before = [...port.files];
    await assert.rejects(runM4Finalize(identity, port), /M4_ABOUT_PAGE_CONFLICT: the module reembolsoDespesas already has a page "about"/u);
    assert.deepEqual([...port.files], before);
  }
});

test('adding and removing a language rewrites the page from help.json', async () => {
  const port = onboarded();
  port.files.set(key(moduleDefsInfo(identity)), literal('moduleDefs', { userLanguage: 'pt-BR', productLanguages: ['pt-BR'] }));
  await runM4Finalize(identity, port);
  const list = nav67ListFromEntry(entryOf(port));
  const menu = applyMenuAnswer({
    attempt: 1, ...identity, list, missing: ['en-US'], existing: null, productLanguages: ['pt-BR'], userLanguage: 'pt-BR',
    payload: {
      type: 'flexible',
      result: {
        i18n: [
          '/// **collab_i18n_start**',
          'const pageMessage_en_US = {',
          ...list.items.flatMap(item => [`${item.id}Label: ${JSON.stringify(item.id === 'about' ? 'About' : item.label)},`, ...(item.description ? [`${item.id}Description: "d",`] : [])]),
          ...list.pages.map(page => `${page.pageId}Title: ${JSON.stringify(page.pageId === 'about' ? 'About' : page.title)},`),
          '};',
          '/// **collab_i18n_end**',
        ].join('\n'),
      },
    },
  });
  assert.equal(menu.action, 'write');
  const translated = help({ 'pt-BR': PT, 'en-US': { title: 'What for', text: 'What the module is for.' } });
  port.files.set(key(navigationInfo(identity)), JSON.stringify(menu.action === 'write' ? menu.file : null));
  port.files.set(key(helpInfo(identity)), JSON.stringify(translated));
  port.files.set(key(moduleDefsInfo(identity)), literal('moduleDefs', { userLanguage: 'pt-BR', productLanguages: ['pt-BR', 'en-US'] }));
  const after = await recomposeAfterAddLanguage({
    identity, requested: ['en-US'], pages: [{ fileReference: '_102047_/l2/reembolsoDespesas/web/desktop/page11/about.ts', source: port.files.get(DESKTOP)! }],
    hasMaterializeReceipt: true, list: nav67ListFromEntry(entryOf(port)), navigation: menu.action === 'write' ? menu.file as never : null,
    help: translated as never, stepFailed: false, port,
  });
  assert.equal(after.ran, true);
  const added = messagesOf(port.files.get(DESKTOP)!);
  assert.deepEqual(Object.keys(added), ['pt-br', 'en-us']);
  assert.deepEqual(added['en-us'], { title: 'About', steps: [{ title: 'What for', text: 'What the module is for.' }] });
  assert.deepEqual(entryOf(port).navigation[0].labels, { 'pt-BR': 'Sobre', 'en-US': 'About' });
  assert.equal(entryOf(port).frontend.pages.at(-1).help, undefined);

  await removeMenuHelpThenFinalize(identity, ['en-US'], port);
  assert.deepEqual(Object.keys(messagesOf(port.files.get(DESKTOP)!)), ['pt-br']);
  assert.deepEqual(Object.keys(messagesOf(port.files.get(MOBILE)!)), ['pt-br']);
});

test('the planner does not read the About item as a screen', () => {
  const config = {
    projects: {
      [String((globalThis as unknown as { mls?: { actualProject?: number } }).mls?.actualProject)]: {
        modules: [{ moduleId: 'sample', navigation: [{ id: 'orders' }, { id: 'about', onboarding: 'about' }, { id: 'other', actors: [] }] }],
      },
    },
  };
  assert.deepEqual(p2NavigationOfModule(config, 'sample').map(item => item.id), ['orders', 'other']);
});
