/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/prompt.test.ts" enhancement="_blank"/>

/**
 * No model is called. Uses the recorded copy `needs30/fixtures/d2_206/l4/manutencaoFrota`. The answer is written
 * by hand and judged by the proxy's own check of tool arguments (collab-llm).
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

/** The fixture in the run project, the agent's own three files in 102020. `edit` changes one fixture file in memory. */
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
  for (const name of ['prompt.md', 'rules.md', 'frontend.schema.json']) {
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
  help: [],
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

test('the request is prompt.md and rules.md, the whole L4 and one tool with the actors and entities of the L4 closed', async () => {
  installHost();
  const request = await buildFrontendRequest(MODULE);
  const read = (name: string): string => readFileSync(path.join(HERE, name), 'utf8');
  assert.equal(request.systemPrompt, `${read('prompt.md').trimEnd()}\n\n${read('rules.md')}`);
  assert.equal(request.tool.function.name, FRONTEND_TOOL_NAME);
  const parameters = parametersOf(request);
  assert.deepEqual(parameters.$defs.actorId.enum, ['motorista', 'gestor']);
  assert.deepEqual(parameters.$defs.entityId.enum, ['Veiculo', 'Motorista', 'Oficina', 'Abastecimento', 'PlanoManutencao', 'OrdemManutencao']);
  assert.deepEqual(parameters.properties.result.required, ['pages', 'withoutScreen', 'notes']);
  assert.deepEqual(parameters.properties.result.properties.notes, IMPROVE_NOTES_SCHEMA_PROPERTY);
});

/** What d2_387 and d2_388 changed since 3e29f64c, and nothing else: the sentences listed here and five descriptions of the schema. */
const RULES_ADDED = [
  ' Nothing else goes there: no event, no help journey, no generic `transition`, no capability that only reads or numbers.',
  '- Two screens never have the same `label`, even when different actors use them.\n',
];
/** What d2_387 s4 changed: two sentences of `rules.md` replaced, and `help` in the page. [now, before] */
const RULES_REPLACED: Array<[string, string]> = [
  [
    'no screen and no act for them. Each `gettingStarted…` goes in the `help` of exactly one screen its actor uses: the one where that record is kept or, when it speaks of no record of its own, the first screen of that actor. `aboutModule` goes nowhere: it is its own menu entry.',
    'no screen for them. A record they create still needs the screen where it is kept.',
  ],
  [
    'by a `see` act of the same screen, directly or because a record that act brings points to it.',
    'by a `see` act of the same screen.',
  ],
  // d2_388: the order of the screens (`prompt.md`) and what `informs` lists.
  [
    'For each actor, the work the module is for comes first; a screen that only keeps the records that work uses comes last. A person',
    'A person',
  ],
  [
    'An act that creates a record linked to another one also informs that other record, by the field that points to it, even when the person already chose it in the list of the same screen. In an act that writes, what the L4 says is derived, or filled by the platform or the module, is not informed; a `see` may search by it.',
    'What the L4 says is derived, or filled by the platform or the module, is not informed.',
  ],
];
const PATH_FORMAT = '`Entity.path`, with the entity in front, such as `Entity.details.name`';
const DESCRIBED: Array<[string, string, string, string | undefined]> = [
  ['page', 'icon', 'Lucide icon name in kebab-case, such as `credit-card`; empty when none fits', 'A Lucide icon name.'],
  ['shows', 'fields', PATH_FORMAT, undefined],
  ['inform', 'field', PATH_FORMAT, undefined],
  ['action', 'from', '`Entity.capability`, `Entity.transitionId` or `connectionId.operationId`', undefined],
  ['action', 'steps', '`journeyId.stepId`', undefined],
];

/**
 * `firstRound_3e29f64c.json` was written by the code of 3e29f64c, before `rules.md` left `prompt.md`: the system
 * prompt whole (the same as `git show 3e29f64c:<prompt.md>`), the human prompt and the tool by their hash.
 * A change of `prompt.md`, `rules.md`, the schema or the fixture on purpose is listed above and undone here.
 */
test('the request from zero differs from the one of 3e29f64c only by what d2_387 and d2_388 say', async () => {
  installHost();
  const request = await buildFrontendRequest(MODULE);
  const reference = JSON.parse(readFileSync(path.join(HERE, 'fixtures/firstRound_3e29f64c.json'), 'utf8')) as {
    systemPrompt: string;
    humanPromptSha256: string;
    toolSha256: string;
  };
  const sha = (value: string): string => createHash('sha256').update(value).digest('hex');
  const before = RULES_ADDED.reduce((prompt, sentence) => {
    assert.equal(prompt.split(sentence).length, 2, sentence);
    return prompt.replace(sentence, '');
  }, request.systemPrompt);
  const undone = RULES_REPLACED.reduce((prompt, [now, old]) => {
    assert.equal(prompt.split(now).length, 2, now);
    return prompt.replace(now, old);
  }, before);
  assert.equal(undone, reference.systemPrompt);
  const tool = structuredClone(request.tool);
  const defs = (tool.function.parameters as unknown as { $defs: Record<string, { required: string[]; properties: Record<string, { description?: string }> }> }).$defs;
  assert.equal(defs.page.properties.help.description, 'The `gettingStarted…` journeys whose text appears on this screen, by journeyId.');
  assert.equal(defs.page.required.pop(), 'help');
  delete defs.page.properties.help;
  for (const [def, key, now, old] of DESCRIBED) {
    const property = defs[def].properties[key];
    assert.equal(property.description, now, `${def}.${key}`);
    if (old === undefined) delete property.description;
    else property.description = old;
  }
  assert.equal(sha(request.humanPrompt), reference.humanPromptSha256);
  assert.equal(sha(JSON.stringify(tool)), reference.toolSha256);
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
    ['no help', withPage({ help: undefined }), /required property 'help'/u],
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
