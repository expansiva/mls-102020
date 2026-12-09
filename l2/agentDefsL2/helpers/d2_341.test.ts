/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_341.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { hiringPipelineEntityApplication } from '/_102047_/l4/hiringPipeline/ontology/Application.defs.js';
import { hiringPipelineEntityCandidate } from '/_102047_/l4/hiringPipeline/ontology/Candidate.defs.js';
import { manutencaoFrotaEntityOrdemManutencao } from '/_102047_/l4/manutencaoFrota/ontology/OrdemManutencao.defs.js';
import { buildD2BffDesign, checkD2Bff, normalizeD2BffDesign, type D2BffCheckContext, type D2BffDesign, type D2BffLeaf } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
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

test('d2_341: a named type the MDM replaces keeps the origin the answer wrote, and coverage finds it', () => {
  const recorded = {"types": [{"name": "ContactSummary", "fields": [{"name": "value", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.base.contacts"]}}], "description": "One contact channel of a candidate: the channel value, such as an e-mail address or phone number."}, {"name": "CandidateSummary", "fields": [{"name": "id", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.id"]}}, {"name": "details.identification.name", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.identification.name"]}}, {"name": "details.base.contacts", "type": "ContactSummary[]", "origin": {"kind": "field", "paths": ["Candidate.details.base.contacts"]}}], "description": "A candidate as shown in the searchable list: id, name and e-mail."}, {"name": "CandidateDetail", "fields": [{"name": "id", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.id"]}}, {"name": "details.identification.name", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.identification.name"]}}, {"name": "details.base.contacts", "type": "ContactSummary[]", "origin": {"kind": "field", "paths": ["Candidate.details.base.contacts"]}}, {"name": "details.hiringPipeline.resumeLink", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.hiringPipeline.resumeLink"]}}, {"name": "details.hiringPipeline.source", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.hiringPipeline.source"]}}], "description": "A candidate's full review details: id, name, e-mail, resume link and source."}], "bindings": {"updates": [{"mode": "replace", "state": "getCandidates.candidates", "endpoint": "searchCandidates"}, {"mode": "append", "state": "getCandidates.candidates", "endpoint": "searchCandidates"}, {"mode": "upsert", "state": "getCandidates.candidates", "endpoint": "createCandidate"}], "commands": [{"endpoint": "createCandidate", "refreshes": []}], "journeys": [{"step": "registerCandidate/createCandidate", "endpoints": ["createCandidate"], "organisms": ["candidateRegistrationForm"], "continuesIn": ""}], "organisms": [{"reads": "getCandidates.candidates", "organism": "candidateSearchList"}, {"reads": "getCandidate.candidate", "organism": "candidateDetail"}], "selections": [{"via": {"ref": "getCandidate", "kind": "query"}, "organism": "candidateSearchList"}]}, "endpoints": [{"id": "getCandidates", "kind": "qry", "when": "onLoad", "input": [{"name": "page", "type": "number", "origin": {"kind": "context", "paths": []}}, {"name": "pageSize", "type": "number", "origin": {"kind": "context", "paths": []}}], "jsdoc": {"input": "page and pageSize control the candidate list page; both come from the page, not from a stored field.", "output": "candidates, the requested page of candidate summaries with items, page, pageSize and hasMore; each item carries id, name and e-mail.", "purpose": "Loads the candidate page's opening view in one call: the first page of registered candidates for the searchable list.", "processing": "Reads registered candidates ordered by name with no text filter and returns page page of pageSize items. The e-mail shown for each candidate is read from the derived Candidate.details.base.contacts summary."}, "rules": [], "output": [{"name": "candidates", "type": "CandidateSummary[]", "origin": null, "paginated": true}]}, {"id": "searchCandidates", "kind": "qry", "when": "interaction", "input": [{"name": "search", "type": "string", "origin": {"kind": "context", "paths": []}, "optional": true}, {"name": "page", "type": "number", "origin": {"kind": "context", "paths": []}}, {"name": "pageSize", "type": "number", "origin": {"kind": "context", "paths": []}}], "jsdoc": {"input": "search, the text typed by the recruiter (partial name or e-mail); page and pageSize for the result page.", "output": "candidates, a paginated list of candidate summaries with items, page, pageSize and hasMore; each item carries id, name and e-mail.", "purpose": "Searches registered candidates by name or e-mail for the candidate list.", "processing": "Applies a case-insensitive contains match over the candidate name and the candidate's e-mail contact, orders matches by name and returns page page of pageSize items; an empty search returns all registered candidates."}, "rules": [], "output": [{"name": "candidates", "type": "CandidateSummary[]", "origin": null, "paginated": true}]}, {"id": "getCandidate", "kind": "qry", "when": "interaction", "input": [{"name": "id", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.id"]}}], "jsdoc": {"input": "id, the candidate identifier selected in the list.", "output": "candidate, the full candidate detail with id, name, e-mail, resume link and source.", "purpose": "Loads one candidate's full details for the review panel.", "processing": "Reads the candidate by id and returns the identification name, the e-mail contact from the derived Candidate.details.base.contacts summary, the resume link and the source."}, "rules": [], "output": [{"name": "candidate", "type": "CandidateDetail", "origin": null}]}, {"id": "createCandidate", "kind": "cmd", "when": "registerCandidate", "input": [{"name": "details.identification.name", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.identification.name"]}}, {"name": "details.base.contacts", "type": "ContactSummary[]", "origin": {"kind": "field", "paths": ["Candidate.details.base.contacts"]}}, {"name": "details.hiringPipeline.resumeLink", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.hiringPipeline.resumeLink"]}}, {"name": "details.hiringPipeline.source", "type": "string", "origin": {"kind": "field", "paths": ["Candidate.details.hiringPipeline.source"]}}], "jsdoc": {"input": "details.identification.name, details.base.contacts (the e-mail contact), details.hiringPipeline.resumeLink and details.hiringPipeline.source as entered on the registration form.", "output": "candidate, the newly created candidate in its new state with id, name, e-mail, resumeLink and source.", "purpose": "Registers a new candidate with name, e-mail, resume link and source.", "processing": "Creates the candidate record, links the e-mail as a ContactChannel and fills the hiringPipeline resumeLink and source; the server assigns id, version, subtype, status and role tags."}, "rules": [], "output": [{"name": "candidate", "type": "CandidateDetail", "origin": null}], "writes": "Candidate.create"}]} as { types: unknown[]; endpoints: unknown[]; bindings: unknown };
  const entity = hiringPipelineEntityCandidate as unknown as Ns5OntologyAnyEntity;
  const built = normalizeD2BffDesign(buildD2BffDesign(recorded), { Candidate: entity });
  const pointing = built.types.flatMap(type => type.fields).filter(leaf => leaf.type.replace(/\[\]$/u, '') === 'ContactSummary' && leaf.origin);
  assert.ok(pointing.length > 0);
  assert.ok(pointing.every(leaf => leaf.origin?.kind === 'field' && leaf.origin.paths.includes('Candidate.details.base.contacts')));
  const replaced = built.types.find(type => type.name === 'ContactSummary');
  assert.ok(replaced);
  assert.equal(replaced?.fields.some(leaf => leaf.origin?.paths.includes('Candidate.details.base.contacts')), false);
  const organism = (id: string, intents: D2Page11Definition['organisms'][string]['intents'] = []): D2Page11Definition['organisms'][string] => ({ kind: 'form', text: id, intents });
  const reads = (paths: string[]) => ({ reads: paths, edits: [] as string[], selects: '', submits: [] as { intentId: string; write: string }[] });
  const context: D2BffCheckContext = {
    ...shell,
    entities: { Candidate: entity },
    page11: {
      desktop: page({
        candidateSearchList: organism('candidateSearchList'),
        candidateDetail: organism('candidateDetail'),
        candidateRegistrationForm: organism('candidateRegistrationForm', [{ id: 'registerCandidate', kind: 'submit' }]),
      }),
      mobile: page({}),
    },
    drafts: {
      desktop: needs({
        candidateSearchList: reads(['Candidate.details.identification.name', 'Candidate.details.base.contacts']),
        candidateDetail: reads(['Candidate.details.identification.name', 'Candidate.details.base.contacts', 'Candidate.details.hiringPipeline.resumeLink', 'Candidate.details.hiringPipeline.source']),
        candidateRegistrationForm: { reads: [], edits: ['Candidate.details.identification.name', 'Candidate.details.hiringPipeline.resumeLink', 'Candidate.details.hiringPipeline.source'], selects: '', submits: [{ intentId: 'registerCandidate', write: 'Candidate.create' }] },
      }),
      mobile: needs({}),
    },
    need: { pageId: 'candidates', actors: [], reads: [], writes: [{ entity: 'Candidate', operation: 'create' }] },
  };
  const coverage = checkD2Bff(built, context).filter(item => item.code === 'D2_BFF_COVERAGE');
  assert.deepEqual(coverage.map(item => item.message), []);
});

