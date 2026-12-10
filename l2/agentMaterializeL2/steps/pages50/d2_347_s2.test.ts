/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/d2_347_s2.test.ts" enhancement="_blank"/>

/**
 * d2_347 s2: pages50 states the same unseen leaves as bff55, in its own section, on the generation
 * prompt and on the repair prompt. The row types stay the contract. An empty list adds no lines.
 * Reuse of an existing page compares dataHash (unit + declaration), not this prompt section.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildL4Module, type L4PageSlice } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { UNSEEN_BY_ROLE_NOTE } from '/_102020_/l2/helpers/defsInput/unseenByRole.js';
import { buildM4PageRepairPrompt, m4UnseenSection, type M4PageContext } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';

const km = 'Quilometragem prevista para a próxima manutenção preventiva.';
const late = 'Verdadeiro quando a quilometragem atual passou do km previsto.';
const current = 'Quilometragem atual do veículo.';

const vehicle = {
  entityId: 'Veiculo', title: 'Veículo', description: '',
  record: { fields: {
    id: { type: 'uuid', derived: true, description: 'id' },
    details: { type: 'object', fields: {
      identification: { type: 'object', fields: { name: { type: 'string', title: 'Nome', description: 'nome' } } },
      general: { type: 'object', open: true, description: 'Camada geral promovida pela organização; apenas leitura.' },
      manutencaoFrota: { type: 'object', fields: {
        quilometragemAtual: { type: 'integer', derived: true, title: 'Km atual', description: current },
        kmPrevistoProximaPreventiva: { type: 'integer', derived: true, title: 'Km previsto', description: km },
        preventivaAtrasada: { type: 'boolean', derived: true, title: 'Atraso', description: late },
        observacao: { type: 'string', title: 'Observação', description: 'nota armazenada' },
      } },
    } },
  } },
};
const driver = {
  entityId: 'Motorista', title: 'Motorista', description: '',
  record: { fields: { details: { type: 'object', fields: {
    general: { type: 'object', open: true, owner: 'organization', description: 'Campos promovidos pela organização; somente leitura, nada declarado aqui.' },
  } } } },
};

const access = {
  actors: [
    { actorId: 'motorista', title: 'Motorista', description: 'vê o próprio veículo' },
    { actorId: 'gestor', title: 'Gestor', description: 'vê a frota' },
  ],
  grants: [
    { grantId: 'motoristaVeiculos', actorRef: 'motorista', entityRefs: ['Veiculo'], disclosure: { mode: 'fieldsOnly', allowedFields: ['Veiculo.details.manutencaoFrota.quilometragemAtual', 'Veiculo.details.identification.name'] } },
    { grantId: 'gestorFrota', actorRef: 'gestor', entityRefs: ['Veiculo', 'Motorista'], disclosure: { mode: 'fullRecord' } },
  ],
};

function slice(actors: string[], entityIds: string[]): L4PageSlice {
  const l4 = buildL4Module(null, [vehicle, driver], { rules: { kmPrevistoProximaPreventivaCalculado: 'não citada pelo campo' } }, [], access);
  return {
    module: l4.module,
    entities: l4.entities.filter(item => entityIds.includes(item.entityId)),
    rules: l4.rules,
    journeys: [],
    actors: l4.actors.filter(item => actors.includes(item.actorId)),
    wide: false,
  };
}

void test('d2_347 s2: the driver list names the two preventive leaves and keeps the current km and the open group out', () => {
  const l4 = buildL4Module(null, [vehicle, driver], null, [], access);
  assert.equal(l4.entities.flatMap(entity => entity.fields).some(field => field.path.endsWith('general') && field.container), true);
  const lines = m4UnseenSection(slice(['motorista'], ['Veiculo', 'Motorista']), l4.grants);
  const text = lines.join('\n');
  assert.match(text, /kmPrevistoProximaPreventiva/u);
  assert.match(text, /preventivaAtrasada/u);
  assert.ok(text.includes(km));
  assert.ok(text.includes(late));
  assert.ok(text.includes(UNSEEN_BY_ROLE_NOTE));
  assert.match(text, /filtered subset/u);
  assert.equal(text.includes('quilometragemAtual'), false);
  assert.equal(text.includes('details.general'), false);
  assert.match(text, /manutencaoFrota\.observacao`$/mu);
  assert.equal(text.includes('nota armazenada'), false);
  assert.equal(text.includes('não citada pelo campo'), false);
  assert.equal(text.includes('ruleRefs'), false);
  assert.equal(lines[0].startsWith('# '), true);
});

void test('d2_347 s2: the gestor and a page with nothing to hide keep the previous prompt, and the section stays out of the row types', async () => {
  const l4 = buildL4Module(null, [vehicle], null, [], access);
  assert.deepEqual(m4UnseenSection(slice(['gestor'], ['Veiculo']), l4.grants), []);
  assert.deepEqual(m4UnseenSection({ ...slice(['motorista'], ['Veiculo']), wide: true }, l4.grants), []);
  const lines = m4UnseenSection(slice(['motorista'], ['Veiculo']), l4.grants);
  const rowTypes = 'export interface Visao { quilometragemAtual: number }';
  const context = {
    target: { project: 1, module: 'frota', device: 'desktop', pageId: 'inicio_motorista', genome: 'page11', sharedClassName: 'Shared', locales: ['pt-br'] },
    declaration: 'export declare class Shared {}',
    rowTypes,
    routeOutputs: '',
    platformTypes: '',
    unseenLines: lines,
  } as M4PageContext;
  const repair = await buildM4PageRepairPrompt(context, { diagnostic: 'fix', previous: 'export class Page {}' }, { read: async () => '<!-- modelType: code -->\nfix' });
  const rowAt = repair.humanPrompt.indexOf(rowTypes);
  const sectionAt = repair.humanPrompt.indexOf('# Fields this page role cannot see');
  assert.ok(rowAt >= 0 && sectionAt > rowAt);
  assert.equal(repair.humanPrompt.slice(rowAt, sectionAt).includes(UNSEEN_BY_ROLE_NOTE), false);
  assert.ok(repair.humanPrompt.includes('kmPrevistoProximaPreventiva'));
  const open = await buildM4PageRepairPrompt({ ...context, unseenLines: [] }, { diagnostic: 'fix', previous: 'export class Page {}' }, { read: async () => 'repair' });
  assert.equal(open.humanPrompt.includes('cannot see'), false);
  assert.equal(open.humanPrompt.includes(UNSEEN_BY_ROLE_NOTE), false);
});
