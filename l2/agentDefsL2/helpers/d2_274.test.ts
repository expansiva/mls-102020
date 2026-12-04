/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_274.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffIssue, type D2BffLeaf, type D2Grant } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { reusableD2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { approveD2BffUnit, d2BffApproved, type D2BffContext, type D2BffReceipt, type D2BffWriter } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

// d2_274: D2_BFF_ORIGIN_GRANT no longer refuses. Each class from the diagnosis warns once and the page is accepted.
// The issue below is the refusal `add` wrote at bae5bb5a; the check now returns that same issue on `.warnings`.

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const blankPage = (): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: {}, molecules: {} });
const emptyDraft = (): D2Page11Needs => ({ organisms: {} });

const entity = (entityId: string, fields: Record<string, unknown>): Ns5OntologyAnyEntity => ({
  entityId, schemaVersion: '2026-09-17-ns5-ontology-v3.1', record: { fields },
} as unknown as Ns5OntologyAnyEntity);

const entities = {
  Item: entity('Item', {
    id: { type: 'string' }, version: { type: 'number' }, title: { type: 'string' },
    botId: { type: 'string' }, audience: { type: 'string' }, hiddenFlag: { type: 'boolean', derived: true },
  }),
  Payment: entity('Payment', {
    id: { type: 'string' }, version: { type: 'number' },
    details: { type: 'record', fields: { amount: { type: 'number' } } },
  }),
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const fieldsOnly = (entityRefs: string[], allowedFields: string[]): D2Grant => ({
  grantId: 'see', actorRef: 'clerk', entityRefs, disclosure: { mode: 'fieldsOnly', allowedFields },
});
const aggregateOnly = (): D2Grant => ({
  grantId: 'totals', actorRef: 'clerk', entityRefs: ['Payment'], disclosure: { mode: 'aggregateOnly' },
});

const bindings = { organisms: [] as D2BffDesign['bindings']['organisms'], commands: [] as D2BffDesign['bindings']['commands'], selections: [], journeys: [], updates: [] };

function contextOf(grants: D2Grant[], writes: D2BffCheckContext['need']['writes'] = []): D2BffCheckContext {
  return {
    page11: { desktop: blankPage(), mobile: blankPage() },
    drafts: { desktop: emptyDraft(), mobile: emptyDraft() },
    need: { pageId: 'painel', actors: ['clerk'], reads: [], writes },
    menu: { tree: [], authorities: {} },
    entities, grants, rules: {},
  };
}

const leaf = (name: string, type: string, origin: D2BffLeaf['origin']): D2BffLeaf => ({ name, type, origin });

function query(output: D2BffLeaf[]): D2BffDesign {
  return {
    types: [],
    endpoints: [{ id: 'listar', kind: 'qry', when: 'onLoad', input: [], output, rules: [], jsdoc }],
    bindings,
  };
}

/** The refusal the gate wrote before d2_274, built by hand from the same code, path and sentence. */
function refusedBefore(at: string, origin: string): D2BffIssue {
  return {
    code: 'D2_BFF_ORIGIN_GRANT',
    path: at,
    message: `${at}: origin ${origin} is not visible to any actor of the page (clerk) by its grants.`,
  };
}

function quiet<T>(run: () => T): T {
  const warn = console.warn;
  console.warn = () => {};
  try { return run(); } finally { console.warn = warn; }
}

function acceptedWarning(design: D2BffDesign, context: D2BffCheckContext, at: string, origin: string): void {
  const checked = quiet(() => checkD2Bff(design, context));
  assert.deepEqual([...checked], []);
  assert.deepEqual(checked.warnings, [refusedBefore(at, origin)]);
}

void test('d2_274 entrada: a filter id the actor sends is accepted with one origin warning', () => {
  const context = contextOf([fieldsOnly(['Item'], ['Item.title'])], [{ entity: 'Item', operation: 'create' }]);
  context.page11.desktop.organisms = { form: { kind: 'form', text: 'f', intents: [{ id: 'save', kind: 'submit' }] } };
  context.drafts.desktop.organisms = { form: { reads: [], edits: [], selects: '', submits: [{ intentId: 'save', write: 'Item.create' }] } };
  const design: D2BffDesign = {
    types: [],
    endpoints: [
      { id: 'listar', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
      { id: 'save', kind: 'cmd', when: 'save', writes: 'Item.create', input: [leaf('botId', 'string', { kind: 'field', paths: ['Item.botId'] })], output: [], rules: [], jsdoc },
    ],
    bindings: { ...bindings, commands: [{ endpoint: 'save', refreshes: ['listar'] }] },
  };
  acceptedWarning(design, context, 'endpoints.save.input.botId', 'Item.botId');
});

void test('d2_274 campo mostrado: an output field outside allowedFields is accepted with one origin warning', () => {
  const context = contextOf([fieldsOnly(['Item'], ['Item.title'])]);
  context.page11.desktop.organisms = { lista: { kind: 'list', text: 'l', intents: [] } };
  context.drafts.desktop.organisms = { lista: { reads: ['Item.audience'], edits: [], selects: '', submits: [] } };
  const design = query([leaf('audience', 'string', { kind: 'field', paths: ['Item.audience'] })]);
  design.bindings = { ...bindings, organisms: [{ organism: 'lista', reads: 'listar.audience' }] };
  acceptedWarning(design, context, 'endpoints.listar.output.audience', 'Item.audience');
});

void test('d2_274 derivado: a yes/no taken from a hidden field is accepted with one origin warning', () => {
  const context = contextOf([fieldsOnly(['Item'], ['Item.title'])]);
  const design = query([leaf('allowed', 'boolean', { kind: 'field', paths: ['Item.hiddenFlag'] })]);
  acceptedWarning(design, context, 'endpoints.listar.output.allowed', 'Item.hiddenFlag');
});

void test('d2_274 total: an aggregate over an aggregateOnly grant is accepted with one origin warning', () => {
  const context = contextOf([aggregateOnly()]);
  const design = query([leaf('totalRecebido', 'number', { kind: 'aggregate', paths: ['Payment.details.amount'] })]);
  acceptedWarning(design, context, 'endpoints.listar.output.totalRecebido', 'Payment.details.amount');
});

void test('d2_274 an origin that is not a field of L4 still refuses with D2_BFF_ORIGIN_UNKNOWN', () => {
  const context = contextOf([fieldsOnly(['Item'], ['Item.title'])]);
  const design = query([leaf('missing', 'string', { kind: 'field', paths: ['Item.notAField'] })]);
  const checked = quiet(() => checkD2Bff(design, context));
  assert.deepEqual(checked.map(item => item.code), ['D2_BFF_ORIGIN_UNKNOWN']);
  assert.deepEqual(checked.warnings, []);
});

void test('d2_274 approve writes the warning on the receipt, and an older receipt without it stays reusable', async () => {
  const check = contextOf([fieldsOnly(['Item'], ['Item.title'])]);
  const raw = query([leaf('allowed', 'boolean', { kind: 'field', paths: ['Item.hiddenFlag'] })]);
  const context = {
    ...check,
    identity: { project: 102047, module: 'd2274' },
    inputHash: 'in',
    pageId: 'painel',
    userLanguage: 'en',
    page11Text: { desktop: '', mobile: '' },
    draftText: { desktop: '{}', mobile: '{}' },
    journeys: [],
    prompt: 'd2_274 prompt',
    approved: null,
  } as D2BffContext;
  const written: { design?: unknown; receipt?: D2BffReceipt } = {};
  const writer: D2BffWriter = {
    writeJson: async (info, value) => {
      if (String(info.folder).endsWith('/bff')) written.design = value;
      else written.receipt = value as D2BffReceipt;
    },
  };
  const approved = quiet(() => d2BffApproved(context, raw));
  const receipt = await quiet(() => approveD2BffUnit(context, raw, 10, 0, writer));
  // normalize names an output leaf after the ontology field; the warning path follows that name
  assert.equal(approved.endpoints[0]?.output[0]?.name, 'hiddenFlag');
  assert.deepEqual(receipt.warnings, [refusedBefore('endpoints.listar.output.hiddenFlag', 'Item.hiddenFlag')]);
  assert.deepEqual(written.receipt?.warnings, receipt.warnings);

  const older = { ...receipt };
  delete older.warnings;
  assert.equal('warnings' in older, false);
  const reusable = await reusableD2Bff(context.identity, 'painel', {
    readReceipt: async () => older,
    context: async () => context,
    readDesign: async () => written.design,
  });
  assert.equal(reusable, true);
});
