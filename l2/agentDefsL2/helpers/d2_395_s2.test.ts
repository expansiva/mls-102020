/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_395_s2.test.ts" enhancement="_blank"/>

/** d2_395 s2: a def that changes deletes its `.ts`. The production writers over an in-memory store; invented tool club. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { withDefsHistory } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';
import { approveD2PagesUnit, type D2PagesContext, type D2PagesResponse } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { approveD2SharedPage, d2SharedPageFrom, type D2SharedPage } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { approveD2Contracts70, type D2Contracts70Page } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';

const PROJECT = 900001;
const identity = { project: PROJECT, module: 'toolClub' };
const categories = (JSON.parse(readFileSync(new URL('../../../l4/collabux/templates/categoryList.json', import.meta.url), 'utf8')) as { categories: D2PagesContext['template']['categories'] }).categories;
const keyOf = (info: Ns5FileInfo) => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;

const GENERATED = [
  'shared/lend.ts', 'shared/lendDts.txt', 'desktop/page11/lend.ts', 'mobile/page11/lend.ts', 'desktop/page21/lend.ts',
  'shared/returns.ts', 'shared/returnsDts.txt', 'desktop/page11/returns.ts', 'mobile/page11/returns.ts',
];

function store() {
  const files: Record<string, unknown> = {};
  const contents = new Map<string, string>();
  const deleted: string[] = [];
  const failing = { key: '' };
  const add = (info: Ns5FileInfo, content: string) => {
    const key = keyOf(info);
    contents.set(key, content);
    const file = { ...info, status: 'active', versionRef: '1', getContent: async () => contents.get(key) || '', getValueInfo: async () => ({ content: contents.get(key) || '' }) };
    files[key] = file;
    return file;
  };
  (globalThis as any).mls = {
    actualProject: PROJECT,
    events: { fireFileAction: () => undefined },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: async (info: Ns5FileInfo) => add(info, ''),
      localStor: {
        setContent: async (file: Ns5FileInfo, value: { content: string }) => { contents.set(keyOf(file), value.content); },
        deleteFile: async (file: Ns5FileInfo) => {
          if (keyOf(file) === failing.key) throw new Error('disk busy');
          delete files[keyOf(file)];
          contents.delete(keyOf(file));
          deleted.push(`${file.folder.slice('toolClub/web/'.length)}/${file.shortName}${file.extension}`);
        },
      },
    },
  };
  const info = (relative: string): Ns5FileInfo => {
    const slash = relative.lastIndexOf('/');
    const name = relative.slice(slash + 1);
    const dot = name.indexOf('.');
    return { project: PROJECT, level: 2, folder: `toolClub/web/${relative.slice(0, slash)}`, shortName: name.slice(0, dot), extension: name.slice(dot) };
  };
  return {
    deleted, failing,
    seed: () => { for (const relative of GENERATED) add(info(relative), 'export {};\n'); deleted.length = 0; },
    read: (relative: string) => contents.get(keyOf(info(relative))),
    write: (relative: string, content: string) => { add(info(relative), content); },
    key: (relative: string) => keyOf(info(relative)),
    take: () => deleted.splice(0).sort(),
  };
}

const organisms = [{ kind: 'list', text: 'Implements.' }, { kind: 'actions', text: 'Add.' }];

function pagesContext(): D2PagesContext {
  const need = { pageId: 'lend', actors: ['keeper'], reads: [], writes: [{ entity: 'Implement', operation: 'create' }] };
  const page = { pageId: 'lend', label: 'Lend', actors: need.actors, authorityRefs: [], ancestors: [], journeyRefs: [], organisms, reads: need.reads, writes: need.writes, endpoints: [], usecases: [], destinations: [], status: 'toCreate' as const };
  return {
    identity, snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu: { tree: [{ id: 'lend', kind: 'page', organisms }], authorities: { keeper: ['lend'] } }, needs: { pages: [need] }, entities: {}, access: { grants: [{ actorRef: 'keeper', entityRefs: ['Implement'], disclosure: { mode: 'fullRecord' } }] }, journeys: {}, module: {} } as unknown as D2PagesContext['artifacts'],
    page,
    template: { categories, catalog: JSON.stringify({ categories }), catalogHash: 'sha256:catalog', templatePaths: new Set(['templates/inventoryControl/page21.md']),
      select: async category => ({ experience: 'splitViewOperations', reason: 'Derived from page21.', reference: `_102020_/l4/collabux/templates/${category}/page21.md`, content: 'orientation', hash: 'sha256:template' }) },
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:inventory' },
    selectedGroups: { organism1: [], organism2: [] }, groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt',
  };
}

function answer(desktopIntent = 'Keep the implements.'): D2PagesResponse {
  const device = (intent: string) => ({
    definition: { template: { category: 'inventoryControl' }, intent, sections: [{ id: 'main', priority: 'main', purpose: 'Keep.', organisms: ['list', 'add'] }],
      organisms: { list: { ...organisms[0], intents: [] }, add: { ...organisms[1], intents: [{ id: 'addImplement', kind: 'submit', to: '' }] } }, molecules: {} },
    needs: { organisms: { list: { reads: [], edits: [], selects: '', submits: [] }, add: { reads: [], edits: [], selects: '', submits: [{ intentId: 'addImplement', write: 'Implement.create' }] } } },
  });
  return { desktop: device(desktopIntent), mobile: device('Keep the implements.'), categoryReason: 'Operations.' };
}

const design: D2BffDesign = {
  types: [], endpoints: [],
  bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
};

void test('d2_395 s2: a changed page11 deletes the screen of that device only; same text and Studio history delete nothing', async () => {
  const stor = store();
  stor.seed();
  const approve = (response: D2PagesResponse) => approveD2PagesUnit(pagesContext(), response, 1400);
  await approve(answer());
  // No def on disk counts as changed; the variant and the other page stay.
  assert.deepEqual(stor.take(), ['desktop/page11/lend.ts', 'mobile/page11/lend.ts']);
  stor.seed();
  await approve(answer());
  assert.deepEqual(stor.take(), []);
  const desktop = 'desktop/page11/lend.defs.ts';
  stor.write(desktop, withDefsHistory(stor.read(desktop)!, [{ kind: 'class', organism: 'list', target: 'div', from: 'a', to: 'b', at: '2026-12-01T00:00:00.000Z', attribute: 'class' }]));
  assert.match(stor.read(desktop)!, /export const history/u);
  await approve(answer());
  assert.deepEqual(stor.take(), []);
  await approve(answer('Keep the implements, newest first.'));
  assert.deepEqual(stor.take(), ['desktop/page11/lend.ts']);
});

async function sharedPage(rowId: string): Promise<D2SharedPage> {
  const stor = (globalThis as any).mls;
  assert.ok(stor);
  const texts = {} as Record<'desktop' | 'mobile', string>;
  const response = answer();
  for (const device of ['desktop', 'mobile'] as const) texts[device] = await stor.stor.files[`${PROJECT}_2_toolClub/web/${device}/page11/lend.defs.ts`].getContent();
  return d2SharedPageFrom({
    identity, inputHash: 'sha256:fixture', pageId: 'lend', page11Text: texts,
    drafts: { desktop: response.desktop.needs, mobile: response.mobile.needs },
    need: { pageId: 'lend', actors: [rowId], reads: [], writes: [] } as never, menu: { tree: [{ id: 'lend', kind: 'page', organisms }], authorities: { keeper: ['lend'] } } as never,
    grants: [], entities: {}, design, siblings: [],
  });
}

const PAGE_TS = ['desktop/page11/lend.ts', 'desktop/page21/lend.ts', 'mobile/page11/lend.ts', 'shared/lend.ts', 'shared/lendDts.txt'];

void test('d2_395 s2: a changed shared or contract deletes shared, Dts and every screen of the page; same text deletes nothing', async () => {
  const stor = store();
  await approveD2PagesUnit(pagesContext(), answer(), 1400);

  const page = await sharedPage('keeper');
  stor.seed();
  await approveD2SharedPage(page, { source: null, receipt: null });
  assert.deepEqual(stor.take(), PAGE_TS);
  const source = stor.read('shared/lend.defs.ts')!;
  stor.seed();
  // No receipt, as after the cleanup: the def is written again, and the same text on disk deletes nothing.
  assert.equal((await approveD2SharedPage(page, { source, receipt: null })).wrote, true);
  assert.deepEqual(stor.take(), []);

  const sharedReceipt = (await approveD2SharedPage(page, { source, receipt: null })).receipt;
  const contracts: D2Contracts70Page = { identity, pageId: 'lend', userLanguage: 'en', design, access: { actors: ['keeper'], grants: [], scope: 'organization' }, entities: {}, sharedSource: source, sharedReceipt };
  await approveD2Contracts70(contracts, { source: 'export {};\n', receipt: null });
  assert.deepEqual(stor.take(), PAGE_TS);
  const contract = stor.read('contracts/lend.defs.ts')!;
  assert.equal(await sha256Text(withoutDefsCreatedAt(contract)), (await approveD2Contracts70(contracts, { source: contract, receipt: null })).receipt.sourceHash);
  assert.deepEqual(stor.take(), []);
  assert.equal(stor.read('shared/returns.ts'), 'export {};\n');
});

void test('d2_395 s2: a .ts that cannot be deleted is the error of the page, with the path, and the def is not written', async () => {
  const stor = store();
  stor.seed();
  stor.failing.key = stor.key('desktop/page11/lend.ts');
  await assert.rejects(() => approveD2PagesUnit(pagesContext(), answer(), 1400), /D2_DROP_TS_FAILED: l2\/toolClub\/web\/desktop\/page11\/lend\.ts could not be deleted: disk busy/u);
  assert.equal(stor.read('desktop/page11/lend.defs.ts'), undefined);
});
