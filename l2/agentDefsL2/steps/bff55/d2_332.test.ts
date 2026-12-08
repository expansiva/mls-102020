/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_332.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { reapproveRecordedD2Bff, reusableD2Bff, type D2BffReapprovePort, type D2BffReusePort } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2BffDesign } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { bffUnitInputHash, D2_BFF_VERSION, type D2BffContext, type D2BffReceipt } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const identity = { project: 100001, module: 'sample' };
const blankPage = { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} };
const context = {
  identity, inputHash: 'sha256:now', pageId: 'home', prompt: 'p', page11: { desktop: blankPage, mobile: blankPage }, drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
  need: { pageId: 'home', actors: ['clerk'], reads: [], writes: [] }, menu: { tree: [], authorities: {} }, entities: {}, grants: [], rules: {}, journeys: {},
} as unknown as D2BffContext;
const raw = { type: 'flexible', result: { toolName: 'submitD2Bff', arguments: { types: [], endpoints: [], bindings: {} } } };
const oldDesign = { endpoints: ['old'] } as unknown as D2BffDesign;
const newDesign = { endpoints: ['new'] } as unknown as D2BffDesign;

async function receiptOf(design: D2BffDesign, extra: Record<string, unknown> = {}): Promise<D2BffReceipt> {
  return {
    schemaVersion: D2_BFF_VERSION, ...identity, pageId: 'home', inputHash: 'sha256:now', unitInputHash: await bffUnitInputHash(context), promptHash: await sha256Text('p'),
    promptChars: 321, repairPromptChars: 45, designHash: await sha256Text(JSON.stringify(design)), ...extra,
  } as D2BffReceipt;
}

interface Store extends D2BffReusePort { writes: Array<{ kind: 'design' | 'receipt'; value: unknown }>; reapprove: D2BffReapprovePort }
/** In-memory files: the design and the receipt of the page, and the recorded answers by attempt. */
async function store(over: { design?: D2BffDesign; receipt?: Partial<D2BffReceipt> & Record<string, unknown>; records?: Record<string, unknown>; approve?: (raw: unknown) => D2BffDesign } = {}): Promise<Store> {
  let design: unknown = over.design ?? oldDesign;
  let receipt: D2BffReceipt | null = { ...await receiptOf(over.design ?? oldDesign), ...over.receipt } as D2BffReceipt;
  const records = over.records ?? { '1': { attempt: '1', model: 'm', promptChars: 321, receivedAt: 't', promptHash: await sha256Text('p'), raw, verdict: 'accepted' } };
  const writes: Store['writes'] = [];
  return {
    writes,
    readReceipt: async () => receipt,
    context: async () => context,
    readDesign: async () => design,
    reapprove: {
      readResponse: async info => records[info.shortName.split('-').pop() as string] ?? null,
      approve: (_context, answer) => (over.approve ?? (() => newDesign))(answer),
      writeJson: async (info, value) => {
        if (String(info.folder).endsWith('/bff')) { design = value; writes.push({ kind: 'design', value }); }
        else { receipt = value as D2BffReceipt; writes.push({ kind: 'receipt', value }); }
      },
    },
  };
}
const quiet = async <T>(run: () => Promise<T>): Promise<{ result: T; warns: string[] }> => {
  const warn = console.warn;
  const warns: string[] = [];
  console.warn = (...args: unknown[]) => { warns.push(args.join(' ')); };
  try { return { result: await run(), warns }; } finally { console.warn = warn; }
};

void test('d2_332: the kept design that the current code approves unchanged is not written again', async () => {
  const files = await store({ approve: () => oldDesign });
  assert.equal(await reusableD2Bff(identity, 'home', files), true);
  assert.deepEqual(files.writes, []);
});

void test('d2_332: the kept design the current code changes is written with its receipt, and the receipt keeps its other fields', async () => {
  const files = await store({ receipt: { attempt: 1, warnings: [{ code: 'D2_BFF_X', path: 'a', message: 'old' }] } });
  assert.equal(await reusableD2Bff(identity, 'home', files), true);
  assert.deepEqual(files.writes.map(item => item.kind), ['design', 'receipt']);
  assert.deepEqual(files.writes[0].value, newDesign);
  assert.deepEqual(files.writes[1].value, { ...await receiptOf(newDesign), attempt: 1 });
});

