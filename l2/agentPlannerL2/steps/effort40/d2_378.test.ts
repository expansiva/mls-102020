/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/effort40/d2_378.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { setModuleRoot } from '/_102035_/l2/solution/fs.js';
import { executeP2Effort } from '/_102020_/l2/agentPlannerL2/steps/effort40/agentP2Effort.js';
import { P2_BACKEND_SCHEMA_VERSION } from '/_102020_/l2/agentPlannerL2/steps/effort40/contracts.js';
import { planNewReleaseL2 } from '/_102020_/l2/agentNewReleaseL2/helpers/plan.js';
import { markedPageIds, marksDifferMessage } from '/_102020_/l2/agentNewReleaseL2/helpers/steps.js';
import { changeEffortFileStatus, mergeChangeEffort } from '/_102035_/l2/solution/gates/changeEffort/gate.js';
import {
  CHANGE_EFFORT_SCHEMA_VERSION,
  type ChangeEffortFile,
  type EffortAnswer,
  type L4DiffItem,
} from '/_102035_/l2/solution/poolPlan.js';

const PROJECT = 102047;
const MODULE = 'modNeutro';
const CANDIDATE = `${MODULE}/tobe/plan`;
const THREAD = `${MODULE}-20260101000000`;
const MESSAGE = `20260101000100_${THREAD}_1`;
const AT = new Date(Date.UTC(2026, 0, 1, 0, 2, 0));
const PAGES = ['pagina_a', 'pagina_b', 'pagina_c'];
const CHANGE_ID = 'rule:regra_x';

type Stored = {
  project: number; level: number; folder: string; shortName: string; extension: string;
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
};
type Info = { project: number; level: number; folder: string; shortName: string; extension: string };

