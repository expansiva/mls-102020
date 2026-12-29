/// <mls fileReference="_102020_/l2/helpers/effort/describeEffort.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { describeEffort, describeEffortFrom, effortPrompt, effortPromptFrom, finishEffort, finishEffortFrom } from '/_102020_/l2/helpers/effort/describeEffort.js';
import { L4_DIFF_KINDS, L4_DIFF_OPS, type EffortInput, type L4DiffItem, type L4DiffKind, type L4DiffOp } from '/_102035_/l2/solution/poolPlan.js';

const FIXTURE = new URL('./fixtures/agendaClinica/contracts/', import.meta.url);
const GOLDEN = new URL('../../../../mls-102035/l2/solution/fixtures/changeEffort/agendaClinica-regra-anotacao/changeEffort.json', import.meta.url);

function contracts(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(FIXTURE)) {
    if (!name.endsWith('.defs.txt')) continue;
    out[name.slice(0, -'.defs.txt'.length)] = readFileSync(new URL(name, FIXTURE), 'utf8');
  }
  return out;
}

function input(item: Pick<L4DiffItem, 'changeId' | 'kind' | 'op' | 'entity' | 'before' | 'after'>): EffortInput {
  return {
    module: 'agendaClinica',
    base: { baseId: 'mls-102047', revisionId: 'cc1b2e6' },
    item: { ...item, source: 'l4/agendaClinica/rules.defs.ts' },
  };
}

const MODULE_DEFS = `export const agendaClinicaModule = {
  "schemaVersion": "2026-09-10-ns5-module-v2",
  "moduleName": "agendaClinica",
  "userLanguage": "es",
  "productLanguages": [
    "pt-BR",
    "en"
  ],
  "defaultLanguage": "en"
} as const satisfies Ns5Readonly<Ns5ModuleArtifact>;
`;
const CONFIG = JSON.stringify({
  projects: {
    '102047': {
      modules: [
        { moduleId: 'outro', userLanguage: 'de' },
        { moduleId: 'agendaClinica', userLanguage: 'fr' },
      ],
    },
  },
});

const NAME = 'field:name';
const TEXT_BEFORE = { title: 'Name', type: 'string' };
const TEXT_AFTER = { title: 'Full name', type: 'string' };

function textSources(_unused?: string, moduleSource: string | undefined = MODULE_DEFS, configSource: string | undefined = CONFIG) {
  return { moduleSource, configSource };
}

/** One page whose `Paciente` projection cites `name`. */
const FICHA_CONTRACT = `/// <mls fileReference="_102047_/l2/agendaClinica/web/contracts/ficha.defs.ts" enhancement="_blank"/>

export interface PacienteNome {
  name: string;
}

export interface FichaContracts {
  'qryNome': {
    kind: 'qry';
    input: {};
    output: { item: PacienteNome };
    rules: [];
    access: { actors: []; grants: []; scope: 'organization' };
  };
}
`;

void test('rule changed cites only the pages whose routes list the id', () => {
  const pages = contracts();
  const note = describeEffortFrom(input({
    changeId: 'rule:anotacaoObrigatoriaNoAtendimento', kind: 'rule', op: 'changed', entity: '',
  }), pages);
  assert.equal(note.status, 'computed');
  assert.deepEqual(note.materialize, [{
    kind: 'page', id: 'agenda_diaria', path: 'l2/agendaClinica/web/contracts/agenda_diaria.defs.ts',
  }]);
  assert.deepEqual(note.regenerateDefs, []);
  assert.deepEqual(note.create, []);
  assert.deepEqual(note.remove, []);
  assert.equal(note.contract, 'keep');
  assert.deepEqual(note.runAgents, []);
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8')) as {
    perItem: Array<{ answers: Array<{ master: { kind: string }; materialize: Array<{ kind: string; id: string }> }> }>;
  };
  const l2 = golden.perItem[0].answers.find(row => row.master.kind === 'l2');
  assert.deepEqual(note.materialize.map(unit => ({ kind: unit.kind, id: unit.id })), l2?.materialize.map(unit => ({ kind: unit.kind, id: unit.id })));

  const conflict = describeEffortFrom(input({
    changeId: 'rule:consultaSemConflito', kind: 'rule', op: 'changed', entity: '',
  }), pages);
  assert.equal(conflict.status, 'computed');
  assert.deepEqual(conflict.materialize.map(unit => unit.id), ['consultas']);
});

void test('an artifact that is no known index abends with its name', () => {
  const other = describeEffortFrom(input({
    changeId: 'artifact:rules.defs.ts', kind: 'artifact', op: 'changed', entity: '',
  }), contracts());
  assert.equal(other.status, 'abend');
  assert.equal(other.abend?.reason, 'l4 file rules.defs.ts is not a known kind; Apply cannot plan it');
  assert.deepEqual(other.materialize, []);
  const moduleFile = describeEffortFrom(input({ changeId: 'artifact:module.defs.ts', kind: 'artifact', op: 'changed', entity: '' }), {});
  assert.equal(moduleFile.abend?.reason, 'l4 file module.defs.ts is not a known kind; Apply cannot plan it');
});

const WORKFLOWS_ITEM = { changeId: 'artifact:workflows.defs.ts', kind: 'artifact', op: 'changed', entity: '' } as const;
const workflowsFile = (processes: unknown[], journeys: unknown[]) => `/// <mls fileReference="_102047_/l4/telegram/workflows.defs.ts" enhancement="_blank"/>\n\nexport const w = ${JSON.stringify({ schemaVersion: 'x', moduleName: 'telegram', processes, journeyDecisions: journeys }, null, 2)} as const satisfies W;\n`;

const defsFile = (extra: Record<string, unknown>) => `/// <mls fileReference="_102047_/l4/telegram/x.defs.ts" enhancement="_blank"/>\n\nexport const x = ${JSON.stringify({ schemaVersion: 'x', moduleName: 'telegram', ...extra }, null, 2)} as const satisfies W;\n`;
const INDEXES = [
  { path: 'ontology/index.defs.ts', list: 'entities', id: 'entityId', own: (id: string) => `ontology/${id}.defs.ts`, row: (id: string) => ({ entityId: id, kind: 'entity' }), other: { relationships: [] } },
  { path: 'journeys/index.defs.ts', list: 'journeys', id: 'journeyId', own: (id: string) => `journeys/${id}.defs.ts`, row: (id: string) => ({ journeyId: id, actorRef: 'a', title: 't' }), other: { systemDecisions: [] } },
  { path: 'workflows.defs.ts', list: 'journeyDecisions', id: 'journeyId', own: (id: string) => `journeys/${id}.defs.ts`, row: (id: string) => ({ journeyId: id, inProcess: false }), other: { processes: [{ processId: 'p1' }] } },
] as const;

void test('d2_226/d2_230: an index changes nothing by itself when only entries with their own file were added or removed; any other difference abends', () => {
  const seen: unknown[][] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { seen.push(args); };
  try {
    for (const table of INDEXES) {
      const item = input({ changeId: `artifact:${table.path}`, kind: 'artifact', op: 'changed', entity: '' });
      const file = (ids: string[], other: Record<string, unknown> = table.other) => defsFile({ ...other, [table.list]: ids.map(table.row) });
      const own = (ids: string[]) => Object.fromEntries(ids.map(id => [table.own(id), `v1 ${id}`]));
      const run = (before: string | undefined, after: string | undefined, filesBefore: Record<string, string>, filesAfter: Record<string, string>) =>
        describeEffortFrom(item, {}, { index: { before, after, files: { before: filesBefore, after: filesAfter } } });
      // added entry with its own file
      const added = run(file(['a']), file(['a', 'b']), own(['a']), own(['a', 'b']));
      assert.equal(added.status, 'computed', table.path);
      assert.deepEqual([added.materialize, added.regenerateDefs, added.create, added.remove], [[], [], [], []]);
      assert.equal(added.contract, 'keep');
      // removed entry whose own file went away
      assert.equal(run(file(['a', 'b']), file(['a']), own(['a', 'b']), own(['a'])).status, 'computed', table.path);
      // added entry without its own file, removed entry whose file is still there
      assert.equal(run(file(['a']), file(['a', 'b']), own(['a']), own(['a'])).status, 'abend', table.path);
      assert.equal(run(file(['a', 'b']), file(['a']), own(['a', 'b']), own(['a', 'b'])).status, 'abend', table.path);
      // an existing entry changed: accepted only when its own file changed too
      const changed = file(['a']).replace(`"${table.id}": "a"`, `"${table.id}": "a",\n "extra": true`);
      assert.equal(run(file(['a']), changed, own(['a']), own(['a'])).status, 'abend', table.path);
      assert.equal(run(file(['a']), changed, own(['a']), { [table.own('a')]: 'v2 a' }).status, 'computed', table.path);
      assert.equal(run(file(['a']), changed, {}, { [table.own('a')]: 'v2 a' }).status, 'abend', table.path);
      // another key of the file changed
      assert.equal(run(file(['a']), file(['a', 'b'], { [Object.keys(table.other)[0]]: ['changed'] }), own(['a']), own(['a', 'b'])).abend?.reason, `l4 file ${table.path} is not a known kind; Apply cannot plan it`);
      // nothing to compare
      assert.equal(run(undefined, file(['a']), {}, own(['a'])).status, 'abend', table.path);
      assert.equal(run(file(['a']), 'not a defs file', own(['a']), own(['a'])).status, 'abend', table.path);
    }
    assert.ok(seen.every(row => row[1] === 'index follows its own items'));
    assert.equal(describeEffortFrom(input({ changeId: 'artifact:journeys/index.defs.ts', kind: 'artifact', op: 'changed', entity: '' }), {}).status, 'abend', 'no sources: no longer unconditional');
  } finally {
    console.info = original;
  }
});

