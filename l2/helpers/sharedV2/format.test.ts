import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { stampDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { parseL2Shared } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { buildD2SharedV2, parseD2SharedV2, renderD2SharedV2, type D2SharedV2Definition } from './format.ts';

const location = { project: 102020, module: 'modulo', pageId: 'pagina' };

const shared: D2SharedV2Definition = {
  entry: { params: { filtro: { type: 'string', sources: ['url'], effect: 'filter', persist: false, required: true } } },
  requests: { lista: { kind: 'qry', trigger: 'buscar', returns: ['Lista'] } },
  states: { lista: { source: 'lista', description: 'a lista', organisms: ['tabela'] } },
  journeys: [
    { step: 'ver', organisms: ['tabela'] },
    { step: 'seguir', organisms: ['tabela'], continuesIn: 'outra' },
  ],
  rules: [],
  access: { actors: ['usuario'], grants: ['ler'] },
};

test('render then parse returns the same definition', () => {
  const parsed = parseD2SharedV2(renderD2SharedV2(location, shared));
  assert.deepEqual(parsed.location, location);
  assert.deepEqual(parsed.definition, shared);
});

test('shared from before 2026-10-13 is refused', () => {
  const source = readFileSync(new URL('./fixtures/minhas_despesas_ate_20261013.defs.txt', import.meta.url), 'utf8');
  assert.throws(() => parseD2SharedV2(source), /D2_SHARED_V2_KEYS: forbidden field forms/);
});

test('refreshes round-trips on a command and stays off a shared that omits it', () => {
  const withRefresh: D2SharedV2Definition = {
    ...shared,
    requests: {
      lista: shared.requests.lista,
      abrir: { kind: 'cmd', trigger: 'abrir', writes: 'Ordem.abrir', returns: [], refreshes: ['lista'] },
    },
  };
  assert.deepEqual(parseD2SharedV2(renderD2SharedV2(location, withRefresh)).definition, withRefresh);
  assert.equal('refreshes' in parseD2SharedV2(renderD2SharedV2(location, shared)).definition.requests.lista, false);
});

test('refreshes is refused off a query, on a query id, or as an empty list', () => {
  const base = {
    ...shared,
    requests: {
      lista: shared.requests.lista,
      abrir: { kind: 'cmd', trigger: 'abrir', writes: 'Ordem.abrir', returns: [] as string[] },
    },
  };
  const qry = { ...base, requests: { ...base.requests, lista: { ...shared.requests.lista, refreshes: ['lista'] } } };
  const missing = { ...base, requests: { ...base.requests, abrir: { ...base.requests.abrir, refreshes: ['naoExiste'] } } };
  const empty = { ...base, requests: { ...base.requests, abrir: { ...base.requests.abrir, refreshes: [] } } };
  assert.throws(() => buildD2SharedV2(qry), /D2_SHARED_V2_REQUEST_REFRESHES: lista/);
  assert.throws(() => buildD2SharedV2(missing), /D2_SHARED_V2_REQUEST_REFRESHES: abrir/);
  assert.throws(() => buildD2SharedV2(empty), /D2_SHARED_V2_REQUEST_REFRESHES: abrir/);
});

test('requiredLabels round-trips and an empty map is refused', () => {
  const withLabels: D2SharedV2Definition = {
    ...shared,
    requiredLabels: { 'pt-BR': { 'ui.modulo.pagina.criarContratoDraft.cliente': 'Cliente' } },
  };
  assert.deepEqual(parseD2SharedV2(renderD2SharedV2(location, withLabels)).definition, withLabels);
  assert.equal('requiredLabels' in parseD2SharedV2(renderD2SharedV2(location, shared)).definition, false);
  assert.throws(() => buildD2SharedV2({ ...shared, requiredLabels: {} }), /D2_SHARED_V2_REQUIRED_LABELS/);
  assert.throws(() => buildD2SharedV2({ ...shared, requiredLabels: { 'pt-BR': {} } }), /D2_SHARED_V2_REQUIRED_LABELS: pt-BR/);
});

test('ruleLabels round-trips and an empty map is refused', () => {
  const withRules: D2SharedV2Definition = {
    ...shared,
    ruleLabels: { es: { reglaCierra: 'La orden se cierra.' } },
  };
  assert.deepEqual(parseD2SharedV2(renderD2SharedV2(location, withRules)).definition, withRules);
  assert.equal('ruleLabels' in parseD2SharedV2(renderD2SharedV2(location, shared)).definition, false);
  assert.throws(() => buildD2SharedV2({ ...shared, ruleLabels: {} }), /D2_SHARED_V2_RULE_LABELS/);
  assert.throws(() => buildD2SharedV2({ ...shared, ruleLabels: { es: {} } }), /D2_SHARED_V2_RULE_LABELS: es/);
});

test('both shared readers ignore the creation line', () => {
  const plain = renderD2SharedV2(location, shared);
  const stamped = stampDefsCreatedAt(plain, [], new Date('2026-12-30T11:12:19.000Z'));
  assert.deepEqual(parseD2SharedV2(stamped), parseD2SharedV2(plain));
  assert.deepEqual(parseL2Shared(stamped), parseL2Shared(plain));
});

test('param without required is refused', () => {
  const { required: _required, ...param } = shared.entry.params.filtro;
  const value = { ...shared, entry: { params: { filtro: param } } };
  assert.throws(() => buildD2SharedV2(value), /D2_SHARED_V2_PARAM: filtro: missing field required/);
});