function keyOf(info: Info): string {
  return `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
}

type Write = (info: Partial<Info> & { folder: string; shortName: string }, value: unknown) => Stored;

function installHost(): Write {
  const files: Record<string, Stored> = {};
  const put = (info: Info, content: string): Stored => {
    const file: Stored = {
      ...info,
      status: 'changed',
      versionRef: '1',
      content,
      getValueInfo: async () => ({ content: file.content }),
      getContent: async () => file.content,
    };
    files[keyOf(file)] = file;
    return file;
  };
  (globalThis as unknown as Record<string, unknown>).mls = {
    actualProject: PROJECT,
    events: { addEventListener() {}, removeEventListener() {}, dispatch() {}, fireFileAction() {} },
    stor: {
      files,
      getKeyToFile: keyOf,
      addOrUpdateFile: (info: Info & { source?: string }) => put({
        project: info.project,
        level: info.level,
        folder: info.folder,
        shortName: info.shortName,
        extension: info.extension,
      }, info.source || ''),
      localStor: {
        setContent: async (file: Stored, value: { content: string }) => { file.content = value.content; },
        listFolder: () => [],
        deleteFile: (file: Stored) => {
          const stored = files[keyOf(file)];
          if (stored) stored.status = 'deleted';
        },
      },
    },
  };
  return (info, value) => put(
    { project: PROJECT, level: 4, extension: '.json', ...info },
    `${JSON.stringify(value, null, 2)}\n`,
  );
}

function menu(ids: readonly string[] = PAGES): unknown {
  return {
    schemaVersion: '2026-09-20-p2-menu-v2.2',
    moduleName: MODULE,
    userLanguage: 'en',
    device: 'web',
    tree: ids.map(id => ({ id, kind: 'page', label: id, organisms: [{ kind: 'list', text: id }], action: 'keep' })),
    authorities: { 'actor:papel': [...ids] },
    meta: { journeys: {}, processes: {}, removed: [] },
  };
}

/** A front-end answer that rebuilds one page only. */
function changeEffort(): ChangeEffortFile {
  const item: L4DiffItem = { changeId: CHANGE_ID, kind: 'rule', op: 'changed', entity: '', source: 'rules.defs.ts' };
  const answer: EffortAnswer = {
    master: { project: '102020', kind: 'l2', device: 'web' },
    item: CHANGE_ID,
    status: 'computed',
    create: [],
    regenerateDefs: [{ kind: 'page', id: 'pagina_a', path: `l2/${MODULE}/web/contracts/pagina_a.defs.ts` }],
    materialize: [],
    remove: [],
    runAgents: [],
    contract: 'change',
  };
  const perItem = [{ item: CHANGE_ID, answers: [answer] }];
  return {
    schemaVersion: CHANGE_EFFORT_SCHEMA_VERSION,
    module: MODULE,
    base: { baseId: 'base', revisionId: 'rev', candidateRoot: CANDIDATE },
    request: { text: 'change', items: [item] },
    masters: [answer.master],
    perItem,
    merged: mergeChangeEffort(perItem),
    untouched: { count: 0, sealHash: 'seal' },
    status: changeEffortFileStatus(perItem),
  };
}

/** `/candidate` run of a three-page menu. `accepted` is the menu of the module in force, or null for none. */
function seed(navigationIds: readonly string[], accepted: readonly string[] | null) {
  const write = installHost();
  const navigation = navigationIds.map(id => ({ id, label: id, href: `/${MODULE}/${id}`, description: '', actors: [] }));
  write({ level: 5, folder: '', shortName: 'config' }, { projects: { [String(PROJECT)]: { modules: [{ moduleId: MODULE, navigation }] } } });
  const canonical = accepted ? write({ folder: `${MODULE}/pool/l2/web`, shortName: 'menu' }, menu(accepted)) : null;
  const read = { count: 0 };
  if (canonical) {
    const { getValueInfo, getContent } = canonical;
    canonical.getValueInfo = async () => { read.count += 1; return getValueInfo(); };
    canonical.getContent = async () => { read.count += 1; return getContent(); };
  }
  write({ folder: `${CANDIDATE}/pool/l2`, shortName: MESSAGE }, {
    from: 'l1',
    to: 'l2',
    thread: THREAD,
    round: 1,
    mode: 'estimate',
    subject: `backend plan of ${MODULE} (web)`,
    artifacts: ['pool/l2/web/backend.json'],
    body: 'backend plan',
  });
  write({ folder: `${CANDIDATE}/pool/l2`, shortName: 'pipeline' }, {
    schemaVersion: '2026-09-18-p2-pipeline-v2',
    flowId: 'agentPlannerL2',
    moduleName: MODULE,
    status: 'inProgress',
    steps: {
      entry10: { status: 'approved', updatedAt: AT.toISOString() },
      menu20: { status: 'approved', updatedAt: AT.toISOString() },
      needs30: { status: 'approved', updatedAt: AT.toISOString() },
    },
    thread: THREAD,
    round: 1,
    messageFile: `l4/${CANDIDATE}/pool/l2/${MESSAGE}.json`,
    sourceMessages: [`${MESSAGE}.json`],
    webDir: 'empty-left: deleteFile does not remove directories',
    device: 'web',
    updatedAt: AT.toISOString(),
  });
  write({ folder: `${CANDIDATE}/pool/l2/web`, shortName: 'menu' }, menu());
  write({ folder: `${CANDIDATE}/pool/l2/web`, shortName: 'backend' }, {
    schemaVersion: P2_BACKEND_SCHEMA_VERSION,
    moduleName: MODULE,
    device: 'web',
    endpoints: [],
    usecases: [],
    tables: [],
    removed: [],
    testSupport: [],
  });
  write({ folder: `${CANDIDATE}/pool/l1/web`, shortName: 'needs' }, {
    schemaVersion: '2026-09-21-p2-needs-v1',
    moduleName: MODULE,
    device: 'web',
    menuSchema: '2026-09-20-p2-menu-v2.2',
    pages: [],
    meta: { sourceMenu: 'pool/l2/web/menu.json', generatedAt: AT.toISOString() },
  });
  write({ folder: `${CANDIDATE}/pool/l2/web`, shortName: 'l4diff' }, {
    schemaVersion: '2026-09-21-p4-l4diff-v1',
    moduleName: MODULE,
    base: 'canonical',
    candidate: CANDIDATE,
    items: changeEffort().request.items,
  });
  write({ folder: `${CANDIDATE}/pool/l4`, shortName: 'changeEffort' }, changeEffort());
  return { canonical, content: canonical?.content, read };
}

/** effort40 → markedPageIds → planNewReleaseL2 → marksDifferMessage, as agentNewReleaseL2 chains them. */
async function run(t: TestContext, navigationIds: readonly string[], accepted: readonly string[] | null = PAGES) {
  const seeded = seed(navigationIds, accepted);
  setModuleRoot(MODULE, CANDIDATE);
  try {
    const { effort } = await executeP2Effort(MODULE, AT);
    const plan = planNewReleaseL2(changeEffort(), '102020');
    assert.equal(plan.ok, true);
    if (!plan.ok) throw new Error(plan.reason);
    // agentNewReleaseL2 compares marks only outside the materialize mode.
    assert.equal(plan.mode, 'regenerate');
    assert.deepEqual(plan.pages, ['pagina_a']);
    const marked = markedPageIds(effort);
    const message = marksDifferMessage(marked, plan.pages);
    t.diagnostic(`screens ${effort.screens.map(screen => `${screen.pageId}:${screen.status}`).join(' ')}`);
    t.diagnostic(`message ${message}`);
    // The menu of the module in force is only read.
    assert.equal(seeded.canonical?.content, seeded.content);
    return { marked, message, acceptedReads: seeded.read.count };
  } finally {
    setModuleRoot(MODULE, null);
  }
}

void test('candidate with empty navigation: the accepted pages are the current ones and the release is accepted', async t => {
  const { marked, message, acceptedReads } = await run(t, []);
  assert.deepEqual(marked, ['pagina_a']);
  assert.equal(message, null);
  assert.ok(acceptedReads > 0);
});

void test('control: the same pages in navigation are accepted, without reading the accepted menu', async t => {
  const { marked, message, acceptedReads } = await run(t, PAGES);
  assert.deepEqual(marked, ['pagina_a']);
  assert.equal(message, null);
  assert.equal(acceptedReads, 0);
});

void test('candidate with empty navigation: a page the accepted menu does not have is still to create', async t => {
  const { marked } = await run(t, [], ['pagina_a', 'pagina_b']);
  assert.deepEqual(marked, ['pagina_a', 'pagina_c']);
});

void test('candidate with empty navigation and no accepted menu: every page is to create, as before', async t => {
  const { marked, message } = await run(t, [], null);
  assert.deepEqual(marked, PAGES);
  assert.equal(message, 'planner conversation not run or marks differ: marked [pagina_a, pagina_b, pagina_c]; planned [pagina_a]');
});