void test('d2_232: a call connection whose usedBy gained or lost a step regenerates the defs of the pages that host the step; anything else stays empty', () => {
  const shared = { bots: 'steps: ["changeBotAccessKey/changeKey", "checkAndActivateBot/checkBot"]', audit: 'steps: ["reviewAudit/open"]' };
  const row = (usedBy: string[], over: Record<string, unknown> = {}) => ({ connectionId: 'telegram', operationId: 'checkBotIdentity', direction: 'call', usedBy, description: 'd', ...over });
  const item = (before: unknown, after: unknown, op: 'changed' | 'added' | 'removed' = 'changed') => input({ changeId: 'connection:telegram.checkBotIdentity', kind: 'connection', op, entity: '', before: before as never, after: after as never });
  const units = (answer: ReturnType<typeof describeEffortFrom>) => answer.regenerateDefs.map(unit => `${unit.kind}:${unit.id}`);
  const original = console.info;
  console.info = () => undefined;
  try {
    // a step entered usedBy and the page cites it
    const added = describeEffortFrom(item(row(['checkAndActivateBot.checkBot']), row(['checkAndActivateBot.checkBot', 'changeBotAccessKey.changeKey'])), {}, { shared });
    assert.equal(added.status, 'computed');
    assert.deepEqual(units(added), ['page:bots', 'contract:bots', 'shared:bots']);
    assert.deepEqual(added.materialize.map(unit => `${unit.kind}:${unit.id}`), ['page:bots']);
    assert.equal(added.contract, 'change');
    // a step left usedBy
    assert.deepEqual(units(describeEffortFrom(item(row(['checkAndActivateBot.checkBot', 'changeBotAccessKey.changeKey']), row(['checkAndActivateBot.checkBot'])), {}, { shared })), ['page:bots', 'contract:bots', 'shared:bots']);
    // a new line
    assert.deepEqual(units(describeEffortFrom(item(undefined, row(['changeBotAccessKey.changeKey']), 'added'), {}, { shared })), ['page:bots', 'contract:bots', 'shared:bots']);
    // no page cites the step (L1 only): empty as before
    const l1 = describeEffortFrom(item(row([]), row(['deliverIncomingMessage.deliverToCm'])), {}, { shared });
    assert.deepEqual([l1.regenerateDefs, l1.materialize, l1.contract], [[], [], 'keep']);
    // usedBy unchanged (text or another field changed): empty
    const same = describeEffortFrom(item(row(['changeBotAccessKey.changeKey']), row(['changeBotAccessKey.changeKey'], { description: 'other' })), {}, { shared });
    assert.deepEqual([same.regenerateDefs, same.materialize, same.contract], [[], [], 'keep']);
    // not a call line, or no sources: empty
    const inbound = describeEffortFrom(item(row([]), row(['changeBotAccessKey.changeKey'], { direction: 'inbound' })), {}, { shared });
    assert.deepEqual(inbound.regenerateDefs, []);
    assert.deepEqual(describeEffortFrom(item(row([]), row(['changeBotAccessKey.changeKey'])), {}).regenerateDefs, []);
    assert.deepEqual(describeEffortFrom(input({ changeId: 'connection:telegram.x', kind: 'connection', op: 'changed', entity: '' }), {}, { shared }).regenerateDefs, []);
  } finally {
    console.info = original;
  }
});

void test('a rule no route cites, other kinds, and a module without contracts abend', () => {
  const pages = contracts();
  const missing = describeEffortFrom(input({
    changeId: 'rule:naoExiste', kind: 'rule', op: 'changed', entity: '',
  }), pages);
  assert.equal(missing.status, 'computed');
  assert.equal(missing.abend, undefined);
  assert.deepEqual(missing.materialize, []);

  const field = describeEffortFrom(input({
    changeId: 'field:anotacao', kind: 'field', op: 'changed', entity: 'Consulta',
  }), pages);
  assert.equal(field.status, 'abend');
  assert.equal(field.abend?.reason, 'change id field:anotacao is malformed');
  assert.deepEqual(field.materialize, []);

  const empty = describeEffortFrom(input({
    changeId: 'rule:anotacaoObrigatoriaNoAtendimento', kind: 'rule', op: 'changed', entity: '',
  }), {});
  assert.equal(empty.status, 'abend');
  assert.equal(empty.abend?.reason, 'no generated L2 contracts for module agendaClinica');
});

void test('describeEffort abends without reading files when the project is unresolved', async () => {
  const previous = mls.actualProject;
  mls.actualProject = 0;
  try {
    const row = await describeEffort({
      module: 'agendaClinica',
      base: { baseId: 'not-a-project', revisionId: 'x' },
      item: { changeId: 'rule:x', kind: 'rule', op: 'changed', entity: '', source: 'l4/x' },
    });
    assert.equal(row.status, 'abend');
    assert.equal(row.abend?.reason, 'cannot resolve the project of base not-a-project');
    assert.deepEqual(row.materialize, []);
  } finally {
    mls.actualProject = previous;
  }
});

void test('text-only field change materializes the pages whose contract cites the field and then agentAddLanguage', () => {
  const row = describeEffortFrom(input({
    changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente', before: TEXT_BEFORE, after: TEXT_AFTER,
  }), { ficha: FICHA_CONTRACT }, textSources());
  assert.equal(row.status, 'computed');
  assert.deepEqual(row.regenerateDefs, []);
  assert.deepEqual(row.create, []);
  assert.deepEqual(row.remove, []);
  assert.equal(row.contract, 'keep');
  assert.deepEqual(row.materialize, [
    { kind: 'page', id: 'ficha', path: 'l2/agendaClinica/web/contracts/ficha.defs.ts' },
  ]);
  assert.deepEqual(row.runAgents, [{
    agent: 'agentAddLanguage',
    command: '@@agentAddLanguage ' + JSON.stringify([{
      languages: [{ code: 'en', name: 'en' }, { code: 'pt-BR', name: 'pt-BR' }, { code: 'fr', name: 'fr' }],
      projectId: 102047,
      moduleName: 'agendaClinica',
    }]),
  }]);
});

void test('a title-only process or task is an empty computed answer and does not ask for a translation', () => {
  const pages = contracts();
  const sources = textSources();
  for (const item of [
    { changeId: 'process:avisar', kind: 'process' as const, op: 'changed' as const, entity: '', before: { title: 'Avisar', description: 'a' }, after: { title: 'Avisar o paciente', description: 'a' } },
    { changeId: 'task:avisar.ligar', kind: 'task' as const, op: 'changed' as const, entity: '', before: { title: 'Ligar' }, after: { title: 'Ligar agora' } },
    { changeId: 'entity:Consulta', kind: 'entity' as const, op: 'changed' as const, entity: 'Consulta', before: { description: 'Antes' }, after: { description: 'Depois' } },
  ]) {
    const row = describeEffortFrom(input(item), pages, sources);
    assert.equal(row.status, 'computed', item.changeId);
    assert.equal(row.contract, 'keep', item.changeId);
    assert.equal(row.abend, undefined, item.changeId);
    assert.deepEqual(row.materialize, [], item.changeId);
    assert.deepEqual(row.runAgents, [], item.changeId);
    assert.deepEqual(row.regenerateDefs, [], item.changeId);
  }

  const structural = describeEffortFrom(input({
    changeId: 'process:avisar', kind: 'process', op: 'changed', entity: '',
    before: { title: 'Avisar', steps: ['a'] }, after: { title: 'Avisar o paciente', steps: ['b'] },
  }), pages, sources);
  assert.equal(structural.status, 'computed');
  assert.equal(structural.contract, 'keep');
  assert.deepEqual(structural.materialize, []);
  assert.deepEqual(structural.regenerateDefs, []);
  assert.deepEqual(structural.runAgents, []);
});

void test('a field whose type changed regenerates the pages whose contracts cite it', () => {
  const row = describeEffortFrom(input({
    changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente',
    before: { title: 'Name', type: 'string' }, after: { title: 'Name', type: 'number' },
  }), contracts(), textSources());
  assert.equal(row.status, 'computed');
  assert.equal(row.contract, 'change');
  assert.deepEqual(row.runAgents, []);
  assert.deepEqual(row.materialize.map(unit => unit.id), ['agenda_diaria', 'consultas', 'pacientes', 'profissionais']);
  assert.deepEqual(row.regenerateDefs.map(unit => `${unit.kind}:${unit.id}`), [
    'page:agenda_diaria', 'contract:agenda_diaria',
    'page:consultas', 'contract:consultas',
    'page:pacientes', 'contract:pacientes',
    'page:profissionais', 'contract:profissionais',
  ]);
});

void test('a text field no page shows is computed with empty lists', () => {
  const row = describeEffortFrom(input({
    changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente', before: TEXT_BEFORE, after: TEXT_AFTER,
  }), {}, textSources());
  assert.equal(row.status, 'computed');
  assert.deepEqual(row.regenerateDefs, []);
  assert.deepEqual(row.materialize, []);
  assert.deepEqual(row.runAgents, []);
  assert.equal(row.abend, undefined);
});

void test('a module with no language in module.defs or l5 config abends', () => {
  const row = describeEffortFrom(input({
    changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente', before: TEXT_BEFORE, after: TEXT_AFTER,
  }), { ficha: FICHA_CONTRACT }, textSources(
    undefined,
    'export const module = { "title": "Agenda", "userLanguage": "es" };\n',
    JSON.stringify({ projects: { '102047': { modules: [{ moduleId: 'agendaClinica' }] } } }),
  ));
  assert.equal(row.status, 'abend');
  assert.equal(row.abend?.reason, 'module has no declared languages');
});

void test('describeEffort reads the contract, module.defs and l5 config for a text change', async () => {
  const previous = mls.stor.files;
  mls.stor.files = {
    b: { project: 102047, level: 4, status: 'active', folder: 'agendaClinica', extension: '.defs.ts', shortName: 'module', getContent: async () => MODULE_DEFS },
    c: { project: 102047, level: 5, status: 'active', folder: '', extension: '.json', shortName: 'config', getContent: async () => CONFIG },
    d: { project: 102047, level: 2, status: 'active', folder: 'agendaClinica/web/contracts', extension: '.defs.ts', shortName: 'ficha', getContent: async () => FICHA_CONTRACT },
  } as unknown as typeof mls.stor.files;
  try {
    const row = await describeEffort(input({
      changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente', before: TEXT_BEFORE, after: TEXT_AFTER,
    }));
    assert.equal(row.status, 'computed');
    assert.deepEqual(row.materialize.map(unit => unit.id), ['ficha']);
    assert.equal(row.runAgents[0]?.agent, 'agentAddLanguage');
    assert.equal(row.runAgents[0]?.command.includes('"fr"'), true);
    assert.equal(row.runAgents[0]?.command.includes('"es"'), false);
    assert.equal(row.runAgents[0]?.command.includes('force'), false);
  } finally {
    mls.stor.files = previous;
  }
});

const TAREFAS_CONTRACTS = new URL('./fixtures/tarefas/contracts/', import.meta.url);
const TAREFAS_SHARED = new URL('./fixtures/tarefas/shared/', import.meta.url);

function defsIn(dir: URL): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.defs.txt')) continue;
    out[name.slice(0, -'.defs.txt'.length)] = readFileSync(new URL(name, dir), 'utf8');
  }
  return out;
}

function removed(changeId: string, kind: 'rule' | 'process' | 'task' = 'rule'): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { changeId, kind, op: 'removed', entity: '', source: 'l4/tarefas/rules.defs.ts' },
  };
}

function contractUnit(pageId: string): { kind: 'contract'; id: string; path: string } {
  return { kind: 'contract', id: pageId, path: `l2/tarefas/web/contracts/${pageId}.defs.ts` };
}

function sharedUnit(pageId: string): { kind: 'shared'; id: string; path: string } {
  return { kind: 'shared', id: pageId, path: `l2/tarefas/web/shared/${pageId}.defs.ts` };
}

function pageUnit(pageId: string): { kind: 'page'; id: string; path: string } {
  return { kind: 'page', id: pageId, path: `l2/tarefas/web/contracts/${pageId}.defs.ts` };
}

