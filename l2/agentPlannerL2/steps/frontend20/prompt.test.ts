/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/prompt.test.ts" enhancement="_blank"/>

/**
 * No model is called. Uses the recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`. The answer is written
 * by hand and judged by the proxy's own check of tool arguments (collab-llm).
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildFrontendRequest,
  FRONTEND_TOOL_NAME,
  type FrontendRequest,
} from '/_102020_/l2/agentPlannerL2/steps/frontend20/prompt.js';
import { IMPROVE_NOTES_SCHEMA_PROPERTY } from '/_102020_/l2/helpers/improveNotes.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = 'manutencaoFrota';
const FIXTURE = path.join(HERE, '../needs30/fixtures/d2_206/l4', MODULE);
const PROJECT = 102047;
const PROXY = '../../../../../../collab-workspace/collab-llm/src/helpers';

type Info = { project: number; level: number; folder: string; shortName: string; extension: string };
type Check = { valid: boolean; errors: string[] };
type ValidationModule = {
  validateToolCallArguments: (envelope: Record<string, unknown>, tools: mls.msg.LLMTool[]) => Check;
};
type StrictModule = { strictIncompatibilityReason: (schema: Record<string, unknown>) => string | null };
type Parameters = {
  properties: { result: { required: string[]; properties: Record<string, unknown> } };
  $defs: Record<string, { enum?: string[] }>;
};

function keyOf(info: Info): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function fixtureFiles(sub = ''): string[] {
  return readdirSync(path.join(FIXTURE, sub)).flatMap(name => {
    const relative = sub ? `${sub}/${name}` : name;
    return statSync(path.join(FIXTURE, relative)).isDirectory() ? fixtureFiles(relative) : [relative];
  });
}

/** The fixture in the run project, the agent's own two files in 102020. `edit` changes one fixture file in memory. */
function installHost(edit?: { relative: string; change: (content: string) => string }): void {
  const files: Record<string, unknown> = {};
  const put = (project: number, level: number, full: string, content: string): void => {
    const slash = full.lastIndexOf('/');
    const name = full.slice(slash + 1);
    // `frontend.schema.json` is shortName `frontend.schema`; `.defs.ts` is one extension.
    const at = name.endsWith('.defs.ts') ? name.length - '.defs.ts'.length : name.lastIndexOf('.');
    const info = { project, level, folder: full.slice(0, slash), shortName: name.slice(0, at), extension: name.slice(at) };
    const read = async (): Promise<string> => content;
    files[keyOf(info)] = { ...info, status: 'changed', versionRef: '1', getValueInfo: async () => ({ content }), getContent: read };
  };
  for (const relative of fixtureFiles()) {
    const content = readFileSync(path.join(FIXTURE, relative), 'utf8');
    put(PROJECT, 4, `${MODULE}/${relative}`, edit?.relative === relative ? edit.change(content) : content);
  }
  for (const name of ['prompt.md', 'frontend.schema.json']) {
    put(102020, 2, `agentPlannerL2/steps/frontend20/${name}`, readFileSync(path.join(HERE, name), 'utf8'));
  }
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    stor: { files, getKeyToFile: keyOf },
  };
}

function parametersOf(request: FrontendRequest): Parameters {
  return request.tool.function.parameters as unknown as Parameters;
}

async function proxyCheck(request: FrontendRequest, result: unknown): Promise<Check> {
  const proxy = await import(new URL(`${PROXY}/toolArgsValidation.ts`, import.meta.url).href) as ValidationModule;
  return proxy.validateToolCallArguments(
    { choices: [{ message: { tool_calls: [{ function: { name: FRONTEND_TOOL_NAME, arguments: JSON.stringify({ type: 'flexible', result }) } }] } }] },
    [request.tool],
  );
}

const listFuelLogs = {
  actionId: 'listFuelLogs',
  kind: 'see',
  act: 'Ver meus abastecimentos',
  actors: ['motorista'],
  from: ['Abastecimento.locate.byColumn'],
  steps: ['consultarMeusAbastecimentos.listarAbastecimentos'],
  informs: [{ what: 'O período', field: null, required: false }],
  expects: 'A lista mostra os abastecimentos do período.',
};

const registerFuelLog = {
  actionId: 'registerFuelLog',
  kind: 'do',
  act: 'Registrar um abastecimento',
  actors: ['motorista'],
  from: ['Abastecimento.create'],
  steps: ['registrarAbastecimento.lancarAbastecimento'],
  informs: [{ what: 'Os litros', field: 'Abastecimento.details.litros', required: true }],
  expects: 'O abastecimento aparece na lista.',
};

const fuelLogs = {
  pageId: 'fuelLogs',
  label: 'Abastecimentos',
  description: 'Os abastecimentos que o motorista lançou.',
  icon: 'fuel',
  actors: ['motorista'],
  shows: [{ what: 'Meus abastecimentos', entity: 'Abastecimento', fields: ['Abastecimento.data', 'Abastecimento.details.valor'] }],
  does: [listFuelLogs, registerFuelLog],
};

const note = {
  subject: 'Fuel log correction',
  l4Names: ['Abastecimento'],
  l4Says: 'The manager corrects a log.',
  decided: 'No screen for the manager in this answer.',
  ifWrong: 'A wrong log stays.',
  l4ShouldSay: 'Nothing else.',
  importance: 'could',
};

