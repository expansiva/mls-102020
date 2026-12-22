/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_355.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { P2_MENU_DEVICE, p2MenuFile, p2PipelineFile } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import { setModuleRoot } from '/_102035_/l2/solution/fs.js';
import {
  afterP2MenuPromptStep,
  beforeP2MenuPromptStep,
  loadP2MenuSources,
  p2MenuInputHash,
  type P2MenuInputRecord,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.js';
import {
  normalizeMenuV2,
  parseP2Grants,
  readP2Processes,
  type MenuV2,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import { validateP2Menu } from '/_102020_/l2/agentPlannerL2/steps/menu20/gate.js';
import { parseP2L4Sources, type P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import { MENU_PLACEMENTS } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_ROOT = path.join(HERE, '../workspaces20/fixtures');
const MODULE = readdirSync(FIXTURE_ROOT).find(name => !name.includes('.')) || '';
const L4_ROOT = path.join(FIXTURE_ROOT, MODULE);
const PROJECT = 102047;

type Stored = {
  project: number; level: number; folder: string; shortName: string; extension: string;
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};
type Host = { files: Record<string, Stored> };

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
  const host: Host = { files: {} };
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {} },
    stor: {
      files: host.files,
      getKeyToFile: keyOf,
      addOrUpdateFile: (info: { project: number; level: number; folder: string; shortName: string; extension: string; source?: string }) => seed(host, {
        project: info.project, level: info.level, folder: info.folder, shortName: info.shortName, extension: info.extension, content: info.source || '',
      }),
      localStor: {
        setContent: async (file: Stored, value: { content: string }) => { file.content = value.content; },
        listFolder: () => [],
        deleteFile: (file: Stored) => { file.status = 'deleted'; },
      },
    },
  };
  return host;
}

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

function readDefs(rel: string, root = L4_ROOT): unknown {
  return extractDefsJson(readFileSync(path.join(root, rel), 'utf8'));
}

