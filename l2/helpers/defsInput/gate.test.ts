/// <mls fileReference="_102020_/l2/helpers/defsInput/gate.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { buildD2InputSnapshot } from '/_102020_/l2/helpers/defsInput/gate.js';
import type { D2InputArtifacts } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { resolveD2OperationBindings } from '/_102020_/l2/helpers/defsInput/operationSemantics.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXPENSE = path.join(HERE, '../../agentPlannerL2/steps/needs30/fixtures/p2_32/expense');

function artifactsOf(root: string): D2InputArtifacts {
  const defs = (rel: string): unknown => parseNs4ClassicDefsSource<unknown>(readFileSync(path.join(root, rel), 'utf8'));
  const json = (rel: string): unknown => JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
  const names = (sub: string) => readdirSync(path.join(root, sub)).filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts').sort();
  return {
    sources: [], module: defs('module.defs.ts'), journeyIndex: defs('journeys/index.defs.ts'),
    journeys: Object.fromEntries(names('journeys').map(name => [name.replace(/\.defs\.ts$/u, ''), defs(`journeys/${name}`)])),
    ontologyIndex: defs('ontology/index.defs.ts'),
    entities: Object.fromEntries(names('ontology').map(name => [name.replace(/\.defs\.ts$/u, ''), defs(`ontology/${name}`)])),
    rules: defs('rules.defs.ts'), workflows: defs('workflows.defs.ts'), access: defs('access.defs.ts'), integration: defs('integration.defs.ts'),
    menu: json('pool/menu.json'), needs: json('pool/needs.json'), backend: json('pool/backend.json'), effort: json('pool/effort.json'),
  };
}

async function problems(artifacts: D2InputArtifacts): Promise<Array<{ code: string; file: string }>> {
  const module = (artifacts.module as { moduleName: string }).moduleName;
  try {
    await buildD2InputSnapshot({ project: 102047, module }, artifacts);
    return [];
  } catch (error) {
    const found = (error as { problems?: Array<{ code: string; file: string }> }).problems;
    if (!found) { assert.match(String(error), /source digest missing/u); return []; }
    return found.map(item => ({ code: item.code, file: item.file }));
  }
}

void test('recorded integration v2 without connections is read; an unknown version is refused', async () => {
  const recorded = artifactsOf(EXPENSE);
  delete (recorded.integration as { connections?: unknown }).connections;
  const accepted = await problems(recorded);
  assert.equal(accepted.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(accepted));

  const current = artifactsOf(EXPENSE);
  (current.integration as { schemaVersion: string }).schemaVersion = '2026-11-17-ns5-integration-v3';
  delete (current.integration as { connections?: unknown }).connections;
  const currentProblems = await problems(current);
  assert.equal(currentProblems.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(currentProblems));

  const unknown = artifactsOf(EXPENSE);
  (unknown.integration as { schemaVersion: string }).schemaVersion = '1999-01-01-ns5-integration-v0';
  const refused = await problems(unknown);
  assert.deepEqual(
    refused.filter(item => item.code === 'UNSUPPORTED_VERSION').map(item => item.file),
    ['l4/integration.defs.ts'],
  );
});

void test('a copied integration v4 passes the entry gate and v3 stays the same', async () => {
  const v3 = artifactsOf(EXPENSE);
  (v3.integration as { schemaVersion: string }).schemaVersion = '2026-11-17-ns5-integration-v3';
  delete (v3.integration as { connections?: unknown }).connections;
  const v3Problems = await problems(v3);
  assert.equal(v3Problems.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(v3Problems));

  const copied = parseNs4ClassicDefsSource<{ schemaVersion: string; externalSystems: unknown }>(
    readFileSync(path.join(HERE, 'fixtures/repoInsideModule-integration.defs.ts'), 'utf8'),
  );
  assert.equal(copied.schemaVersion, '2026-11-19-ns5-integration-v4');
  const v4 = artifactsOf(EXPENSE);
  const integration = v4.integration as { schemaVersion: string; externalSystems?: unknown; connections?: unknown };
  integration.schemaVersion = copied.schemaVersion;
  integration.externalSystems = copied.externalSystems;
  delete integration.connections;
  const v4Problems = await problems(v4);
  assert.equal(v4Problems.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(v4Problems));
  assert.deepEqual(v4Problems, v3Problems);
});