void test('d2_332: the recorded answer the current gate refuses sends the page to the model, and the cause is said', async () => {
  const files = await store({ approve: () => { throw new Error('D2_BFF_ORIGIN_GRANT: origin not visible'); } });
  const { result, warns } = await quiet(() => reusableD2Bff(identity, 'home', files));
  assert.equal(result, false);
  assert.deepEqual(files.writes, []);
  assert.equal(warns.length, 1);
  assert.match(warns[0], /D2_BFF_ORIGIN_GRANT/u);
});

void test('d2_332: without a usable recorded answer the design is kept as it is and the cause is said', async () => {
  for (const records of [{}, { '1': { attempt: '1', model: 'm', promptChars: 1, receivedAt: 't', raw, verdict: 'D2_BFF_COMMAND_INPUT: x' } }, { '1': { attempt: '1', model: 'm', promptChars: 1, receivedAt: 't', raw: { type: 'flexible', result: { toolName: 'other', arguments: {} } }, verdict: 'accepted' } }]) {
    const files = await store({ records });
    const { result, warns } = await quiet(() => reusableD2Bff(identity, 'home', files));
    assert.equal(result, true);
    assert.deepEqual(files.writes, []);
    assert.equal(warns.length, 1);
    assert.match(warns[0], /no usable recorded answer/u);
  }
});

void test('d2_332: the attempt of the receipt picks the record; without it the accepted record of the receipt prompt size and the latest of them is used', async () => {
  const seen: unknown[] = [];
  const hash = await sha256Text('p');
  const answered = (tag: string, receivedAt: string, promptChars: number, over: Record<string, unknown> = {}) => ({ attempt: tag, model: 'm', promptChars, receivedAt, promptHash: hash, raw: { arguments: { tag } }, verdict: 'accepted', ...over });
  const approve = (answer: unknown) => { seen.push(answer); return oldDesign; };
  const reapprove = async (files: Store) => reapproveRecordedD2Bff(identity, 'home', context, (await files.readReceipt(identity, 'home')) as D2BffReceipt, files.reapprove);
  // the receipt names attempt 2: only it is read, even when attempt 1 also matches
  const named = await store({ receipt: { attempt: 2 }, records: { '1': answered('first', '2026-01-01', 321), '2': answered('second', '2026-01-02', 321) }, approve });
  assert.equal(await reapprove(named), 'same');
  // no attempt: an accepted attempt 2 of another prompt size is ignored
  const bySize = await store({ records: { '1': answered('first', '2026-01-01', 321), '2': answered('stale', '2026-02-01', 999) }, approve });
  assert.equal(await reapprove(bySize), 'same');
  // no attempt, both match: the latest receivedAt
  const both = await store({ records: { '1': answered('first', '2026-01-01', 321), '2': answered('second', '2026-01-02', 321) }, approve });
  assert.equal(await reapprove(both), 'same');
  assert.deepEqual(seen, [{ tag: 'second' }, { tag: 'first' }, { tag: 'second' }]);
  // no attempt, none matches: no-record with the cause said
  const none = await store({ records: { '1': answered('first', '2026-01-01', 999), '2': answered('second', '2026-01-02', 888) }, approve });
  const { result, warns } = await quiet(() => reapprove(none));
  assert.equal(result, 'no-record');
  assert.equal(warns.length, 1);
  assert.match(warns[0], /another prompt size/u);
  assert.equal(seen.length, 3);
});

void test('d2_332: the second call finds the written design equal and writes nothing', async () => {
  const files = await store();
  assert.equal(await reusableD2Bff(identity, 'home', files), true);
  assert.equal(files.writes.length, 2);
  assert.equal(await reusableD2Bff(identity, 'home', files), true);
  assert.equal(files.writes.length, 2);
});

void test('d2_332: a port without reapproval keeps the old behavior', async () => {
  const files = await store();
  const { reapprove: _unused, ...plain } = files;
  assert.equal(await reusableD2Bff(identity, 'home', plain), true);
  assert.deepEqual(files.writes, []);
});
