/// <mls fileReference="_102020_/l2/helpers/moduleGaps.test.ts" enhancement="_blank"/>
import { TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

/** d2_405 s3: what the screens of a module lack, from the mls.stor index. In-memory index, only the journey has content, invented module. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { moduleGaps, type ModuleGap } from '/_102020_/l2/helpers/moduleGaps.js';
import { discoverM4Pages, studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { aboutJourneyInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { pageSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { sharedDeclarationInfo, sharedSourceInfo } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';

const identity = { project: 102047, module: 'lojaInventada' };
const root = 'l2/lojaInventada/web';

const journey = (kind: string) => `export const aboutModuleJourney = ${JSON.stringify({ journeyId: 'aboutModule', business: { actorRef: 'operador', title: 'Sobre', steps: [{ stepId: 'why', kind }] } }, null, 2)} as const;\n`;

/** The index only: no entry has content to read but the `aboutModule` journey. */
function store(paths: string[], status = 'active', project = identity.project, about = journey('explain')): Record<string, unknown> {
  const files: Record<string, unknown> = {};
  for (const path of paths) {
    const [, level, folder, shortName, extension] = /^l(\d)\/(?:(.*)\/)?([^/.]+)(\..+)$/u.exec(path)!;
    files[`${project}_${path}`] = { project, level: Number(level), folder, shortName, extension, status, ...(path === JOURNEY ? { getContent: async () => about } : {}) };
  }
  (globalThis as { mls?: unknown }).mls = { stor: { files } };
  return files;
}

const DEFS = ['contracts', 'shared', 'desktop/page11', 'mobile/page11'];
const pageFiles = (id: string) => [
  ...DEFS.map(folder => `${root}/${folder}/${id}.defs.ts`),
  `${root}/shared/${id}.ts`, `${root}/shared/${id}Dts.txt`, `${root}/desktop/page11/${id}.ts`, `${root}/mobile/page11/${id}.ts`,
];
const JOURNEY = 'l4/lojaInventada/journeys/aboutModule.defs.ts';
const ABOUTS = [`${root}/desktop/page11/about.ts`, `${root}/mobile/page11/about.ts`];
const WHOLE = [...pageFiles('vendas'), ...pageFiles('estoque'), JOURNEY, ...ABOUTS];

async function without(...paths: string[]): Promise<ModuleGap[] | null> {
  for (const path of paths) assert.ok(WHOLE.includes(path), path);
  store(WHOLE.filter(path => !paths.includes(path)));
  return moduleGaps(identity);
}

test('a whole module lacks nothing', async () => {
  assert.deepEqual(await without(), []);
});

test('one file or one def off the index gives only its name', async () => {
  const one = (name: string, path: string, reason = 'not generated') => [{ item: `page:${name.split(' ')[0]}`, name, path, reason }];
  assert.deepEqual(await without(`${root}/shared/vendas.ts`), one('vendas shared', `${root}/shared/vendas.ts`));
  assert.deepEqual(await without(`${root}/shared/vendasDts.txt`), one('vendas shared', `${root}/shared/vendasDts.txt`));
  assert.deepEqual(await without(`${root}/shared/vendas.ts`, `${root}/shared/vendasDts.txt`), one('vendas shared', `${root}/shared/vendas.ts`));
  assert.deepEqual(await without(`${root}/desktop/page11/vendas.ts`), one('vendas desktop', `${root}/desktop/page11/vendas.ts`));
  assert.deepEqual(await without(`${root}/mobile/page11/estoque.ts`), one('estoque mobile', `${root}/mobile/page11/estoque.ts`));
  assert.deepEqual(await without(ABOUTS[0]), one('about desktop', ABOUTS[0]));
  assert.deepEqual(await without(`${root}/mobile/page11/vendas.defs.ts`), one('vendas mobile', `${root}/mobile/page11/vendas.ts`, 'no def'));
  assert.deepEqual(await without(`${root}/mobile/page11/vendas.defs.ts`, `${root}/mobile/page11/vendas.ts`), one('vendas mobile', `${root}/mobile/page11/vendas.ts`, 'no def'));
  assert.deepEqual(await without(`${root}/shared/vendas.defs.ts`), one('vendas shared', `${root}/shared/vendas.ts`, 'no def'));
});

test('a page is what discoverM4Pages finds: an id with any of the four defs', async () => {
  for (const folder of DEFS) {
    store([`${root}/${folder}/solta.defs.ts`]);
    assert.deepEqual(discoverM4Pages(identity, studioInputPort), ['solta']);
    assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.name), ['solta shared', 'solta desktop', 'solta mobile']);
  }
});

test('the paths are the ones the materializer writes and reads', async () => {
  store([`${root}/shared/vendas.defs.ts`, JOURNEY]);
  const written = (info: Ns5FileInfo) => `l${info.level}/${info.folder}/${info.shortName}${info.extension}`;
  assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.path), [
    written(sharedSourceInfo(identity, 'vendas')),
    written(pageSourceInfo(identity, 'vendas', 'desktop')),
    written(pageSourceInfo(identity, 'vendas', 'mobile')),
    written(pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, 'desktop')),
    written(pageSourceInfo(identity, HELP_ABOUT_PAGE_ID, 'mobile')),
  ]);
  assert.equal(written(aboutJourneyInfo(identity)), JOURNEY);
  store([...pageFiles('vendas').filter(path => !path.endsWith('Dts.txt'))]);
  assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.path), [written(sharedDeclarationInfo(identity, 'vendas'))]);
});

