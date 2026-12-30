/// <mls fileReference="_102020_/l2/aura/agentGenomeUx/genomeUxIo.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import { stampDefsCreatedAt, withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { splitDefsHistory, withDefsHistory, type DefsHistoryEntry } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';
import { genomeUxReceiptInfo, genomeUxVariantInfo } from '/_102020_/l2/aura/agentGenomeUx/genomeUxCore.js';
import { writeGenomeUxPage } from '/_102020_/l2/aura/agentGenomeUx/genomeUxIo.js';
import type { GenomeUxReceipt } from '/_102020_/l2/aura/agentGenomeUx/genomeUxReceipt.js';

const PROJECT = 102047;
const MODULE = 'm';
const PAGE = 'p';
const OLD = new Date('2020-01-01T00:00:00.000Z');
const HISTORY: DefsHistoryEntry = {
  kind: 'molecule', organism: 'org', target: 'tag', from: 'a', to: 'b', at: '2020-06-01T00:00:00.000Z', scope: 'one',
};

function fileKey(info: { project: number; level: number; folder: string; shortName: string; extension: string }): string {
  return [info.project, info.level, info.folder, info.shortName, info.extension].join('|');
}

type StorInfo = { project: number; level: number; folder: string; shortName: string; extension: string };

/** In-memory stor. A registered file with no string yet reads as missing. */
function memoryStor(infos: readonly StorInfo[]): Map<string, string> {
  const texts = new Map<string, string>();
  const files: Record<string, { status: string; key: string; getValueInfo: () => Promise<{ content?: string }> }> = {};
  const host = globalThis as { mls: { stor: Record<string, unknown> } };
  host.mls.stor.getKeyToFile = fileKey;
  host.mls.stor.files = files;
  host.mls.stor.localStor = {
    setContent: async (file: { key: string }, payload: { content: string }) => {
      texts.set(file.key, payload.content);
    },
  };
  for (const info of infos) {
    const key = fileKey(info);
    files[key] = {
      status: 'nochange',
      key,
      getValueInfo: async () => (texts.has(key) ? { content: texts.get(key) } : {}),
    };
  }
  return texts;
}

function defText(device: 'desktop' | 'mobile', genome: string, intent: string): string {
  return `/// <mls fileReference="_${PROJECT}_/l2/${MODULE}/web/${device}/${genome}/${PAGE}.defs.ts" enhancement="_blank"/>\n\nexport const definition = { "intent": "${intent}" } as const;\n`;
}

function plant(texts: Map<string, string>, info: ReturnType<typeof genomeUxVariantInfo>, source: string): void {
  texts.set(fileKey(info), source);
}

async function readBack(texts: Map<string, string>, info: StorInfo): Promise<string> {
  const text = texts.get(fileKey(info));
  assert.equal(typeof text, 'string');
  return text as string;
}

void test('a variant rewritten with the same text stays identical, and new content gets a date', async () => {
  const desktop = genomeUxVariantInfo(PROJECT, MODULE, PAGE, 'desktop', 'page21');
  const mobile = genomeUxVariantInfo(PROJECT, MODULE, PAGE, 'mobile', 'page21');
  const receiptInfo = genomeUxReceiptInfo(PROJECT, MODULE, 'page21', PAGE);
  const texts = memoryStor([desktop, mobile, receiptInfo]);
  const same = { desktop: defText('desktop', 'page21', 'same'), mobile: defText('mobile', 'page21', 'same') };
  const planted = {
    desktop: stampDefsCreatedAt(same.desktop, [], OLD),
    mobile: stampDefsCreatedAt(same.mobile, [], OLD),
  };
  plant(texts, desktop, planted.desktop);
  plant(texts, mobile, planted.mobile);
  const receipt = { pageId: PAGE } as GenomeUxReceipt;
  const context = { project: PROJECT, module: MODULE, genome: 'page21', pageId: PAGE };
  await writeGenomeUxPage(context, same, receipt);
  assert.equal(await readBack(texts, desktop), planted.desktop);
  assert.equal(await readBack(texts, mobile), planted.mobile);

  const next = { desktop: defText('desktop', 'page21', 'next'), mobile: defText('mobile', 'page21', 'next') };
  await writeGenomeUxPage(context, next, receipt);
  for (const device of ['desktop', 'mobile'] as const) {
    const info = device === 'desktop' ? desktop : mobile;
    const written = await readBack(texts, info);
    assert.equal(withoutDefsCreatedAt(written), next[device]);
    assert.equal(written.includes('2020-01-01T00:00:00.000Z'), false);
    assert.equal(written.split('createdAt').length, 2);
  }
  assert.equal(await readBack(texts, receiptInfo), `${JSON.stringify(receipt, null, 2)}\n`);
});

void test('base mode keeps the Studio history and the old date when the page is unchanged', async () => {
  const desktop = genomeUxVariantInfo(PROJECT, MODULE, PAGE, 'desktop', 'page11');
  const mobile = genomeUxVariantInfo(PROJECT, MODULE, PAGE, 'mobile', 'page11');
  const texts = memoryStor([desktop, mobile, genomeUxReceiptInfo(PROJECT, MODULE, 'page11', PAGE)]);
  const same = { desktop: defText('desktop', 'page11', 'same'), mobile: defText('mobile', 'page11', 'same') };
  const plantedDesktop = stampDefsCreatedAt(withDefsHistory(same.desktop, [HISTORY]), [], OLD);
  const plantedMobile = stampDefsCreatedAt(same.mobile, [], OLD);
  plant(texts, desktop, plantedDesktop);
  plant(texts, mobile, plantedMobile);
  const context = { project: PROJECT, module: MODULE, genome: 'page11', pageId: PAGE };
  await writeGenomeUxPage(context, same, { pageId: PAGE } as GenomeUxReceipt);
  assert.equal(await readBack(texts, desktop), plantedDesktop);
  assert.equal(await readBack(texts, mobile), plantedMobile);

  const next = { desktop: defText('desktop', 'page11', 'next'), mobile: defText('mobile', 'page11', 'next') };
  await writeGenomeUxPage(context, next, { pageId: PAGE } as GenomeUxReceipt);
  const written = await readBack(texts, desktop);
  assert.deepEqual(splitDefsHistory(written).history, [HISTORY]);
  assert.equal(splitDefsHistory(written).base, next.desktop);
  assert.equal(written.includes('2020-01-01T00:00:00.000Z'), false);
  assert.equal(written.split('createdAt').length, 2);
});