test('d2_341: a page whose named type is not an MDM type still drops that leaf origin', () => {
  const entity = { entityId: 'Order', record: { fields: { note: { type: 'string', required: true } } } } as unknown as Ns5OntologyAnyEntity;
  const raw = {
    types: [{ name: 'NoteLine', description: 'a note', fields: [{ name: 'body', type: 'string', origin: { kind: 'field', paths: ['Order.note'] } }] }],
    endpoints: [{ id: 'loadNote', kind: 'qry', when: 'onLoad', input: [], output: [{ name: 'note', type: 'NoteLine', origin: { kind: 'field', paths: ['Order.note'] } }], rules: [], jsdoc }],
    bindings: { organisms: [{ organism: 'noteList', reads: 'loadNote.note' }], commands: [], selections: [], journeys: [], updates: [] },
  };
  const parsed = buildD2BffDesign(raw);
  const output = parsed.endpoints[0].output[0];
  assert.equal(output.origin, undefined);
  assert.deepEqual(parsed.types[0].fields[0].origin, { kind: 'field', paths: ['Order.note'] });
  const normalized = normalizeD2BffDesign(parsed, { Order: entity });
  assert.equal(normalized.endpoints[0].output[0].origin, undefined);
  assert.equal(normalized.endpoints[0].output[0].type, 'NoteLine');
  assert.deepEqual(normalized.types.find(type => type.name === 'NoteLine')?.fields[0].origin, { kind: 'field', paths: ['Order.note'] });
});