void test('a removed rule drops its id from citing contracts and shared lists and rematerializes those pages', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const shared = defsIn(TAREFAS_SHARED);
  const sources = { shared };

  const both = describeEffortFrom(removed('rule:devolucaoExigeMotivo'), pages, sources);
  assert.equal(both.status, 'computed');
  assert.equal(both.contract, 'keep');
  assert.deepEqual(both.create, []);
  assert.deepEqual(both.remove, []);
  assert.deepEqual(both.regenerateDefs, [
    contractUnit('inicio'),
    sharedUnit('inicio'),
    contractUnit('minhas_tarefas'),
    sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(both.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const inicio = describeEffortFrom(removed('rule:resumoDiarioOitoHoras'), pages, sources);
  assert.equal(inicio.status, 'computed');
  assert.equal(inicio.contract, 'keep');
  assert.deepEqual(inicio.regenerateDefs, [contractUnit('inicio'), sharedUnit('inicio')]);
  assert.deepEqual(inicio.materialize, [pageUnit('inicio')]);
  assert.deepEqual(inicio.create, []);
  assert.deepEqual(inicio.remove, []);

  const none = describeEffortFrom(removed('rule:naoExiste'), pages, sources);
  assert.equal(none.status, 'computed');
  assert.equal(none.contract, 'keep');
  assert.deepEqual(none.regenerateDefs, []);
  assert.deepEqual(none.materialize, []);
  assert.equal(none.abend, undefined);

  const process = describeEffortFrom(removed('process:resumoDiarioTarefas', 'process'), pages, sources);
  assert.equal(process.status, 'computed');
  assert.equal(process.contract, 'keep');
  assert.deepEqual(process.regenerateDefs, []);
  assert.deepEqual(process.materialize, []);
  assert.equal(process.abend, undefined);

  const task = describeEffortFrom(removed('task:resumoDiarioTarefas.avisarVencendo', 'task'), pages, sources);
  assert.equal(task.status, 'computed');
  assert.equal(task.contract, 'keep');
  assert.deepEqual(task.regenerateDefs, []);
  assert.deepEqual(task.materialize, []);
  assert.equal(task.abend, undefined);
});

void test('a removed process or task rematerializes the pages whose routes or shared text cite the id', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const shared = defsIn(TAREFAS_SHARED);
  pages.inicio = pages.inicio.replace("'resumoDiarioOitoHoras'", "'resumoDiarioOitoHoras', 'resumoDiarioTarefas.avisarVencendo'");
  shared.minhas_tarefas = `${shared.minhas_tarefas}\nresumoDiarioTarefas\n`;
  const sources = { shared };

  const process = describeEffortFrom(removed('process:resumoDiarioTarefas', 'process'), pages, sources);
  assert.equal(process.status, 'computed');
  assert.equal(process.contract, 'keep');
  assert.deepEqual(process.regenerateDefs, [
    contractUnit('inicio'),
    sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(process.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const task = describeEffortFrom(removed('task:resumoDiarioTarefas.avisarVencendo', 'task'), pages, sources);
  assert.equal(task.status, 'computed');
  assert.deepEqual(task.regenerateDefs, [
    contractUnit('inicio'),
    sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(task.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);
});

void test('describeEffort reads shared defs for a removed rule', async () => {
  const previous = mls.stor.files;
  const contract = readFileSync(new URL('inicio.defs.txt', TAREFAS_CONTRACTS), 'utf8');
  const shared = readFileSync(new URL('inicio.defs.txt', TAREFAS_SHARED), 'utf8');
  mls.stor.files = {
    contract: {
      project: 102047, level: 2, status: 'active', folder: 'tarefas/web/contracts', extension: '.defs.ts', shortName: 'inicio',
      getContent: async () => contract,
    },
    shared: {
      project: 102047, level: 2, status: 'active', folder: 'tarefas/web/shared', extension: '.defs.ts', shortName: 'inicio',
      getContent: async () => shared,
    },
    otherProject: {
      project: 1, level: 2, status: 'active', folder: 'tarefas/web/shared', extension: '.defs.ts', shortName: 'minhas_tarefas',
      getContent: async () => shared,
    },
  } as unknown as typeof mls.stor.files;
  try {
    const row = await describeEffort(removed('rule:resumoDiarioOitoHoras'));
    assert.equal(row.status, 'computed');
    assert.deepEqual(row.regenerateDefs, [contractUnit('inicio'), sharedUnit('inicio')]);
    assert.deepEqual(row.materialize, [pageUnit('inicio')]);
  } finally {
    mls.stor.files = previous;
  }
});

const R1_PHRASE = 'Uma tarefa criada sem prioridade assume a prioridade média.';
const R4_PHRASE = 'O gestor pode exportar as tarefas filtradas em CSV.';
const MODEL = new URL('./fixtures/tarefas/model/', import.meta.url);

function added(changeId: string, description: string): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: {
      changeId, kind: 'rule', op: 'added', entity: '', source: 'l4/tarefas/rules.defs.ts',
      after: { ruleId: changeId.slice('rule:'.length), description },
    },
  };
}

function recorded(name: string): unknown {
  return JSON.parse(readFileSync(new URL(name, MODEL), 'utf8'));
}

void test('a new rule asks the model to choose among the contract pages; other items do not', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const pageIds = Object.keys(pages).sort();
  const request = effortPromptFrom(added('rule:novaTarefaPrioridadeMedia', R1_PHRASE), pages);
  assert.ok(request);
  assert.equal(request.prompt.includes('rule:novaTarefaPrioridadeMedia') || request.prompt.includes('novaTarefaPrioridadeMedia'), true);
  assert.equal(request.prompt.includes(R1_PHRASE), true);
  assert.equal(request.prompt.includes('materialize'), true);
  assert.equal(request.prompt.includes('newAction'), true);
  const schema = request.schema as { properties: { pages: { items: { properties: { page: { enum: string[] } } } } } };
  assert.deepEqual(schema.properties.pages.items.properties.page.enum, pageIds);
  for (const pageId of pageIds) assert.equal(request.prompt.includes(pageId), true, pageId);

  assert.equal(effortPromptFrom(input({
    changeId: 'rule:anotacaoObrigatoriaNoAtendimento', kind: 'rule', op: 'changed', entity: '',
  }), pages), null);
  assert.equal(effortPromptFrom(removed('rule:devolucaoExigeMotivo'), pages), null);
  assert.equal(effortPromptFrom(input({
    changeId: NAME, kind: 'field', op: 'changed', entity: 'Paciente', before: TEXT_BEFORE, after: TEXT_AFTER,
  }), pages), null);
  assert.equal(effortPromptFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed', before: GRANT, after: { ...GRANT, dataScope: { mode: 'all' } },
  }), pages), null);
});

void test('a recorded new-rule reply materializes, or rebuilds the page when the contract must change', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const r1 = finishEffortFrom(added('rule:novaTarefaPrioridadeMedia', R1_PHRASE), pages, recorded('r1.json'));
  assert.equal(r1.status, 'computed');
  assert.equal(r1.contract, 'keep');
  assert.deepEqual(r1.materialize, [pageUnit('minhas_tarefas')]);
  assert.deepEqual(r1.regenerateDefs, []);
  assert.deepEqual(r1.create, []);
  assert.deepEqual(r1.remove, []);

  const r4 = finishEffortFrom(added('rule:gestorExportaCsv', R4_PHRASE), pages, recorded('r4.json'));
  assert.equal(r4.status, 'computed');
  assert.equal(r4.contract, 'change');
  assert.deepEqual(r4.materialize, [pageUnit('tarefas_equipe')]);
  assert.deepEqual(r4.regenerateDefs, [pageUnit('tarefas_equipe'), contractUnit('tarefas_equipe')]);
  assert.deepEqual(r4.create, []);
});

void test('a new-rule reply abends when the page is unknown, already exists, or the shape is wrong', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const item = added('rule:novaTarefaPrioridadeMedia', R1_PHRASE);
  const missing = finishEffortFrom(item, pages, {
    pages: [{ page: 'nao_existe', change: 'materialize' }], create: [], reason: 'missing',
  });
  assert.equal(missing.status, 'abend');
  assert.equal(missing.abend?.reason, 'page nao_existe does not exist');
  assert.deepEqual(missing.materialize, []);

  const exists = finishEffortFrom(item, pages, {
    pages: [], create: [{ page: 'inicio' }], reason: 'dup',
  });
  assert.equal(exists.status, 'abend');
  assert.equal(exists.abend?.reason, 'page inicio already exists');

  const shape = finishEffortFrom(item, pages, { pages: [], create: [], note: 'extra' });
  assert.equal(shape.status, 'abend');
  assert.equal(shape.abend?.reason.includes('outside the schema'), true);
  assert.equal(shape.materialize.length, 0);
  assert.equal(shape.status === 'computed', false);
});

const J3_AFTER = {
  actorRef: 'membro',
  goal: 'Review the week',
  steps: [{ stepId: 'abrir', entity: 'Tarefa', effect: 'read' }],
};

void test('a new journey asks the model for a page; the recorded reply rebuilds that page', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const shared = defsIn(TAREFAS_SHARED);
  const pageIds = Object.keys(pages).sort();
  const item = journeyItem('journey:revisarSemana', 'journey', 'added', undefined, J3_AFTER);
  const request = effortPromptFrom(item, pages, shared);
  assert.ok(request);
  assert.equal(request.prompt.includes('revisarSemana'), true);
  assert.equal(request.prompt.includes('membro'), true);
  assert.equal(request.prompt.includes('Review the week'), true);
  assert.equal(request.prompt.includes('abrir'), true);
  assert.equal(request.prompt.includes('Tarefa'), true);
  for (const pageId of pageIds) assert.equal(request.prompt.includes(pageId), true, pageId);
  const schema = request.schema as { properties: { pages: { items: { properties: { page: { enum: string[] } } } } } };
  assert.deepEqual(schema.properties.pages.items.properties.page.enum, pageIds);
  assert.equal(request.prompt.includes('- painel_tarefas\n  actors: gestor\n'), true);
  assert.equal(request.prompt.includes('- inicio\n  actors: membroEquipe\n'), true);
  const actorLines = request.prompt.split('\n').filter(line => line.trimStart().startsWith('actors:'));
  assert.ok(actorLines.length > 0);
  for (const line of actorLines) {
    assert.equal(line.includes('grants'), false, line);
    assert.equal(line.includes(']'), false, line);
    assert.equal(line.includes("'"), false, line);
  }

  const recordedReply = finishEffortFrom(item, pages, recorded('j3.json'));
  assert.equal(recordedReply.status, 'computed');
  assert.equal(recordedReply.contract, 'change');
  assert.deepEqual(recordedReply.materialize, [pageUnit('minhas_tarefas')]);
  assert.deepEqual(recordedReply.regenerateDefs, [
    pageUnit('minhas_tarefas'),
    contractUnit('minhas_tarefas'),
    sharedUnit('minhas_tarefas'),
  ]);

  const empty = finishEffortFrom(item, pages, { pages: [], create: [], reason: '' });
  assert.equal(empty.status, 'abend');
  assert.equal(empty.abend?.reason, 'empty answer needs a reason');

  const missing = finishEffortFrom(item, pages, {
    pages: [{ page: 'nao_existe', change: 'newAction' }], create: [], reason: 'missing',
  });
  assert.equal(missing.status, 'abend');
  assert.equal(missing.abend?.reason, 'page nao_existe does not exist');
});

