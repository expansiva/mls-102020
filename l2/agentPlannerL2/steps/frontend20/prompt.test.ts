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
  from: ['Abastecimento.locate.byColumn'],
  steps: ['consultarMeusAbastecimentos.listarAbastecimentos'],
  informs: [{ what: 'O período', field: null, required: false }],
  order: ['Abastecimento.data'],
  detail: '',
};

const registerFuelLog = {
  actionId: 'registerFuelLog',
  kind: 'do',
  from: ['Abastecimento.create'],
  steps: ['registrarAbastecimento.lancarAbastecimento'],
  informs: [{ what: '', field: 'Abastecimento.details.litros', required: true }],
  order: [],
  detail: '',
};

const fuelLogs = {
  pageId: 'fuelLogs',
  label: 'Abastecimentos',
  explain: { short: 'Os abastecimentos que o motorista lançou.', more: 'O motorista abre esta tela para lançar um abastecimento.' },
  icon: 'fuel',
  actors: ['motorista'],
  shows: [{ entity: 'Abastecimento', fields: ['Abastecimento.data', 'Abastecimento.details.valor'] }],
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

/** What d2_387, d2_388 and d2_392 changed since 3e29f64c, and nothing else: the sentences listed here and five descriptions of the schema. */
const RULES_ADDED = [
  ' Nothing else goes there: no event, no help journey, no generic `transition`, no capability that only reads or numbers.',
  '- Two screens never have the same `label`, even when different actors use them. The screens of Settings are the exception.\n',
];
/** [now, before]. d2_392 first, so the later pairs still see the text of d2_387 and d2_388. */
const RULES_REPLACED: Array<[string, string]> = [
  [
    'a `see` may search by it. A `see` whose `from` searches by typed text (`locate.byText`, `locate.byName`) has a row for that text: `field` null, `what` saying what is typed, `required` false; without it the screen has no search box. When the person does not search by text, that capability stays out of `from`. A value the act always sets by itself, such as the state a record goes to, is not informed.',
    'a `see` may search by it.',
  ],
  [
    '- An act exists because a journey step asks for it. A `do` cites in `steps` the one step it fulfils, or one step of each actor who does it. A `see` cites every step it serves, including the step of the act it prepares. When the work seems to need an act that no step asks for, leave it out and write a note saying who would need it and for what.\n- An act is done by the actors of the journeys it cites. The `actors` of a screen are the actors of its acts, no more and no less.',
    '- Whoever keeps a record needs to see all of it, correct it and take it out of use, when the L4 has a capability for that. Read the grant description: it says who keeps and who only consults.',
  ],
  [
    '- `shows` lists',
    '- `steps` lists the journey steps (`journeyId.stepId`) that the act fulfils; empty when no journey speaks of it.\n- `shows` lists',
  ],
  [
    '`field` is the L4 field (`Entity.path`), and then `what` is empty; when it is not a field, such as a search text or a period, `field` is null and `what` names it.',
    '`field` is the L4 field (`Entity.path`), or null when it is not a field, such as a search text or a period.',
  ],
  [
    '- The text of an act is the text of its step: never write it again. `detail` is for what the screen does and neither the step, the fields, the search nor the order says, such as which records a list opens with, that it brings more or fewer records than the step says, or a condition the backend answered. It is empty in most acts, and in nearly every `do`: what the step, a rule or a transition already says is not repeated.\n- `order` lists the L4 fields a list can be ordered by; the first one is how it opens. Empty in an act that brings one record or writes.\n- `explain` is read by someone who opens the screen for the first time. `short` is one sentence: what the screen is for. `more` says when the screen is used, what comes before and after it, and what happens with what is done there. A few sentences, with a blank line between paragraphs. It names no button and no position, because the screen is not drawn yet, and promises nothing the L4 does not say. Both are in the module\'s `userLanguage`.',
    '- `expects` says what changes on the screen after the act. `act`, `what` and `expects` are said the way the person would say them, in the module\'s `userLanguage`.',
  ],
  [
    'each `act` step that no act uses',
    'each `act` step of a business journey that no act uses',
  ],
  [
    '- The journeys whose `group` is `settings` keep the base tables. Each actor who has one gets their own screen, with only their steps, and no other act goes there. With one such actor the `pageId` is `settings`; with more than one it is `settings` and the actor id, in lowerCamel. A screen of Settings that is already in the plan keeps its `pageId`. The same table kept by two actors is on the screen of each of them. All these screens are the last of the menu. Each table has its own row in `shows`, with the fields to list and to edit, and its own acts, one for each step. The list of a table brings every record, also the ones taken out of use; when the step does not say it, `detail` does. The `explain` of the screen says what these tables are for. Every screen has the same label: the word people use for settings in the module\'s `userLanguage`; code completes it.\n- The journey whose `group` is `about` is its own menu entry: no screen and no act for it.',
    '- The journeys `aboutModule` and `gettingStarted…` are help texts built elsewhere: no screen and no act for them. Each `gettingStarted…` goes in the `help` of exactly one screen its actor uses: the one where that record is kept or, when it speaks of no record of its own, the first screen of that actor. `aboutModule` goes nowhere: it is its own menu entry.',
  ],
  [
    'what the person does on each screen and what they inform;\n- how each screen explains itself to the person who opens it;',
    'what the person does on each screen, what they inform and what they see afterwards;',
  ],
  [
    'no screen and no act for them. Each `gettingStarted…` goes in the `help` of exactly one screen its actor uses: the one where that record is kept or, when it speaks of no record of its own, the first screen of that actor. `aboutModule` goes nowhere: it is its own menu entry.',
    'no screen for them. A record they create still needs the screen where it is kept.',
  ],
  [
    'by a `see` act of the same screen, directly or because a record that act brings points to it.',
    'by a `see` act of the same screen.',
  ],
  [
    'Texts are in `userLanguage`, the sentences of a note too; the `subject` of a note stays in English.',
    'Texts are in `userLanguage`.',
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
test('the request from zero differs from the one of 3e29f64c only by what d2_387, d2_388 and d2_392 say', async () => {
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
  const defs = (tool.function.parameters as unknown as { $defs: Record<string, { required: string[]; properties: Record<string, { description?: string; type?: string; items?: unknown; enum?: string[] }> }> }).$defs;
  defs.page.required = ['pageId', 'label', 'description', 'icon', 'actors', 'shows', 'does'];
  const icon = defs.page.properties.icon;
  defs.page.properties = {
    pageId: { type: 'string' },
    label: { type: 'string', description: 'Name of the screen in the menu.' },
    description: { type: 'string', description: 'What the screen is for.' },
    icon,
    actors: { type: 'array', items: { $ref: '#/$defs/actorId' } },
    shows: { type: 'array', items: { $ref: '#/$defs/shows' } },
    does: { type: 'array', items: { $ref: '#/$defs/action' } },
  };
  const fields = defs.shows.properties.fields;
  defs.shows.required = ['what', 'entity', 'fields'];
  defs.shows.properties = {
    what: { type: 'string' },
    entity: defs.shows.properties.entity,
    fields,
  };
  const from = defs.action.properties.from;
  const steps = defs.action.properties.steps;
  defs.action.required = ['actionId', 'kind', 'act', 'actors', 'from', 'steps', 'informs', 'expects'];
  defs.action.properties = {
    actionId: { type: 'string' },
    kind: defs.action.properties.kind,
    act: { type: 'string' },
    actors: { type: 'array', items: { $ref: '#/$defs/actorId' } },
    from,
    steps,
    informs: { type: 'array', items: { $ref: '#/$defs/inform' } },
    expects: { type: 'string' },
  };
  delete defs.inform.properties.what.description;
  delete defs.explain;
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
    ['action actor', withAction({ actors: ['mecanico'] }), /additional properties/u],
    ['entity', withPage({ shows: [{ ...fuelLogs.shows[0], entity: 'Pneu' }] }), /shows\/0\/entity must be equal to one of the allowed values/u],
    ['kind', withAction({ kind: 'edit' }), /kind must be equal to one of the allowed values/u],
    ['no explain', withPage({ explain: undefined }), /required property 'explain'/u],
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
