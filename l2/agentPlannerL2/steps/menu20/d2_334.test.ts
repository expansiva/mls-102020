/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_334.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { P2_MENU_DEVICE, p2MenuFile, p2PipelineFile } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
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

function pipelineText(host: Host): string {
  return host.files[keyOf(p2PipelineFile(MODULE))].content;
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

function reused(intents: mls.msg.AgentIntent[], unchanged: boolean): boolean {
  const status = intents.find(intent => intent.type === 'update-status') as mls.msg.AgentIntentUpdateStatus | undefined;
  const done = intents.some(intent => intent.type === 'add-step' && (intent as mls.msg.AgentIntentAddStep).step.planning?.planId === 'menu20-done');
  return done && status?.status === 'completed' && (unchanged
    ? status.traceMsg === 'menu20 reused the accepted answer unchanged'
    : (status.traceMsg || '').startsWith('menu20 reused the accepted answer:'));
}

void test('d2_334: equal input rebuilds the same menu, and rebuilds a menu the code changed', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  const menu = menuText(host);
  const pipeline = pipelineText(host);
  const sameStep = menuStep();
  const same = await beforeP2MenuPromptStep(agentMeta(), contextWith(sameStep), sameStep, sameStep, 1);
  assert.equal(reused(same, true), true);
  assert.equal(menuText(host), menu);
  assert.equal(pipelineText(host), pipeline);

  const parsed = JSON.parse(menu) as { userLanguage?: string };
  parsed.userLanguage = 'xx';
  host.files[keyOf(p2MenuFile(MODULE))].content = `${JSON.stringify(parsed)}\n`;
  const changedStep = menuStep();
  const changed = await beforeP2MenuPromptStep(agentMeta(), contextWith(changedStep), changedStep, changedStep, 1);
  assert.equal(reused(changed, false), true);
  assert.notEqual(menuText(host), `${JSON.stringify(parsed)}\n`);
  assert.equal(JSON.parse(menuText(host)).userLanguage, JSON.parse(menu).userLanguage);
});

void test('d2_334: equal input whose stored answer the gate refuses goes to the model', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  const menu = menuText(host);
  const responseKey = keyOf({ project: PROJECT, level: 4, folder: `${MODULE}/pool/l2/responses/menu20`, shortName: 'menu-1', extension: '.json' });
  const stored = JSON.parse(host.files[responseKey].content) as { raw: { result: unknown } };
  stored.raw.result = { tree: [], authorities: {}, meta: { journeys: {}, processes: {}, records: {}, placements: [] } };
  host.files[responseKey].content = JSON.stringify(stored);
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
  assert.equal(menuText(host), menu);
});

void test('d2_334: a changed input, or no input record, goes to the model', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  const menu = menuText(host);
  const record = inputFile(host);
  const saved = record.content;
  record.content = `${JSON.stringify({ inputHash: 'sha256:other', attempt: '1' })}\n`;
  const changedStep = menuStep();
  const changed = await beforeP2MenuPromptStep(agentMeta(), contextWith(changedStep), changedStep, changedStep, 1);
  assert.equal(asksModel(changed), true);
  assert.equal(menuText(host), menu);

  delete host.files[keyOf(record)];
  const missingStep = menuStep();
  const missing = await beforeP2MenuPromptStep(agentMeta(), contextWith(missingStep), missingStep, missingStep, 1);
  assert.equal(asksModel(missing), true);
  assert.equal(menuText(host), menu);
  record.content = saved;
});

void test('d2_334: accepting an answer writes the input record', async () => {
  const host = installHost();
  seedTree(host);
  await acceptOnce(host);
  const record = JSON.parse(inputFile(host).content) as P2MenuInputRecord;
  assert.equal(record.attempt, '1');
  assert.equal(record.inputHash, await p2MenuInputHash(await loadP2MenuSources(MODULE)));
  const again = JSON.parse(inputFile(host).content) as P2MenuInputRecord;
  assert.deepEqual(again, record);
});
