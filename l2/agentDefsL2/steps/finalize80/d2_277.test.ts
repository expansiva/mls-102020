/// <mls fileReference="_102020_/l2/agentDefsL2/steps/finalize80/d2_277.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { d2Page11Hash, renderD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import type { D2PagesReceipt } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { finalizeD2Pages, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';

const RECORD_SHARED = `/// <mls fileReference="_102047_/l2/recordPages/web/shared/registro.defs.ts" enhancement="_blank"/>

export const definition = {
  "entry": { "params": { "productId": { "type": "string", "sources": ["url"], "effect": "select:item", "persist": false, "required": true } } },
  "requests": { "ler": { "kind": "qry", "trigger": "onLoad", "returns": ["item"] } },
  "states": { "item": { "source": "ler.item", "description": "O registro.", "organisms": ["lista"] } },
  "journeys": [],
  "rules": [],
  "access": { "actors": ["estoquista"], "grants": [] }
} as const;
`;

function page11(pageId: string, device: 'desktop' | 'mobile', to?: string): string {
  return renderD2Page11Definition(
    { project: 102047, module: 'recordPages', pageId, device },
    {
      template: { category: 'inventoryControl', experience: 'splitViewOperations' },
      intent: 'Ver a lista.',
      sections: [{ id: 'principal', priority: 'main', purpose: 'Ver a lista.', organisms: ['lista'] }],
      organisms: { lista: { kind: 'list', text: 'Lista.', intents: to ? [{ id: 'abrir', kind: 'navigate', to }] : [] } },
      molecules: {},
    },
  );
}

async function run(opts: { navigate: boolean; shared: boolean }) {
  const identity = { project: 102047, module: 'recordPages' };
  const snapshot = { ...identity, snapshotHash: 'sha256:input', selection: { writePageIds: ['lista', 'registro'] } } as D2InputSnapshot;
  const pipeline = { ...identity, steps: { entry10: { status: 'approved' }, input20: { status: 'approved' }, pages50: { status: 'approved', snapshotHash: snapshot.snapshotHash } } } as D2PipelineState;
  const sources = new Map<string, string>([
    ['l2/recordPages/web/desktop/page11/lista.defs.ts', page11('lista', 'desktop', opts.navigate ? 'registro' : undefined)],
    ['l2/recordPages/web/mobile/page11/lista.defs.ts', page11('lista', 'mobile')],
    ['l2/recordPages/web/desktop/page11/registro.defs.ts', page11('registro', 'desktop')],
    ['l2/recordPages/web/mobile/page11/registro.defs.ts', page11('registro', 'mobile')],
  ]);
  if (opts.shared) sources.set('l2/recordPages/web/shared/registro.defs.ts', RECORD_SHARED);
  const receipt = async (pageId: string): Promise<D2PagesReceipt> => ({
    ...identity, pageId, sourceHashes: {
      desktop: await d2Page11Hash(sources.get(`l2/recordPages/web/desktop/page11/${pageId}.defs.ts`)!),
      mobile: await d2Page11Hash(sources.get(`l2/recordPages/web/mobile/page11/${pageId}.defs.ts`)!),
    },
  }) as D2PagesReceipt;
  const port: D2PagesFinalizePort = {
    readInput: async () => snapshot,
    readBundle: async () => ({ artifacts: {} as never, files: [], changedPageIds: [] }),
    assertStable: async () => undefined,
    readPipeline: async () => pipeline,
    reusable: async () => true,
    readReceipt: async (_identity, pageId) => receipt(pageId),
    indexed: () => true,
    readSource: async (info: Ns5FileInfo) => {
      const key = displayPath(info);
      if (!sources.has(key)) throw new Error(`[agentNewSolution5] file not found: ${key}`);
      return sources.get(key)!;
    },
    readJson: async () => null,
    writeJson: async () => '',
    compile: async (_identity, files, hashes) => files.map(file => ({ path: file.path, sha256: hashes.get(file.path)!, status: 'passed' as const, diagnostics: [] })),
    markComplete: async () => undefined,
    readRefusal: async () => null,
    markBlocked: async () => undefined,
  };
  return (await finalizeD2Pages(identity, port)).report;
}

void test('d2_277: a record page with no navigate is a warning and does not change status or pending', async () => {
  const quiet = await run({ navigate: false, shared: false });
  const warned = await run({ navigate: false, shared: true });
  const reached = await run({ navigate: true, shared: true });
  assert.equal('warnings' in quiet, false);
  assert.deepEqual(warned.warnings, [{
    code: 'D2_FINALIZE_RECORD_PAGE_UNREACHABLE',
    pageId: 'registro',
    message: 'Record page registro has no navigate from another page of the module.',
  }]);
  assert.equal(warned.status, quiet.status);
  assert.deepEqual(warned.pending, quiet.pending);
  assert.equal(warned.status, 'complete');
  assert.equal('warnings' in reached, false);
  assert.equal(reached.status, quiet.status);
  assert.deepEqual(reached.pending, quiet.pending);
});
