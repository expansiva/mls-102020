/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/run.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { EXTERNAL_SYSTEM_MENU_NODE_MISSING } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { configInfo, formatM4FinalizeReport, helpInfo, m4HelpFailureLine, integrationDefsInfo, m4ExternalSystemIds, menuInfo, moduleDefsInfo, runM4Finalize, type M4FinalizePort, type M4FinalizeReceipt } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';

const root = new URL('./fixtures/reembolsoDespesas/', import.meta.url);
const disk = (path: string) => readFileSync(new URL(path, root), 'utf8');
const identity = { project: 102047, module: 'reembolsoDespesas' };
const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder}/${info.shortName}${info.extension}`;
const PAGES = ['despesas_aprovadas', 'despesas_da_equipe', 'inicio', 'minhas_despesas'];

function navItem(id: string) {
  return { id, label: id, href: `/reembolsoDespesas/${id}`, description: id, actors: ['colaborador'] };
}
function frontendPage(id: string) {
  return { pageId: id, route: `/reembolsoDespesas/${id}`, source: `l2/reembolsoDespesas/web/desktop/page11/${id}.ts`, definition: `l2/reembolsoDespesas/web/desktop/page11/${id}.defs.ts`, componentTag: `reembolsoDespesas--web--desktop--page11--${id}-102047`, title: id, actors: ['colaborador'] };
}

/** An in-memory Studio with the real defs, menu and module of reembolsoDespesas and a CRLF config. No page receipt. */
async function memory(approved: string[], opts: { accepted?: string[]; current?: Record<string, unknown> } = {}): Promise<M4FinalizePort & { files: Map<string, string>; writes: string[] }> {
  const files = new Map<string, string>();
  const writes: string[] = [];
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  const accepted = opts.accepted ?? PAGES;
  put(m4OwnedFile(identity, 'input'), JSON.stringify({ accepted, pages: [] }));
  for (const pageId of PAGES) {
    put(m4DefsInfo(identity, 'desktop', pageId), disk(`l2/reembolsoDespesas/web/desktop/page11/${pageId}.defs.ts`));
    put(m4DefsInfo(identity, 'shared', pageId), disk(`l2/reembolsoDespesas/web/shared/${pageId}.defs.ts`));
    if (!approved.includes(pageId)) continue;
    put(pageSourceInfo(identity, pageId, 'desktop'), `// page ${pageId}\n`);
  }
  put(menuInfo(identity), disk('l4/reembolsoDespesas/pool/l2/web/menu.json'));
  put(moduleDefsInfo(identity), disk('l4/reembolsoDespesas/module.defs.ts'));
  const config = { projects: { 102047: { type: 'client', modules: [{ moduleId: 'outro', basePath: '/outro' }, { moduleId: 'reembolsoDespesas', basePath: '/reembolsoDespesas', backendControllers: './l1/x', ...opts.current }] } } };
  put(configInfo(102047), `${JSON.stringify(config, null, 2)}\n`.replace(/\n/gu, '\r\n'));
  return {
    files, writes,
    exists: info => files.has(key(info)),
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`missing ${key(info)}`); return text; },
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { writes.push(key(info)); files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
  };
}

test('registers a desktop page that exists and has no receipt; keeps the line ends; a second run writes nothing', async () => {
  const port = await memory(PAGES);
  const first = await runM4Finalize(identity, port);
  assert.equal(first.receipt.written, true);
  assert.deepEqual(first.receipt.pages, PAGES);
  assert.deepEqual(port.writes, ['102047/l5//config.json']);
  const text = port.files.get('102047/l5//config.json')!;
  assert.ok(text.includes('\r\n') && !/[^\r]\n/u.test(text), 'CRLF kept');
  const modules = JSON.parse(text).projects['102047'].modules;
  assert.deepEqual(modules[0], { moduleId: 'outro', basePath: '/outro' }, 'another module is untouched');
  assert.equal(modules[1].backendControllers, './l1/x', 'the L1 field stays');
  assert.equal(modules[1].frontend.pages.length, 4);
  assert.equal(modules[1].frontend.pages.every((page: { help?: unknown }) => !('help' in page)), true);
  assert.deepEqual(modules[1].languages, ['pt-BR', 'en-US', 'es-ES']);
  const second = await runM4Finalize(identity, port);
  assert.equal(second.receipt.written, false);
  assert.deepEqual(port.writes, ['102047/l5//config.json'], 'nothing written the second time');
});

