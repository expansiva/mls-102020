/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_341.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { hiringPipelineEntityApplication } from '/_102047_/l4/hiringPipeline/ontology/Application.defs.js';
import { manutencaoFrotaEntityOrdemManutencao } from '/_102047_/l4/manutencaoFrota/ontology/OrdemManutencao.defs.js';
import { checkD2Bff, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { d2CreateRequiredInput } from '/_102020_/l2/agentDefsL2/helpers/d2WriteInput.js';
import type { D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2WriteKey, type D2Write } from '/_102020_/l2/helpers/defsInput/writeKey.js';

const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
const organism = (id: string): D2Page11Definition['organisms'][string] => ({ kind: 'form', text: id, intents: [{ id, kind: 'submit' }] });
const page = (organisms: D2Page11Definition['organisms']): D2Page11Definition => ({ template: { category: 'c', experience: 'e' }, intent: 'i', sections: [], organisms, molecules: {} });
const needs = (organisms: D2Page11Needs['organisms']): D2Page11Needs => ({ organisms });
const leaf = (token: string): D2BffLeaf => ({ name: token.split('.').pop() ?? token, type: 'string', origin: { kind: 'field', paths: [token] } });

function design(commands: Array<{ id: string; when: string; writes: string; input: string[] }>): D2BffDesign {
  return {
    types: [],
    endpoints: [
      { id: 'listar', kind: 'qry', when: 'onLoad', input: [], output: [], rules: [], jsdoc },
      ...commands.map(command => ({ id: command.id, kind: 'cmd' as const, when: command.when, writes: command.writes, input: command.input.map(leaf), output: [], rules: [], jsdoc })),
    ],
    bindings: { organisms: [], commands: commands.map(command => ({ endpoint: command.id, refreshes: ['listar'] })), selections: [], journeys: [], updates: [] },
  };
}

function commandIssues(context: D2BffCheckContext, built: D2BffDesign, endpointId: string): string[] {
  return checkD2Bff(built, context).filter(item => item.code === 'D2_BFF_COMMAND_INPUT' && item.path === `endpoints.${endpointId}.input`).map(item => item.message);
}

const shell = { menu: { tree: [], authorities: {} }, grants: [], rules: {} };

test('d2_341: a create on applications does not ask for the transition payload, and still asks for its own required field', () => {
  const create: D2Write = { entity: 'Application', operation: 'create' };
  const reject: D2Write = { entity: 'Application', operation: 'transition', transitionRef: 'reject' };
  const required = 'Application.candidateId';
  const payload = 'Application.details.rejectionReason';
  const context: D2BffCheckContext = {
    ...shell,
    entities: { Application: hiringPipelineEntityApplication as unknown as Ns5OntologyAnyEntity },
    page11: { desktop: page({ recordApplication: organism('recordApplication'), confirmReject: organism('confirmReject') }), mobile: page({}) },
    drafts: {
      desktop: needs({
        recordApplication: { reads: [], edits: [], selects: '', submits: [{ intentId: 'recordApplication', write: d2WriteKey(create) }] },
        chooseCandidate: { reads: [], edits: [required], selects: '', submits: [] },
        rejectForm: { reads: [], edits: [payload], selects: '', submits: [{ intentId: 'confirmReject', write: d2WriteKey(reject) }] },
      }),
      mobile: needs({}),
    },
    need: { pageId: 'applications', actors: [], reads: [], writes: [create, reject] },
  };
  const rejectCommand = { id: 'confirmReject', when: 'confirmReject', writes: d2WriteKey(reject), input: ['Application.id', 'Application.version', payload] };
  const accepted = commandIssues(context, design([{ id: 'recordApplication', when: 'recordApplication', writes: d2WriteKey(create), input: [required] }, rejectCommand]), 'recordApplication');
  assert.deepEqual(accepted, []);
  const refused = commandIssues(context, design([{ id: 'recordApplication', when: 'recordApplication', writes: d2WriteKey(create), input: [] }, rejectCommand]), 'recordApplication');
  assert.equal(refused.length, 1);
  assert.match(refused[0], /Application\.candidateId/);
  assert.doesNotMatch(refused[0], /rejectionReason/);
});

test('d2_341: a create that shares its organism still asks only for its own required input', () => {
  const entity = manutencaoFrotaEntityOrdemManutencao as unknown as Ns5OntologyAnyEntity;
  const create: D2Write = { entity: 'OrdemManutencao', operation: 'create' };
  const leave: D2Write = { entity: 'OrdemManutencao', operation: 'transition', transitionRef: 'registrarSaida' };
  const required = d2CreateRequiredInput(entity, 'OrdemManutencao');
  const payload = ['OrdemManutencao.details.dataSaida', 'OrdemManutencao.details.custoFinal'];
  const submits = [
    { intentId: 'submitAbrirOrdem', write: d2WriteKey(create) },
    { intentId: 'submitRegistrarSaida', write: d2WriteKey(leave) },
  ];
  const context: D2BffCheckContext = {
    ...shell,
    entities: { OrdemManutencao: entity },
    page11: { desktop: page({ formularioOrdem: { kind: 'form', text: 'formularioOrdem', intents: submits.map(item => ({ id: item.intentId, kind: 'submit' as const })) } }), mobile: page({}) },
    drafts: { desktop: needs({ formularioOrdem: { reads: [], edits: [...required, ...payload], selects: '', submits } }), mobile: needs({}) },
    need: { pageId: 'ordens_manutencao', actors: [], reads: [], writes: [create, leave] },
  };
  const leaveCommand = { id: 'submitRegistrarSaida', when: 'submitRegistrarSaida', writes: d2WriteKey(leave), input: ['OrdemManutencao.id', 'OrdemManutencao.version', ...payload] };
  const accepted = commandIssues(context, design([{ id: 'submitAbrirOrdem', when: 'submitAbrirOrdem', writes: d2WriteKey(create), input: required }, leaveCommand]), 'submitAbrirOrdem');
  assert.deepEqual(accepted, []);
  const refused = commandIssues(context, design([{ id: 'submitAbrirOrdem', when: 'submitAbrirOrdem', writes: d2WriteKey(create), input: required.filter(path => path !== 'OrdemManutencao.descricao') }, leaveCommand]), 'submitAbrirOrdem');
  assert.equal(refused.length, 1);
  assert.match(refused[0], /OrdemManutencao\.descricao/);
  assert.doesNotMatch(refused[0], /dataSaida|custoFinal/);
});
