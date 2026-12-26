/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/d2_335b_entry.test.ts" enhancement="_blank"/>

/**
 * d2_335b s2: a required url param with `choice` is entered without that value.
 * requiredIdParams stays the url rule. choiceParams lists those params. Names no module.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { d2Page11Hash, renderD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2InputSnapshot } from '/_102020_/l2/helpers/defsInput/contracts.js';
import type { D2PipelineState } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import type { D2PagesReceipt } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { finalizeD2Pages, type D2PagesFinalizePort } from '/_102020_/l2/agentDefsL2/steps/finalize80/run.js';
import { renderD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';
import { m4PageNeedsRecord } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/compose.js';
import { gateM4Input, type M4PageSources } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import { buildM4SharedPrompt } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { parseL2Contract } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';

const location = { project: 102020, module: 'modulo' };
const param = (choice?: string) => ({
  type: 'string', sources: ['url'], effect: 'select:item', persist: false, required: true, ...(choice ? { choice } : {}),
});

test('a page with choice stays on the menu; without choice it still needs the record', () => {
  assert.equal(m4PageNeedsRecord({ clienteId: param('localizarCliente') }), false);
  assert.equal(m4PageNeedsRecord({ clienteId: param() }), true);
  assert.equal(m4PageNeedsRecord({ clienteId: { ...param('localizarCliente'), required: false } }), false);
});

function sharedOf(pageId: string, params: D2SharedV2Definition['entry']['params']): string {
  const definition: D2SharedV2Definition = {
    entry: { params },
    requests: {},
    states: {},
    journeys: [],
    rules: [],
    access: { actors: [], grants: [] },
  };
  return renderD2SharedV2({ ...location, pageId }, definition);
}

function sources(pageId: string, shared: string, intents: Array<{ id: string; to: string }> = []): M4PageSources['sources'] {
  const desktop = renderD2Page11Definition(
    { ...location, pageId, device: 'desktop' },
    {
      template: { category: 'inventoryControl', experience: 'splitViewOperations' },
      intent: 'Ver a lista.',
      sections: [{ id: 'principal', priority: 'main', purpose: 'Ver a lista.', organisms: ['lista'] }],
      organisms: { lista: { kind: 'list', text: 'Lista.', intents: intents.map(intent => ({ id: intent.id, kind: 'navigate', to: intent.to })) } },
      molecules: {},
    },
  );
  const mobile = desktop.replace('/desktop/', '/mobile/');
  const contract = `/// <mls fileReference="_102020_/l2/modulo/web/contracts/${pageId}.defs.ts" enhancement="_blank"/>\n\nexport {};\n`;
  return { contract, shared, desktop, mobile };
}

test('abrirNuevaOrden keeps requiredIdParams and lists the destination param that has choice', () => {
  const result = gateM4Input({
    project: 102020,
    module: 'modulo',
    defsPipelineStatus: 'complete',
    templateExists: () => true,
    moleculeExists: () => true,
    pages: [
      { pageId: 'origem', sources: sources('origem', sharedOf('origem', {}), [{ id: 'abrirNuevaOrden', to: 'destino' }, { id: 'abrirSem', to: 'semEscolha' }]) },
      { pageId: 'destino', sources: sources('destino', sharedOf('destino', {
        clienteId: param('localizarCliente'),
        semUrl: { type: 'string', sources: ['localStorage'], effect: 'filter:semUrl', persist: false, required: true },
        opcional: { type: 'string', sources: ['url'], effect: 'select:item', persist: false, required: false, choice: 'localizarCliente' },
      })) },
      { pageId: 'semEscolha', sources: sources('semEscolha', sharedOf('semEscolha', {
        clienteId: param(),
        periodo: { type: 'string', sources: ['url'], effect: 'filter:periodo', persist: false, required: true },
      })) },
    ],
  });
  const chosen = result.parsed.origem.navigations.find(item => item.method === 'abrirNuevaOrden');
  assert.deepEqual(chosen?.requiredIdParams, ['clienteId']);
  assert.deepEqual(chosen?.choiceParams, ['clienteId']);
  assert.equal(m4PageNeedsRecord(result.parsed.destino.shared.entry.params), false);
  const plain = result.parsed.origem.navigations.find(item => item.method === 'abrirSem');
  assert.deepEqual(plain?.requiredIdParams, ['clienteId', 'periodo']);
  assert.equal(plain?.choiceParams, undefined);
  assert.equal(m4PageNeedsRecord(result.parsed.semEscolha.shared.entry.params), true);
});

test('the prompt receives choiceParams as data and keeps the carry line', async () => {
  const desktop = sources('origem', sharedOf('origem', {}), [{ id: 'abrirNuevaOrden', to: 'destino' }]).desktop!;
  const contract = `/// <mls fileReference="_102020_/l2/modulo/web/contracts/origem.defs.ts" enhancement="_blank"/>\n\nexport {};\n`;
  const shown = await buildM4SharedPrompt({
    identity: location,
    pageId: 'origem',
    unitInputHash: 'fixture',
    prompt: 'system',
    l4: '',
    formGuide: '# form guide',
    templateCategory: 'inventoryControl',
    templateText: '',
    sources: { contract, shared: sharedOf('origem', {}), desktop },
    target: {
      ...location,
      pageId: 'origem',
      className: 'ModuloOrigemShared',
      rules: [],
      shared: { entry: { params: {} }, requests: {}, states: {}, journeys: [], rules: [], access: { actors: [], grants: [] } },
      contract: parseL2Contract(contract).definition,
      navigations: [{
        method: 'abrirNuevaOrden', organism: 'lista', to: 'destino',
        targetParams: ['clienteId'],
        requiredIdParams: ['clienteId'],
        choiceParams: ['clienteId'],
      }],
    },
  }, { declarations: async () => [] });
  assert.ok(shown.humanPrompt.includes('- abrirNuevaOrden (organism lista) → /modulo/destino; entry params of destino: clienteId; choiceParams: clienteId'));
  assert.equal(shown.humanPrompt.includes('preconditionMissing'), false);
});

const RECORD = (choice?: string) => `/// <mls fileReference="_102020_/l2/modulo/web/shared/destino.defs.ts" enhancement="_blank"/>

export const definition = {
  "entry": { "params": { "clienteId": { "type": "string", "sources": ["url"], "effect": "select:item", "persist": false, "required": true${choice ? `, "choice": "${choice}"` : ''} } } },
  "requests": {},
  "states": {},
  "journeys": [],
  "rules": [],
  "access": { "actors": [], "grants": [] }
} as const;
`;

async function unreachable(choice?: string) {
  const identity = location;
  const snapshot = { ...identity, snapshotHash: 'sha256:input', selection: { writePageIds: ['origem', 'destino'] } } as D2InputSnapshot;
  const pipeline = { ...identity, steps: { entry10: { status: 'approved' }, input20: { status: 'approved' }, pages50: { status: 'approved', snapshotHash: snapshot.snapshotHash } } } as D2PipelineState;
  const plain = (pageId: string) => renderD2Page11Definition(
    { ...identity, pageId, device: 'desktop' },
    {
      template: { category: 'inventoryControl', experience: 'splitViewOperations' },
      intent: 'Ver a lista.',
      sections: [{ id: 'principal', priority: 'main', purpose: 'Ver a lista.', organisms: ['lista'] }],
      organisms: { lista: { kind: 'list', text: 'Lista.', intents: [] } },
      molecules: {},
    },
  );
  const sourcesOnDisk = new Map<string, string>([
    ['l2/modulo/web/desktop/page11/origem.defs.ts', plain('origem')],
    ['l2/modulo/web/mobile/page11/origem.defs.ts', plain('origem').replace('/desktop/', '/mobile/')],
    ['l2/modulo/web/desktop/page11/destino.defs.ts', plain('destino')],
    ['l2/modulo/web/mobile/page11/destino.defs.ts', plain('destino').replace('/desktop/', '/mobile/')],
    ['l2/modulo/web/shared/destino.defs.ts', RECORD(choice)],
  ]);
  const receipt = async (pageId: string): Promise<D2PagesReceipt> => ({
    ...identity, pageId, sourceHashes: {
      desktop: await d2Page11Hash(sourcesOnDisk.get(`l2/modulo/web/desktop/page11/${pageId}.defs.ts`)!),
      mobile: await d2Page11Hash(sourcesOnDisk.get(`l2/modulo/web/mobile/page11/${pageId}.defs.ts`)!),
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
      if (!sourcesOnDisk.has(key)) throw new Error(`[agentNewSolution5] file not found: ${key}`);
      return sourcesOnDisk.get(key)!;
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

test('finalize80 warns a record page with no choice and stays quiet when the param has choice', async () => {
  const warned = await unreachable();
  const quiet = await unreachable('localizarCliente');
  assert.deepEqual(warned.warnings, [{
    code: 'D2_FINALIZE_RECORD_PAGE_UNREACHABLE',
    pageId: 'destino',
    message: 'Record page destino has no navigate from another page of the module.',
  }]);
  assert.equal(quiet.warnings, undefined);
});
