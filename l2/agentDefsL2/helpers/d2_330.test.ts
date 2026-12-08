/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_330.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { D2BffDesign, D2Menu, D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const menu: D2Menu = { tree: [], authorities: {} };

function page(): D2Page11Definition {
  return { template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms: { body: { kind: 'detail', text: 'body', intents: [] } }, molecules: {} };
}

function needs(reads: string[]): D2Page11Needs {
  return { organisms: { body: { reads, edits: [], selects: '', submits: [] } } };
}

function inputFor(design: D2BffDesign, entities: D2SharedDeriveInput['entities'], languages: readonly string[], language: string): D2SharedDeriveInput {
  const blank = needs(['Contrato.id']);
  return {
    pageId: 'formulario',
    page11: { desktop: page(), mobile: page() },
    drafts: { desktop: blank, mobile: blank },
    need: { pageId: 'formulario', actors: [], reads: [], writes: [] } satisfies D2NeedPage,
    menu,
    design,
    access: { actors: [], grants: [] },
    entities,
    siblings: [],
    labels: { module: 'modulo', languages, language },
  };
}

void test('d2_330: required command leaves, a required entry param and a selection are labeled; an off-mold key is absent', () => {
  const design: D2BffDesign = {
    types: [{
      name: 'ContratoView', description: 'one row',
      fields: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Contrato.id'] } }],
    }],
    endpoints: [
      {
        id: 'load', kind: 'qry', when: 'onLoad', rules: [], jsdoc,
        input: [{ name: 'codigo', type: 'string', origin: { kind: 'field', paths: ['Contrato.codigo'] } }],
        output: [{ name: 'row', type: 'string', origin: { kind: 'context', paths: [] } }],
      },
      {
        id: 'criarContrato', kind: 'cmd', when: 'interaction', writes: 'Contrato.criar', rules: [], jsdoc,
        input: [
          { name: 'cliente', type: 'string', origin: { kind: 'field', paths: ['Contrato.cliente'] } },
          { name: 'details.retirada', type: 'string', origin: { kind: 'field', paths: ['Contrato.details.retirada'] } },
          { name: 'details.name', type: 'string', origin: { kind: 'field', paths: ['Contrato.details.identification.name'] } },
          { name: 'obs', type: 'string', optional: true, origin: { kind: 'field', paths: ['Contrato.obs'] } },
        ],
        output: [],
      },
      {
        id: 'abrir', kind: 'qry', when: 'interaction', rules: [], jsdoc,
        input: [{ name: 'id', type: 'string', origin: { kind: 'field', paths: ['Contrato.id'] } }],
        output: [{ name: 'row', type: 'ContratoView', origin: { kind: 'field', paths: ['Contrato.id'] } }],
      },
    ],
    bindings: {
      organisms: [{ organism: 'body', reads: 'load.row' }],
      commands: [{ endpoint: 'criarContrato', refreshes: [] }],
      selections: [{ organism: 'grade', via: { query: 'abrir' } }],
      journeys: [],
      updates: [],
    },
  };
  const entities = {
    Contrato: {
      title: 'Contrato de locação',
      record: {
        fields: {
          cliente: { type: 'string', title: 'Cliente' },
          codigo: { type: 'string', title: 'Código' },
          obs: { type: 'string', title: 'Observação' },
          details: { type: 'object', fields: { retirada: { type: 'string', title: 'Data de retirada' } } },
        },
      },
    },
  } as D2SharedDeriveInput['entities'];
  const labels = deriveD2Shared(inputFor(design, entities, ['pt-BR'], 'pt-BR')).requiredLabels?.['pt-BR'];
  const prefix = 'ui.modulo.formulario';
  assert.equal(labels?.[`${prefix}.criarContratoDraft.cliente`], 'Cliente');
  assert.equal(labels?.[`${prefix}.criarContratoDraft.details.retirada`], 'Data de retirada');
  assert.equal(labels?.[`${prefix}.criarContratoDraft.details.name`], 'Nome');
  assert.equal(labels?.[`${prefix}.codigo`], 'Código');
  assert.equal(labels?.[`${prefix}.selectedContrato`], 'Contrato de locação');
  assert.equal(labels?.[`${prefix}.criarContratoDraft.obs`], undefined);
  assert.equal(labels?.[`${prefix}.periodo`], undefined);
  assert.equal(labels?.[`${prefix}.criarContratoDraft`], undefined);
});

void test('d2_330: a product language without titles keeps the module-language title', () => {
  const design: D2BffDesign = {
    types: [],
    endpoints: [{
      id: 'criar', kind: 'cmd', when: 'interaction', writes: 'Tarefa.criar', rules: [], jsdoc,
      input: [{ name: 'titulo', type: 'string', origin: { kind: 'field', paths: ['Tarefa.titulo'] } }],
      output: [],
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const entities = {
    Tarefa: { title: 'Task', record: { fields: { titulo: { type: 'string', title: 'Task title' } } } },
  } as D2SharedDeriveInput['entities'];
  const shared = deriveD2Shared(inputFor(design, entities, ['en', 'pt-BR'], 'en'));
  const key = 'ui.modulo.formulario.criarDraft.titulo';
  assert.equal(shared.requiredLabels?.en?.[key], 'Task title');
  assert.equal(shared.requiredLabels?.['pt-BR']?.[key], 'Task title');
});

void test('d2_330: a required leaf without a title stays out; a command with no titles omits the map', () => {
  const design: D2BffDesign = {
    types: [],
    endpoints: [{
      id: 'gravar', kind: 'cmd', when: 'interaction', writes: 'Registro.gravar', rules: [], jsdoc,
      input: [
        { name: 'nome', type: 'string', origin: { kind: 'field', paths: ['Registro.nome'] } },
        { name: 'version', type: 'number', origin: { kind: 'field', paths: ['Registro.version'] } },
        { name: 'livre', type: 'string' },
      ],
      output: [],
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const entities = {
    Registro: {
      title: 'Registro',
      record: { fields: { nome: { type: 'string', title: 'Nome' }, version: { type: 'number' } } },
    },
  } as D2SharedDeriveInput['entities'];
  const labels = deriveD2Shared(inputFor(design, entities, ['pt-BR'], 'pt-BR')).requiredLabels?.['pt-BR'];
  const prefix = 'ui.modulo.formulario';
  assert.equal(labels?.[`${prefix}.gravarDraft.nome`], 'Nome');
  assert.equal(labels?.[`${prefix}.gravarDraft.version`], undefined);
  assert.equal(labels?.[`${prefix}.gravarDraft.livre`], undefined);

  const bare: D2BffDesign = {
    types: [],
    endpoints: [{
      id: 'gravar', kind: 'cmd', when: 'interaction', writes: 'Registro.gravar', rules: [], jsdoc,
      input: [{ name: 'version', type: 'number', origin: { kind: 'field', paths: ['Registro.version'] } }],
      output: [],
    }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  };
  const untitled = { Registro: { record: { fields: { version: { type: 'number' } } } } } as D2SharedDeriveInput['entities'];
  assert.equal('requiredLabels' in deriveD2Shared(inputFor(bare, untitled, ['pt-BR'], 'pt-BR')), false);
});

void test('d2_330: without languages the map is omitted', () => {
  const row = inputFor({
    types: [],
    endpoints: [{ id: 'criar', kind: 'cmd', when: 'interaction', writes: 'Item.criar', input: [{ name: 'nome', type: 'string', origin: { kind: 'field', paths: ['Item.nome'] } }], output: [], rules: [], jsdoc }],
    bindings: { organisms: [], commands: [], selections: [], journeys: [], updates: [] },
  }, {}, ['pt-BR'], 'pt-BR');
  delete row.labels;
  assert.equal('requiredLabels' in deriveD2Shared(row), false);
});