test('a variant def without its .ts is missing; a variant with it is not', async () => {
  const variant = `${root}/desktop/page21/vendas`;
  store([...WHOLE, `${variant}.defs.ts`]);
  assert.deepEqual(await moduleGaps(identity), [{ item: 'page:vendas', name: 'vendas desktop page21', path: `${variant}.ts`, reason: 'not generated' }]);
  store([...WHOLE, `${variant}.defs.ts`, `${variant}.ts`]);
  assert.deepEqual(await moduleGaps(identity), []);
});

test('no screen def, or no such module: null, even with aboutModule in the L4', async () => {
  store([JOURNEY, ...ABOUTS, `${root}/shared/vendas.ts`]);
  assert.equal(await moduleGaps(identity), null);
  store(WHOLE);
  assert.equal(await moduleGaps({ project: identity.project, module: 'loja' }), null);
  assert.equal(await moduleGaps({ project: 1, module: identity.module }), null);
  store(WHOLE, 'deleted');
  assert.equal(await moduleGaps(identity), null);
});

test('a deleted entry is absent', async () => {
  const files = store(WHOLE);
  (files[`${identity.project}_${root}/desktop/page11/vendas.ts`] as { status: string }).status = 'deleted';
  assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.name), ['vendas desktop']);
});

test('without aboutModule no "About" page is owed', async () => {
  store(WHOLE.filter(path => path !== JOURNEY && !ABOUTS.includes(path)));
  assert.deepEqual(await moduleGaps(identity), []);
});

test('a business journey called aboutModule owes no about.ts; the onboarding one does, also from the local content', async () => {
  const paths = WHOLE.filter(path => !ABOUTS.includes(path));
  store(paths, 'active', identity.project, journey('act'));
  assert.deepEqual(await moduleGaps(identity), []);
  const files = store(paths, 'active', identity.project, journey('act'));
  Object.assign(files[`${identity.project}_${JOURNEY}`] as object, { getValueInfo: async () => ({ content: journey('explain') }) });
  assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.name), ['about desktop', 'about mobile']);
});

const PLAN = `l4/lojaInventada/${FRONTEND_PLAN_FILE}.json`;
const TOBE = `l4/lojaInventada/${TOBE_FRONTEND_PLAN_FILE}.json`;
const plan = (...ids: string[]) => JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', pages: ids.map(pageId => ({ pageId })) });

/** The index of `paths` plus the plan files, with their content. */
function planned(paths: string[], frontend: string, tobe?: string): void {
  const files = store(paths);
  for (const [path, content] of [[PLAN, frontend], [TOBE, tobe]] as const) {
    if (content === undefined) continue;
    const shortName = path.slice(path.lastIndexOf('/') + 1, -'.json'.length);
    files[`${identity.project}_${path}`] = { project: identity.project, level: 4, folder: identity.module, shortName, extension: '.json', status: 'active', getContent: async () => content };
  }
}

test('every gap says its page: the files of one page share the item, and "About" is page:about', async () => {
  store([`${root}/shared/vendas.defs.ts`, JOURNEY]);
  assert.deepEqual((await moduleGaps(identity))!.map(gap => gap.item), ['page:vendas', 'page:vendas', 'page:vendas', 'page:about', 'page:about']);
});

test('a page of the plan with no def at all is missing: shared, desktop and mobile', async () => {
  planned(WHOLE, plan('vendas', 'estoque', 'clientes'));
  assert.deepEqual(await moduleGaps(identity), [
    { item: 'page:clientes', name: 'clientes shared', path: `${root}/shared/clientes.ts`, reason: 'no def' },
    { item: 'page:clientes', name: 'clientes desktop', path: `${root}/desktop/page11/clientes.ts`, reason: 'no def' },
    { item: 'page:clientes', name: 'clientes mobile', path: `${root}/mobile/page11/clientes.ts`, reason: 'no def' },
  ]);
});

test('with a plan and no screen def it is still null, and an unreadable plan is not even read', async () => {
  planned([JOURNEY], plan('clientes'));
  assert.equal(await moduleGaps(identity), null);
  planned([JOURNEY], '{ broken');
  assert.equal(await moduleGaps(identity), null);
});

test('a plan that cannot be read fails naming the file', async () => {
  for (const content of ['{ broken', '', 'null', '{"schemaVersion":"old","pages":[]}']) {
    planned(WHOLE, content);
    await assert.rejects(moduleGaps(identity), new RegExp(`MODULE_GAPS_PLAN_UNREADABLE: l4/lojaInventada/${FRONTEND_PLAN_FILE}\\.json`, 'u'), content);
  }
  planned(WHOLE, plan('vendas'), '{ broken');
  await assert.rejects(moduleGaps(identity), new RegExp(`MODULE_GAPS_PLAN_UNREADABLE: l4/lojaInventada/${TOBE_FRONTEND_PLAN_FILE}\\.json`, 'u'));
});

test('a page that a pending task removes is not owed', async () => {
  const tobe = JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', tasks: [{ item: 'page:clientes', do: 'remove' }] });
  planned(WHOLE, plan('vendas', 'estoque', 'clientes'), tobe);
  assert.deepEqual(await moduleGaps(identity), []);
});

test('moduleGaps.ts imports helpers only, nothing of an agent and no Node API', () => {
  const source = readFileSync(new URL('./moduleGaps.ts', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/^import\b.*from '([^']+)';$/gmu)].map(match => match[1]);
  assert.deepEqual(imports, ['/_102020_/l2/helpers/assistantCatalog/asSource.js', '/_102020_/l2/helpers/onboardingJourneys.js', '/_102035_/l2/solution/plan/types.js']);
  assert.doesNotMatch(source, /\bimport\(|\brequire\(|'node:/u);
});