function loadBundle(): { sources: P2L4Sources; grants: ReturnType<typeof parseP2Grants>; processes: ReturnType<typeof readP2Processes> } {
  const journeys = readdirSync(path.join(L4_ROOT, 'journeys'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort()
    .map(name => readDefs(`journeys/${name}`));
  const ontologyEntities = readdirSync(path.join(L4_ROOT, 'ontology'))
    .filter(name => name.endsWith('.defs.ts') && name !== 'index.defs.ts')
    .sort()
    .map(name => readDefs(`ontology/${name}`));
  const moduleArtifact = readDefs('module.defs.ts') as { userLanguage?: string; moduleName?: string };
  const access = readDefs('access.defs.ts');
  const workflows = extractDefsJson(readFileSync(path.join(HERE, 'fixtures/workflows.defs.ts'), 'utf8'));
  return {
    sources: parseP2L4Sources({
      moduleName: moduleArtifact.moduleName,
      userLanguage: moduleArtifact.userLanguage,
      journeyIndex: readDefs('journeys/index.defs.ts'),
      journeys,
      access,
      ontologyIndex: readDefs('ontology/index.defs.ts'),
      ontologyEntities,
    }),
    grants: parseP2Grants(access),
    processes: readP2Processes(workflows),
  };
}

function stampIcons(value: unknown): void {
  if (Array.isArray(value)) { value.forEach(stampIcons); return; }
  if (!value || typeof value !== 'object') return;
  const node = value as Record<string, unknown>;
  if (node.kind === 'page' && !Object.prototype.hasOwnProperty.call(node, 'icon')) node.icon = '';
  if (node.children) stampIcons(node.children);
  if (node.tree) stampIcons(node.tree);
}

function pageIds(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) { value.forEach(item => pageIds(item, out)); return out; }
  if (!value || typeof value !== 'object') return out;
  const node = value as Record<string, unknown>;
  if (node.kind === 'page' && typeof node.id === 'string') out.push(node.id);
  if (node.children) pageIds(node.children, out);
  return out;
}

/** The stored answer has to name a place for every journey. The page is whichever one the gate accepts. */
function answerFromFixture(): unknown {
  const draft = JSON.parse(readFileSync(path.join(HERE, 'fixtures/menu20-draft.json'), 'utf8')) as { meta: Record<string, unknown> };
  stampIcons(draft);
  const loaded = loadBundle();
  const ids = pageIds(draft.tree).filter(id => /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(id));
  const placements: Record<string, unknown>[] = [];
  const placement = MENU_PLACEMENTS[0];
  for (const journey of loaded.sources.journeys) {
    let chosen: Record<string, unknown> | null = null;
    for (const pageId of ids) {
      const row = { journeyId: journey.journeyId, actorRef: journey.actorRef, placement, pageId, reason: 'Shown on this screen.' };
      draft.meta.placements = [...placements, row];
      let normalized: MenuV2;
      try { normalized = normalizeMenuV2(draft); } catch { continue; }
      const gate = validateP2Menu(normalized, loaded);
      const blocked = gate.issues.some(issue => issue.severity === 'error' && issue.code.startsWith('P2_MENU_PLACEMENT_') && issue.code !== 'P2_MENU_PLACEMENT_MISSING');
      if (!blocked) { chosen = row; break; }
    }
    if (!chosen) throw new Error('fixture answer has no place the gate accepts');
    placements.push(chosen);
  }
  draft.meta.placements = placements;
  const gate = validateP2Menu(normalizeMenuV2(draft), loaded);
  if (!gate.ok) throw new Error(gate.issues.filter(issue => issue.severity === 'error').map(issue => issue.code).join(','));
  return draft;
}

function seedTree(host: Host): void {
  const put = (folder: string, shortName: string, rel: string, root = L4_ROOT) => {
    seed(host, { folder, shortName, content: readFileSync(path.join(root, rel), 'utf8') });
  };
  put(MODULE, 'module', 'module.defs.ts');
  put(MODULE, 'access', 'access.defs.ts');
  put(MODULE, 'workflows', 'workflows.defs.ts', path.join(HERE, 'fixtures'));
  put(`${MODULE}/journeys`, 'index', 'journeys/index.defs.ts');
  for (const name of readdirSync(path.join(L4_ROOT, 'journeys')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${MODULE}/journeys`, name.replace(/\.defs\.ts$/, ''), `journeys/${name}`);
  }
  put(`${MODULE}/ontology`, 'index', 'ontology/index.defs.ts');
  for (const name of readdirSync(path.join(L4_ROOT, 'ontology')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${MODULE}/ontology`, name.replace(/\.defs\.ts$/, ''), `ontology/${name}`);
  }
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
    content: readFileSync(path.join(HERE, '../../schemas/menu.schema.json'), 'utf8'),
  });
  seed(host, {
    level: 4, folder: `${MODULE}/pool/l2`, shortName: 'pipeline', extension: '.json',
    content: `${JSON.stringify({
      schemaVersion: '2026-09-18-p2-pipeline-v2',
      flowId: 'agentPlannerL2',
      moduleName: MODULE,
      status: 'inProgress',
      steps: { entry10: { status: 'approved', updatedAt: '2026-09-18T10:30:00.000Z' } },
      sourceMessages: [],
      updatedAt: '2026-09-18T10:30:00.000Z',
    })}\n`,
  });
  seed(host, { level: 4, folder: `${MODULE}/pool/l2`, shortName: 'menu20-draft', extension: '.json', content: '{}\n' });
  seed(host, { folder: `${MODULE}/pool/l2/${P2_MENU_DEVICE}`, shortName: 'menu', extension: '.json', content: '' });
}

function agentMeta(): IAgentMeta {
  return { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2', agentDescription: 'test', visibility: 'public' };
}

function contextWith(step: mls.msg.AIAgentStep, payload?: unknown): mls.msg.ExecutionContext {
  const root: mls.msg.AIAgentStep = {
    type: 'agent', stepId: 1, interaction: null, stepTitle: 'plan', status: 'waiting_human_input',
    nextSteps: [step], agentName: 'agentPlannerL2', prompt: '', rags: [],
    planning: { planId: 'root', dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  };
  if (payload !== undefined) step.interaction = { payload: [payload] } as mls.msg.AIInteraction;
  return {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: { moduleName: MODULE } } },
  } as unknown as mls.msg.ExecutionContext;
}

