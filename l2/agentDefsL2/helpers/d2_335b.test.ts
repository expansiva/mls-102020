/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_335b.test.ts" enhancement="_blank"/>

/**
 * d2_335b s1: a required record entry param records the first qry that lists R.
 * The list query is the one from d2_335; a list of another field does not count.
 * An optional param and a shared written without the field stay without it.
 * Names no module or page.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf, type D2BffNormalizeFacts, type D2Grant, type D2Menu, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { buildD2SharedV2, parseD2SharedV2, renderD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const menu: D2Menu = { tree: [], authorities: {} };
const cliente = {
  displayField: 'nome',
  record: { fields: { id: { type: 'string', required: true }, nome: { type: 'string', required: true }, responsible: { type: 'string' } } },
} as unknown as Ns5OntologyAnyEntity;
const orden = { record: { fields: { id: { type: 'string', required: true } } } } as unknown as Ns5OntologyAnyEntity;
const entities = { Cliente: cliente, Orden: orden };
const open: D2Grant[] = [{ grantId: 'g', actorRef: 'actor', entityRefs: ['Cliente'], disclosure: { mode: 'fullRecord' } }];
const facts: D2BffNormalizeFacts = { forms: [], actors: ['actor'], grants: open };

function leaf(name: string, path: string, optional?: boolean): D2BffLeaf {
  return { name, type: 'string', ...(optional ? { optional: true } : {}), origin: { kind: 'field', paths: [path] } };
}

/** onLoad requires Cliente and returns one record. It does not list Cliente.id. Same shape as d2_335. */
function opening(optional = false): D2BffDesign {
  return {
    types: [{ name: 'OrdenRow', description: '', fields: [leaf('id', 'Orden.id'), leaf('responsible', 'Cliente.responsible')] }],
    endpoints: [{
      id: 'abrir', kind: 'qry', when: 'onLoad', rules: [], jsdoc,
      input: [leaf('clienteId', 'Cliente.id', optional)],
      output: [{ name: 'orden', type: 'OrdenRow' }],
    }],
    bindings: { organisms: [{ organism: 'painel', reads: 'abrir.orden' }], commands: [], selections: [], journeys: [], updates: [] },
  };
}

function withList(design: D2BffDesign): D2BffDesign {
  return {
    ...design,
    types: [...design.types, { name: 'ClienteRow', description: '', fields: [leaf('id', 'Cliente.id'), leaf('nome', 'Cliente.nome')] }],
    endpoints: [...design.endpoints, {
      id: 'localizarCliente', kind: 'qry', when: 'localizar', input: [], rules: [], jsdoc,
      output: [{ name: 'clientes', type: 'ClienteRow[]' }],
    }],
  };
}

function inputFor(design: D2BffDesign, entityId: string): D2SharedDeriveInput {
  const organisms = { painel: { kind: 'detail', text: 'one record', intents: [] } };
  const needs: D2Page11Needs = { organisms: { painel: { reads: [`${entityId}.id`], edits: [], selects: '', submits: [] } } };
  const page = (rows: D2Page11Definition['organisms']): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: rows, molecules: {} });
  return {
    pageId: 'detail',
    page11: { desktop: page(organisms), mobile: page(organisms) },
    drafts: { desktop: needs, mobile: needs },
    need: { pageId: 'detail', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design,
    access: { actors: [], grants: [] },
    entities,
    siblings: [{
      pageId: 'list',
      page11: page({ list: { kind: 'list', text: 'rows', intents: [{ id: 'open', kind: 'navigate', to: 'detail' }] } }),
      drafts: [{ organisms: { list: { reads: [`${entityId}.id`], edits: [], selects: '', submits: [] } } }],
    }],
  };
}

void test('a required record id names the qry that lists that record, or list<R> when none does', () => {
  const listed = deriveD2Shared(inputFor(normalizeD2BffDesign(withList(opening()), entities, '', facts), 'Cliente')).entry.params.clienteId;
  assert.equal(listed?.choice, 'localizarCliente');

  const gained = deriveD2Shared(inputFor(normalizeD2BffDesign(opening(), entities, '', facts), 'Cliente')).entry.params.clienteId;
  assert.equal(gained?.choice, 'listCliente');
});

void test('a list of another field of the record does not mark the id', () => {
  const design = opening();
  design.types.push({ name: 'Touch', description: '', fields: [leaf('responsible', 'Agent.responsible')] });
  design.endpoints.push({ id: 'tocar', kind: 'qry', when: 'tocar', input: [], rules: [], output: [{ name: 'rows', type: 'Touch[]' }], jsdoc });
  const param = deriveD2Shared(inputFor(design, 'Cliente')).entry.params.clienteId;
  assert.equal(param?.required, true);
  assert.equal('choice' in (param ?? {}), false);
});

void test('an optional record id stays without choice', () => {
  const param = deriveD2Shared(inputFor(normalizeD2BffDesign(withList(opening(true)), entities, '', facts), 'Cliente')).entry.params.clienteId;
  assert.equal(param?.required, false);
  assert.equal('choice' in (param ?? {}), false);
});

const location = { project: 102020, module: 'modulo', pageId: 'pagina' };
const shared: D2SharedV2Definition = {
  entry: { params: { filtro: { type: 'string', sources: ['url'], effect: 'filter:tabela', persist: false, required: true } } },
  requests: { lista: { kind: 'qry', trigger: 'buscar', returns: ['Lista'] } },
  states: { lista: { source: 'lista.Lista', description: 'a lista', organisms: ['tabela'] } },
  journeys: [],
  rules: [],
  access: { actors: [], grants: [] },
};

void test('choice round-trips when present and stays absent when omitted', () => {
  const withChoice: D2SharedV2Definition = {
    ...shared,
    entry: { params: { filtro: { ...shared.entry.params.filtro, choice: 'localizarCliente' } } },
  };
  assert.deepEqual(parseD2SharedV2(renderD2SharedV2(location, withChoice)).definition, withChoice);
  assert.equal('choice' in parseD2SharedV2(renderD2SharedV2(location, shared)).definition.entry.params.filtro, false);
  assert.throws(() => buildD2SharedV2({ ...shared, entry: { params: { filtro: { ...shared.entry.params.filtro, choice: '' } } } }), /D2_SHARED_V2_PARAM: filtro/);
});
