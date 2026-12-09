/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_335.test.ts" enhancement="_blank"/>

/**
 * A page whose onLoad requires a record id gains list<R> when no query lists R.id inside a list (d2_335).
 * A query that already lists that id adds nothing. Names no module or page.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf, type D2BffNormalizeFacts, type D2Grant } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const cliente = {
  displayField: 'nome',
  record: { fields: { id: { type: 'string', required: true }, nome: { type: 'string', required: true }, responsible: { type: 'string' } } },
} as unknown as Ns5OntologyAnyEntity;
const orden = { record: { fields: { id: { type: 'string', required: true } } } } as unknown as Ns5OntologyAnyEntity;
const entities = { Cliente: cliente, Orden: orden };
const open: D2Grant[] = [{ grantId: 'g', actorRef: 'actor', entityRefs: ['Cliente'], disclosure: { mode: 'fullRecord' } }];
const facts: D2BffNormalizeFacts = { forms: [], actors: ['actor'], grants: open };

function leaf(name: string, path: string, type = 'string'): D2BffLeaf {
  return { name, type, origin: { kind: 'field', paths: [path] } };
}

/** onLoad requires Cliente and returns one record. It does not list Cliente.id. */
function opening(): D2BffDesign {
  return {
    types: [{ name: 'OrdenRow', description: '', fields: [leaf('id', 'Orden.id'), leaf('responsible', 'Cliente.responsible')] }],
    endpoints: [{
      id: 'abrir', kind: 'qry', when: 'onLoad', rules: [], jsdoc,
      input: [leaf('clienteId', 'Cliente.id')],
      output: [{ name: 'orden', type: 'OrdenRow' }],
    }],
    bindings: { organisms: [{ organism: 'painel', reads: 'abrir.orden' }], commands: [], selections: [], journeys: [], updates: [] },
  };
}

function withChoice(design: D2BffDesign): D2BffDesign {
  return {
    ...design,
    types: [...design.types, { name: 'ClienteRow', description: '', fields: [leaf('id', 'Cliente.id'), leaf('nome', 'Cliente.nome')] }],
    endpoints: [...design.endpoints, {
      id: 'localizarCliente', kind: 'qry', when: 'localizar', input: [], rules: [], jsdoc,
      output: [{ name: 'clientes', type: 'ClienteRow[]' }],
    }],
  };
}

void test('an onLoad that requires a record id gains list<Cliente> until a query lists Cliente.id', () => {
  const gained = normalizeD2BffDesign(opening(), entities, '', facts);
  const list = gained.endpoints.find(endpoint => endpoint.id === 'listCliente');
  assert.ok(list);
  assert.equal(list.kind, 'qry');
  assert.equal(list.when, 'onLoad');
  assert.deepEqual(list.input, []);
  assert.equal(list.output[0].type, 'ClienteOption[]');
  const type = gained.types.find(item => item.name === 'ClienteOption');
  assert.equal(type?.fields[0].origin?.paths[0], 'Cliente.id');
  assert.equal(type?.fields[1].name, 'nome');
  assert.deepEqual(gained.bindings.organisms.filter(row => row.reads === 'listCliente.options'), [{ organism: 'painel', reads: 'listCliente.options' }]);
  const again = normalizeD2BffDesign(gained, entities, '', facts);
  assert.equal(again.endpoints.filter(endpoint => endpoint.id === 'listCliente').length, 1);

  const present = normalizeD2BffDesign(withChoice(opening()), entities, '', facts);
  assert.equal(present.endpoints.some(endpoint => endpoint.id === 'listCliente'), false);
});

void test('a list that only touches another field of the record, an external record, or a page with no reader adds nothing', () => {
  const touched = opening();
  touched.types.push({ name: 'Touch', description: '', fields: [leaf('responsible', 'Cliente.responsible')] });
  touched.endpoints.push({ id: 'tocar', kind: 'qry', when: 'tocar', input: [], rules: [], output: [{ name: 'rows', type: 'Touch[]' }], jsdoc });
  assert.equal(normalizeD2BffDesign(touched, entities, '', facts).endpoints.some(endpoint => endpoint.id === 'listCliente'), true);

  const external = { ...cliente, kind: 'external' } as unknown as Ns5OntologyAnyEntity;
  assert.equal(normalizeD2BffDesign(opening(), { ...entities, Cliente: external }, '', facts).endpoints.some(endpoint => endpoint.id === 'listCliente'), false);

  const unread = opening();
  unread.bindings = { ...unread.bindings, organisms: [] };
  assert.equal(normalizeD2BffDesign(unread, entities, '', facts).endpoints.some(endpoint => endpoint.id === 'listCliente'), false);
});
