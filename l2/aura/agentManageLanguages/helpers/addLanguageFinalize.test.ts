/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { m4OwnedFile } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import {
  configInfo, menuInfo, moduleDefsInfo, navigationTextInfo, type M4FinalizePort,
} from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { L5_NOT_RECOMPOSED, recomposeAfterAddLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';
import type { Nav67List } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import { NAV_SCHEMA_VERSION, type NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';

const root = new URL('../../../agentMaterializeL2/steps/finalize70/fixtures/reembolsoDespesas/', import.meta.url);
const disk = (path: string) => readFileSync(new URL(path, root), 'utf8');
const identity = { project: 102047, module: 'reembolsoDespesas' };
const key = (info: Ns5FileInfo) => `${info.project}/l${info.level}/${info.folder}/${info.shortName}${info.extension}`;
const pageId = 'minhas_despesas';

const list: Nav67List = {
  items: [{ id: pageId, label: 'Minhas despesas', description: 'Lista' }],
  pages: [{ pageId, title: 'Minhas despesas' }],
};

function navigation(withEs: boolean): NavFile {
  const label = { 'pt-BR': 'Minhas despesas', ...(withEs ? { 'es-ES': 'Mis gastos' } : {}) };
  const description = { 'pt-BR': 'Lista', ...(withEs ? { 'es-ES': 'Lista de gastos' } : {}) };
  const title = { 'pt-BR': 'Minhas despesas', ...(withEs ? { 'es-ES': 'Mis gastos' } : {}) };
  return {
    schemaVersion: NAV_SCHEMA_VERSION,
    languages: withEs ? ['pt-BR', 'es-ES'] : ['pt-BR'],
    userLanguage: 'pt-BR',
    items: { [pageId]: { label, description } },
    pages: { [pageId]: { title } },
  };
}

async function memory(nav: NavFile): Promise<M4FinalizePort & { files: Map<string, string>; writes: string[] }> {
  const files = new Map<string, string>();
  const writes: string[] = [];
  const put = (info: Ns5FileInfo, text: string) => files.set(key(info), text);
  put(m4OwnedFile(identity, 'input'), JSON.stringify({ accepted: [pageId], pages: [] }));
  put(m4DefsInfo(identity, 'desktop', pageId), disk(`l2/reembolsoDespesas/web/desktop/page11/${pageId}.defs.ts`));
  put(m4DefsInfo(identity, 'shared', pageId), disk(`l2/reembolsoDespesas/web/shared/${pageId}.defs.ts`));
  put(pageSourceInfo(identity, pageId, 'desktop'), `// ${pageId}\n`);
  put(menuInfo(identity), disk('l4/reembolsoDespesas/pool/l2/web/menu.json'));
  put(moduleDefsInfo(identity), disk('l4/reembolsoDespesas/module.defs.ts'));
  put(navigationTextInfo(identity), JSON.stringify(nav));
  const config = { projects: { 102047: { type: 'client', modules: [{ moduleId: 'reembolsoDespesas', basePath: '/reembolsoDespesas', languages: ['pt-BR'] }] } } };
  put(configInfo(102047), `${JSON.stringify(config, null, 2)}\n`);
  return {
    files, writes,
    exists: info => files.has(key(info)),
    read: async info => { const text = files.get(key(info)); if (text === undefined) throw new Error(`missing ${key(info)}`); return text; },
    readJson: async <T>(info: Ns5FileInfo) => { const text = files.get(key(info)); return text === undefined ? null : JSON.parse(text) as T; },
    writeText: async (info, text) => { writes.push(key(info)); files.set(key(info), text); },
    writeJson: async (info, value) => { files.set(key(info), JSON.stringify(value)); },
  };
}

const ready = {
  identity,
  requested: ['es-ES'] as const,
  pages: [],
  hasMaterializeReceipt: true,
  list,
  help: null,
};

test('a failed item leaves l5 untouched', async () => {
  const port = await memory(navigation(false));
  const before = port.files.get(key(configInfo(102047)));
  const result = await recomposeAfterAddLanguage({ ...ready, navigation: navigation(false), stepFailed: true, port });
  assert.equal(result.ran, false);
  assert.equal(port.files.get(key(configInfo(102047))), before);
  assert.deepEqual(port.writes, []);
});

test('when nothing is missing, l5 gains the language in languages, in the menu and in the titles', async () => {
  const port = await memory(navigation(true));
  const result = await recomposeAfterAddLanguage({ ...ready, navigation: navigation(true), stepFailed: false, port });
  assert.equal(result.ran, true);
  assert.deepEqual(port.writes, ['102047/l5//config.json']);
  const entry = JSON.parse(port.files.get(key(configInfo(102047)))!).projects['102047'].modules[0];
  assert.deepEqual(entry.languages, ['pt-BR', 'en-US', 'es-ES']);
  const item = entry.navigation.find((row: { id: string }) => row.id === pageId);
  assert.equal(item.labels['es-ES'], 'Mis gastos');
  const page = entry.frontend.pages.find((row: { pageId: string }) => row.pageId === pageId);
  assert.equal(page.titles['es-ES'], 'Mis gastos');
});

test('without the Materialize receipt the join reports and does not write l5', async () => {
  const port = await memory(navigation(true));
  const before = port.files.get(key(configInfo(102047)));
  const result = await recomposeAfterAddLanguage({
    ...ready, navigation: navigation(true), hasMaterializeReceipt: false, list: null, stepFailed: false, port,
  });
  assert.equal(result.ran, false);
  assert.equal(result.report, L5_NOT_RECOMPOSED);
  assert.equal(port.files.get(key(configInfo(102047))), before);
});