void test('integration v5 from the agents artifact passes the entry gate', async () => {
  const v5 = artifactsOf(EXPENSE);
  (v5.integration as { schemaVersion: string }).schemaVersion = '2026-11-20-ns5-integration-v5';
  const v5Problems = await problems(v5);
  assert.equal(v5Problems.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(v5Problems));

  const agents = parseNs4ClassicDefsSource<{ schemaVersion: string }>(
    readFileSync(path.join(HERE, '../../../../mls-102047/l4/agents/integration.defs.ts'), 'utf8'),
  );
  const fromAgents = artifactsOf(EXPENSE);
  (fromAgents.integration as { schemaVersion: string }).schemaVersion = agents.schemaVersion;
  const agentsProblems = await problems(fromAgents);
  assert.equal(agentsProblems.some(item => item.code === 'UNSUPPORTED_VERSION'), false, JSON.stringify(agentsProblems));
});

void test('a v4 external system does not raise a menu review, and v3 or v4 without systems stay quiet', async () => {
  const reviewCodes = async (artifacts: D2InputArtifacts) => {
    const snapshot = await buildD2InputSnapshot({ project: 102047, module: moduleOf(artifacts) }, withDigests(artifacts));
    assert.equal(snapshot.problems.some(item => item.code === 'EXTERNAL_SYSTEM_MENU_NOT_GENERATED'), false, JSON.stringify(snapshot.problems));
    return snapshot.problems.filter(item => item.severity === 'review').map(item => item.code).sort();
  };

  const v3 = artifactsOf(EXPENSE);
  (v3.integration as { schemaVersion: string }).schemaVersion = '2026-11-17-ns5-integration-v3';
  delete (v3.integration as { connections?: unknown }).connections;
  await reviewCodes(v3);

  const bare = artifactsOf(EXPENSE);
  (bare.integration as { schemaVersion: string; externalSystems?: unknown }).schemaVersion = '2026-11-19-ns5-integration-v4';
  delete (bare.integration as { externalSystems?: unknown }).externalSystems;
  delete (bare.integration as { connections?: unknown }).connections;
  const bareReviews = await reviewCodes(bare);

  const withSystems = artifactsOf(EXPENSE);
  const integration = withSystems.integration as { schemaVersion: string; externalSystems?: unknown; connections?: unknown };
  integration.schemaVersion = '2026-11-19-ns5-integration-v4';
  integration.externalSystems = [{ id: 'repoHost' }, { id: '' }, { id: 12 }];
  delete integration.connections;
  assert.deepEqual(await reviewCodes(withSystems), bareReviews);
});

function moduleOf(artifacts: D2InputArtifacts): string {
  return (artifacts.module as { moduleName: string }).moduleName;
}

function withDigests(artifacts: D2InputArtifacts): D2InputArtifacts {
  const module = moduleOf(artifacts);
  const digest = (rel: string) => ({ path: `l4/${module}/${rel}`, sha256: 'a', bytes: 1, schemaVersion: '' });
  return {
    ...artifacts,
    sources: [
      digest('module.defs.ts'), digest('journeys/index.defs.ts'), digest('ontology/index.defs.ts'),
      digest('rules.defs.ts'), digest('workflows.defs.ts'), digest('access.defs.ts'), digest('integration.defs.ts'),
      ...Object.keys(artifacts.journeys).map(id => digest(`journeys/${id}.defs.ts`)),
      ...Object.keys(artifacts.entities).map(id => digest(`ontology/${id}.defs.ts`)),
    ],
  };
}