function menuStep(): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 20, interaction: null, stepTitle: 'Menu', status: 'waiting_human_input', nextSteps: [],
    agentName: 'agentPlannerL2',
    prompt: JSON.stringify({ planId: 'menu20', moduleName: MODULE }),
    rags: [],
    planning: { planId: 'menu20', dependsOn: ['entry10-done'], executionMode: 'sequential', executionHost: 'client' },
  };
}

function menuText(host: Host): string {
  return host.files[keyOf(p2MenuFile(MODULE))].content;
}

function inputFile(host: Host): Stored {
  const file = host.files[keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2/responses/menu20`, shortName: 'input', extension: '.json' })];
  assert.ok(file, 'input record missing');
  return file;
}

async function acceptOnce(host: Host): Promise<void> {
  const step = menuStep();
  const intents = await afterP2MenuPromptStep(agentMeta(), contextWith(step, { type: 'flexible', result: answerFromFixture() }), step, step, 1);
  assert.ok(intents.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done'));
}

function asksModel(intents: mls.msg.AgentIntent[]): boolean {
  return intents.length === 1 && intents[0].type === 'prompt_ready';
}

const CANDIDATE = `${MODULE}/rev`;

function seedConfig(host: Host, navigation: unknown[]): void {
  seed(host, {
    level: 5,
    folder: '',
    shortName: 'config',
    extension: '.json',
    content: `${JSON.stringify({
      projects: { [String(PROJECT)]: { modules: [{ moduleId: MODULE, navigation }] } },
    })}\n`,
  });
}

function copyModuleTree(host: Host, fromRoot: string, toRoot: string): void {
  for (const file of Object.values(host.files)) {
    if (file.level !== 4 || !(file.folder === fromRoot || file.folder.startsWith(`${fromRoot}/`))) continue;
    if (file.folder.includes('/responses/')) continue;
    const folder = file.folder === fromRoot ? toRoot : `${toRoot}${file.folder.slice(fromRoot.length)}`;
    seed(host, {
      project: file.project,
      level: file.level,
      folder,
      shortName: file.shortName,
      extension: file.extension,
      content: file.content,
    });
  }
}

function snapshotCanonical(host: Host): string {
  return Object.values(host.files)
    .filter(file => file.level === 4 && (file.folder === MODULE || file.folder.startsWith(`${MODULE}/`)) && !file.folder.startsWith(`${CANDIDATE}/`) && !file.folder.startsWith(`${CANDIDATE}`))
    .map(file => `${file.folder}/${file.shortName}${file.extension}=${file.content}`)
    .sort()
    .join('\n');
}

function pageIdsOf(content: string): string[] {
  return pageIds(JSON.parse(content));
}

async function openCandidate(host: Host, navigation: unknown[]): Promise<{ canonicalMenu: string; canonicalSnapshot: string }> {
  seedTree(host);
  await acceptOnce(host);
  const canonicalMenu = menuText(host);
  copyModuleTree(host, MODULE, CANDIDATE);
  seedConfig(host, navigation);
  setModuleRoot(MODULE, CANDIDATE);
  return { canonicalMenu, canonicalSnapshot: snapshotCanonical(host) };
}

function responseKey(root: string): string {
  return keyOf({ project: PROJECT, level: 4, folder: `${root}/pool/l2/responses/menu20`, shortName: 'menu-1', extension: '.json' });
}

void test('candidate with an empty navigation and the same input reuses the current menu', async () => {
  const host = installHost();
  const opened = await openCandidate(host, []);
  try {
    const step = menuStep();
    const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
    assert.equal(asksModel(intents), false);
    const status = intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus | undefined;
    assert.equal(status?.traceMsg, 'menu20 reused the accepted answer of the current module');
    const written = host.files[keyOf(p2MenuFile(MODULE))].content;
    assert.deepEqual(pageIdsOf(written), pageIdsOf(opened.canonicalMenu));
    assert.equal(JSON.parse(written).userLanguage, JSON.parse(opened.canonicalMenu).userLanguage);
    const copied = host.files[responseKey(CANDIDATE)];
    assert.equal(JSON.parse(copied.content).verdict, 'accepted');
    const record = JSON.parse(host.files[keyOf({ project: PROJECT, level: 4, folder: `${CANDIDATE}/pool/l2/responses/menu20`, shortName: 'input', extension: '.json' })].content) as P2MenuInputRecord;
    assert.equal(record.attempt, '1');
    assert.equal(snapshotCanonical(host), opened.canonicalSnapshot);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate with a different input asks the model', async () => {
  const host = installHost();
  const opened = await openCandidate(host, []);
  try {
    inputFile(host).content = `${JSON.stringify({ inputHash: 'sha256:other', attempt: '1' })}\n`;
    const before = snapshotCanonical(host);
    const step = menuStep();
    const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
    assert.equal(asksModel(intents), true);
    assert.equal(snapshotCanonical(host), before);
    assert.equal(host.files[keyOf(p2MenuFile(MODULE))].content, opened.canonicalMenu);
    assert.equal(host.files[responseKey(CANDIDATE)], undefined);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate of a module that already has pages asks the model', async () => {
  const host = installHost();
  const opened = await openCandidate(host, [{ id: 'home', label: 'Home', href: '/home', description: '', actors: ['clerk'] }]);
  try {
    const before = snapshotCanonical(host);
    const step = menuStep();
    const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
    assert.equal(asksModel(intents), true);
    assert.equal(snapshotCanonical(host), before);
    assert.equal(host.files[responseKey(CANDIDATE)], undefined);
    assert.equal(opened.canonicalMenu.length > 0, true);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate of a module with no accepted menu asks the model', async () => {
  const host = installHost();
  const opened = await openCandidate(host, []);
  try {
    delete host.files[keyOf(inputFile(host))];
    delete host.files[responseKey(MODULE)];
    const before = snapshotCanonical(host);
    const step = menuStep();
    const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
    assert.equal(asksModel(intents), true);
    assert.equal(snapshotCanonical(host), before);
    assert.equal(opened.canonicalMenu.length > 0, true);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate whose current answer the gate refuses asks the model and warns', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    const stored = JSON.parse(host.files[responseKey(MODULE)].content) as { raw: { result: unknown } };
    stored.raw.result = { tree: [], authorities: {}, meta: { journeys: {}, processes: {}, records: {}, placements: [] } };
    host.files[responseKey(MODULE)].content = JSON.stringify(stored);
    const before = snapshotCanonical(host);
    const warnings: unknown[][] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => { warnings.push(args); };
    try {
      const step = menuStep();
      const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
      assert.equal(asksModel(intents), true);
    } finally {
      console.warn = original;
    }
    assert.equal(warnings.length, 1);
    assert.match(String(warnings[0][0]), /reused answer refused/);
    assert.equal(snapshotCanonical(host), before);
    assert.equal(host.files[responseKey(CANDIDATE)], undefined);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

// d2_378: in /candidate with no screens, the request carries the accepted answer of the module in force.

const ACCEPTED_TITLE = '## the module\'s accepted menu, no screens yet — keep their ids, labels and wording; change only what the l4 diff changes';
const ONE_SCREEN = [{ id: 'home', label: 'Home', href: '/home', description: '', actors: ['clerk'] }];

const canonicalMenuKey = keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2/${P2_MENU_DEVICE}`, shortName: 'menu', extension: '.json' });