void test('effortPrompt reads the module contracts only for a new rule', async () => {
  const previous = mls.stor.files;
  const contract = readFileSync(new URL('inicio.defs.txt', TAREFAS_CONTRACTS), 'utf8');
  mls.stor.files = {
    contract: {
      project: 102047, level: 2, status: 'active', folder: 'tarefas/web/contracts', extension: '.defs.ts', shortName: 'inicio',
      getContent: async () => contract,
    },
  } as unknown as typeof mls.stor.files;
  try {
    const request = await effortPrompt(added('rule:novaTarefaPrioridadeMedia', R1_PHRASE));
    assert.ok(request);
    const schema = request.schema as { properties: { pages: { items: { properties: { page: { enum: string[] } } } } } };
    assert.deepEqual(schema.properties.pages.items.properties.page.enum, ['inicio']);
    assert.equal(await effortPrompt(removed('rule:devolucaoExigeMotivo')), null);
  } finally {
    mls.stor.files = previous;
  }
});

function tarefasField(item: Pick<L4DiffItem, 'changeId' | 'kind' | 'op' | 'entity' | 'before' | 'after'>): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { ...item, source: 'l4/tarefas/ontology/Tarefa.defs.ts' },
  };
}

function pageIds(row: { materialize: Array<{ id: string }> }): string[] {
  return row.materialize.map(unit => unit.id);
}

function defKeys(row: { regenerateDefs: Array<{ kind: string; id: string }> }): string[] {
  return row.regenerateDefs.map(unit => `${unit.kind}:${unit.id}`);
}

const GRANT = {
  grantId: 'membroTarefasProprias',
  actorRef: 'membroEquipe',
  title: 'Minhas tarefas',
  description: 'O membro vê as tarefas dele.',
  entityRefs: ['Tarefa'],
  dataScope: { mode: 'own', anchorEntity: 'Participante' },
  disclosure: { mode: 'fullRecord' },
};

function grantItem(item: Pick<L4DiffItem, 'changeId' | 'op' | 'before' | 'after'>): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { ...item, kind: 'grant', entity: '', source: 'l4/tarefas/access.defs.ts' },
  };
}

function assertGrantEmpty(row: ReturnType<typeof describeEffortFrom>): void {
  assert.equal(row.status, 'computed');
  assert.equal(row.contract, 'keep');
  assert.equal(row.abend, undefined);
  assert.deepEqual(row.regenerateDefs, []);
  assert.deepEqual(row.materialize, []);
  assert.deepEqual(row.create, []);
  assert.deepEqual(row.remove, []);
  assert.deepEqual(row.runAgents, []);
}

void test('grant classes on the tarefas contracts and shared defs', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const sources = { shared: defsIn(TAREFAS_SHARED) };

  const text = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed',
    before: GRANT, after: { ...GRANT, title: 'Tarefas do membro', description: 'Texto novo.' },
  }), pages, sources);
  assertGrantEmpty(text);

  const changed = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed',
    before: GRANT, after: { ...GRANT, dataScope: { mode: 'all', anchorEntity: 'Participante' } },
  }), pages, sources);
  assert.equal(changed.status, 'computed');
  assert.equal(changed.contract, 'keep');
  assert.deepEqual(changed.materialize, []);
  assert.deepEqual(changed.create, []);
  assert.deepEqual(changed.remove, []);
  assert.deepEqual(changed.regenerateDefs, [
    contractUnit('inicio'), sharedUnit('inicio'),
    contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas'),
  ]);

  const added = describeEffortFrom(grantItem({
    changeId: 'grant:membroVeParticipantes', op: 'added',
    after: { ...GRANT, grantId: 'membroVeParticipantes', entityRefs: ['Participante'], dataScope: { mode: 'organization' } },
  }), pages, sources);
  assertGrantEmpty(added);

  const removedGrant = describeEffortFrom(grantItem({
    changeId: 'grant:membroChecklistPropria', op: 'removed',
    before: { ...GRANT, grantId: 'membroChecklistPropria', entityRefs: ['ItemChecklist'] },
  }), pages, sources);
  assert.equal(removedGrant.status, 'computed');
  assert.equal(removedGrant.contract, 'keep');
  assert.deepEqual(removedGrant.materialize, []);
  assert.deepEqual(removedGrant.regenerateDefs, [contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas')]);

  const prefix = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefas', op: 'changed',
    before: GRANT, after: { ...GRANT, actorRef: 'gestor' },
  }), pages, sources);
  assertGrantEmpty(prefix);
});

void test('field classes on the tarefas contracts', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const cited = ['inicio', 'minhas_tarefas', 'tarefas_equipe'];
  const citedDefs = cited.flatMap(id => [`page:${id}`, `contract:${id}`]);

  const shape = describeEffortFrom(tarefasField({
    changeId: 'field:prioridade', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { type: 'enum', required: true, values: ['baixa', 'media', 'alta'] },
    after: { type: 'enum', required: false, values: ['baixa', 'media', 'alta'] },
  }), pages);
  assert.equal(shape.status, 'computed');
  assert.equal(shape.contract, 'change');
  assert.deepEqual(pageIds(shape), cited);
  assert.deepEqual(defKeys(shape), citedDefs);
  assert.deepEqual(shape.runAgents, []);

  const text = describeEffortFrom(tarefasField({
    changeId: 'field:prazo', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { title: 'Prazo', type: 'string' }, after: { title: 'Data limite', type: 'string' },
  }), pages, textSources(undefined, MODULE_DEFS, CONFIG));
  assert.equal(text.status, 'computed');
  assert.equal(text.contract, 'keep');
  assert.deepEqual(pageIds(text), ['minhas_tarefas', 'tarefas_equipe']);
  assert.deepEqual(text.regenerateDefs, []);
  assert.equal(text.runAgents[0]?.agent, 'agentAddLanguage');

  const detailsText = describeEffortFrom(tarefasField({
    changeId: 'field:details.etiquetas', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { title: 'Etiquetas', type: 'string' }, after: { title: 'Marcas', type: 'string' },
  }), pages, textSources(undefined, MODULE_DEFS, CONFIG));
  assert.equal(detailsText.status, 'computed');
  assert.equal(detailsText.contract, 'keep');
  assert.deepEqual(pageIds(detailsText), ['minhas_tarefas']);

  const added = describeEffortFrom(tarefasField({
    changeId: 'field:details.estimativaHoras', kind: 'field', op: 'added', entity: 'Tarefa',
    after: { type: 'number', required: false },
  }), pages);
  assert.equal(added.status, 'computed');
  assert.equal(added.contract, 'change');
  assert.deepEqual(pageIds(added), ['minhas_tarefas', 'tarefas_equipe']);
  assert.deepEqual(defKeys(added), ['page:minhas_tarefas', 'contract:minhas_tarefas', 'page:tarefas_equipe', 'contract:tarefas_equipe']);

  const enumCode = describeEffortFrom(tarefasField({
    changeId: 'field:prioridade', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { type: 'enum', values: ['baixa', 'media', 'alta'] },
    after: { type: 'enum', values: ['baixa', 'media', 'alta', 'urgente'] },
  }), pages);
  assert.equal(enumCode.contract, 'change');
  assert.deepEqual(pageIds(enumCode), cited);
  assert.deepEqual(defKeys(enumCode), citedDefs);

  const removedField = describeEffortFrom(tarefasField({
    changeId: 'field:details.etiquetas', kind: 'field', op: 'removed', entity: 'Tarefa',
    before: { type: 'string' },
  }), pages);
  assert.equal(removedField.contract, 'change');
  assert.deepEqual(pageIds(removedField), ['minhas_tarefas']);
  assert.deepEqual(defKeys(removedField), ['page:minhas_tarefas', 'contract:minhas_tarefas']);

  const validation = describeEffortFrom(tarefasField({
    changeId: 'field:titulo', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { type: 'string', maxLength: 200 }, after: { type: 'string', maxLength: 100 },
  }), pages);
  assert.equal(validation.status, 'computed');
  assert.equal(validation.contract, 'keep');
  assert.deepEqual(pageIds(validation), ['minhas_tarefas']);
  assert.deepEqual(validation.regenerateDefs, []);

  const none = describeEffortFrom(tarefasField({
    changeId: 'field:naoExiste', kind: 'field', op: 'removed', entity: 'Tarefa',
    before: { type: 'string' },
  }), pages);
  assert.equal(none.status, 'computed');
  assert.equal(none.contract, 'keep');
  assert.deepEqual(none.materialize, []);
  assert.deepEqual(none.regenerateDefs, []);
});

void test('a field change id may carry the entity and still names the same field', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const cases: Array<Pick<L4DiffItem, 'changeId' | 'kind' | 'op' | 'entity' | 'before' | 'after'>> = [
    {
      changeId: 'field:prioridade', kind: 'field', op: 'changed', entity: 'Tarefa',
      before: { type: 'enum', required: true, values: ['baixa', 'media', 'alta'] },
      after: { type: 'enum', required: false, values: ['baixa', 'media', 'alta'] },
    },
    {
      changeId: 'field:prazo', kind: 'field', op: 'changed', entity: 'Tarefa',
      before: { title: 'Prazo', type: 'string' }, after: { title: 'Data limite', type: 'string' },
    },
    {
      changeId: 'field:details.etiquetas', kind: 'field', op: 'changed', entity: 'Tarefa',
      before: { title: 'Etiquetas', type: 'string' }, after: { title: 'Marcas', type: 'string' },
    },
    {
      changeId: 'field:details.estimativaHoras', kind: 'field', op: 'added', entity: 'Tarefa',
      after: { type: 'number', required: false },
    },
    {
      changeId: 'field:details.etiquetas', kind: 'field', op: 'removed', entity: 'Tarefa',
      before: { type: 'string' },
    },
    {
      changeId: 'field:titulo', kind: 'field', op: 'changed', entity: 'Tarefa',
      before: { type: 'string', maxLength: 200 }, after: { type: 'string', maxLength: 100 },
    },
    {
      changeId: 'field:naoExiste', kind: 'field', op: 'removed', entity: 'Tarefa',
      before: { type: 'string' },
    },
  ];
  const sources = textSources(undefined, MODULE_DEFS, CONFIG);
  for (const item of cases) {
    const rest = item.changeId.slice('field:'.length);
    const named = tarefasField({ ...item, changeId: `field:${item.entity}.${rest}` });
    const oldAnswer = JSON.stringify(describeEffortFrom(tarefasField(item), pages, sources));
    const newAnswer = JSON.stringify(describeEffortFrom(named, pages, sources)).split(named.item.changeId).join(item.changeId);
    assert.equal(newAnswer, oldAnswer, item.changeId);
  }

  const malformed = input({ changeId: 'field:Consulta.anotacao', kind: 'field', op: 'changed', entity: 'Consulta' });
  const broken = describeEffortFrom(malformed, contracts());
  assert.equal(broken.status, 'abend');
  assert.equal(broken.abend?.reason, 'change id field:Consulta.anotacao is malformed');
  assert.deepEqual(broken.materialize, []);
});

