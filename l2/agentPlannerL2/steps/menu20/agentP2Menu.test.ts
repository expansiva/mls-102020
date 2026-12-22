/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { lintToolSchema } from '/_102025_/l2/toolSchemaLint.js';
import { createAgent } from '/_102020_/l2/agentPlannerL2/agentPlannerL2.js';
import { P2_STEP_HOOKS } from '/_102020_/l2/agentPlannerL2/helpers/p2Dispatch.js';
import {
  P2_MENU_DEVICE,
  ownerStepId,
  p2DraftFile,
  p2MenuFile,
  p2PipelineFile,
  readReadyL2Manifest,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import {
  afterP2MenuPromptStep,
  beforeP2MenuPromptStep,
  buildP2MenuHumanPrompt,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.js';
import {
  P2_MENU_SCHEMA_VERSION,
  buildP2MenuFile,
  buildP2MenuTool,
  withP2MenuEnums,
  collectRecordsKept,
  dropUnknownMenuIcons,
  menuActionCounts,
  menuCandidates,
  menuIconDropWarnings,
  normalizeMenuV2,
  parseP2Grants,
  readP2Processes,
  parsePreviousMenuTree,
  type MenuV2,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { validateP2Menu } from '/_102020_/l2/agentPlannerL2/steps/menu20/gate.js';
import {
  parseP2L4Sources,
  type P2L4Sources,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import type { P2ConfigNavigationItem } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import type { MenuPageNode, MenuPlacement, MenuStampedNode, PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';
import { MENU_PLACEMENTS } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L4_FIXTURE = path.join(HERE, '../workspaces20/fixtures/mensalidadesAcademia');
const WORKFLOWS_FIXTURE = path.join(HERE, 'fixtures/workflows.defs.ts');
const HIRING_FIXTURE = path.join(HERE, 'fixtures/hiringPipeline');
const COMPRAS_FIXTURE = path.join(HERE, 'fixtures/compras');
const LOCACAO_FIXTURE = path.join(HERE, 'fixtures/locacaoEquipamentos');
const MODULE_L4_ROOTS: Record<string, string> = {
  agendaClinica: path.join(HERE, 'fixtures/agendaClinica'),
  comandaRestaurante: path.join(HERE, 'fixtures/comandaRestaurante'),
  compras: COMPRAS_FIXTURE,
  controleEstoque: path.join(HERE, 'fixtures/controleEstoque'),
  financeiro: path.join(HERE, 'fixtures/financeiro'),
  hiringPipeline: HIRING_FIXTURE,
  inscricaoEvento: path.join(HERE, 'fixtures/inscricaoEvento'),
  locacaoEquipamentos: LOCACAO_FIXTURE,
  manutencaoFrota: path.join(HERE, 'fixtures/manutencaoFrota'),
  mensalidadesAcademia: L4_FIXTURE,
  ordenServicio: path.join(HERE, 'fixtures/ordenServicio'),
  reembolsoDespesas: path.join(HERE, 'fixtures/reembolsoDespesas'),
};
const DRAFT_PATH = path.join(HERE, 'fixtures/menu20-draft.json');
const HIRING_DRAFT_PATH = path.join(HERE, 'fixtures/hiringPipeline-draft.json');
const COMPRAS_DRAFT_PATH = path.join(HERE, 'fixtures/compras-draft.json');
const CANDIDATES_PATH = path.join(HERE, 'fixtures/candidates.json');
const SCHEMA_PATH = path.join(HERE, '../../schemas/menu.schema.json');
const PROJECT = 102047;
const MODULE = 'mensalidadesAcademia';

function extractDefsJson(source: string): unknown {
  const assignment = source.search(/export\s+const\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=/);
  const start = source.indexOf('{', Math.max(0, assignment));
  if (assignment < 0 || start < 0) throw new Error('no json object in defs');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') { inString = true; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(source.slice(start, index + 1));
    }
  }
  throw new Error('unbalanced defs json');
}

function readDefs(root: string, rel: string): unknown {
  return extractDefsJson(readFileSync(path.join(root, rel), 'utf8'));
}

function loadModuleSources(root: string, workflowsPath = path.join(root, 'workflows.defs.ts')): {
  sources: P2L4Sources;
  grants: ReturnType<typeof parseP2Grants>;
  processes: ReturnType<typeof readP2Processes>;
} {
  const journeyDir = path.join(root, 'journeys');
  const ontologyDir = path.join(root, 'ontology');
  const journeys = readdirSync(journeyDir)
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort()
    .map(name => readDefs(root, `journeys/${name}`));
  const ontologyEntities = readdirSync(ontologyDir)
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort()
    .map(name => readDefs(root, `ontology/${name}`));
  const moduleArtifact = readDefs(root, 'module.defs.ts') as { userLanguage?: string; moduleName?: string };
  const access = readDefs(root, 'access.defs.ts');
  const workflows = extractDefsJson(readFileSync(workflowsPath, 'utf8'));
  return {
    sources: parseP2L4Sources({
      moduleName: moduleArtifact.moduleName,
      userLanguage: moduleArtifact.userLanguage,
      journeyIndex: readDefs(root, 'journeys/index.defs.ts'),
      journeys,
      access,
      ontologyIndex: readDefs(root, 'ontology/index.defs.ts'),
      ontologyEntities,
    }),
    grants: parseP2Grants(access),
    processes: readP2Processes(workflows),
  };
}

function loadSources(): ReturnType<typeof loadModuleSources> {
  return loadModuleSources(L4_FIXTURE, WORKFLOWS_FIXTURE);
}

function loadAccessOntology(root: string): {
  sources: P2L4Sources;
  grants: ReturnType<typeof parseP2Grants>;
} {
  const ontologyDir = path.join(root, 'ontology');
  const ontologyEntities = readdirSync(ontologyDir)
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort()
    .map(name => readDefs(root, `ontology/${name}`));
  const moduleArtifact = readDefs(root, 'module.defs.ts') as { userLanguage?: string; moduleName?: string };
  const access = readDefs(root, 'access.defs.ts');
  return {
    sources: parseP2L4Sources({
      moduleName: moduleArtifact.moduleName,
      userLanguage: moduleArtifact.userLanguage,
      journeyIndex: { journeys: [] },
      journeys: [],
      access,
      ontologyIndex: readDefs(root, 'ontology/index.defs.ts'),
      ontologyEntities,
    }),
    grants: parseP2Grants(access),
  };
}

function loadDraft(): unknown {
  const raw = JSON.parse(readFileSync(DRAFT_PATH, 'utf8')) as { meta: Record<string, unknown> };
  raw.meta.placements = mensalidadesPlacements();
  stampEmptyPageIcons(raw);
  return raw;
}

/** Fixture answers predate placements and page icons. The model response still has to carry both keys. */
function readMenuResponse(file: string): unknown {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { meta: Record<string, unknown> };
  if (!Object.prototype.hasOwnProperty.call(raw.meta, 'placements')) raw.meta.placements = [];
  stampEmptyPageIcons(raw);
  return raw;
}

function stampEmptyPageIcons(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(stampEmptyPageIcons);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const node = value as Record<string, unknown>;
  if (node.kind === 'page' && !Object.prototype.hasOwnProperty.call(node, 'icon')) node.icon = '';
  if (node.children) stampEmptyPageIcons(node.children);
  if (node.tree) stampEmptyPageIcons(node.tree);
}

function pagesForActor(draft: MenuV2, actorRef: string): string[] {
  const byId = new Map<string, MenuV2['tree'][number]>();
  const index = (nodes: readonly MenuV2['tree'][number][]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      if (node.kind === 'hub' || node.kind === 'group') index(node.children);
    }
  };
  index(draft.tree);
  const out: string[] = [];
  const seen = new Set<string>();
  const collect = (node: MenuV2['tree'][number]) => {
    if (node.kind === 'page') {
      if (!seen.has(node.id)) {
        seen.add(node.id);
        out.push(node.id);
      }
      return;
    }
    node.children.forEach(collect);
  };
  for (const id of draft.authorities[`actor:${actorRef}`] || []) {
    const node = byId.get(id);
    if (node) collect(node);
  }
  return out;
}

/** Keeps gate fixtures green: one structural place per journey, with no UX preference. */
function coverPlacements(draft: MenuV2, journeys: readonly { journeyId: string; actorRef: string }[]): void {
  draft.meta.placements = journeys.filter(journey => journey.journeyId).map(journey => {
    const visible = pagesForActor(draft, journey.actorRef);
    const mapped = draft.meta.journeys[journey.journeyId] || [];
    const pageId = mapped.find(id => visible.includes(id)) || visible[0];
    if (!pageId) throw new Error(`no page for ${journey.journeyId} × ${journey.actorRef}`);
    return {
      journeyId: journey.journeyId,
      actorRef: journey.actorRef,
      placement: 'screenAction',
      pageId,
      reason: 'Fixture cover.',
    };
  });
}

function draftFromGeneratedMenu(raw: unknown): MenuV2 {
  const root = raw as Record<string, unknown>;
  const meta = (root.meta || {}) as Record<string, unknown>;
  return {
    tree: parsePreviousMenuTree(raw),
    authorities: (root.authorities || {}) as Record<string, string[]>,
    meta: {
      journeys: (meta.journeys || {}) as Record<string, string[]>,
      processes: (meta.processes || {}) as Record<string, string[]>,
      // Menus generated before p2_30 have no meta.records.
      records: (meta.records || {}) as Record<string, string[]>,
    },
  };
}

function loadSchema(): Record<string, unknown> {
  return JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')) as Record<string, unknown>;
}

function collectActions(nodes: readonly MenuStampedNode[]): string[] {
  const out: string[] = [];
  const walk = (list: readonly MenuStampedNode[]) => {
    for (const node of list) {
      out.push(node.action);
      if (node.kind === 'hub' || node.kind === 'group') walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

function firstPage(draft: MenuV2): MenuPageNode {
  const hub = draft.tree[0];
  assert.equal(hub.kind, 'hub');
  if (hub.kind !== 'hub') throw new Error('expected hub');
  const page = hub.children[0];
  assert.equal(page.kind, 'page');
  if (page.kind !== 'page') throw new Error('expected page');
  return page;
}

function requiredIncludesAllProperties(schema: unknown, pathName = '$'): string[] {
  const issues: string[] = [];
  const walk = (node: unknown, at: string) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    const record = node as Record<string, unknown>;
    if (record.type === 'object' && isRecord(record.properties)) {
      const required = Array.isArray(record.required) ? record.required.map(String) : [];
      for (const key of Object.keys(record.properties)) {
        const prop = record.properties[key];
        const unique = isRecord(prop) && (prop.const !== undefined || (Array.isArray(prop.enum) && prop.enum.length === 1));
        if (unique && !required.includes(key)) issues.push(`${at}.${key} is optional with a single allowed value`);
        walk(prop, `${at}.${key}`);
      }
    }
    if (isRecord(record.$defs)) {
      for (const [key, def] of Object.entries(record.$defs)) walk(def, `${at}.$defs.${key}`);
    }
    if (record.items) walk(record.items, `${at}.items`);
    if (Array.isArray(record.oneOf)) record.oneOf.forEach((item, index) => walk(item, `${at}.oneOf[${index}]`));
  };
  walk(schema, pathName);
  return issues;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

type Stored = {
  project: number; level: number; folder: string; shortName: string; extension: string;
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};
type Host = { files: Record<string, Stored>; deleted: string[] };

function keyOf(info: { project: number | string; level: number | string; folder: string; shortName: string; extension: string }): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function seed(host: Host, opts: { project?: number; level?: number; folder: string; shortName: string; extension?: string; content: string }): Stored {
  const file: Stored = {
    project: opts.project ?? PROJECT,
    level: opts.level ?? 4,
    folder: opts.folder,
    shortName: opts.shortName,
    extension: opts.extension ?? '.defs.ts',
    status: 'changed',
    versionRef: '1',
    content: opts.content,
    getValueInfo: async () => ({ content: file.content }),
    getContent: async () => file.content,
  };
  host.files[keyOf(file)] = file;
  return file;
}

function installHost(): Host {
  const host: Host = { files: {}, deleted: [] };
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {} },
    stor: {
      files: host.files,
      getKeyToFile: keyOf,
      // New files (the raw LLM answers, d2_69) are created like the browser does.
      addOrUpdateFile: (info: { project: number; level: number; folder: string; shortName: string; extension: string; source?: string }) => seed(host, {
        project: info.project, level: info.level, folder: info.folder, shortName: info.shortName, extension: info.extension, content: info.source || '',
      }),
      localStor: {
        setContent: async (file: Stored, value: { content: string }) => { file.content = value.content; },
        listFolder: () => [],
        deleteFile: (file: Stored) => {
          host.deleted.push(`${file.folder}/${file.shortName}`);
          const stored = host.files[keyOf(file)];
          if (stored) stored.status = 'deleted';
        },
      },
    },
  };
  return host;
}

function seedAgentFiles(host: Host): void {
  seed(host, {
    project: 102020, level: 2, folder: 'agentPlannerL2/skills', shortName: 'menu', extension: '.md',
    content: readFileSync(path.join(HERE, '../../skills/menu.md'), 'utf8'),
  });
  seed(host, {
    project: 102020, level: 2, folder: 'agentPlannerL2/steps/menu20', shortName: 'prompt', extension: '.md',
    content: readFileSync(path.join(HERE, 'prompt.md'), 'utf8'),
  });
  seed(host, {
    project: 102020, level: 2, folder: 'agentPlannerL2/schemas', shortName: 'menu.schema', extension: '.json',
    content: readFileSync(SCHEMA_PATH, 'utf8'),
  });
}

function seedL4(host: Host): void {
  const put = (folder: string, shortName: string, rel: string, extension = '.defs.ts', root = L4_FIXTURE) => {
    seed(host, { folder, shortName, extension, content: readFileSync(path.join(root, rel), 'utf8') });
  };
  put(MODULE, 'module', 'module.defs.ts');
  put(MODULE, 'access', 'access.defs.ts');
  put(MODULE, 'workflows', 'workflows.defs.ts', '.defs.ts', path.dirname(WORKFLOWS_FIXTURE));
  put(`${MODULE}/journeys`, 'index', 'journeys/index.defs.ts');
  for (const name of readdirSync(path.join(L4_FIXTURE, 'journeys')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${MODULE}/journeys`, name.replace(/\.defs\.ts$/, ''), `journeys/${name}`);
  }
  put(`${MODULE}/ontology`, 'index', 'ontology/index.defs.ts');
  for (const name of readdirSync(path.join(L4_FIXTURE, 'ontology')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${MODULE}/ontology`, name.replace(/\.defs\.ts$/, ''), `ontology/${name}`);
  }
}

function seedPipeline(host: Host, extra: Record<string, unknown> = {}): void {
  const pipeline = {
    schemaVersion: '2026-09-18-p2-pipeline-v2',
    flowId: 'agentPlannerL2',
    moduleName: MODULE,
    status: 'inProgress',
    steps: { entry10: { status: 'approved', updatedAt: '2026-09-18T10:30:00.000Z' } },
    thread: 'mensalidadesAcademia-20260918201156',
    round: 1,
    messageFile: 'l4/mensalidadesAcademia/pool/l2/20260918201156_mensalidadesAcademia-20260918201156_1.json',
    sourceMessages: ['20260918201156_mensalidadesAcademia-20260918201156_1.json'],
    webDir: 'empty-left: deleteFile does not remove directories',
    updatedAt: '2026-09-18T10:30:00.000Z',
    ...extra,
  };
  seed(host, {
    level: 4,
    folder: `${MODULE}/pool/l2`,
    shortName: 'pipeline',
    extension: '.json',
    content: `${JSON.stringify(pipeline, null, 2)}\n`,
  });
  seed(host, {
    level: 4,
    folder: `${MODULE}/pool/l2`,
    shortName: 'menu20-draft',
    extension: '.json',
    content: '{}\n',
  });
  seed(host, {
    folder: `${MODULE}/pool/l2/${P2_MENU_DEVICE}`,
    shortName: 'menu',
    extension: '.json',
    content: '',
  });
}

function agentMeta(): IAgentMeta {
  return {
    agentName: 'agentPlannerL2',
    agentProject: 102020,
    agentFolder: 'agentPlannerL2',
    agentDescription: 'test',
    visibility: 'public',
  };
}

function contextWith(step: mls.msg.AIAgentStep, payload?: unknown): mls.msg.ExecutionContext {
  const root: mls.msg.AIAgentStep = {
    type: 'agent',
    stepId: 1,
    interaction: null,
    stepTitle: `plan l2 ${MODULE}`,
    status: 'waiting_human_input',
    nextSteps: [step],
    agentName: 'agentPlannerL2',
    prompt: '',
    rags: [],
    planning: { planId: 'root', dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  };
  if (payload !== undefined) {
    step.interaction = { payload: [payload] } as mls.msg.AIInteraction;
  }
  return {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: { moduleName: MODULE } } },
  } as unknown as mls.msg.ExecutionContext;
}

function menuStep(): mls.msg.AIAgentStep {
  return {
    type: 'agent',
    stepId: 20,
    interaction: null,
    stepTitle: 'Menu',
    status: 'waiting_human_input',
    nextSteps: [],
    agentName: 'agentPlannerL2',
    prompt: JSON.stringify({ planId: 'menu20', moduleName: MODULE, thread: 't', file: 'f' }),
    rags: [],
    planning: { planId: 'menu20', dependsOn: ['entry10-done'], executionMode: 'sequential', executionHost: 'client' },
  };
}

void test('normalizeMenuV2 accepts the mensalidadesAcademia v2 fixture', () => {
  const draft = normalizeMenuV2(loadDraft());
  assert.equal(draft.tree[0].kind, 'hub');
  assert.equal(draft.tree[0].id, 'aluno');
  assert.deepEqual(Object.keys(draft.authorities), ['actor:recepcao', 'actor:gerencia', 'actor:aluno']);
  assert.deepEqual(draft.meta.processes.lembrarGeracaoMensalidades, ['painel', 'mensalidades_mes']);
  const painel = draft.tree.find(node => node.id === 'painel');
  assert.equal(painel?.kind, 'page');
  if (painel?.kind === 'page') {
    assert.ok(painel.organisms.some(organism => organism.kind === 'alerts'));
  }
});

void test('normalizeMenuV2 rejects each shape violation', () => {
  const valid = loadDraft() as Record<string, unknown>;
  const page = (((valid.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] as Record<string, unknown>;

  assert.throws(() => normalizeMenuV2({ ...valid, extra: true }), /unexpected field 'extra'/);

  const withText = { ...page, text: 'no' };
  const treeText = structuredClone(valid);
  (((treeText.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] = withText;
  assert.throws(() => normalizeMenuV2(treeText), /unexpected field 'text'/);

  const withChildren = { ...page, children: [] };
  const treeChildren = structuredClone(valid);
  (((treeChildren.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] = withChildren;
  assert.throws(() => normalizeMenuV2(treeChildren), /unexpected field 'children'/);

  const hub = (valid.tree as unknown[])[0] as Record<string, unknown>;
  const hubOrganisms = { ...hub, organisms: [] };
  const treeOrg = structuredClone(valid);
  (treeOrg.tree as unknown[])[0] = hubOrganisms;
  assert.throws(() => normalizeMenuV2(treeOrg), /unexpected field 'organisms'/);

  const withContext = { ...page, context: 'Aluno' };
  const treeContext = structuredClone(valid);
  (((treeContext.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] = withContext;
  assert.throws(() => normalizeMenuV2(treeContext), /unexpected field 'context'/);

  const badKind = structuredClone(valid);
  ((badKind.tree as unknown[])[0] as Record<string, unknown>).kind = 'place';
  assert.throws(() => normalizeMenuV2(badKind), /must be hub, page or group/);

  const emptyOrg = structuredClone(valid);
  const emptyPage = (((emptyOrg.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] as Record<string, unknown>;
  (emptyPage.organisms as Record<string, unknown>[])[0] = { kind: 'detail', text: '' };
  assert.throws(() => normalizeMenuV2(emptyOrg), /must be a non-empty string/);

  const missing = { ...page };
  delete missing.organisms;
  const treeMissing = structuredClone(valid);
  (((treeMissing.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] = missing;
  assert.throws(() => normalizeMenuV2(treeMissing), /missing field 'organisms'/);

  const withAction = { ...page, action: 'new' };
  const treeAction = structuredClone(valid);
  (((treeAction.tree as unknown[])[0] as Record<string, unknown>).children as unknown[])[0] = withAction;
  assert.throws(() => normalizeMenuV2(treeAction), /unexpected field 'action'/);

  const camel = structuredClone(valid);
  ((camel.tree as unknown[])[0] as Record<string, unknown>).id = 'alunoHub';
  assert.throws(() => normalizeMenuV2(camel), /must be snake_case/);

  const badProcess = structuredClone(valid);
  (badProcess.meta as Record<string, unknown>).processes = { 'Lembrar': [] };
  assert.throws(() => normalizeMenuV2(badProcess), /must be lowerCamel/);

  const withEntities = structuredClone(valid);
  (withEntities.meta as Record<string, unknown>).entities = {};
  assert.throws(() => normalizeMenuV2(withEntities), /unexpected field 'entities'/);
});

void test('normalizeMenuV2 accepts the tool array form of authorities and journeys', () => {
  const objectForm = normalizeMenuV2(loadDraft());
  const arrayForm = normalizeMenuV2({
    tree: objectForm.tree,
    authorities: [
      { actorRef: 'recepcao', nodes: ['aluno', 'mensalidades_mes'] },
      { actorRef: 'gerencia', nodes: ['painel', 'mensalidades_mes', 'aluno'] },
      { actorRef: 'aluno', nodes: ['aluno'] },
    ],
    meta: {
      journeys: [
        { journeyId: 'matricularAluno', pages: ['matricula_aluno'] },
        { journeyId: 'registrarPagamentoMensalidade', pages: ['mensalidades_aluno'] },
        { journeyId: 'gerarMensalidadesDoMes', pages: ['mensalidades_mes'] },
        { journeyId: 'acompanharIndicadoresAcademia', pages: ['painel'] },
        { journeyId: 'cancelarPropriaMatricula', pages: ['matricula_aluno'] },
      ],
      processes: [
        { processId: 'lembrarGeracaoMensalidades', pages: ['painel', 'mensalidades_mes'] },
      ],
      records: [],
      placements: mensalidadesPlacements(),
    },
  });
  assert.deepEqual(arrayForm, objectForm);
  const draft = loadDraft() as { meta: Record<string, unknown> };
  const recordsArray = normalizeMenuV2({ ...draft, meta: { ...draft.meta, records: [{ entityId: 'Plano', pages: ['planos'] }] } });
  assert.deepEqual(recordsArray.meta.records, { Plano: ['planos'] });
  assert.throws(() => normalizeMenuV2({ ...draft, meta: { ...draft.meta, records: [{ entityId: 'plano', pages: ['planos'] }] } }), /l4 entity id/u);
});

void test('menuCandidates from the mensalidadesAcademia l4 fixture is byte-for-byte the golden file', () => {
  const loaded = loadSources();
  const got = menuCandidates(loaded.sources, loaded.grants, loaded.processes);
  const serialized = `${JSON.stringify({ hubs: got.hubs, pages: got.pages }, null, 2)}\n`;
  assert.equal(serialized, readFileSync(CANDIDATES_PATH, 'utf8'));
  assert.deepEqual(got.hubs, [{ entityRef: 'Aluno', actorRefs: ['aluno'] }]);
  assert.ok(got.pages.some(page => page.candidateId === 'gerenciaMensalidadeCommand'));
});

void test('accepted mensalidadesAcademia menu draft passes the gate', () => {
  const loaded = loadSources();
  const draft = normalizeMenuV2(loadDraft());
  const gate = validateP2Menu(draft, loaded);
  assert.equal(gate.ok, true, gate.issues.map(issue => `${issue.code}: ${issue.message}`).join('\n'));
  assert.deepEqual(gate.issues.filter(issue => issue.severity === 'warning'), []);
  assert.ok(draft.meta.processes.lembrarGeracaoMensalidades.length > 0);
  for (const journey of loaded.sources.journeys) {
    assert.ok(Object.prototype.hasOwnProperty.call(draft.meta.journeys, journey.journeyId), `missing journey ${journey.journeyId}`);
    assert.ok(draft.meta.journeys[journey.journeyId].length > 0, `empty journey ${journey.journeyId}`);
  }
});

void test('gate rejects empty hub, duplicate id, unknown actor, unknown organism; unmapped journey is a warning', () => {
  const loaded = loadSources();

  const emptyHub = structuredClone(normalizeMenuV2(loadDraft()));
  assert.equal(emptyHub.tree[0].kind, 'hub');
  if (emptyHub.tree[0].kind === 'hub') emptyHub.tree[0].children = [];
  assert.ok(validateP2Menu(emptyHub, loaded).issues.some(issue => issue.code === 'P2_MENU_HUB_EMPTY'));

  const dup = structuredClone(normalizeMenuV2(loadDraft()));
  dup.tree[1].id = 'aluno';
  assert.ok(validateP2Menu(dup, loaded).issues.some(issue => issue.code === 'P2_MENU_ID_DUPLICATE'));

  const unknownActor = structuredClone(normalizeMenuV2(loadDraft()));
  unknownActor.authorities['actor:fantasma'] = ['painel'];
  assert.ok(validateP2Menu(unknownActor, loaded).issues.some(issue => issue.code === 'P2_MENU_ACTOR_UNKNOWN'));

  const badOrganism = structuredClone(normalizeMenuV2(loadDraft()));
  const page = firstPage(badOrganism);
  (page.organisms[0] as { kind: string }).kind = 'widget';
  assert.ok(validateP2Menu(badOrganism, loaded).issues.some(issue => issue.code === 'P2_MENU_ORGANISM_KIND'));

  const unused = structuredClone(normalizeMenuV2(loadDraft()));
  unused.meta.journeys.acompanharIndicadoresAcademia = [];
  const unusedGate = validateP2Menu(unused, loaded);
  assert.equal(unusedGate.ok, true);
  assert.ok(unusedGate.issues.some(issue => issue.severity === 'warning' && issue.code === 'P2_MENU_JOURNEY_UNMAPPED'));
});

void test('d2_67: menu ids the code knows are enums of the tool schema, still provider-clean', () => {
  const loaded = loadSources();
  const limited = withP2MenuEnums(loadSchema(), loaded.sources, loaded.grants, loaded.processes) as { $defs: Record<string, { properties: Record<string, { enum?: string[] }> }> };
  assert.deepEqual(limited.$defs.authority.properties.actorRef.enum, loaded.sources.actors.map(actor => actor.actorId));
  assert.deepEqual(limited.$defs.journeyPages.properties.journeyId.enum, loaded.sources.journeys.map(journey => journey.journeyId));
  const entityIds = loaded.sources.entities.map(entity => entity.entityId);
  assert.deepEqual(limited.$defs.hubNode1.properties.context.enum, entityIds);
  assert.deepEqual(limited.$defs.hubNode2.properties.context.enum, entityIds);
  assert.deepEqual(limited.$defs.recordPages.properties.entityId.enum, collectRecordsKept(loaded.sources, loaded.grants).map(row => row.entityRef));
  assert.equal(lintToolSchema(JSON.stringify(buildP2MenuTool(limited).function.parameters)), null);
  assert.equal('enum' in (loadSchema() as typeof limited).$defs.authority.properties.actorRef, false);
});

void test('menu20 tool schema is provider-clean and has no optional single-value fields', () => {
  const schema = loadSchema();
  const tool = buildP2MenuTool(schema);
  assert.equal(tool.function.name, 'submitP2Menu');
  assert.equal(lintToolSchema(JSON.stringify(tool.function.parameters)), null);
  assert.deepEqual(requiredIncludesAllProperties(schema), []);
  assert.deepEqual(requiredIncludesAllProperties(tool.function.parameters), []);
  const defs = schema.$defs as Record<string, { properties?: Record<string, unknown> }>;
  const hasProp = (value: unknown, key: string): boolean => isRecord(value) && key in value;
  assert.equal(hasProp(defs.hubNode1.properties, 'action'), false);
  assert.equal(hasProp(defs.hubNode2.properties, 'action'), false);
  assert.equal(hasProp(defs.pageNode.properties, 'action'), false);
  assert.equal(hasProp(defs.groupNode1.properties, 'action'), false);
  assert.equal(hasProp(defs.groupNode2.properties, 'action'), false);
  assert.equal(hasProp(schema.properties, 'device'), false);
  assert.equal(hasProp(defs.meta.properties, 'removed'), false);
  assert.equal(hasProp(defs.meta.properties, 'entities'), false);
});

void test('createAgent registers menu20 on the dispatch table', () => {
  createAgent();
  assert.equal(P2_STEP_HOOKS.menu20?.beforePromptStep, beforeP2MenuPromptStep);
  assert.equal(ownerStepId('menu20-repair-1'), 'menu20');
});

void test('beforePromptStep emits prompt_ready with candidates labelled as not the answer', async () => {
  const host = installHost();
  seedAgentFiles(host);
  seedL4(host);
  seedPipeline(host);
  const step = menuStep();
  const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
  assert.equal(intents.length, 1);
  assert.equal(intents[0].type, 'prompt_ready');
  const ready = intents[0] as mls.msg.AgentIntentPromptReady;
  assert.match(String(ready.humanPrompt || ''), /candidates, not the answer/);
  assert.match(String(ready.humanPrompt || ''), /What this actor must see, beyond journeys/);
  assert.match(String(ready.humanPrompt || ''), /gerenciaMensalidadeCommand/);
  assert.match(String(ready.humanPrompt || ''), /"entityRef": "Aluno"/);
  assert.match(String(ready.systemPrompt || ''), /submitP2Menu/);
  assert.match(String(ready.systemPrompt || ''), /records kept by this module and who is granted on them/);
  assert.doesNotMatch(String(ready.systemPrompt || ''), /a record an actor maintains/);
  assert.equal(ready.tools?.[0]?.function.name, 'submitP2Menu');
  assert.doesNotMatch(String(ready.systemPrompt || ''), /Matrículas/);
  assert.doesNotMatch(String(ready.systemPrompt || ''), /recepcao/);
});

void test('afterPromptStep schedules repair when the gate fails', async () => {
  const host = installHost();
  seedAgentFiles(host);
  seedL4(host);
  seedPipeline(host);
  const step = menuStep();
  const bad = {
    type: 'flexible',
    result: {
      tree: [{
        id: 'only',
        kind: 'hub',
        label: 'Only',
        context: 'Aluno',
        text: 'picks a student',
        children: [],
      }],
      authorities: { 'actor:recepcao': ['only'] },
      meta: { journeys: {}, processes: {} },
    },
  };
  const intents = await afterP2MenuPromptStep(agentMeta(), contextWith(step, bad), step, step, 1);
  const add = intents.find(intent => intent.type === 'add-step') as mls.msg.AgentIntentAddStep | undefined;
  assert.ok(add, `intents: ${intents.map(intent => `${intent.type}:${(intent as { traceMsg?: string }).traceMsg ?? ''}`).join(',')}`);
  assert.equal((add.step as mls.msg.AIAgentStep).planning?.planId, 'menu20-repair-1');
  const draft = host.files[keyOf(p2DraftFile(MODULE, 'menu20'))];
  assert.ok(draft, 'gate failure still writes the draft');
  assert.notEqual(draft.content.trim(), '');
  assert.equal(host.files[keyOf(p2MenuFile(MODULE))].content, '');
  assert.equal(JSON.parse(host.files[keyOf(p2PipelineFile(MODULE))].content).status, 'inProgress');
});

void test('d2_69: each menu20 answer is kept raw before validation; a refused answer and its repair are two attempts', async () => {
  const host = installHost();
  seedAgentFiles(host);
  seedL4(host);
  seedPipeline(host);
  seed(host, {
    folder: `${MODULE}/pool/l2`, shortName: '20260918201156_mensalidadesAcademia-20260918201156_1', extension: '.json',
    content: readFileSync(path.join(HERE, '../entry10/fixtures/pool-l2-20260918201156.json'), 'utf8'),
  });
  const responseKey = (attempt: string) => keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2/responses/menu20`, shortName: `menu-${attempt}`, extension: '.json' });
  // No LLM answer yet: nothing is kept.
  const asked = menuStep();
  await beforeP2MenuPromptStep(agentMeta(), contextWith(asked), asked, asked, 1);
  assert.equal(Object.keys(host.files).some(key => key.includes('/responses/')), false);

  const refused = { type: 'flexible', result: { tree: [{ id: 'only', kind: 'hub', label: 'Only', context: 'Aluno', text: 'picks a student', children: [] }], authorities: { 'actor:recepcao': ['only'] }, meta: { journeys: {}, processes: {}, records: {} } } };
  const first = menuStep();
  await afterP2MenuPromptStep(agentMeta(), contextWith(first, refused), first, first, 1);
  const repair = { ...menuStep(), prompt: JSON.stringify({ planId: 'menu20-repair-1', moduleName: MODULE, repairAttempt: 1, gateFeedback: 'x', thread: 't', file: 'f' }) };
  const accepted = { type: 'flexible', result: loadDraft() };
  const second = await afterP2MenuPromptStep(agentMeta(), contextWith(repair, accepted), repair, repair, 1);
  assert.ok(second.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done'));

  const one = JSON.parse(host.files[responseKey('1')].content) as { attempt: string; raw: unknown; verdict: string };
  const two = JSON.parse(host.files[responseKey('2')].content) as { attempt: string; raw: unknown; verdict: string };
  assert.deepEqual(one.raw, refused);
  assert.deepEqual(two.raw, accepted);
  assert.equal(one.attempt, '1');
  assert.notEqual(one.verdict, 'accepted');
  assert.ok(one.verdict.length > 0);
  assert.equal(two.verdict, 'accepted');
});

void test('afterPromptStep approves the draft, overwrites menu.json and leaves pool messages', async () => {
  const host = installHost();
  seedAgentFiles(host);
  seedL4(host);
  seedPipeline(host);
  const poolShort = '20260918201156_mensalidadesAcademia-20260918201156_1';
  const poolContent = readFileSync(path.join(HERE, '../entry10/fixtures/pool-l2-20260918201156.json'), 'utf8');
  seed(host, {
    folder: `${MODULE}/pool/l2`,
    shortName: poolShort,
    extension: '.json',
    content: poolContent,
  });
  const step = menuStep();
  const payload = { type: 'flexible', result: loadDraft() };
  const first = await afterP2MenuPromptStep(agentMeta(), contextWith(step, payload), step, step, 1);
  assert.ok(first.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done'));
  const firstWritten = JSON.parse(host.files[keyOf(p2MenuFile(MODULE))].content) as {
    schemaVersion: string;
    device: string;
    tree: MenuStampedNode[];
    meta: { removed: unknown[] };
  };
  assert.equal(firstWritten.schemaVersion, P2_MENU_SCHEMA_VERSION);
  assert.equal(firstWritten.device, P2_MENU_DEVICE);
  assert.ok(Array.isArray(firstWritten.tree));
  assert.deepEqual(firstWritten.meta.removed, []);
  assert.ok(collectActions(firstWritten.tree).every(action => action === 'new'));
  const approved = JSON.parse(host.files[keyOf(p2PipelineFile(MODULE))].content) as {
    status: string;
    sourceMessages: string[];
    warnings: string[];
    device: string;
    previousMenu?: string;
    actionCounts: { new: number; change: number; keep: number; remove: number };
    steps: { menu20: { status: string }; entry10: { status: string } };
  };
  assert.equal(approved.steps.entry10.status, 'approved');
  assert.equal(approved.steps.menu20.status, 'approved');
  assert.equal(approved.status, 'inProgress');
  assert.equal(approved.sourceMessages[0], '20260918201156_mensalidadesAcademia-20260918201156_1.json');
  assert.deepEqual(approved.warnings, []);
  assert.equal(approved.device, P2_MENU_DEVICE);
  assert.equal('previousMenu' in approved, false);
  assert.ok(approved.actionCounts.new > 0);
  assert.equal(approved.actionCounts.keep, 0);
  assert.equal(approved.actionCounts.change, 0);
  assert.equal(approved.actionCounts.remove, 0);

  const step2 = menuStep();
  const again = await afterP2MenuPromptStep(agentMeta(), contextWith(step2, payload), step2, step2, 1);
  assert.ok(again.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done'));
  const secondWritten = JSON.parse(host.files[keyOf(p2MenuFile(MODULE))].content) as {
    schemaVersion: string;
    tree: MenuStampedNode[];
    meta: { removed: unknown[] };
  };
  assert.equal(secondWritten.schemaVersion, P2_MENU_SCHEMA_VERSION);
  assert.ok(collectActions(secondWritten.tree).every(action => action === 'new'));
  assert.deepEqual(secondWritten.meta.removed, []);
  const secondPipeline = JSON.parse(host.files[keyOf(p2PipelineFile(MODULE))].content) as {
    previousMenu?: string;
    actionCounts: { new: number; change: number; keep: number; remove: number };
  };
  assert.equal('previousMenu' in secondPipeline, false);
  assert.equal(secondPipeline.actionCounts.new, collectActions(secondWritten.tree).length);
  assert.equal(secondPipeline.actionCounts.keep, 0);
  assert.equal(host.files[keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2`, shortName: poolShort, extension: '.json' })].content, poolContent);
});

void test('menu20 prompt: home organisms only from beyond-journeys sources', () => {
  const prompt = readFileSync(path.join(HERE, 'prompt.md'), 'utf8');
  assert.match(prompt, /what this actor must see, beyond journeys/);
  assert.match(prompt, /`summary` \/ `highlights` only from derived fields and `ddm` entities/);
  assert.match(prompt, /`alerts` only from alert stages/);
  assert.match(prompt, /`inbox` only from human stages waiting for that actor/);
  assert.match(prompt, /If the block has nothing for a kind, do not emit that organism/);
  assert.equal(prompt.includes('Never write text stating that something is absent'), false);
  assert.match(prompt, /that actor has no home: their entry is their first work page/);
  assert.match(prompt, /condition on data \/ derived \/ `ddm` → `summary` \/ `highlights`/);
  assert.match(prompt, /recurring scheduled duty → `alerts`/);
  assert.match(prompt, /human stage waiting for the actor → `inbox`/);
  assert.equal(prompt.includes('→ `timeline`'), false);
  assert.equal(prompt.includes("The actor's home is three derived organisms"), false);
});

void test('human prompt carries journeys, grants, processes and candidates', () => {
  const loaded = loadSources();
  const human = buildP2MenuHumanPrompt({ menuSources: { sources: loaded.sources, grants: loaded.grants, processes: loaded.processes, externalSystems: [] } });
  assert.match(human, /## Candidates \(deterministic; candidates, not the answer\)/);
  assert.match(human, /matricularAluno/);
  assert.match(human, /lembrarGeracaoMensalidades/);
  assert.match(human, /goal:/);
  assert.match(human, /What this actor must see, beyond journeys/);
  assert.match(human, /alertarGerenciaGeracao/);
  assert.match(human, /recordsKept/);
  assert.match(human, /"entityRef": "Plano"/);
  assert.equal(human.includes('the module\'s current screens'), false);
  assert.equal(human.includes('previousMenu'), false);
  assert.equal(human.includes('diffMenuTrees'), false);
  assert.ok(loaded.grants.length > 0);
});

void test('planner source does not mention previousMenu or diffMenuTrees', () => {
  const root = path.resolve(HERE, '../..');
  const walk = (dir: string, files: string[]) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, name.name);
      if (name.isDirectory()) walk(full, files);
      else if (name.name.endsWith('.ts') && !name.name.endsWith('.test.ts')) files.push(full);
    }
    return files;
  };
  for (const file of walk(root, [])) {
    const source = readFileSync(file, 'utf8');
    assert.equal(source.includes('previousMenu'), false, file);
    assert.equal(source.includes('diffMenuTrees'), false, file);
  }
});

void test('candidate prompt includes the config navigation as current screens, not menu.json', () => {
  const loaded = loadSources();
  const currentNavigation: P2ConfigNavigationItem[] = [{
    id: 'mensalidades_pagamentos',
    label: 'Edited by l3',
    href: '/mensalidadesAcademia/mensalidades_pagamentos',
    description: 'Kept sentence.',
    actors: ['recepcao'],
  }];
  const human = buildP2MenuHumanPrompt({
    menuSources: { sources: loaded.sources, grants: loaded.grants, processes: loaded.processes, externalSystems: [] },
    currentNavigation,
  });
  assert.match(human, /the module's current screens — keep their ids, labels and wording; change only what the l4 diff changes/);
  assert.match(human, /Edited by l3/);
  assert.equal(human.includes('only_in_menu_json'), false);
  assert.equal(human.includes('authorities'), false);
  assert.equal(human.includes('previousMenu'), false);
  assert.equal(human.includes('diffMenuTrees'), false);
  // With screens, they are the only reference: an accepted menu changes nothing in the request.
  const withAccepted = buildP2MenuHumanPrompt({
    menuSources: { sources: loaded.sources, grants: loaded.grants, processes: loaded.processes, externalSystems: [] },
    currentNavigation,
    acceptedMenu: loadDraft() as Record<string, unknown>,
  });
  assert.equal(withAccepted, human);
});

void test('buildP2MenuFile fills the envelope from code, not the model', () => {
  const draft = normalizeMenuV2(loadDraft());
  const file = buildP2MenuFile({
    moduleName: MODULE,
    userLanguage: 'pt-BR',
    draft,
  });
  assert.equal(file.schemaVersion, P2_MENU_SCHEMA_VERSION);
  assert.equal(file.userLanguage, 'pt-BR');
  assert.equal(file.moduleName, MODULE);
  assert.equal(file.device, P2_MENU_DEVICE);
  assert.equal('sourceMessages' in file, false);
  assert.equal('generatedAt' in file, false);
  assert.deepEqual(file.meta.processes.lembrarGeracaoMensalidades, ['painel', 'mensalidades_mes']);
  assert.deepEqual(file.meta.removed, []);
  assert.ok(collectActions(file.tree).every(action => action === 'new'));
  assert.deepEqual(menuActionCounts(file), {
    new: collectActions(file.tree).length,
    change: 0,
    keep: 0,
    remove: 0,
  });
});

void test('without a ready l2 manifesto every node is new and removed is empty', () => {
  assert.equal(readReadyL2Manifest(MODULE, P2_MENU_DEVICE), null);
  const draft = normalizeMenuV2(loadDraft());
  const file = buildP2MenuFile({ moduleName: MODULE, userLanguage: 'pt-BR', draft });
  const actions = collectActions(file.tree);
  assert.ok(actions.length > 0);
  assert.ok(actions.every(action => action === 'new'));
  assert.deepEqual(file.meta.removed, []);
  assert.deepEqual(menuActionCounts(file), { new: actions.length, change: 0, keep: 0, remove: 0 });
});

void test('menuCandidates from the four real processes classify by actor', () => {
  const mens = loadSources();
  const hiring = loadModuleSources(HIRING_FIXTURE);
  const compras = loadModuleSources(COMPRAS_FIXTURE);

  const mensSee = menuCandidates(mens.sources, mens.grants, mens.processes).beyondJourneys;
  const gerencia = mensSee.find(row => row.actorRef === 'gerencia');
  assert.ok(gerencia, 'gerencia missing from beyondJourneys');
  assert.ok(gerencia.alerts.some(task => (
    task.processId === 'lembrarGeracaoMensalidades' && task.taskId === 'alertarGerenciaGeracao'
  )));
  assert.equal(gerencia.human.length, 0);
  assert.ok(gerencia.derived.some(item => item.entityRef === 'IndicadoresAcademia' && !item.fieldId));
  assert.ok(gerencia.derived.some(item => item.entityRef === 'Mensalidade' && item.fieldId === 'details.situacao'));

  const hiringSee = menuCandidates(hiring.sources, hiring.grants, hiring.processes).beyondJourneys;
  const hiringManager = hiringSee.find(row => row.actorRef === 'hiringManager');
  const recruiter = hiringSee.find(row => row.actorRef === 'recruiter');
  assert.ok(hiringManager && recruiter);
  assert.ok(hiringManager.human.some(task => (
    task.processId === 'applicationDecisionProcess' && task.taskId === 'decideOffer'
  )));
  assert.ok(hiringManager.human.some(task => task.taskId === 'decideHiringOutcome'));
  assert.ok(recruiter.human.some(task => (
    task.processId === 'applicationDecisionProcess' && task.taskId === 'recordApplicationRejection'
  )));
  assert.ok(recruiter.mechanicalEffects.some(task => (
    task.processId === 'closeFilledPositionProcess'
    && task.taskId === 'closeFilledPosition'
    && task.entityRef === 'JobPosition'
    && task.effect === 'transition'
  )));
  assert.ok(hiringManager.mechanicalEffects.some(task => task.processId === 'closeFilledPositionProcess'));
  assert.ok(recruiter.derived.some(item => item.entityRef === 'JobPosition' && item.fieldId === 'details.filledHeadcount'));

  const comprasSee = menuCandidates(compras.sources, compras.grants, compras.processes).beyondJourneys;
  const comprador = comprasSee.find(row => row.actorRef === 'comprador');
  const gerente = comprasSee.find(row => row.actorRef === 'gerenteCompras');
  assert.ok(comprador && gerente);
  assert.ok(comprador.human.some(task => (
    task.processId === 'aprovarPedidoAcimaDoLimite' && task.taskId === 'enviarEEncaminharPedido'
  )));
  assert.ok(gerente.human.some(task => (
    task.processId === 'aprovarPedidoAcimaDoLimite' && task.taskId === 'decidirPedidoEncaminhado'
  )));
  assert.ok(gerente.derived.some(item => item.entityRef === 'PurchaseOrderDashboard' && !item.fieldId));
  assert.equal(gerente.alerts.length, 0);
});

void test('v2.1 fixtures of the three modules pass the gate with no warnings', () => {
  const mens = loadSources();
  const hiring = loadModuleSources(HIRING_FIXTURE);
  const compras = loadModuleSources(COMPRAS_FIXTURE);
  const cases = [
    { name: 'mensalidadesAcademia', loaded: mens, draft: normalizeMenuV2(loadDraft()) },
    { name: 'hiringPipeline', loaded: hiring, draft: normalizeMenuV2(readMenuResponse(HIRING_DRAFT_PATH)) },
    { name: 'compras', loaded: compras, draft: normalizeMenuV2(readMenuResponse(COMPRAS_DRAFT_PATH)) },
  ];
  for (const item of cases) {
    coverPlacements(item.draft, item.loaded.sources.journeys);
    const gate = validateP2Menu(item.draft, item.loaded);
    assert.equal(gate.ok, true, `${item.name}: ${gate.issues.map(issue => `${issue.code}: ${issue.message}`).join('\n')}`);
    assert.deepEqual(
      gate.issues.filter(issue => issue.severity === 'warning'),
      [],
      `${item.name} warnings: ${gate.issues.map(issue => issue.code).join(',')}`,
    );
  }
});

void test('gate warns when an alert has no alerts organism and is silent when it has one', () => {
  const mens = loadSources();
  const withAlerts = normalizeMenuV2(loadDraft());
  const without = structuredClone(withAlerts);
  const painel = without.tree.find(node => node.id === 'painel');
  assert.equal(painel?.kind, 'page');
  if (painel?.kind === 'page') {
    painel.organisms = painel.organisms.filter(organism => organism.kind !== 'alerts');
  }
  const missing = validateP2Menu(without, mens);
  const present = validateP2Menu(withAlerts, mens);
  assert.ok(missing.issues.some(issue => issue.severity === 'warning' && issue.code === 'P2_MENU_ALERT_MISSING'));
  assert.equal(present.issues.some(issue => issue.code === 'P2_MENU_ALERT_MISSING'), false);
});

void test('gate warns when a human task has no inbox and errors on an unknown process id', () => {
  const compras = loadModuleSources(COMPRAS_FIXTURE);
  const withInbox = normalizeMenuV2(readMenuResponse(COMPRAS_DRAFT_PATH));
  coverPlacements(withInbox, compras.sources.journeys);
  const without = structuredClone(withInbox);
  const strip = (node: typeof without.tree[number]) => {
    if (node.kind === 'page') {
      node.organisms = node.organisms.filter(organism => organism.kind !== 'inbox');
      return;
    }
    if (node.kind === 'hub' || node.kind === 'group') node.children.forEach(strip);
  };
  without.tree.forEach(strip);
  const missing = validateP2Menu(without, compras);
  const present = validateP2Menu(withInbox, compras);
  assert.ok(missing.issues.some(issue => issue.severity === 'warning' && issue.code === 'P2_MENU_HUMAN_NO_INBOX'));
  assert.equal(present.issues.some(issue => issue.code === 'P2_MENU_HUMAN_NO_INBOX'), false);

  const unknown = structuredClone(withInbox);
  unknown.meta.processes.fantasmaProcesso = ['pedidos_e_indicadores'];
  const unknownGate = validateP2Menu(unknown, compras);
  assert.equal(unknownGate.ok, false);
  assert.ok(unknownGate.issues.some(issue => issue.severity === 'error' && issue.code === 'P2_MENU_PROCESS_UNKNOWN'));

  const empty = structuredClone(withInbox);
  empty.meta.processes.aprovarPedidoAcimaDoLimite = [];
  const emptyGate = validateP2Menu(empty, compras);
  assert.equal(emptyGate.ok, true);
  assert.ok(emptyGate.issues.some(issue => issue.severity === 'warning' && issue.code === 'P2_MENU_PROCESS_UNMAPPED'));
});

void test('collectRecordsKept from locacaoEquipamentos: Equipamento has two grants, ManutencaoEquipamento one', () => {
  const locacao = loadModuleSources(LOCACAO_FIXTURE);
  const got = collectRecordsKept(locacao.sources, locacao.grants);
  const equipamento = got.find(row => row.entityRef === 'Equipamento');
  const manutencao = got.find(row => row.entityRef === 'ManutencaoEquipamento');
  assert.ok(equipamento, `Equipamento missing: ${JSON.stringify(got)}`);
  assert.equal(equipamento.grants.length, 2);
  assert.equal(new Set(equipamento.grants.map(grant => grant.description)).size, 2);
  assert.ok(manutencao, `ManutencaoEquipamento missing: ${JSON.stringify(got)}`);
  assert.equal(manutencao.grants.length, 1);
  assert.deepEqual(got, [
    {
      entityRef: 'Equipamento',
      grants: [
        {
          actorRef: 'atendente',
          dataScope: { mode: 'organization' },
          disclosure: { mode: 'fieldsOnly' },
          description: 'Permite ao atendente consultar os equipamentos e suas condições comerciais e operacionais ao montar um contrato.',
        },
        {
          actorRef: 'gerente',
          dataScope: { mode: 'organization' },
          disclosure: { mode: 'fullRecord' },
          description: 'Permite ao gerente administrar o cadastro de equipamentos e seus períodos de manutenção, acompanhando a situação operacional.',
        },
      ],
    },
    {
      entityRef: 'ManutencaoEquipamento',
      grants: [
        {
          actorRef: 'gerente',
          dataScope: { mode: 'organization' },
          disclosure: { mode: 'fullRecord' },
          description: 'Permite ao gerente administrar o cadastro de equipamentos e seus períodos de manutenção, acompanhando a situação operacional.',
        },
      ],
    },
  ]);
});

void test('gate on the 12 p2_16 menus has no entity codes; unknown journey is still an error', () => {
  const remaining: string[] = [];
  for (const [mod, root] of Object.entries(MODULE_L4_ROOTS)) {
    const loaded = loadAccessOntology(root);
    const raw = JSON.parse(readFileSync(path.join(HERE, `fixtures/p2_16/${mod}.json`), 'utf8'));
    const draft = draftFromGeneratedMenu(raw);
    const gate = validateP2Menu(draft, {
      sources: loaded.sources,
      grants: loaded.grants,
      processes: [],
    });
    for (const issue of gate.issues) {
      if (issue.code.startsWith('P2_MENU_ENTITY')) remaining.push(`${mod}: ${issue.code}`);
    }
    const broken = structuredClone(draft);
    broken.meta.journeys.fantasmaJornada = ['pagina_que_nao_existe'];
    const unknown = validateP2Menu(broken, {
      sources: loaded.sources,
      grants: loaded.grants,
      processes: [],
    });
    assert.ok(
      unknown.issues.some(issue => (
        issue.severity === 'error'
        && (issue.code === 'P2_MENU_JOURNEY_UNKNOWN' || issue.code === 'P2_MENU_JOURNEY_PAGE_UNKNOWN')
      )),
      `${mod} missing structural error`,
    );
  }
  assert.deepEqual(remaining, []);
});

function mensalidadesPlacements(kindForMatricular: MenuPlacement['placement'] = 'screenAction'): MenuPlacement[] {
  return [
    { journeyId: 'matricularAluno', actorRef: 'recepcao', placement: kindForMatricular, pageId: 'matricula_aluno', reason: 'Age sobre a matrícula que a tela já mostra.' },
    { journeyId: 'registrarPagamentoMensalidade', actorRef: 'recepcao', placement: 'listWithAdd', pageId: 'mensalidades_aluno', reason: 'A lista de mensalidades é a coleção que a recepção administra.' },
    { journeyId: 'gerarMensalidadesDoMes', actorRef: 'gerencia', placement: 'menuItem', pageId: 'mensalidades_mes', reason: 'Começa a geração do mês, que não é uma linha de uma lista da gerência.' },
    { journeyId: 'acompanharIndicadoresAcademia', actorRef: 'gerencia', placement: 'screenAction', pageId: 'painel', reason: 'Lê o que o painel já mostra.' },
    { journeyId: 'cancelarPropriaMatricula', actorRef: 'aluno', placement: 'screenAction', pageId: 'matricula_aluno', reason: 'Cancela a matrícula que a tela do aluno já mostra.' },
  ];
}

void test('d2_160 placements: schema, parser, gate and menu.json', () => {
  const schema = loadSchema() as {
    $defs: {
      meta: { required: string[] };
      placement: {
        additionalProperties: boolean;
        required: string[];
        properties: {
          journeyId: { pattern: string };
          actorRef: { pattern: string };
          placement: { enum: string[] };
          pageId: { pattern: string };
          reason: { minLength: number };
        };
      };
    };
  };
  assert.ok(schema.$defs.meta.required.includes('placements'));
  assert.equal(schema.$defs.placement.additionalProperties, false);
  assert.deepEqual(schema.$defs.placement.required, ['journeyId', 'actorRef', 'placement', 'pageId', 'reason']);
  assert.deepEqual(schema.$defs.placement.properties.placement.enum, [...MENU_PLACEMENTS]);
  assert.equal(schema.$defs.placement.properties.reason.minLength, 1);
  assert.equal(schema.$defs.placement.properties.journeyId.pattern, schema.$defs.placement.properties.actorRef.pattern);
  const pagePattern = new RegExp(schema.$defs.placement.properties.pageId.pattern);
  const idPattern = new RegExp(schema.$defs.placement.properties.journeyId.pattern);

  const loaded = loadSources();
  const raw = loadDraft() as { meta: Record<string, unknown> };
  const withPlacements = {
    ...raw,
    meta: { ...raw.meta, placements: mensalidadesPlacements() },
  };
  for (const row of mensalidadesPlacements()) {
    assert.match(row.journeyId, idPattern);
    assert.match(row.actorRef, idPattern);
    assert.match(row.pageId, pagePattern);
    assert.ok(row.reason.length >= 1);
  }
  const draft = normalizeMenuV2(withPlacements);
  assert.equal(draft.meta.placements?.length, 5);
  const gate = validateP2Menu(draft, loaded);
  assert.equal(gate.ok, true, gate.issues.map(issue => `${issue.code}: ${issue.message}`).join('\n'));
  const file = buildP2MenuFile({ moduleName: MODULE, userLanguage: 'pt-BR', draft });
  assert.deepEqual(file.meta.placements, draft.meta.placements);

  const bare = JSON.parse(readFileSync(DRAFT_PATH, 'utf8')) as { meta: Record<string, unknown> };
  delete bare.meta.placements;
  assert.throws(() => normalizeMenuV2(bare), /\$\.meta: missing field 'placements'/);
  const legacy: PoolMenuFile = {
    schemaVersion: file.schemaVersion,
    moduleName: file.moduleName,
    userLanguage: file.userLanguage,
    device: file.device,
    tree: file.tree,
    authorities: file.authorities,
    meta: {
      journeys: file.meta.journeys,
      processes: file.meta.processes,
      records: file.meta.records,
      removed: file.meta.removed,
    },
  };
  assert.equal(legacy.meta.placements, undefined);

  const missing = structuredClone(draft);
  missing.meta.placements = draft.meta.placements!.slice(1);
  assert.ok(validateP2Menu(missing, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_MISSING'));

  const hidden = structuredClone(draft);
  hidden.meta.placements = draft.meta.placements!.map(row => (
    row.journeyId === 'cancelarPropriaMatricula' ? { ...row, pageId: 'painel' } : row
  ));
  assert.ok(validateP2Menu(hidden, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_ACTOR_CANNOT_SEE'));

  const duplicate = structuredClone(draft);
  duplicate.meta.placements = [...draft.meta.placements!, draft.meta.placements![0]];
  assert.ok(validateP2Menu(duplicate, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_DUPLICATE'));

  const unknownJourney = structuredClone(draft);
  unknownJourney.meta.placements = draft.meta.placements!.map((row, index) => index === 0 ? { ...row, journeyId: 'jornadaFantasma' } : row);
  assert.ok(validateP2Menu(unknownJourney, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_JOURNEY_UNKNOWN'));

  const unknownActor = structuredClone(draft);
  unknownActor.meta.placements = draft.meta.placements!.map((row, index) => index === 0 ? { ...row, actorRef: 'visitante' } : row);
  assert.ok(validateP2Menu(unknownActor, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_ACTOR_UNKNOWN'));

  const unknownPage = structuredClone(draft);
  unknownPage.meta.placements = draft.meta.placements!.map((row, index) => index === 0 ? { ...row, pageId: 'pagina_ausente' } : row);
  assert.ok(validateP2Menu(unknownPage, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_PAGE_UNKNOWN'));

  const notPage = structuredClone(draft);
  notPage.meta.placements = draft.meta.placements!.map((row, index) => index === 0 ? { ...row, pageId: 'aluno' } : row);
  assert.ok(validateP2Menu(notPage, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_NOT_PAGE'));

  const emptyReason = structuredClone(draft);
  emptyReason.meta.placements = draft.meta.placements!.map((row, index) => index === 0 ? { ...row, reason: ' ' } : row);
  assert.ok(validateP2Menu(emptyReason, loaded).issues.some(issue => issue.code === 'P2_MENU_PLACEMENT_REASON_EMPTY'));

  for (const placement of MENU_PLACEMENTS) {
    const varied = structuredClone(draft);
    varied.meta.placements = mensalidadesPlacements(placement);
    const variedGate = validateP2Menu(varied, loaded);
    assert.equal(variedGate.ok, true, `${placement}: ${variedGate.issues.map(issue => issue.code).join(',')}`);
  }

  assert.throws(
    () => normalizeMenuV2({ ...raw, meta: { ...raw.meta, placements: [{ ...mensalidadesPlacements()[0], placement: 'banner' }] } }),
    /must be screenAction, menuItem, listWithAdd/,
  );

  const prompt = readFileSync(path.join(HERE, 'prompt.md'), 'utf8');
  assert.equal(prompt.includes('Actions are not nodes'), false);
  const sourcePrompt = 'criar mensalidadesAcademia em português. academia com alunos e planos.';
  const human = buildP2MenuHumanPrompt({
    menuSources: { sources: loaded.sources, grants: loaded.grants, processes: loaded.processes, externalSystems: [], sourcePrompt },
  });
  assert.ok(human.indexOf('## Module') >= 0 && human.indexOf('## Module') < human.indexOf('## Actors'));
  assert.ok(human.includes(sourcePrompt));
});

void test('d2_161 page icon is optional on disk and checked against Lucide after the model answer', async () => {
  const schema = loadSchema() as { $defs: { pageNode: { required: string[] } } };
  assert.ok(schema.$defs.pageNode.required.includes('icon'));
  const prompt = readFileSync(path.join(HERE, 'prompt.md'), 'utf8');
  assert.match(prompt, /`icon` is a Lucide icon name that represents the screen, or `""` when none fits/);
  assert.equal(prompt.includes('list-checks'), false);

  const bare = JSON.parse(readFileSync(DRAFT_PATH, 'utf8')) as { meta: Record<string, unknown>; tree: unknown[] };
  bare.meta.placements = mensalidadesPlacements();
  assert.throws(() => normalizeMenuV2(bare), /missing field 'icon'/);

  const blank = normalizeMenuV2(loadDraft());
  assert.equal(firstPage(blank).icon, '');
  const blankDrop = dropUnknownMenuIcons(blank);
  assert.deepEqual(blankDrop.dropped, []);
  const blankFile = buildP2MenuFile({ moduleName: MODULE, userLanguage: 'pt-BR', draft: blankDrop.draft });
  assert.equal(JSON.stringify(blankFile).includes('"icon"'), false);
  const legacy: PoolMenuFile = blankFile;
  const pagesHaveIcon = (nodes: readonly { kind: string; icon?: string; children?: readonly { kind: string; icon?: string; children?: never[] }[] }[]): boolean => (
    nodes.some(node => node.kind === 'page' ? node.icon !== undefined : pagesHaveIcon(node.children || []))
  );
  assert.equal(pagesHaveIcon(parsePreviousMenuTree(legacy)), false);

  const named = structuredClone(loadDraft()) as { tree: Array<{ children: Array<Record<string, unknown>> }> };
  named.tree[0].children[0].icon = 'list-checks';
  const kept = dropUnknownMenuIcons(normalizeMenuV2(named));
  assert.deepEqual(kept.dropped, []);
  const namedFile = buildP2MenuFile({ moduleName: MODULE, userLanguage: 'pt-BR', draft: kept.draft });
  const written = namedFile.tree[0];
  assert.equal(written.kind, 'hub');
  const writtenPage = written.kind === 'hub' ? written.children[0] : undefined;
  assert.equal(writtenPage?.kind, 'page');
  assert.equal(writtenPage?.kind === 'page' ? writtenPage.icon : '', 'list-checks');

  const unknown = structuredClone(loadDraft()) as { tree: Array<{ children: Array<Record<string, unknown>> }> };
  unknown.tree[0].children[0].icon = 'not-a-real-icon';
  const parsed = normalizeMenuV2(unknown);
  const before = structuredClone(parsed);
  const dropped = dropUnknownMenuIcons(parsed);
  assert.deepEqual(dropped.dropped, [{ pageId: firstPage(before).id, icon: 'not-a-real-icon' }]);
  assert.deepEqual(menuIconDropWarnings(dropped.dropped), [`icon dropped: ${firstPage(before).id} not-a-real-icon`]);
  const restored = structuredClone(dropped.draft);
  const restoredPage = firstPage(restored);
  restoredPage.icon = 'not-a-real-icon';
  assert.deepEqual(restored, before);
  const droppedFile = buildP2MenuFile({ moduleName: MODULE, userLanguage: 'pt-BR', draft: dropped.draft });
  assert.equal(JSON.stringify(droppedFile).includes('"icon"'), false);

  const host = installHost();
  seedAgentFiles(host);
  seedL4(host);
  seedPipeline(host);
  seed(host, {
    folder: `${MODULE}/pool/l2`,
    shortName: '20260918201156_mensalidadesAcademia-20260918201156_1',
    extension: '.json',
    content: readFileSync(path.join(HERE, '../entry10/fixtures/pool-l2-20260918201156.json'), 'utf8'),
  });
  const step = menuStep();
  const payload = { type: 'flexible', result: unknown };
  await afterP2MenuPromptStep(agentMeta(), contextWith(step, payload), step, step, 1);
  const approved = JSON.parse(host.files[keyOf(p2PipelineFile(MODULE))].content) as { warnings: string[] };
  assert.deepEqual(approved.warnings, [`icon dropped: ${firstPage(before).id} not-a-real-icon`]);
});

void test('human prompt names systems outside the module only when the module has them', () => {
  const loaded = loadSources();
  const base = { sources: loaded.sources, grants: loaded.grants, processes: loaded.processes, externalSystems: [] };
  const absent = buildP2MenuHumanPrompt({ menuSources: base });
  assert.equal(absent.includes('## Systems outside the module'), false);
  const present = buildP2MenuHumanPrompt({
    menuSources: {
      ...base,
      externalSystems: [{ id: 'northLedger', title: 'North ledger', description: 'Keeps amounts the module asks for.' }],
    },
  });
  assert.match(present, /## Systems outside the module/);
  assert.match(present, /"id": "northLedger"/);
  assert.match(present, /"title": "North ledger"/);
  assert.equal(present.includes('settings'), false);
});

void test('a recorded pt-BR menu answer with the external_systems group passes the gate', () => {
  const loaded = loadSources();
  const raw = loadDraft() as { tree: unknown[] };
  raw.tree.push({
    id: 'external_systems',
    kind: 'group',
    label: 'Sistemas de fora',
    text: 'O admin configura os sistemas de fora deste módulo.',
    children: [],
  });
  const draft = normalizeMenuV2(raw);
  const node = draft.tree.find(item => item.id === 'external_systems');
  assert.equal(node?.kind, 'group');
  assert.equal(node?.kind === 'group' ? node.label : '', 'Sistemas de fora');
  assert.equal(JSON.stringify(draft.authorities).includes('external_systems'), false);
  const gate = validateP2Menu(draft, loaded);
  assert.equal(gate.ok, true, gate.issues.map(issue => `${issue.code}: ${issue.message}`).join('\n'));
});

void test('d2_237: the tool schema has no oneOf, allOf or not at any level (the strict converter refuses them)', () => {
  const loaded = loadSources();
  const parameters = buildP2MenuTool(withP2MenuEnums(loadSchema(), loaded.sources, loaded.grants, loaded.processes)).function.parameters;
  const found: string[] = [];
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) { value.forEach((item, index) => walk(item, `${path}[${index}]`)); return; }
    if (!isRecord(value)) return;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'oneOf' || key === 'allOf' || key === 'not') found.push(`${path}.${key}`);
      walk(child, `${path}.${key}`);
    }
  };
  walk(parameters, '$');
  assert.deepEqual(found, []);
  const defs = (parameters as { $defs: Record<string, { anyOf?: unknown[] }> }).$defs;
  assert.equal((defs.node1.anyOf ?? []).length, 3, 'hub, page and group stay the three branches at level 1');
  assert.equal((defs.node2.anyOf ?? []).length, 3, 'hub, page and group stay the three branches at level 2');
});

void test('d2_373: menu schema $refs do not cycle, and hub and group levels match outside children', () => {
  const loaded = loadSources();
  const base = loadSchema();
  const parameters = buildP2MenuTool(withP2MenuEnums(base, loaded.sources, loaded.grants, loaded.processes)).function.parameters;
  assert.equal(lintToolSchema(JSON.stringify(parameters)), null);

  const refCycles = (schema: unknown): string[] => {
    const root = schema as { $defs?: Record<string, unknown> };
    const defs = root.$defs ?? {};
    const refsIn = (value: unknown, out: string[]): void => {
      if (Array.isArray(value)) {
        for (const item of value) refsIn(item, out);
        return;
      }
      if (!isRecord(value)) return;
      for (const [key, child] of Object.entries(value)) {
        if (key === '$ref' && typeof child === 'string') out.push(child);
        else refsIn(child, out);
      }
    };
    const cycles: string[] = [];
    const visiting: string[] = [];
    const walk = (name: string): void => {
      if (visiting.includes(name)) {
        cycles.push([...visiting.slice(visiting.indexOf(name)), name].join(' -> '));
        return;
      }
      visiting.push(name);
      const found: string[] = [];
      refsIn(defs[name], found);
      for (const ref of found) {
        const target = ref.startsWith('#/$defs/') ? ref.slice('#/$defs/'.length) : '';
        if (target) walk(target);
      }
      visiting.pop();
    };
    const roots: string[] = [];
    refsIn(schema, roots);
    const seen = new Set<string>();
    for (const ref of roots) {
      const target = ref.startsWith('#/$defs/') ? ref.slice('#/$defs/'.length) : '';
      if (!target || seen.has(target)) continue;
      seen.add(target);
      walk(target);
    }
    return cycles;
  };
  assert.deepEqual(refCycles(base), []);
  assert.deepEqual(refCycles(parameters), []);

  type Shape = { required?: string[]; properties?: Record<string, unknown> };
  const defs = (base as { $defs: Record<string, Shape> }).$defs;
  const outsideChildren = (name: string): { required: string[]; properties: Record<string, unknown> } => {
    const shape = defs[name];
    const properties = { ...(shape.properties ?? {}) };
    delete properties.children;
    return { required: [...(shape.required ?? [])], properties };
  };
  assert.deepEqual(outsideChildren('hubNode1'), outsideChildren('hubNode2'));
  assert.deepEqual(outsideChildren('groupNode1'), outsideChildren('groupNode2'));
  assert.ok(defs.hubNode1.properties && 'children' in defs.hubNode1.properties);
  assert.ok(defs.pageNode.properties && !('children' in defs.pageNode.properties));
  assert.equal('actsOnChosen' in ((parameters as { $defs: Record<string, Shape> }).$defs.pageNode.properties ?? {}), true);
});
