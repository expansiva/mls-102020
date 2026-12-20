/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/d2_369.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { isP2CandidateRoot, type P2ConfigNavigationItem } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import { setModuleRoot } from '/_102035_/l2/solution/fs.js';
import {
  beforeP2MenuPromptStep,
  buildP2MenuHumanPrompt,
  p2MenuInputHash,
  type P2MenuSources,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.js';
import type { MenuHubNode, MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';
import {
  buildP2MenuFile,
  hubSelectionIssues,
  parseP2Grants,
  type MenuV2,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { P2JourneyView, P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';

function page(id: string, actsOnChosen?: boolean): MenuPageNode {
  const node: MenuPageNode & { actsOnChosen?: boolean } = {
    id, kind: 'page', label: id, organisms: [{ kind: 'list', text: id }],
  };
  if (actsOnChosen !== undefined) node.actsOnChosen = actsOnChosen;
  return node;
}

const grants = parseP2Grants({
  grants: [{
    grantId: 'g', actorRef: 'operador', title: '', description: '', entityRefs: ['Item'],
    dataScope: { mode: 'organization' }, disclosure: { mode: 'full' },
  }],
});

const journeys: P2JourneyView[] = [{
  journeyId: 'escolherItem', actorRef: 'operador', title: 'escolher', steps: [
    { stepId: 'escolher', kind: 'locate', entity: 'Item' },
  ],
}];

function draftOf(hubId: string, listId: string, listed: string[]): MenuV2 {
  const hub: MenuHubNode = {
    id: hubId, kind: 'hub', label: 'Itens', context: 'Item', text: 'Os itens.',
    children: [page(listId), page('detalhe', true)],
  };
  return {
    tree: [hub],
    authorities: { 'actor:operador': [hubId] },
    meta: { journeys: { escolherItem: listed }, processes: {}, records: {} },
  };
}

function childIds(tree: readonly MenuNode[]): string[] {
  const hub = tree[0];
  if (!hub || hub.kind !== 'hub') return [];
  return hub.children.map(child => child.id);
}

void test('a list child that a locate journey points at is the selection, so nothing is inserted', () => {
  const draft = draftOf('item', 'lista', ['lista', 'detalhe']);
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft,
  });
  assert.deepEqual(childIds(file.tree), ['lista', 'detalhe']);
  assert.deepEqual(hubSelectionIssues(draft, grants, journeys), []);
});

void test('the same list stays the selection after the hub is renamed', () => {
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys,
    draft: draftOf('peca', 'item_selecao', ['item_selecao', 'detalhe']),
  });
  assert.deepEqual(childIds(file.tree), ['item_selecao', 'detalhe']);
});

void test('without that list child the hub still gains <hub>_selecao', () => {
  const hub: MenuHubNode = {
    id: 'item', kind: 'hub', label: 'Itens', context: 'Item', text: 'Os itens.',
    children: [page('detalhe', true)],
  };
  const draft: MenuV2 = {
    tree: [hub],
    authorities: { 'actor:operador': ['item'] },
    meta: { journeys: { escolherItem: ['detalhe'] }, processes: {}, records: {} },
  };
  const file = buildP2MenuFile({
    moduleName: 'controle', userLanguage: 'pt-BR', grants, journeys, draft,
  });
  assert.deepEqual(childIds(file.tree), ['item_selecao', 'detalhe']);
});

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(HERE, '../workspaces20/fixtures/mensalidadesAcademia');
const LIVE_MODULE = 'mensalidadesAcademia';
const PROJECT = 102047;

const bareSources: P2L4Sources = {
  moduleName: 'controle',
  userLanguage: 'pt-BR',
  journeys: [],
  actors: [],
  entities: [],
  ontologyEntities: [],
};

function bareMenuSources(): P2MenuSources {
  return { sources: bareSources, grants: [], processes: [], externalSystems: [] };
}

const oneScreen: P2ConfigNavigationItem = {
  id: 'lista',
  label: 'Lista',
  href: '/controle/lista',
  description: 'A lista viva.',
  actors: ['operador'],
  landing: true,
};