function countReads(file: Stored): () => number {
  let reads = 0;
  const { getValueInfo, getContent } = file;
  file.getValueInfo = async () => { reads += 1; return getValueInfo(); };
  file.getContent = async () => { reads += 1; return getContent(); };
  return () => reads;
}

async function requestOf(host: Host): Promise<string> {
  const step = menuStep();
  const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
  assert.equal(asksModel(intents), true);
  return (intents[0] as mls.msg.AgentIntentPromptReady).humanPrompt;
}

/** The block for the answer stored by the module in force. */
function acceptedBlock(host: Host): string {
  const { raw } = JSON.parse(host.files[responseKey(MODULE)].content) as { raw: { result: Record<string, unknown> } };
  const { tree, authorities, meta } = raw.result;
  return `${ACCEPTED_TITLE}\n${JSON.stringify({ tree, authorities, meta }, null, 2)}`;
}

function otherInput(host: Host): void {
  inputFile(host).content = `${JSON.stringify({ inputHash: 'sha256:other', attempt: '1' })}\n`;
}

void test('candidate without screens sends the accepted answer, not menu.json, and leaves the module in force intact', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    otherInput(host);
    const before = snapshotCanonical(host);
    const answerReads = countReads(host.files[responseKey(MODULE)]);
    const menuReads = countReads(host.files[canonicalMenuKey]);
    const human = await requestOf(host);
    assert.ok(answerReads() > 0);
    assert.equal(menuReads(), 0);
    assert.ok(human.includes(acceptedBlock(host)));
    assert.equal(snapshotCanonical(host), before);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate with screens neither reads nor sends the accepted answer', async () => {
  const host = installHost();
  await openCandidate(host, ONE_SCREEN);
  try {
    const inputReads = countReads(inputFile(host));
    const answerReads = countReads(host.files[responseKey(MODULE)]);
    const menuReads = countReads(host.files[canonicalMenuKey]);
    const human = await requestOf(host);
    assert.deepEqual([inputReads(), answerReads(), menuReads()], [0, 0, 0]);
    assert.equal(human.includes(ACCEPTED_TITLE), false);
    assert.match(human, /the module's current screens/);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('candidate without screens and without an accepted answer sends no block, even with a menu.json', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    otherInput(host);
    assert.ok(host.files[canonicalMenuKey].content);
    const stored = JSON.parse(host.files[responseKey(MODULE)].content) as { verdict: string };
    stored.verdict = 'refused';
    host.files[responseKey(MODULE)].content = JSON.stringify(stored);
    const refused = await requestOf(host);
    delete host.files[keyOf(inputFile(host))];
    delete host.files[responseKey(MODULE)];
    const missing = await requestOf(host);
    for (const human of [refused, missing]) {
      assert.equal(human.includes('accepted menu'), false);
      assert.equal(human.includes('current screens'), false);
    }
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('outside /candidate the accepted answer is not sent', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  otherInput(host);
  const human = await requestOf(host);
  assert.equal(human.includes('accepted menu'), false);
});

void test('the reuse key is the same with and without the accepted answer', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    const current = (JSON.parse(inputFile(host).content) as P2MenuInputRecord).inputHash;
    const candidateHash = (): string => (JSON.parse(host.files[keyOf({ project: PROJECT, level: 4, folder: `${CANDIDATE}/pool/l2/responses/menu20`, shortName: 'input', extension: '.json' })].content) as P2MenuInputRecord).inputHash;
    await acceptOnce(host);
    assert.equal(candidateHash(), current);
    delete host.files[keyOf(inputFile(host))];
    delete host.files[responseKey(MODULE)];
    await acceptOnce(host);
    assert.equal(candidateHash(), current);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

// d2_380: the answer may carry `notes` for the Improve notebook; no artifact sees them.

const NOTE = {
  subject: 'note subject', l4Names: [], l4Says: 'nothing', decided: 'kept one page', ifWrong: 'the person searches twice',
  l4ShouldSay: 'note l4 should say', importance: 'could',
};

const draftKey = keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2`, shortName: 'menu20-draft', extension: '.json' });

async function accept(host: Host, answer: unknown): Promise<void> {
  const step = menuStep();
  const intents = await afterP2MenuPromptStep(agentMeta(), contextWith(step, { type: 'flexible', result: answer }), step, step, 1);
  assert.ok(intents.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done'));
}

void test('d2_380: the same answer with and without notes writes the same menu.json and draft', async () => {
  const without = installHost();
  seedTree(without);
  await accept(without, answerFromFixture());

  const withNotes = installHost();
  seedTree(withNotes);
  await accept(withNotes, { ...answerFromFixture() as object, notes: [NOTE] });

  assert.equal(menuText(withNotes), menuText(without));
  assert.equal(withNotes.files[draftKey].content, without.files[draftKey].content);
  assert.equal(JSON.parse(withNotes.files[responseKey(MODULE)].content).raw.result.notes.length, 1);
});

void test('d2_380: a recorded answer with notes is reused, and the accepted block leaves them out', async () => {
  const host = installHost();
  seedTree(host);
  await accept(host, { ...answerFromFixture() as object, notes: [NOTE] });
  const canonicalMenu = menuText(host);
  copyModuleTree(host, MODULE, CANDIDATE);
  seedConfig(host, []);
  setModuleRoot(MODULE, CANDIDATE);
  try {
    const step = menuStep();
    assert.equal(asksModel(await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1)), false);
    assert.deepEqual(pageIdsOf(menuText(host)), pageIdsOf(canonicalMenu));
    delete host.files[responseKey(CANDIDATE)];
    delete host.files[keyOf({ project: PROJECT, level: 4, folder: `${CANDIDATE}/pool/l2/responses/menu20`, shortName: 'input', extension: '.json' })];
    otherInput(host);
    const human = await requestOf(host);
    assert.ok(human.includes(acceptedBlock(host)));
    assert.equal(human.includes(NOTE.l4ShouldSay), false);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

// d2_378 s5: in /candidate the request carries the items of the release's l4diff.

const DIFF_TITLE = '## The l4 diff of this release';
const DIFF_ITEMS = [{
  changeId: 'grant:neutral', kind: 'grant', op: 'changed', entity: '', source: 'access.defs.ts',
  before: { dataScope: { mode: 'own' } }, after: { dataScope: { mode: 'organization' } },
}];
const DIFF_BLOCK = `${DIFF_TITLE}\n${JSON.stringify(DIFF_ITEMS, null, 2)}`;

function seedDiff(host: Host, root: string, items: unknown[] = DIFF_ITEMS): void {
  seed(host, {
    folder: `${root}/pool/l2/${P2_MENU_DEVICE}`,
    shortName: 'l4diff',
    extension: '.json',
    content: `${JSON.stringify({ schemaVersion: '2026-09-21-p4-l4diff-v1', moduleName: MODULE, items })}\n`,
  });
}

for (const [label, navigation, before] of [
  ['without screens', [], ACCEPTED_TITLE],
  ['with screens', ONE_SCREEN, "## the module's current screens"],
] as const) {
  void test(`candidate ${label} sends the l4 diff items after its reference`, async () => {
    const host = installHost();
    await openCandidate(host, [...navigation]);
    try {
      otherInput(host);
      seedDiff(host, CANDIDATE);
      const human = await requestOf(host);
      assert.ok(human.includes(DIFF_BLOCK));
      assert.ok(human.indexOf(before) >= 0 && human.indexOf(before) < human.indexOf(DIFF_TITLE));
      assert.ok(human.indexOf(DIFF_TITLE) < human.indexOf('## Candidates'));
    } finally {
      setModuleRoot(MODULE, null);
    }
  });
}

void test('candidate without an l4diff file or without items sends no diff block', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    otherInput(host);
    seedDiff(host, MODULE);
    assert.equal((await requestOf(host)).includes(DIFF_TITLE), false);
    seedDiff(host, CANDIDATE, []);
    assert.equal((await requestOf(host)).includes(DIFF_TITLE), false);
  } finally {
    setModuleRoot(MODULE, null);
  }
});

void test('outside /candidate the l4diff on disk is neither read nor sent', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  otherInput(host);
  seedDiff(host, MODULE);
  const reads = countReads(host.files[keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2/${P2_MENU_DEVICE}`, shortName: 'l4diff', extension: '.json' })]);
  assert.equal((await requestOf(host)).includes(DIFF_TITLE), false);
  assert.equal(reads(), 0);
});

void test('the l4 diff stays out of the reuse key: the same input still skips the model', async () => {
  const host = installHost();
  await openCandidate(host, []);
  try {
    seedDiff(host, CANDIDATE);
    const step = menuStep();
    const intents = await beforeP2MenuPromptStep(agentMeta(), contextWith(step), step, step, 1);
    assert.equal(asksModel(intents), false);
    const stored = (root: string): string => (JSON.parse(host.files[keyOf({ project: PROJECT, level: 4, folder: `${root}/pool/l2/responses/menu20`, shortName: 'input', extension: '.json' })].content) as P2MenuInputRecord).inputHash;
    assert.equal(stored(CANDIDATE), stored(MODULE));
  } finally {
    setModuleRoot(MODULE, null);
  }
});