const landingOn = (id: string) => ({ actorId: 'colaborador', pageId: id, route: `/${identity.module}/${id}` });
const entryIn = (port: { files: Map<string, string> }) => JSON.parse(port.files.get('102047/l5//config.json')!).projects['102047'].modules[1];
const idsIn = (port: { files: Map<string, string> }) => {
  const entry = entryIn(port);
  return {
    navigation: entry.navigation.map((item: { id: string }) => item.id),
    pages: entry.frontend.pages.map((item: { pageId: string }) => item.pageId),
    landings: (entry.landings as Array<{ pageId: string }>).map(item => item.pageId),
  };
};
const currentOf = (registered: string[], landing = registered[0]) => ({ navigation: registered.map(navItem), landings: [landingOn(landing)], frontend: { pages: registered.map(frontendPage) } });

test('a registered page with no desktop .ts stays while the work goes on and leaves menu, route and landing at the end of the run', async () => {
  const registered = ['minhas_despesas', 'inicio', 'despesas_da_equipe', 'despesas_aprovadas'];
  const port = await memory(['inicio', 'minhas_despesas'], { current: currentOf(registered, 'despesas_aprovadas') });
  const middle = await runM4Finalize(identity, port);
  assert.deepEqual(middle.receipt.pages, ['inicio', 'minhas_despesas']);
  assert.deepEqual(middle.receipt.notApproved, ['despesas_aprovadas', 'despesas_da_equipe']);
  assert.deepEqual(idsIn(port).navigation, registered);
  assert.deepEqual(idsIn(port).landings, ['despesas_aprovadas']);

  await runM4Finalize(identity, port, { dropMissing: true });
  const ended = idsIn(port);
  assert.deepEqual(ended.navigation, ['minhas_despesas', 'inicio']);
  assert.deepEqual(ended.pages.filter((id: string) => id.startsWith('despesas_')), []);
  assert.equal(ended.landings.length, 1, 'the actor gets another landing');
  assert.ok(['minhas_despesas', 'inicio'].includes(ended.landings[0]), ended.landings[0]);
});

test('when no page of the module came out, the registered ones still leave', async () => {
  const extra = ['relatorio_mensal', 'painel'];
  const registered = ['minhas_despesas', 'inicio', 'despesas_da_equipe', 'despesas_aprovadas', ...extra];
  const port = await memory([], { accepted: registered, current: currentOf(registered) });
  const { receipt } = await runM4Finalize(identity, port, { dropMissing: true });
  assert.deepEqual(receipt.pages, []);
  assert.equal(receipt.written, true);
  assert.deepEqual(port.writes, ['102047/l5//config.json']);
  assert.deepEqual(idsIn(port), { navigation: [], pages: [], landings: [] });
});

test('a registered page that is not a page of the run stays; a refused one with no .ts leaves', async () => {
  const registered = ['minhas_despesas', 'inicio', 'despesas_da_equipe', 'despesas_aprovadas'];
  const port = await memory(['minhas_despesas', 'despesas_aprovadas'], { current: currentOf(registered) });
  port.files.set(key(m4OwnedFile(identity, 'input')), JSON.stringify({ accepted: ['minhas_despesas'], refused: ['inicio', 'despesas_aprovadas'], pages: [] }));
  const { receipt } = await runM4Finalize(identity, port, { dropMissing: true });
  assert.deepEqual(receipt.navigationAdded, []);
  assert.equal(receipt.navigationKept, 3);
  // inicio is refused and has no .ts; despesas_aprovadas is refused with its .ts; despesas_da_equipe is only in the config.
  assert.deepEqual(idsIn(port).navigation, ['minhas_despesas', 'despesas_da_equipe', 'despesas_aprovadas']);
  assert.match(formatM4FinalizeReport(receipt), /navigation: added none; kept 3\./u);
});

test('help.json is copied onto the named page; an unknown page id is ignored', async () => {
  const step = { stepId: 'why', title: { 'pt-BR': 'Por quê' }, text: { 'pt-BR': 'Texto.' } };
  const port = await memory(['inicio']);
  port.files.set(key(helpInfo(identity)), JSON.stringify({ schemaVersion: 'v', pages: { inicio: [step], nao_existe: [step] } }));
  await runM4Finalize(identity, port);
  const pages = JSON.parse(port.files.get('102047/l5//config.json')!).projects['102047'].modules[1].frontend.pages as Array<{ pageId: string; help?: unknown }>;
  assert.deepEqual(pages.find(page => page.pageId === 'inicio')!.help, [step]);
  assert.equal(pages.some(page => page.pageId === 'nao_existe'), false);
  assert.equal(pages.filter(page => page.pageId !== 'inicio').every(page => !('help' in page)), true);
});