function journeyItem(
  changeId: string,
  kind: 'journey' | 'step',
  op: 'added' | 'changed' | 'removed',
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { changeId, kind, op, entity: '', source: 'l4/tarefas/journeys/criarTarefa.defs.ts', before, after },
  };
}

const JOURNEY = { actorRef: 'membro', title: 'Create', goal: 'File a task', entry: 'start', outcome: { statement: 'Filed', evidence: 'row' } };
const STEP = { journeyId: 'criarTarefa', stepId: 'preencherTarefa', kind: 'act', entity: 'Tarefa', effect: 'create', title: 'Fill', description: 'Fill the task' };

void test('journey and step classes cite shared steps and leave a new journey to its own item', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const shared = defsIn(TAREFAS_SHARED);
  const sources = { shared };

  const textJourney = describeEffortFrom(journeyItem('journey:criarTarefa', 'journey', 'changed', JOURNEY, { ...JOURNEY, title: 'New', goal: 'Other', outcome: { statement: 'Done' } }), pages, sources);
  assert.equal(textJourney.status, 'computed');
  assert.equal(textJourney.contract, 'keep');
  assert.deepEqual(textJourney.materialize, []);
  assert.deepEqual(textJourney.regenerateDefs, []);

  const removedStep = describeEffortFrom(journeyItem('step:criarTarefa/preencherTarefa', 'step', 'removed', STEP), pages, sources);
  assert.equal(removedStep.status, 'computed');
  assert.equal(removedStep.contract, 'keep');
  assert.deepEqual(removedStep.regenerateDefs, [pageUnit('minhas_tarefas'), sharedUnit('minhas_tarefas')]);
  assert.deepEqual(removedStep.materialize, [pageUnit('minhas_tarefas')]);

  const removedJourney = describeEffortFrom(journeyItem('journey:criarTarefa', 'journey', 'removed', JOURNEY), pages, sources);
  assert.equal(removedJourney.status, 'computed');
  assert.equal(removedJourney.contract, 'change');
  assert.deepEqual(removedJourney.regenerateDefs, [pageUnit('minhas_tarefas'), contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas')]);
  assert.deepEqual(removedJourney.materialize, [pageUnit('minhas_tarefas')]);

  const newJourneyStep = describeEffortFrom(journeyItem('step:jornadaNova/abrir', 'step', 'added', undefined, { ...STEP, journeyId: 'jornadaNova', stepId: 'abrir', kind: 'act' }), pages, sources);
  assert.equal(newJourneyStep.status, 'computed');
  assert.deepEqual(newJourneyStep.materialize, []);
  assert.deepEqual(newJourneyStep.regenerateDefs, []);

  const daily = describeEffortFrom(journeyItem('journey:resumoDiario', 'journey', 'changed', JOURNEY, { ...JOURNEY, entry: 'later' }), pages, sources);
  assert.equal(daily.status, 'computed');
  assert.equal(daily.contract, 'keep');
  assert.deepEqual(daily.regenerateDefs, [
    pageUnit('inicio'), sharedUnit('inicio'),
    pageUnit('minhas_tarefas'), sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(daily.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const textStep = describeEffortFrom(journeyItem('step:resumoDiario/lerResumo', 'step', 'changed', { ...STEP, journeyId: 'resumoDiario', stepId: 'lerResumo' }, { ...STEP, journeyId: 'resumoDiario', stepId: 'lerResumo', title: 'Read' }), pages, sources);
  assert.equal(textStep.contract, 'keep');
  assert.deepEqual(textStep.regenerateDefs, []);
  assert.deepEqual(textStep.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const addedAct = describeEffortFrom(journeyItem('step:criarTarefa/novo', 'step', 'added', undefined, { ...STEP, stepId: 'novo', kind: 'act' }), pages, sources);
  assert.equal(addedAct.contract, 'change');
  assert.deepEqual(addedAct.regenerateDefs, [pageUnit('minhas_tarefas'), contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas')]);

  const addedRead = describeEffortFrom(journeyItem('step:criarTarefa/ver', 'step', 'added', undefined, { ...STEP, stepId: 'ver', kind: 'read' }), pages, sources);
  assert.equal(addedRead.contract, 'keep');
  assert.deepEqual(addedRead.regenerateDefs, [pageUnit('minhas_tarefas'), contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas')]);

  const rule = describeEffortFrom(removed('rule:resumoDiarioOitoHoras'), pages, sources);
  assert.deepEqual(rule.regenerateDefs, [contractUnit('inicio'), sharedUnit('inicio')]);
  assert.deepEqual(rule.materialize, [pageUnit('inicio')]);
});

function workflowItem(
  changeId: string,
  kind: 'process' | 'task' | 'transition',
  op: 'added' | 'changed' | 'removed',
  entity = '',
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { changeId, kind, op, entity, source: 'l4/tarefas/workflows.defs.ts', before, after },
  };
}

void test('process, task and transition classes cite pages or stay empty', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const shared = defsIn(TAREFAS_SHARED);
  const sources = { shared };

  const w1 = describeEffortFrom(workflowItem('process:processoTarefa', 'process', 'changed', '', { title: 'A', description: 'old' }, { title: 'A', description: 'new' }), pages, sources);
  assert.equal(w1.status, 'computed');
  assert.deepEqual(w1.materialize, []);
  assert.deepEqual(w1.regenerateDefs, []);
  assert.equal(w1.contract, 'keep');

  const w2 = describeEffortFrom(workflowItem('process:resumoDiarioTarefas', 'process', 'changed', '', { trigger: { schedule: '8h' } }, { trigger: { schedule: '9h' } }), pages, sources);
  assert.equal(w2.status, 'computed');
  assert.deepEqual(w2.materialize, []);
  assert.deepEqual(w2.regenerateDefs, []);

  const w3 = describeEffortFrom(workflowItem('task:processoTarefa.avisarConclusao', 'task', 'added', '', undefined, { kind: 'alert' }), pages, sources);
  assert.equal(w3.status, 'computed');
  assert.deepEqual(w3.materialize, []);
  assert.deepEqual(w3.regenerateDefs, []);

  const w4Transition = describeEffortFrom(workflowItem('transition:retomar', 'transition', 'removed', 'Tarefa'), pages, sources);
  assert.equal(w4Transition.status, 'computed');
  assert.equal(w4Transition.contract, 'change');
  assert.deepEqual(w4Transition.regenerateDefs, [
    pageUnit('inicio'), contractUnit('inicio'), sharedUnit('inicio'),
    pageUnit('minhas_tarefas'), contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(w4Transition.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const w4Journey = describeEffortFrom(journeyItem('journey:retomarTarefa', 'journey', 'removed', { actorRef: 'membro', title: 'Resume' }), pages, sources);
  assert.equal(w4Journey.contract, 'change');
  assert.deepEqual(w4Journey.regenerateDefs, [
    pageUnit('inicio'), contractUnit('inicio'), sharedUnit('inicio'),
    pageUnit('minhas_tarefas'), contractUnit('minhas_tarefas'), sharedUnit('minhas_tarefas'),
  ]);

  const changedTransition = describeEffortFrom(workflowItem('transition:retomar', 'transition', 'changed', 'Tarefa', { to: 'emAndamento' }, { to: 'aberta' }), pages, sources);
  assert.equal(changedTransition.status, 'computed');
  assert.equal(changedTransition.contract, 'keep');
  assert.deepEqual(changedTransition.regenerateDefs, [
    pageUnit('inicio'), sharedUnit('inicio'),
    pageUnit('minhas_tarefas'), sharedUnit('minhas_tarefas'),
  ]);
  assert.deepEqual(changedTransition.materialize, [pageUnit('inicio'), pageUnit('minhas_tarefas')]);

  const textTransition = describeEffortFrom(workflowItem('transition:retomar', 'transition', 'changed', 'Tarefa', { title: 'A' }, { title: 'B' }), pages, sources);
  assert.equal(textTransition.status, 'computed');
  assert.deepEqual(textTransition.materialize, []);
  assert.deepEqual(textTransition.regenerateDefs, []);

  const addedTransition = describeEffortFrom(workflowItem('transition:nova', 'transition', 'added', 'Tarefa', undefined, { to: 'x' }), pages, sources);
  assert.equal(addedTransition.status, 'abend');
  assert.equal(addedTransition.abend?.reason, 'a new transition needs a page choice by the model; it did not run');
  const addedTransitionPrompt = effortPromptFrom(workflowItem('transition:nova', 'transition', 'added', 'Tarefa', undefined, { from: ['aberta', 'pausada'], to: 'emAndamento', by: ['membro', 'gestor'] }), pages, sources.shared);
  assert.ok(addedTransitionPrompt);
  assert.equal(addedTransitionPrompt.prompt.includes('Tarefa.nova, aberta, pausada → emAndamento, by membro, gestor'), true);
  const systemBy = effortPromptFrom(workflowItem('transition:nova', 'transition', 'added', 'Tarefa', undefined, { from: 'aberta', to: 'emAndamento', by: 'system' }), pages, sources.shared);
  assert.ok(systemBy);
  assert.equal(systemBy.prompt.includes('aberta → emAndamento, by system'), true);

  const field = describeEffortFrom(tarefasField({
    changeId: 'field:titulo', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { title: 'Title', type: 'string' }, after: { title: 'Title', type: 'number' },
  }), pages, sources);
  assert.equal(field.status, 'computed');
  assert.equal(field.contract, 'change');

  const grant = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed',
    before: GRANT, after: { ...GRANT, dataScope: { mode: 'all', anchorEntity: 'Participante' } },
  }), pages, sources);
  assert.equal(grant.status, 'computed');
});

function outboundItem(
  changeId: string,
  op: 'added' | 'changed' | 'removed',
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: { changeId, kind: 'outbound', op, entity: '', source: 'l4/tarefas/integration.defs.ts', before, after },
  };
}

function contractCiting(pageId: string, eventId: string): string {
  const pascal = pageId.split('_').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('');
  return `/// <mls fileReference="_102047_/l2/tarefas/web/contracts/${pageId}.defs.ts" enhancement="_blank"/>\n\nexport interface ${pascal}Contracts {\n  'tarefas.${pageId}.qryPainel': {\n    kind: 'qry';\n    input: { event: '${eventId}' };\n    output: {};\n    rules: [];\n    access: { actors: []; grants: []; scope: 'organization' };\n  };\n}\n`;
}

void test('a published event is empty unless a page cites it; an inbound change is empty with a reason', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const sources = { shared: defsIn(TAREFAS_SHARED) };

  const i1 = describeEffortFrom(outboundItem('outbound:tarefaConcluida', 'changed', { description: 'a' }, { description: 'b' }), pages, sources);
  const i2 = describeEffortFrom(outboundItem('outbound:tarefaConcluida', 'changed', { entityRefs: ['Tarefa', 'ListaTarefas'] }, { entityRefs: ['Tarefa'] }), pages, sources);
  const i3 = describeEffortFrom(outboundItem('outbound:tarefaReatribuida', 'added', undefined, { id: 'tarefaReatribuida', on: 'Tarefa.update' }), pages, sources);
  const i4 = describeEffortFrom(outboundItem('outbound:tarefaCancelada', 'removed', { id: 'tarefaCancelada' }), pages, sources);
  for (const row of [i1, i2, i3, i4]) {
    assert.equal(row.status, 'computed');
    assert.equal(row.contract, 'keep');
    assert.equal(row.abend, undefined);
    assert.deepEqual(row.materialize, []);
    assert.deepEqual(row.regenerateDefs, []);
  }

  const eventId = 'tarefaConcluida';
  const cited = describeEffortFrom(outboundItem('outbound:tarefaConcluida', 'changed', { entityRefs: ['Tarefa', 'ListaTarefas'] }, { entityRefs: ['Tarefa'] }), {
    painel: contractCiting('painel', eventId),
    quadro: `/// <mls fileReference="_102047_/l2/tarefas/web/contracts/quadro.defs.ts" enhancement="_blank"/>\n\nexport {};\n`,
    outra: contractCiting('outra', 'outroEvento'),
  }, {
    shared: { quadro: `export const quadroShared = { listen: "${eventId}" };\n` },
  });
  assert.equal(cited.status, 'computed');
  assert.equal(cited.contract, 'keep');
  assert.deepEqual(cited.materialize, [pageUnit('painel'), pageUnit('quadro')]);
  assert.deepEqual(cited.regenerateDefs, [
    pageUnit('painel'), sharedUnit('painel'),
    pageUnit('quadro'), sharedUnit('quadro'),
  ]);

  const inboundReasons: string[] = [];
  const originalInfo = console.info;
  console.info = (...args: unknown[]) => { inboundReasons.push(args.map(item => String(item)).join(' ')); };
  let inboundText: ReturnType<typeof describeEffortFrom>;
  let inboundAdded: ReturnType<typeof describeEffortFrom>;
  try {
    inboundText = describeEffortFrom(input({
      changeId: 'inbound:avisoExterno', kind: 'inbound', op: 'changed', entity: '',
      before: { description: 'a' }, after: { description: 'b' },
    }), pages, sources);
    inboundAdded = describeEffortFrom(input({
      changeId: 'inbound:avisoExterno', kind: 'inbound', op: 'added', entity: '',
      after: { id: 'avisoExterno' },
    }), pages, sources);
  } finally {
    console.info = originalInfo;
  }
  for (const row of [inboundText, inboundAdded]) {
    assert.equal(row.status, 'computed');
    assert.equal(row.abend, undefined);
    assert.deepEqual(row.materialize, []);
    assert.deepEqual(row.regenerateDefs, []);
    assert.ok(inboundReasons.some(line => line.startsWith(row.item) && line.includes('use case and the route')));
    assert.equal(inboundReasons.some(line => line.includes('not supported')), false);
  }

  const rule = describeEffortFrom(removed('rule:resumoDiarioOitoHoras'), pages, sources);
  assert.equal(rule.status, 'computed');
  assert.deepEqual(rule.materialize, [pageUnit('inicio')]);

  const field = describeEffortFrom(tarefasField({
    changeId: 'field:titulo', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { title: 'Title', type: 'string' }, after: { title: 'Title', type: 'number' },
  }), pages, sources);
  assert.equal(field.contract, 'change');
  assert.ok(field.materialize.length > 0);

  const grant = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed',
    before: GRANT, after: { ...GRANT, dataScope: { mode: 'all', anchorEntity: 'Participante' } },
  }), pages, sources);
  assert.equal(grant.status, 'computed');
  assert.ok(grant.regenerateDefs.length > 0);

  const journey = describeEffortFrom(journeyItem('journey:criarTarefa', 'journey', 'removed', JOURNEY), pages, sources);
  assert.equal(journey.contract, 'change');
  assert.ok(journey.materialize.length > 0);

  const workflow = describeEffortFrom(workflowItem('process:resumoDiarioTarefas', 'process', 'changed', '', { trigger: { schedule: '8h' } }, { trigger: { schedule: '9h' } }), pages, sources);
  assert.equal(workflow.status, 'computed');
  assert.deepEqual(workflow.materialize, []);
});

function entityItem(before: Record<string, unknown>, after: Record<string, unknown>, op: 'added' | 'changed' | 'removed' = 'changed'): EffortInput {
  return {
    module: 'tarefas',
    base: { baseId: 'mls-102047', revisionId: '537525a4' },
    item: {
      changeId: 'entity:Tarefa', kind: 'entity', op, entity: 'Tarefa', source: 'l4/tarefas/ontology/Tarefa.defs.ts',
      before, after,
    },
  };
}

void test('a changed entity answers by attribute: a leaving rule cites its pages, a capability cites as text, other keys abend', () => {
  const pages = defsIn(TAREFAS_CONTRACTS);
  const sources = { shared: defsIn(TAREFAS_SHARED) };
  const description = { title: 'Task', description: 'Old' };
  const leavingRule = {
    ...description,
    description: 'New',
    rules: ['resumoDiarioOitoHoras', 'outra'],
    capabilities: ['tarefas.resumoDiario', 'tarefas.outra'],
  };
  const after = {
    ...description,
    description: 'Newer',
    rules: ['outra', 'entra'],
    capabilities: ['tarefas.outra'],
  };

  const mixed = describeEffortFrom(entityItem(leavingRule, after), pages, sources);
  assert.equal(mixed.status, 'computed');
  assert.equal(mixed.contract, 'keep');
  assert.equal(mixed.abend, undefined);
  assert.deepEqual(mixed.regenerateDefs, [contractUnit('inicio'), sharedUnit('inicio')]);
  assert.deepEqual(mixed.materialize, [pageUnit('inicio')]);
  assert.deepEqual(mixed.create, []);
  assert.deepEqual(mixed.remove, []);

  const text = describeEffortFrom(entityItem(description, { ...description, description: 'Only text', title: 'Name' }), pages, sources);
  assert.equal(text.status, 'computed');
  assert.equal(text.contract, 'keep');
  assert.deepEqual(text.materialize, []);
  assert.deepEqual(text.regenerateDefs, []);
  assert.equal(text.abend, undefined);

  const other = describeEffortFrom(entityItem(
    { entityId: 'Tarefa', initialData: { a: 1 } },
    { entityId: 'Tarefa', initialData: { a: 2 } },
  ), pages, sources);
  assert.equal(other.status, 'computed');
  assert.equal(other.abend, undefined);
  assert.deepEqual(other.materialize, []);

  const added = describeEffortFrom(entityItem({}, { title: 'Task' }, 'added'), pages, sources);
  assert.equal(added.status, 'computed');
  assert.equal(added.abend, undefined);
  assert.deepEqual(added.materialize, []);

  const capabilityId = 'tarefas.resumoDiario';
  const cited = describeEffortFrom(entityItem(
    { title: 'Task', capabilities: [capabilityId] },
    { title: 'Task', capabilities: [] },
  ), {
    ...pages,
    painel: contractCiting('painel', capabilityId),
  }, {
    shared: { ...sources.shared, quadro: `export const quadroShared = { listen: "${capabilityId}" };\n` },
  });
  assert.equal(cited.status, 'computed');
  assert.equal(cited.contract, 'keep');
  assert.deepEqual(cited.materialize, [pageUnit('painel'), pageUnit('quadro')]);
  assert.deepEqual(cited.regenerateDefs, [
    pageUnit('painel'), sharedUnit('painel'),
    pageUnit('quadro'), sharedUnit('quadro'),
  ]);

  const rule = describeEffortFrom(removed('rule:resumoDiarioOitoHoras'), pages, sources);
  assert.equal(rule.status, 'computed');
  assert.deepEqual(rule.materialize, [pageUnit('inicio')]);

  const field = describeEffortFrom(tarefasField({
    changeId: 'field:titulo', kind: 'field', op: 'changed', entity: 'Tarefa',
    before: { title: 'Title', type: 'string' }, after: { title: 'Title', type: 'number' },
  }), pages, sources);
  assert.equal(field.contract, 'change');
  assert.ok(field.materialize.length > 0);

  const grant = describeEffortFrom(grantItem({
    changeId: 'grant:membroTarefasProprias', op: 'changed',
    before: GRANT, after: { ...GRANT, dataScope: { mode: 'all', anchorEntity: 'Participante' } },
  }), pages, sources);
  assert.equal(grant.status, 'computed');
  assert.ok(grant.regenerateDefs.length > 0);

  const journey = describeEffortFrom(journeyItem('journey:criarTarefa', 'journey', 'removed', JOURNEY), pages, sources);
  assert.equal(journey.contract, 'change');
  assert.ok(journey.materialize.length > 0);

  const workflow = describeEffortFrom(workflowItem('process:resumoDiarioTarefas', 'process', 'changed', '', { trigger: { schedule: '8h' } }, { trigger: { schedule: '9h' } }), pages, sources);
  assert.equal(workflow.status, 'computed');
  assert.deepEqual(workflow.materialize, []);
});

const WIDGET_ROW = `export interface WidgetRow {\n  id: string;\n}\n`;

const WIDGET_CONTRACT = `/// <mls fileReference="_102047_/l2/tarefas/web/contracts/widget.defs.ts" enhancement="_blank"/>

${WIDGET_ROW}
export interface WidgetContracts {
  'tarefas.widget.save': {
    kind: 'cmd';
    writes: 'Widget.archive';
    input: {};
    output: { item: WidgetRow };
    rules: [];
    access: { actors: []; grants: []; scope: 'organization' };
  };
}
`;

const FICHA_ENTITY = `/// <mls fileReference="_102047_/l2/tarefas/web/contracts/ficha.defs.ts" enhancement="_blank"/>

${WIDGET_ROW}
export interface FichaContracts {
  'tarefas.ficha.load': {
    kind: 'qry';
    input: {};
    output: { item: WidgetRow };
    meta: { output: { item: { entity: 'Widget'; many: false } }; lists: {}; params: {} };
    rules: [];
    access: { actors: []; grants: []; scope: 'organization' };
  };
}
`;

void test('each effort gap is a treatment, an empty answer with a reason, or a refusal', () => {
  const pages = { ficha: FICHA_ENTITY, widget: WIDGET_CONTRACT };
  const base = { module: 'tarefas', base: { baseId: 'mls-102047', revisionId: '537525a4' } };

  const reasons: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { reasons.push(args.map(item => String(item)).join(' ')); };
  let entityAdded: ReturnType<typeof describeEffortFrom> | undefined;
  let processAdded: ReturnType<typeof describeEffortFrom> | undefined;
  let quietRule: ReturnType<typeof describeEffortFrom> | undefined;
  let quietData: ReturnType<typeof describeEffortFrom> | undefined;
  try {
    entityAdded = describeEffortFrom({
      ...base,
      item: { changeId: 'entity:Widget', kind: 'entity', op: 'added', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts', after: { title: 'Widget' } },
    }, pages);
    processAdded = describeEffortFrom({
      ...base,
      item: { changeId: 'process:avisar', kind: 'process', op: 'added', entity: '', source: 'l4/tarefas/workflows.defs.ts', after: { title: 'Avisar' } },
    }, pages);
    quietRule = describeEffortFrom(input({
      changeId: 'rule:naoExiste', kind: 'rule', op: 'changed', entity: '',
    }), contracts());
    quietData = describeEffortFrom({
      ...base,
      item: {
        changeId: 'entity:Widget', kind: 'entity', op: 'changed', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts',
        before: { initialData: { a: 1 } }, after: { initialData: { a: 2 } },
      },
    }, pages);
  } finally {
    console.info = original;
  }
  for (const row of [entityAdded, processAdded, quietRule, quietData]) {
    assert.equal(row?.status, 'computed');
    assert.deepEqual(row?.materialize, []);
  }
  assert.ok(reasons.some(line => line.includes('a new entity reaches the screens through its journeys')));
  assert.ok(reasons.some(line => line.includes('a process reaches the screens through its journeys')));
  assert.ok(reasons.some(line => line.includes('no route cites the rule; nothing to redo')));
  assert.ok(reasons.some(line => line.includes('entity Widget changed in initialData; no screen reads it')));

  const removedEntity = describeEffortFrom({
    ...base,
    item: { changeId: 'entity:Widget', kind: 'entity', op: 'removed', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts', before: { title: 'Widget' } },
  }, pages);
  assert.equal(removedEntity.status, 'computed');
  assert.equal(removedEntity.contract, 'change');
  assert.deepEqual(removedEntity.materialize.map(unit => unit.id), ['ficha', 'widget']);
  assert.deepEqual(removedEntity.regenerateDefs.map(unit => `${unit.kind}:${unit.id}`), [
    'page:ficha', 'contract:ficha', 'shared:ficha',
    'page:widget', 'contract:widget', 'shared:widget',
  ]);

  const related = describeEffortFrom({
    ...base,
    item: {
      changeId: 'entity:Widget', kind: 'entity', op: 'changed', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts',
      before: { relationships: [] }, after: { relationships: [{ to: 'Other' }] },
    },
  }, pages);
  assert.equal(related.status, 'computed');
  assert.equal(related.contract, 'keep');
  assert.deepEqual(related.materialize.map(unit => unit.id), ['ficha', 'widget']);
  assert.deepEqual(related.regenerateDefs, []);

  const structural = describeEffortFrom({
    ...base,
    item: {
      changeId: 'entity:Widget', kind: 'entity', op: 'changed', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts',
      before: { schemaVersion: '1' }, after: { schemaVersion: '2' },
    },
  }, pages);
  assert.equal(structural.status, 'abend');
  assert.equal(structural.abend?.reason, 'entity Widget changed in schemaVersion; Apply cannot plan it');

  const transitionItem: EffortInput = {
    ...base,
    item: {
      changeId: 'transition:archive', kind: 'transition', op: 'added', entity: 'Widget', source: 'l4/tarefas/ontology/Widget.defs.ts',
      after: { from: 'open', to: 'archived', by: 'member' },
    },
  };
  const request = effortPromptFrom(transitionItem, pages);
  assert.ok(request);
  assert.equal(request.prompt.includes('Widget.archive'), true);
  assert.equal(request.prompt.includes('open → archived'), true);
  assert.equal(request.prompt.includes('by member'), true);
  const finished = finishEffortFrom(transitionItem, pages, {
    pages: [{ page: 'widget', change: 'newAction' }], create: [], reason: 'the archive action is new',
  });
  assert.equal(finished.status, 'computed');
  assert.equal(finished.contract, 'change');
  assert.deepEqual(finished.materialize.map(unit => unit.id), ['widget']);
  assert.deepEqual(finished.regenerateDefs.map(unit => unit.kind), ['page', 'contract']);

  const unknownFile = describeEffortFrom(input({
    changeId: 'artifact:rules.defs.ts', kind: 'artifact', op: 'changed', entity: '',
  }), contracts());
  assert.equal(unknownFile.abend?.reason, 'l4 file rules.defs.ts is not a known kind; Apply cannot plan it');

  const noContracts = describeEffortFrom(input({
    changeId: 'rule:anotacaoObrigatoriaNoAtendimento', kind: 'rule', op: 'changed', entity: '',
  }), {});
  assert.equal(noContracts.abend?.reason, 'no generated L2 contracts for module agendaClinica');

  const badId = describeEffortFrom(input({
    changeId: 'rule-sem-prefixo', kind: 'rule', op: 'changed', entity: '',
  }), contracts());
  assert.equal(badId.status, 'abend');
  assert.equal(badId.abend?.reason.includes('rule-sem-prefixo'), true);
});

void test('an arrival answers empty with a reason; a connection and a changed rule stay as before', () => {
  const pages = contracts();
  const reasons: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { reasons.push(args.map(item => String(item)).join(' ')); };
  const rows: ReturnType<typeof describeEffortFrom>[] = [];
  try {
    for (const op of L4_DIFF_OPS) {
      rows.push(describeEffortFrom(input({
        changeId: 'inbound:aviso', kind: 'inbound', op, entity: '',
        before: op === 'added' ? undefined : { id: 'aviso' },
        after: op === 'removed' ? undefined : { id: 'aviso' },
      }), pages));
    }
  } finally {
    console.info = original;
  }
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.status, 'computed', row.item);
    assert.equal(row.abend, undefined, row.item);
    assert.deepEqual(row.materialize, []);
    assert.deepEqual(row.regenerateDefs, []);
    assert.deepEqual(row.create, []);
    assert.equal(reasons.some(line => line.startsWith(row.item) && line.includes('use case and the route')), true, row.item);
  }
  assert.equal(reasons.some(line => line.includes('not supported')), false);
  const connection = describeEffortFrom(input({
    changeId: 'connection:cm.listAgents', kind: 'connection', op: 'changed', entity: '',
    before: { id: 'cm.listAgents' }, after: { id: 'cm.listAgents' },
  }), pages);
  assert.equal(connection.status, 'computed');
  assert.deepEqual(connection.materialize, []);
  const rule = describeEffortFrom(input({
    changeId: 'rule:anotacaoObrigatoriaNoAtendimento', kind: 'rule', op: 'changed', entity: '',
  }), pages);
  assert.equal(rule.status, 'computed');
  assert.deepEqual(rule.materialize.map(unit => unit.id), ['agenda_diaria']);
});

void test('connection, plugin and externalSystem answer empty with a reason', () => {
  const pages = contracts();
  const reasons: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { reasons.push(args.map(item => String(item)).join(' ')); };
  const rows: ReturnType<typeof describeEffortFrom>[] = [];
  const cases: Array<[string, 'connection' | 'plugin' | 'externalSystem']> = [
    ['connection:cm.listAgents', 'connection'],
    ['plugin:stripe', 'plugin'],
    ['externalSystem:repoHost', 'externalSystem'],
  ];
  try {
    for (const [changeId, kind] of cases) {
      for (const op of L4_DIFF_OPS) {
        rows.push(describeEffortFrom(input({
          changeId, kind, op, entity: '',
          before: op === 'added' ? undefined : { id: changeId },
          after: op === 'removed' ? undefined : { id: changeId },
        }), pages));
      }
    }
  } finally {
    console.info = original;
  }
  assert.equal(rows.length, 9);
  for (const row of rows) {
    assert.equal(row.status, 'computed', row.item);
    assert.equal(row.abend, undefined, row.item);
    assert.deepEqual(row.materialize, []);
    assert.equal(reasons.some(line => line.startsWith(row.item)), true, row.item);
  }
  assert.ok(reasons.some(line => line.includes('connection:cm.listAgents') && line.includes('which are L1')));
  assert.ok(reasons.some(line => line.includes('plugin:stripe') && line.includes('which are L1')));
  const menu = reasons.filter(line => line.includes('externalSystem:repoHost') && line.includes('menu20') && line.includes('finalize70') && line.includes('external_systems'));
  assert.equal(menu.length, 3);
  assert.equal(menu.filter(line => line.includes('exists while the module has an outside system')).length, 2);
  assert.equal(menu.filter(line => line.includes('no outside system left')).length, 1);
  const outbound = describeEffortFrom(input({ changeId: 'outbound:aviso', kind: 'outbound', op: 'changed', entity: '' }), pages);
  assert.equal(outbound.status, 'computed');
});

void test('every kind and op abends only as a known user refusal', () => {
  const pages = contracts();
  const allowed = [
    'is not a known kind; Apply cannot plan it',
    'no generated L2 contracts for module ',
    'is malformed',
    'Apply cannot plan it',
    'needs a page choice by the model; it did not run',
  ];
  const changeIdOf = (kind: L4DiffKind): string => {
    if (kind === 'entity') return 'entity:Paciente';
    if (kind === 'field') return 'field:name';
    if (kind === 'transition') return 'transition:registrarAtendimento';
    if (kind === 'rule') return 'rule:naoExiste';
    if (kind === 'grant') return 'grant:alguem';
    if (kind === 'process') return 'process:avisar';
    if (kind === 'task') return 'task:avisar.ligar';
    if (kind === 'inbound') return 'inbound:aviso';
    if (kind === 'outbound') return 'outbound:aviso';
    if (kind === 'journey') return 'journey:criar';
    if (kind === 'step') return 'step:criar/abrir';
    return 'artifact:rules.defs.ts';
  };
  const entityOf = (kind: L4DiffKind): string => {
    if (kind === 'entity' || kind === 'field') return 'Paciente';
    if (kind === 'transition') return 'Consulta';
    return '';
  };
  for (const kind of L4_DIFF_KINDS) {
    for (const op of L4_DIFF_OPS) {
      const before = kind === 'entity' ? { title: 'A' } : op === 'added' ? undefined : { type: 'string', title: 'A' };
      const after = kind === 'entity' ? { title: 'B' } : op === 'removed' ? undefined : kind === 'field' && op === 'changed' ? { type: 'number', title: 'A' } : { type: 'number', title: 'B' };
      const row = describeEffortFrom(input({
        changeId: changeIdOf(kind), kind, op: op as L4DiffOp, entity: entityOf(kind), before, after,
      }), pages);
      if (row.status !== 'abend') {
        assert.equal(row.abend, undefined, `${kind} ${op}`);
        continue;
      }
      const reason = row.abend?.reason ?? '';
      assert.ok(allowed.some(piece => reason.includes(piece)), `${kind} ${op}: ${reason}`);
    }
  }
});

void test('describeEffort imports only helpers and the solution types, and does not write or fetch', () => {
  const text = readFileSync(new URL('./describeEffort.ts', import.meta.url), 'utf8');
  const allowed = ['/_102020_/l2/helpers/', '/_102035_/l2/solution/'];
  const specs = [
    ...text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g),
    ...text.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm),
    ...text.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g),
  ].map(match => match[1]);
  assert.ok(specs.length > 0);
  for (const spec of specs) assert.ok(allowed.some(prefix => spec.startsWith(prefix)), spec);
  for (const name of ['writeFile', 'writeJson', 'writeText', 'saveFile', 'fetch']) {
    assert.equal(new RegExp(`\\b${name}\\b`).test(text), false, name);
  }
});