void test('current screens are in the human prompt only when the navigation has pages', () => {
  const withScreens = buildP2MenuHumanPrompt({ menuSources: bareMenuSources(), currentNavigation: [oneScreen] });
  assert.match(withScreens, /the module's current screens/);
  assert.match(withScreens, /"id": "lista"/);
  const without = buildP2MenuHumanPrompt({ menuSources: bareMenuSources() });
  assert.equal(without.includes('current screens'), false);
  const empty = buildP2MenuHumanPrompt({ menuSources: bareMenuSources(), currentNavigation: [] });
  assert.equal(empty.includes('current screens'), false);
});

void test('the input hash covers the same current-screens block, and an empty navigation stays out', async () => {
  const plain = await p2MenuInputHash(bareMenuSources());
  const empty = await p2MenuInputHash(bareMenuSources(), []);
  assert.equal(empty, plain);
  const withScreens = await p2MenuInputHash(bareMenuSources(), [oneScreen]);
  assert.notEqual(withScreens, plain);
  const renamed = await p2MenuInputHash(bareMenuSources(), [{ ...oneScreen, id: 'lista_2' }]);
  assert.notEqual(renamed, withScreens);
});

type Stored = {
  project: number; level: number; folder: string; shortName: string; extension: string;
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};

function keyOf(info: { project: number | string; level: number | string; folder: string; shortName: string; extension: string }): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

function installHost(): void {
  const files: Record<string, Stored> = {};
  const seed = (opts: { project?: number; level?: number; folder: string; shortName: string; extension?: string; content: string }) => {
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
    files[keyOf(file)] = file;
  };
  const put = (folder: string, shortName: string, rel: string, root = FIXTURE) => {
    seed({ folder, shortName, content: readFileSync(path.join(root, rel), 'utf8') });
  };
  put(LIVE_MODULE, 'module', 'module.defs.ts');
  put(LIVE_MODULE, 'access', 'access.defs.ts');
  put(LIVE_MODULE, 'workflows', 'workflows.defs.ts', path.join(HERE, 'fixtures'));
  put(`${LIVE_MODULE}/journeys`, 'index', 'journeys/index.defs.ts');
  for (const name of readdirSync(path.join(FIXTURE, 'journeys')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${LIVE_MODULE}/journeys`, name.replace(/\.defs\.ts$/, ''), `journeys/${name}`);
  }
  put(`${LIVE_MODULE}/ontology`, 'index', 'ontology/index.defs.ts');
  for (const name of readdirSync(path.join(FIXTURE, 'ontology')).filter(item => item.endsWith('.defs.ts') && item !== 'index.defs.ts')) {
    put(`${LIVE_MODULE}/ontology`, name.replace(/\.defs\.ts$/, ''), `ontology/${name}`);
  }
  seed({
    project: 102020, level: 2, folder: 'agentPlannerL2/skills', shortName: 'menu', extension: '.md',
    content: readFileSync(path.join(HERE, '../../skills/menu.md'), 'utf8'),
  });
  seed({
    project: 102020, level: 2, folder: 'agentPlannerL2/steps/menu20', shortName: 'prompt', extension: '.md',
    content: readFileSync(path.join(HERE, 'prompt.md'), 'utf8'),
  });
  seed({
    project: 102020, level: 2, folder: 'agentPlannerL2/schemas', shortName: 'menu.schema', extension: '.json',
    content: readFileSync(path.join(HERE, '../../schemas/menu.schema.json'), 'utf8'),
  });
  seed({
    level: 4, folder: `${LIVE_MODULE}/pool/l2`, shortName: 'pipeline', extension: '.json',
    content: `${JSON.stringify({
      schemaVersion: '2026-09-18-p2-pipeline-v2',
      flowId: 'agentPlannerL2',
      moduleName: LIVE_MODULE,
      status: 'inProgress',
      steps: { entry10: { status: 'approved', updatedAt: '2026-09-18T10:30:00.000Z' } },
      sourceMessages: [],
      updatedAt: '2026-09-18T10:30:00.000Z',
    })}\n`,
  });
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {} },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: () => {},
      localStor: { setContent: async () => {}, listFolder: () => [], deleteFile: () => {} },
    },
  };
}

function promptStep(): mls.msg.AIAgentStep {
  return {
    type: 'agent', stepId: 20, interaction: null, stepTitle: 'Menu', status: 'waiting_human_input', nextSteps: [],
    agentName: 'agentPlannerL2',
    prompt: JSON.stringify({ planId: 'menu20', moduleName: LIVE_MODULE }),
    rags: [],
    planning: { planId: 'menu20', dependsOn: ['entry10-done'], executionMode: 'sequential', executionHost: 'client' },
  };
}

function contextOf(step: mls.msg.AIAgentStep): mls.msg.ExecutionContext {
  const root: mls.msg.AIAgentStep = {
    type: 'agent', stepId: 1, interaction: null, stepTitle: 'plan', status: 'waiting_human_input',
    nextSteps: [step], agentName: 'agentPlannerL2', prompt: '', rags: [],
    planning: { planId: 'root', dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  };
  return {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: { moduleName: LIVE_MODULE } } },
  } as unknown as mls.msg.ExecutionContext;
}

async function humanOutsideCandidate(navigation?: P2ConfigNavigationItem[]): Promise<string> {
  installHost();
  setModuleRoot(LIVE_MODULE, null);
  assert.equal(isP2CandidateRoot(LIVE_MODULE), false);
  if (navigation) {
    const files = ((globalThis as unknown as { mls: { stor: { files: Record<string, Stored> } } }).mls.stor.files);
    const file: Stored = {
      project: PROJECT, level: 5, folder: '', shortName: 'config', extension: '.json',
      status: 'changed', versionRef: '1',
      content: `${JSON.stringify({ projects: { [String(PROJECT)]: { modules: [{ moduleId: LIVE_MODULE, navigation }] } } })}\n`,
      getValueInfo: async () => ({ content: file.content }),
      getContent: async () => file.content,
    };
    files[keyOf(file)] = file;
  }
  const step = promptStep();
  const agent: IAgentMeta = { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2', agentDescription: 'test', visibility: 'public' };
  const intents = await beforeP2MenuPromptStep(agent, contextOf(step), step, step, 1);
  assert.equal(intents.length, 1);
  assert.equal(intents[0].type, 'prompt_ready');
  return String((intents[0] as mls.msg.AgentIntentPromptReady).humanPrompt || '');
}

void test('outside a candidate, live screens anchor the prompt and an empty navigation does not', async () => {
  const anchored = await humanOutsideCandidate([oneScreen]);
  assert.match(anchored, /the module's current screens/);
  assert.match(anchored, /"id": "lista"/);
  const firstGeneration = await humanOutsideCandidate();
  assert.equal(firstGeneration.includes('current screens'), false);
  const emptyNavigation = await humanOutsideCandidate([]);
  assert.equal(emptyNavigation.includes('current screens'), false);
});