test('the report names the navigation ids appended and how many stayed', () => {
  const receipt = {
    schemaVersion: '2026-10-16-materialize-l2-finalize-v1', project: 102047, module: 'tarefas', configPath: 'l5/config.json',
    pages: ['nova'], notApproved: [], navigationAdded: ['nova'], navigationKept: 2, changes: ['navigation'], written: true,
  } as M4FinalizeReceipt;
  assert.equal(formatM4FinalizeReport(receipt).split('\n')[1], 'navigation: added nova; kept 2.');
});

test('m4ExternalSystemIds reads the exported object and treats a missing field as none', () => {
  const source = 'export const integration = { "externalSystems": [{ "id": "erp" }, { "id": "erp" }, { "id": "  " }, { "title": "x" }, { "id": "crm" }] };';
  assert.deepEqual(m4ExternalSystemIds(source), ['erp', 'crm']);
  assert.deepEqual(m4ExternalSystemIds('export const integration = { "inbound": [] };'), []);
  assert.deepEqual(m4ExternalSystemIds('not an export'), []);
});

test('an integration with a system and no plan node reports the problem and writes no link', async () => {
  const port = await memory(PAGES);
  port.files.set(key(integrationDefsInfo(identity)), 'export const integration = { "externalSystems": [{ "id": "erp", "title": "ERP", "description": "Books.", "settings": [], "operations": [] }] };\n');
  const first = await runM4Finalize(identity, port);
  const entry = JSON.parse(port.files.get('102047/l5//config.json')!).projects['102047'].modules[1];
  assert.equal(entry.navigation.some((item: { id: string }) => item.id === 'external_systems'), false);
  assert.deepEqual(first.receipt.problems, [EXTERNAL_SYSTEM_MENU_NODE_MISSING]);
  assert.match(formatM4FinalizeReport(first.receipt), new RegExp(EXTERNAL_SYSTEM_MENU_NODE_MISSING, 'u'));
});

test('an integration with a plan node adds the admin link from the plan and does not register it as a page', async () => {
  const port = await memory(PAGES);
  const menu = JSON.parse(port.files.get(key(menuInfo(identity)))!) as { tree: unknown[] };
  menu.tree.push({ id: 'external_systems', kind: 'group', label: 'Sistemas de fora', text: 'O admin configura os sistemas.', children: [] });
  port.files.set(key(menuInfo(identity)), JSON.stringify(menu));
  port.files.set(key(integrationDefsInfo(identity)), 'export const integration = { "externalSystems": [{ "id": "erp", "title": "ERP", "description": "Books.", "settings": [], "operations": [] }] };\n');
  const first = await runM4Finalize(identity, port);
  const entry = JSON.parse(port.files.get('102047/l5//config.json')!).projects['102047'].modules[1];
  const link = entry.navigation[entry.navigation.length - 1];
  assert.equal(link.id, 'external_systems');
  assert.equal(link.label, 'Sistemas de fora');
  assert.equal(link.description, 'O admin configura os sistemas.');
  assert.equal(link.href, '/monitor/external-systems?module=reembolsoDespesas');
  assert.deepEqual(link.actors, ['admin']);
  assert.equal(link.landing, undefined);
  assert.equal(entry.frontend.pages.some((item: { pageId: string }) => item.pageId === 'external_systems'), false);
  assert.equal(entry.landings.some((item: { pageId: string }) => item.pageId === 'external_systems'), false);
  assert.equal(first.receipt.navigationAdded.includes('external_systems'), false);
  assert.deepEqual(first.receipt.problems, []);
  const second = await runM4Finalize(identity, port);
  assert.equal(second.receipt.written, false, 'the link stays, so the second run writes nothing');
});

test('no approved page at all writes nothing', async () => {
  const port = await memory([]);
  const { receipt } = await runM4Finalize(identity, port);
  assert.equal(receipt.written, false);
  assert.deepEqual(port.writes, []);
});

test('m4HelpFailureLine names a failed help65, and nothing else', () => {
  assert.equal(m4HelpFailureLine({ steps: { help65: { status: 'approved', updatedAt: 't' } } }), null);
  assert.equal(m4HelpFailureLine(null), null);
  assert.equal(m4HelpFailureLine({ steps: { help65: { status: 'failed', updatedAt: 't', diagnostic: 'HELP_LANG: why is missing pt.' } } }), 'help65 failed: HELP_LANG: why is missing pt.');
});