const NO_L2_REASON = 'module telegram has no generated L2; the first generation reads the changed L4';

function telegramInput(item: Pick<L4DiffItem, 'changeId' | 'kind' | 'op' | 'entity' | 'before' | 'after'>): EffortInput {
  return {
    module: 'telegram',
    base: { baseId: 'mls-102047', revisionId: 'rev' },
    item: { ...item, source: 'l4/telegram/module.defs.ts' },
  };
}

void test('a module with no L2 file is an empty computed answer on every branch', async () => {
  const previous = mls.stor.files;
  mls.stor.files = {
    l4: { project: 102047, level: 4, status: 'active', folder: 'telegram', extension: '.defs.ts', shortName: 'module', getContent: async () => 'export {}' },
    otherModule: { project: 102047, level: 2, status: 'active', folder: 'outro', extension: '.ts', shortName: 'page', getContent: async () => 'export {}' },
    deleted: { project: 102047, level: 2, status: 'deleted', folder: 'telegram', extension: '.ts', shortName: 'old', getContent: async () => 'export {}' },
    prefix: { project: 102047, level: 2, status: 'active', folder: 'telegramExtra', extension: '.ts', shortName: 'x', getContent: async () => 'export {}' },
  } as unknown as typeof mls.stor.files;
  const branches: Array<Pick<L4DiffItem, 'changeId' | 'kind' | 'op' | 'entity' | 'before' | 'after'>> = [
    { changeId: 'artifact:journeys/index.defs.ts', kind: 'artifact', op: 'changed', entity: '' },
    { changeId: 'artifact:rules.defs.ts', kind: 'artifact', op: 'changed', entity: '' },
    { changeId: 'inbound:aviso', kind: 'inbound', op: 'added', entity: '' },
    { changeId: 'connection:cm.listAgents', kind: 'connection', op: 'changed', entity: '' },
    { changeId: 'plugin:stripe', kind: 'plugin', op: 'added', entity: '' },
    { changeId: 'externalSystem:repoHost', kind: 'externalSystem', op: 'removed', entity: '' },
    { changeId: 'entity:Tarefa', kind: 'entity', op: 'added', entity: 'Tarefa' },
    { changeId: 'process:avisar', kind: 'process', op: 'added', entity: '' },
    { changeId: 'grant:membro', kind: 'grant', op: 'changed', entity: '' },
    { changeId: 'field:title', kind: 'field', op: 'changed', entity: 'Tarefa', before: { title: 'A', type: 'string' }, after: { title: 'B', type: 'string' } },
    { changeId: 'journey:criar', kind: 'journey', op: 'removed', entity: '' },
    { changeId: 'step:criar/abrir', kind: 'step', op: 'changed', entity: '', before: { title: 'A' }, after: { title: 'B' } },
    { changeId: 'entity:Tarefa', kind: 'entity', op: 'changed', entity: 'Tarefa', before: { title: 'A' }, after: { title: 'B' } },
    { changeId: 'entity:Tarefa', kind: 'entity', op: 'removed', entity: 'Tarefa' },
    { changeId: 'transition:retomar', kind: 'transition', op: 'changed', entity: 'Tarefa' },
    { changeId: 'process:avisar', kind: 'process', op: 'changed', entity: '' },
    { changeId: 'task:avisar.ligar', kind: 'task', op: 'added', entity: '' },
    { changeId: 'outbound:aviso', kind: 'outbound', op: 'changed', entity: '' },
    { changeId: 'field:status', kind: 'field', op: 'changed', entity: 'Tarefa', before: { type: 'string' }, after: { type: 'number' } },
    { changeId: 'rule:nova', kind: 'rule', op: 'added', entity: '' },
    { changeId: 'rule:velha', kind: 'rule', op: 'removed', entity: '' },
    { changeId: 'rule:status', kind: 'rule', op: 'changed', entity: '' },
  ];
  const reasons: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { reasons.push(args.map(item => String(item)).join(' ')); };
  try {
    for (const item of branches) {
      const row = await describeEffort(telegramInput(item));
      assert.equal(row.status, 'computed', item.changeId);
      assert.equal(row.abend, undefined, item.changeId);
      assert.deepEqual(row.materialize, [], item.changeId);
      assert.deepEqual(row.regenerateDefs, [], item.changeId);
      assert.deepEqual(row.create, [], item.changeId);
      assert.equal(reasons.some(line => line === `${item.changeId} ${NO_L2_REASON}`), true, item.changeId);
    }
    assert.equal(await effortPrompt(telegramInput({ changeId: 'rule:nova', kind: 'rule', op: 'added', entity: '' })), null);
    const finished = await finishEffort(telegramInput({ changeId: 'rule:nova', kind: 'rule', op: 'added', entity: '' }), { pages: 'no' });
    assert.equal(finished.status, 'computed');
    assert.equal(finished.abend, undefined);
    assert.deepEqual(finished.materialize, []);
  } finally {
    console.info = original;
    mls.stor.files = previous;
  }
});