const good = {
  pages: [fuelLogs],
  withoutScreen: [{ from: 'Abastecimento.delete', why: 'Quem remove é o gestor.' }],
  notes: [note],
};

test('the request is prompt.md, the whole L4 and one tool with the actors and entities of the L4 closed', async () => {
  installHost();
  const request = await buildFrontendRequest(MODULE);
  assert.equal(request.systemPrompt, readFileSync(path.join(HERE, 'prompt.md'), 'utf8'));
  assert.equal(request.tool.function.name, FRONTEND_TOOL_NAME);
  const parameters = parametersOf(request);
  assert.deepEqual(parameters.$defs.actorId.enum, ['motorista', 'gestor']);
  assert.deepEqual(parameters.$defs.entityId.enum, ['Veiculo', 'Motorista', 'Oficina', 'Abastecimento', 'PlanoManutencao', 'OrdemManutencao']);
  assert.deepEqual(parameters.properties.result.required, ['pages', 'withoutScreen', 'notes']);
  assert.deepEqual(parameters.properties.result.properties.notes, IMPROVE_NOTES_SCHEMA_PROPERTY);
});

test('the request carries step descriptions, rule texts, field limits and capability sentences', async () => {
  installHost();
  const { humanPrompt } = await buildFrontendRequest(MODULE);
  for (const sentence of [
    'O motorista informa data, litros, valor e km no painel; o km informado atualiza a quilometragem atual do veículo.',
    'A quilometragem atual de um veículo nunca pode ser alterada para um valor menor que o já registrado.',
    '"allowedFields":["Veiculo.placa","Veiculo.modelo","Veiculo.motoristaId"',
    'Corrige litros, valor ou km no painel de um abastecimento lançado com erro; usado pelo gestor.',
  ]) assert.ok(humanPrompt.includes(sentence), sentence);
});

/** The Frota copy limits by `allowedFields` only; the denied list is written into it in memory. */
test('a denied field of a grant reaches the request', async () => {
  const marker = '"mode": "fullRecord",\n        "description": "O motorista vê o registro completo dos seus abastecimentos."';
  installHost({
    relative: 'access.defs.ts',
    change: content => {
      assert.ok(content.includes(marker), 'the fixture grant changed');
      return content.replace(marker, `${marker},\n        "deniedFields": ["Abastecimento.details.valor"]`);
    },
  });
  const { humanPrompt } = await buildFrontendRequest(MODULE);
  assert.ok(humanPrompt.includes('"deniedFields":["Abastecimento.details.valor"]'));
});

test('the schema can be strict and accepts a good answer of the Frota', async () => {
  installHost();
  const request = await buildFrontendRequest(MODULE);
  const strict = await import(new URL(`${PROXY}/strictToolSchema.ts`, import.meta.url).href) as StrictModule;
  assert.equal(strict.strictIncompatibilityReason(request.tool.function.parameters as Record<string, unknown>), null);
  assert.deepEqual(await proxyCheck(request, good), { valid: true, errors: [] });
});

test('the schema refuses a key the code writes, an actor or entity from outside and a missing list', async () => {
  installHost();
  const request = await buildFrontendRequest(MODULE);
  const withPage = (change: object) => ({ ...good, pages: [{ ...fuelLogs, ...change }] });
  const withAction = (change: object) => withPage({ does: [{ ...registerFuelLog, ...change }] });
  const refused: Array<[string, unknown, RegExp]> = [
    ['contract', withPage({ contract: 'l2/x.defs.ts' }), /additional properties/u],
    ['mark', withPage({ mark: 'new' }), /additional properties/u],
    ['blocked', withAction({ blocked: 'no' }), /additional properties/u],
    ['top key', { ...good, frontend: 'web' }, /additional properties/u],
    ['page actor', withPage({ actors: ['mecanico'] }), /pages\/0\/actors\/0 must be equal to one of the allowed values/u],
    ['action actor', withAction({ actors: ['mecanico'] }), /does\/0\/actors\/0 must be equal to one of the allowed values/u],
    ['entity', withPage({ shows: [{ ...fuelLogs.shows[0], entity: 'Pneu' }] }), /shows\/0\/entity must be equal to one of the allowed values/u],
    ['kind', withAction({ kind: 'edit' }), /kind must be equal to one of the allowed values/u],
    ['no notes', { pages: good.pages, withoutScreen: good.withoutScreen }, /required property 'notes'/u],
  ];
  for (const [name, result, message] of refused) {
    const check = await proxyCheck(request, result);
    assert.equal(check.valid, false, name);
    assert.match(check.errors.join('\n'), message, name);
  }
});

test('a missing schema stops the request and is named', async () => {
  installHost();
  const host = (globalThis as unknown as { mls: { stor: { files: Record<string, unknown> } } }).mls.stor.files;
  delete host['102020_2_agentPlannerL2/steps/frontend20/frontend.schema.json'];
  await assert.rejects(buildFrontendRequest(MODULE), {
    message: 'frontend20 cannot read l2/agentPlannerL2/steps/frontend20/frontend.schema.json.',
  });
});
