/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_312.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import abastecimento from '/_102047_/l4/manutencaoFrota/ontology/Abastecimento.defs.js';
import veiculo from '/_102047_/l4/manutencaoFrota/ontology/Veiculo.defs.js';
import { normalizeD2BffDesign, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const veiculoGrupoOpcional = structuredClone(veiculo) as {
  record: { fields: { details: { fields: { assetVehicle: { required?: boolean } } } } };
};
veiculoGrupoOpcional.record.fields.details.fields.assetVehicle.required = false;

const entities = {
  Abastecimento: abastecimento,
  Veiculo: veiculo,
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const entitiesGrupoOpcional = {
  Abastecimento: abastecimento,
  Veiculo: veiculoGrupoOpcional,
} as unknown as Record<string, Ns5OntologyAnyEntity>;

const bindings: D2BffDesign['bindings'] = { organisms: [], commands: [], selections: [], journeys: [], updates: [] };

const field = (name: string, paths: string[], optional?: boolean): D2BffLeaf => ({
  name, type: 'string', origin: { kind: 'field', paths }, ...(optional ? { optional: true } : {}),
});

void test('d2_312: an output field leaf takes optional from L4 required, and an input leaf keeps the answer', () => {
  const design = normalizeD2BffDesign({
    types: [{
      name: 'Row',
      description: '',
      fields: [
        field('date', ['Abastecimento.date'], true),
        field('name', ['Veiculo.details.identification.name']),
        field('plate', ['Veiculo.details.assetVehicle.plate']),
        field('km', ['Veiculo.details.manutencaoFrota.quilometragemAtual']),
        field('either', ['Abastecimento.date', 'Veiculo.details.manutencaoFrota.quilometragemAtual']),
      ],
    }],
    endpoints: [{
      id: 'load', kind: 'qry', when: 'onLoad', rules: [],
      input: [field('date', ['Abastecimento.date'], true), field('km', ['Veiculo.details.manutencaoFrota.quilometragemAtual'])],
      output: [{ name: 'row', type: 'Row' }],
      jsdoc: { purpose: 'open', input: 'none', processing: 'all', output: 'row' },
    }],
    bindings,
  }, entitiesGrupoOpcional);
  const optional = (rows: D2BffLeaf[], paths: string[]): boolean => rows.find(leaf => JSON.stringify(leaf.origin?.paths) === JSON.stringify(paths))?.optional === true;
  const fields = design.types.find(type => type.name === 'Row')!.fields;
  assert.equal(optional(fields, ['Abastecimento.date']), false);
  assert.equal(optional(fields, ['Veiculo.details.identification.name']), false);
  assert.equal(optional(fields, ['Veiculo.details.assetVehicle.plate']), true);
  assert.equal(optional(fields, ['Veiculo.details.manutencaoFrota.quilometragemAtual']), true);
  assert.equal(optional(fields, ['Abastecimento.date', 'Veiculo.details.manutencaoFrota.quilometragemAtual']), true);
  const input = design.endpoints[0].input;
  assert.equal(optional(input, ['Abastecimento.date']), true);
  assert.equal(optional(input, ['Veiculo.details.manutencaoFrota.quilometragemAtual']), false);
});