void test('an L2 file and no contracts still abends', async () => {
  const previous = mls.stor.files;
  mls.stor.files = {
    page: {
      project: 102047, level: 2, status: 'active', folder: 'telegram/web/pages', extension: '.ts', shortName: 'home',
      getContent: async () => 'export {}',
    },
  } as unknown as typeof mls.stor.files;
  try {
    const row = await describeEffort(telegramInput({
      changeId: 'rule:status', kind: 'rule', op: 'changed', entity: '',
    }));
    assert.equal(row.status, 'abend');
    assert.equal(row.abend?.reason, 'no generated L2 contracts for module telegram');
  } finally {
    mls.stor.files = previous;
  }
});

// ── d2_235: a journey file that differs only in its businessHash line ────────

const JOURNEY_ITEM = { changeId: 'artifact:journeys/checkAndActivateBot.defs.ts', kind: 'artifact', op: 'changed', entity: '' } as const;

function journeyText(hash: string, sentence = 'The admin checks the bot.'): string {
  return [
    'export const checkAndActivateBot = {',
    '  "id": "checkAndActivateBot",',
    `  "business": { "goal": "${sentence}" },`,
    `  "businessHash": "sha256:${hash}"`,
    '} as const;',
  ].join('\n');
}

void test('d2_235: a journey that differs only in the businessHash line has nothing to do, with a note', () => {
  const answer = describeEffortFrom(input(JOURNEY_ITEM), {}, { index: { before: journeyText('aaa'), after: journeyText('bbb') } });
  assert.equal(answer.status, 'computed');
  assert.deepEqual([answer.create, answer.regenerateDefs, answer.materialize, answer.remove, answer.runAgents], [[], [], [], [], []]);
  // with or without the trailing comma on the hash line
  const comma = journeyText('bbb').replace('"businessHash": "sha256:bbb"', '"businessHash": "sha256:bbb",');
  assert.equal(describeEffortFrom(input(JOURNEY_ITEM), {}, { index: { before: journeyText('aaa'), after: comma } }).status, 'computed');
});