void test('the gate reads an external call for input fields and leaves an entity binding unchanged', async () => {
  const artifacts = artifactsOf(EXPENSE);
  const module = (artifacts.module as { moduleName: string }).moduleName;
  (artifacts.ontologyIndex as { entities: Array<Record<string, unknown>> }).entities.push({ entityId: 'OutsideRecord', kind: 'external' });
  artifacts.entities.OutsideRecord = {
    schemaVersion: '2026-09-17-ns5-ontology-v3.1', moduleName: module, entityId: 'OutsideRecord', kind: 'external', connectionId: 'cm',
    record: { fields: { name: { type: 'string', required: true } } },
  };
  const journey = artifacts.journeys.registrarEnviarDespesa as { business: { steps: Array<Record<string, unknown>> } };
  journey.business.steps.push(
    { stepId: 'saveOutside', kind: 'act', entity: 'OutsideRecord', effect: 'update' },
    { stepId: 'dropOutside', kind: 'act', entity: 'OutsideRecord', effect: 'transition', transitionRef: 'dropOutside' },
  );
  (artifacts.integration as { connections: unknown[] }).connections = [
    { connectionId: 'cm', operationId: 'updateAgent', direction: 'call', usedBy: ['registrarEnviarDespesa.saveOutside'] },
    { connectionId: 'cm', operationId: 'discardAgentDraft', direction: 'call', usedBy: ['registrarEnviarDespesa.dropOutside'] },
  ];
  const backend = artifacts.backend as { endpoints: Array<Record<string, unknown>>; usecases: Array<Record<string, unknown>> };
  const effort = artifacts.effort as { totals: { endpoints: { toCreate: number }; usecases: { toCreate: number } }; screens: Array<{ pageId: string; endpoints: string[] }>; endpoints: Array<Record<string, unknown>>; usecases: Array<Record<string, unknown>> };
  for (const [usecaseId, operation] of [['saveOutside', 'update'], ['dropOutside', 'transition']] as const) {
    const route = `reembolsoDespesas.minhas_despesas.cmd${usecaseId}`;
    backend.endpoints.push({ route, page: 'minhas_despesas', kind: 'cmd', usecaseRef: usecaseId, status: 'toCreate', tableRefs: [], noTable: 'ok' });
    backend.usecases.push({ usecaseId, entity: 'OutsideRecord', operation, ports: [], status: 'toCreate', existing: '', reason: '', tableRefs: [], noTable: 'ok' });
    effort.endpoints.push({ route, page: 'minhas_despesas', kind: 'cmd', usecaseRef: usecaseId, status: 'toCreate' });
    effort.usecases.push({ usecaseId, entity: 'OutsideRecord', operation, status: 'toCreate', existing: '' });
    effort.screens.find(screen => screen.pageId === 'minhas_despesas')!.endpoints.push(route);
  }
  effort.totals.endpoints.toCreate += 2;
  effort.totals.usecases.toCreate += 2;
  artifacts.catalogs = { cm: readFileSync(path.join(HERE, '../../../../mls-102034/l2/shared/contracts/connections/cm.ts'), 'utf8') };
  const digest = (rel: string) => ({ path: `l4/${module}/${rel}`, sha256: 'a', bytes: 1, schemaVersion: '' });
  artifacts.sources = [
    digest('module.defs.ts'), digest('journeys/index.defs.ts'), digest('ontology/index.defs.ts'),
    digest('rules.defs.ts'), digest('workflows.defs.ts'), digest('access.defs.ts'), digest('integration.defs.ts'),
    ...Object.keys(artifacts.journeys).map(id => digest(`journeys/${id}.defs.ts`)),
    ...Object.keys(artifacts.entities).map(id => digest(`ontology/${id}.defs.ts`)),
  ];

  const snapshot = await buildD2InputSnapshot({ project: 102047, module }, artifacts);
  const page = snapshot.selection.pages.find(item => item.pageId === 'minhas_despesas')!;
  const fields = (operation: string) => page.operationBindings?.find(item => item.entityId === 'OutsideRecord' && item.operation === operation)?.inputFields.map(field => field.path);
  assert.deepEqual(fields('update'), ['agentId', 'expectVersion']);
  assert.deepEqual(fields('transition'), ['draftId']);

  const entityUsecases = page.usecases.filter(usecase => textRef(usecase.entity) === 'Despesa');
  const despesaIds = new Set(entityUsecases.map(usecase => textRef(usecase.usecaseId)));
  const entityEndpoints = page.endpoints.filter(endpoint => despesaIds.has(textRef(endpoint.usecaseRef)));
  const direct = resolveD2OperationBindings({
    module, entities: artifacts.entities, access: artifacts.access, rules: artifacts.rules, digests: artifacts.sources,
  }, page.pageId, entityEndpoints, entityUsecases, page.actors);
  const fromGate = (page.operationBindings ?? []).filter(item => item.entityId === 'Despesa');
  assert.deepEqual(fromGate.map(item => item.inputFields), direct.map(item => item.inputFields));
});

void test('d2_262 s5a: a field the system fills is not a writable path of create or update', () => {
  const entity = { record: { fields: {
    title: { type: 'string', required: true },
    code: { type: 'string', required: true, filledBy: 'system' },
  } } };
  const digests = ['ontology/Item.defs.ts', 'access.defs.ts', 'rules.defs.ts'].map(rel => ({ path: `l4/m/${rel}`, sha256: 'x', bytes: 1, schemaVersion: '' }));
  const bindings = resolveD2OperationBindings({ module: 'm', entities: { Item: entity }, access: { grants: [] }, rules: { rules: {} }, digests }, 'p',
    [{ route: '/c', usecaseRef: 'createItem' }, { route: '/u', usecaseRef: 'updateItem' }],
    [{ usecaseId: 'createItem', entity: 'Item', operation: 'create' }, { usecaseId: 'updateItem', entity: 'Item', operation: 'update' }], ['user']);
  assert.deepEqual(bindings.map(item => [item.operation, item.inputFields.map(field => field.path)]), [['create', ['Item.title']], ['update', ['Item.title']]]);
});

function textRef(value: unknown): string { return typeof value === 'string' ? value : ''; }