void test('d2_235: the same journey with a sentence changed besides the hash stays an abend', () => {
  const answer = describeEffortFrom(input(JOURNEY_ITEM), {}, { index: { before: journeyText('aaa'), after: journeyText('bbb', 'The admin checks and activates the bot.') } });
  assert.equal(answer.status, 'abend');
  assert.equal(answer.abend?.reason, 'l4 file journeys/checkAndActivateBot.defs.ts is not a known kind; Apply cannot plan it');
});

void test('d2_235: a text missing on one side, or another file, stays an abend', () => {
  assert.equal(describeEffortFrom(input(JOURNEY_ITEM), {}, { index: { before: journeyText('aaa') } }).status, 'abend');
  assert.equal(describeEffortFrom(input(JOURNEY_ITEM), {}, { index: { after: journeyText('bbb') } }).status, 'abend');
  assert.equal(describeEffortFrom(input(JOURNEY_ITEM), {}).status, 'abend');
  const other = { changeId: 'artifact:rules.defs.ts', kind: 'artifact', op: 'changed', entity: '' } as const;
  assert.equal(describeEffortFrom(input(other), {}, { index: { before: journeyText('aaa'), after: journeyText('bbb') } }).status, 'abend');
});

void test('d2_235: describeEffort reads the journey text of the base and of the revision, and only that file', async () => {
  const previous = mls.stor.files;
  const file = (folder: string, shortName: string, text: string) => ({
    project: 102047, level: 4, status: 'active', folder, extension: '.defs.ts', shortName, getContent: async () => text,
  });
  const baseRoot = 'telegram/pipeline/releases/mls-102047/l4/journeys';
  const revRoot = 'telegram/pipeline/changes/change-1/revisions/rev-1/l4/journeys';
  mls.stor.files = {
    b1: file(baseRoot, 'checkAndActivateBot', journeyText('aaa')),
    a1: file(revRoot, 'checkAndActivateBot', journeyText('bbb')),
    b2: file(baseRoot, 'registerBot', 'only on the base side, never read'),
    l2: { project: 102047, level: 2, status: 'active', folder: 'telegram/web/shared', extension: '.defs.ts', shortName: 'bots', getContent: async () => '{}' },
  } as unknown as typeof mls.stor.files;
  const item = { ...JOURNEY_ITEM, source: 'journeys/checkAndActivateBot.defs.ts' };
  try {
    const row = await describeEffort({ module: 'telegram', base: { baseId: 'mls-102047', revisionId: 'rev-1' }, item });
    assert.equal(row.status, 'computed');
    assert.deepEqual(row.regenerateDefs, []);
    mls.stor.files = {
      b1: file(baseRoot, 'checkAndActivateBot', journeyText('aaa')),
      a1: file(revRoot, 'checkAndActivateBot', journeyText('bbb', 'Another sentence.')),
    l2: { project: 102047, level: 2, status: 'active', folder: 'telegram/web/shared', extension: '.defs.ts', shortName: 'bots', getContent: async () => '{}' },
    } as unknown as typeof mls.stor.files;
    const second = await describeEffort({ module: 'telegram', base: { baseId: 'mls-102047', revisionId: 'rev-1' }, item });
    assert.equal(second.status, 'abend');
  } finally {
    mls.stor.files = previous;
  }
});
