/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/toolClub.test.ts" enhancement="_blank"/>
import { TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

/**
 * d2_392 s3: an invented tool lending club, with no model. `fixtures/toolClub/answerPerActor.json` is written by
 * hand in the shape of the strict tool, one settings screen per actor. The check is the one of `mls-102035`.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { createAgent } from '/_102020_/l2/agentPlannerL2/agentPlannerL2.js';
import { assignSettingsPages, planFromAnswer, settingsLast, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { planActionActors, planSettingsPages } from '/_102035_/l2/solution/plan/actors.js';
import { checkFrontendPlan, type L4PlanSources } from '/_102035_/l2/solution/plan/check.js';
import {
  FRONTEND_PLAN_SCHEMA_VERSION,
  TOBE_PLAN_SCHEMA_VERSION,
  type FrontendPlanDraft,
  type PlanFrontendRound,
  type PlanWithoutScreen,
} from '/_102035_/l2/solution/plan/types.js';
import type { L4DiffItem } from '/_102035_/l2/solution/poolPlan.js';
import type {
  Ns5AccessArtifact,
  Ns5IntegrationArtifact,
  Ns5JourneyArtifact,
  Ns5OntologyAnyEntity,
  Ns5RulesAny,
  Ns5WorkflowsArtifact,
} from '/_102035_/l2/solution/types.js';

interface Answer { pages: FrontendAnswerPage[]; withoutScreen: PlanWithoutScreen[]; notes: unknown[] }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const json = <T>(name: string): T => JSON.parse(readFileSync(path.join(HERE, 'fixtures/toolClub', name), 'utf8')) as T;
const L4 = json<Record<string, unknown>>('l4.json');
const ANSWER = json<Answer>('answerPerActor.json');

const journeys = Object.entries(L4)
  .filter(([file]) => file.startsWith('journeys/') && !file.endsWith('index.defs.ts'))
  .map(([, content]) => content as Ns5JourneyArtifact);
const sources: L4PlanSources = {
  access: L4['access.defs.ts'] as Ns5AccessArtifact,
  rules: L4['rules.defs.ts'] as Ns5RulesAny,
  journeys,
  entities: ['Implement', 'Borrower', 'Borrowing'].map(id => L4[`ontology/${id}.defs.ts`] as Ns5OntologyAnyEntity),
  workflows: L4['workflows.defs.ts'] as Ns5WorkflowsArtifact,
  integration: L4['integration.defs.ts'] as Ns5IntegrationArtifact,
};

/** The hand written answer, changed by the case. */
function answer(change: (value: Answer) => void = () => {}): Answer {
  const value = structuredClone(ANSWER);
  change(value);
  return value;
}
const pageOf = (value: Answer, pageId: string): FrontendAnswerPage => value.pages.find(page => page.pageId === pageId)!;
const actOf = (value: Answer, pageId: string, actionId: string): FrontendAnswerPage['does'][number] =>
  pageOf(value, pageId).does.find(action => action.actionId === actionId)!;

function planOf(value: Answer): FrontendPlanDraft {
  return { pages: planFromAnswer(value.pages).pages, withoutScreen: value.withoutScreen };
}
/** What the round writes: the id and the label, then the settings screens last. */
function placed(value: Answer, ready: FrontendPlanDraft['pages'] = []): FrontendPlanDraft['pages'] {
  const actors = sources.access.actors;
  const pages = assignSettingsPages(planFromAnswer(value.pages).pages, journeys, actors, ready);
  return settingsLast(pages, planSettingsPages(journeys, actors, ready).map(row => row.pageId));
}
const codesOf = (value: Answer): string[] => checkFrontendPlan(planOf(value), sources).map(issue => issue.code);
function returnsWith(code: string, change: (value: Answer) => void): void {
  const codes = codesOf(answer(change));
  assert.ok(codes.includes(code), `expected ${code}, got: ${codes.join(', ') || 'no issue'}`);
}

describe('tool club: the plan of the answer', () => {
  it('has one settings screen per actor, each act with its step and each actor with only their acts', () => {
    const { pages } = planOf(answer());
    assert.deepEqual(pages.map(page => page.pageId), ['lend', 'returns', 'settingsDesk', 'settingsKeeper']);
    const acts = (pageId: string) => pageOf(answer(), pageId).does.map(action => [action.actionId, action.steps, planActionActors(action.steps, journeys)]);
    assert.deepEqual(acts('settingsKeeper'), [
      ['listImplements', ['settingsKeeper.seeImplements'], ['keeper']],
      ['addImplement', ['settingsKeeper.addImplement'], ['keeper']],
      ['retireImplement', ['settingsKeeper.retireImplement'], ['keeper']],
    ]);
    assert.deepEqual(acts('settingsDesk'), [
      ['listBorrowers', ['settingsDesk.seeBorrowers'], ['desk']],
      ['addBorrower', ['settingsDesk.addBorrower'], ['desk']],
    ]);
    for (const pageId of ['settingsDesk', 'settingsKeeper']) {
      const settings = pages.find(page => page.pageId === pageId);
      assert.ok(settings);
      assert.deepEqual([...settings.actors].sort(), planActionActors(settings.does.flatMap(action => action.steps), journeys).sort());
    }
  });

  it('drops the empty detail, order and what', () => {
    const { pages, warnings } = planFromAnswer(answer().pages);
    assert.deepEqual(warnings, []);
    const retire = pages.flatMap(item => item.does).find(action => action.actionId === 'retireImplement');
    assert.ok(retire);
    assert.equal('detail' in retire, false);
    assert.equal('order' in retire, false);
    assert.equal('what' in pages[0].does[2].informs[0], false);
    assert.equal(pages[1].does[0].informs[0].what, 'period');
  });

  it('drops a what written beside a field, with a warning', () => {
    const { pages, warnings } = planFromAnswer(answer(value => { actOf(value, 'lend', 'lend').informs[0].what = 'the tool'; }).pages);
    assert.equal(warnings.length, 1);
    assert.equal('what' in pages[0].does[2].informs[0], false);
  });
});

describe('tool club: the check of mls-102035', () => {
  it('accepts the whole answer: one settings screen per actor, a do with one step of each actor', () => {
    assert.deepEqual(checkFrontendPlan(planOf(answer()), sources), []);
  });

  it('returns a settings step outside the settings screen', () => {
    returnsWith('L4PLAN_SETTINGS_PAGE', value => {
      const moved = pageOf(value, 'settingsKeeper').does.splice(1, 1);
      pageOf(value, 'lend').does.push({ ...moved[0], actionId: 'registerImplement' });
    });
  });

  it('returns a business act inside the settings screen', () => {
    returnsWith('L4PLAN_SETTINGS_PAGE', value => { pageOf(value, 'settingsKeeper').does.push(actOf(value, 'lend', 'lend')); });
  });

  it('returns an act with no step', () => {
    returnsWith('L4PLAN_NO_STEP', value => { actOf(value, 'returns', 'noteReturn').steps = []; });
  });

  it('returns a do with two steps of the same actor', () => {
    returnsWith('L4PLAN_STEP_ACTOR', value => { actOf(value, 'returns', 'takeBack').steps.push('returnAtDesk.noteReturn'); });
  });

  it('returns a screen with an actor no act has', () => {
    returnsWith('L4PLAN_PAGE_ACTORS', value => { pageOf(value, 'lend').actors.push('keeper'); });
  });

  it('returns an inform with no field and no what', () => {
    returnsWith('L4PLAN_INFORM_WHAT', value => { actOf(value, 'returns', 'listBorrowings').informs[0].what = ''; });
  });

  it('returns an order by a field that does not exist', () => {
    returnsWith('L4PLAN_UNKNOWN_FIELD', value => { actOf(value, 'lend', 'listImplements').order = ['Implement.colour']; });
  });

  it('returns an order by a field denied to the actor', () => {
    const plan = answer();
    actOf(plan, 'lend', 'listImplements').order = ['Implement.details.cost'];
    assert.ok(codesOf(plan).includes('L4PLAN_FIELD_DENIED'));
  });

  for (const key of ['short', 'more'] as const) {
    it(`returns an explain with '${key}' empty`, () => {
      returnsWith('L4PLAN_EXPLAIN_EMPTY', value => { pageOf(value, 'lend').explain[key] = ''; });
    });
  }
});

/* The round through the step. */

const PROJECT = 900001;
interface Info { project: number; level: number; folder: string; shortName: string; extension: string }
interface Stored extends Info {
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
}

/** `root` is where the L4 of the club is under the module folder: '' or the root of a version. */
function installHost(root = ''): { files: Record<string, Stored>; writes: string[] } {
  const files: Record<string, Stored> = {};
  const writes: string[] = [];
  const keyOf = (info: Info): string => `${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`;
  const seed = ({ project, level, folder, shortName, extension }: Info, content: string): Stored => {
    const file: Stored = {
      project, level, folder, shortName, extension, content, status: 'changed', versionRef: '1',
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
      addOrUpdateFile: (info: Info & { source?: string }) => seed(info, info.source || ''),
      localStor: {
        setContent: async (file: Stored, value: { content: string }) => {
          file.content = value.content;
          writes.push(`${file.folder}/${file.shortName}${file.extension}`);
        },
        listFolder: () => [],
      },
    },
  };
  for (const [relative, content] of Object.entries(L4)) {
    const full = `toolClub/${root}${relative}`;
    const slash = full.lastIndexOf('/');
    seed({ project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: full.slice(slash + 1, -'.defs.ts'.length), extension: '.defs.ts' },
      `export const data = ${JSON.stringify(content)} as const;\n`);
  }
  for (const name of ['prompt.md', 'rules.md', 'frontend.schema.json', 'revise.md', 'revision.schema.json', 'rounds.schema.json']) {
    const at = name.lastIndexOf('.');
    seed({ project: 102020, level: 2, folder: 'agentPlannerL2/steps/frontend20', shortName: name.slice(0, at), extension: name.slice(at) },
      readFileSync(path.join(HERE, name), 'utf8'));
  }
  return { files, writes };
}

/** One first round answered with `value`. */
async function firstRound(value: Answer): Promise<{ intents: mls.msg.AgentIntent[]; host: ReturnType<typeof installHost> }> {
  const host = installHost();
  const agentStep = (stepId: number, planId: string, prompt: string, agentName: string): mls.msg.AIAgentStep => ({
    type: 'agent', stepId, interaction: null, stepTitle: planId, status: 'waiting_human_input', nextSteps: [], agentName, prompt, rags: [],
    planning: { planId, dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  });
  const step = {
    ...agentStep(20, 'frontend20', JSON.stringify({ moduleName: 'toolClub', l4Files: true, round: 1 }), 'agentPlannerL2'),
    interaction: { payload: [{ type: 'flexible', result: value }] } as unknown as mls.msg.AIInteraction,
  };
  const root = agentStep(1, 'root', '', 'agentPlannerL4');
  root.nextSteps = [step];
  const context = {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: {} } },
  } as unknown as mls.msg.ExecutionContext;
  const meta: IAgentMeta = { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2', agentDescription: 'test', visibility: 'public' };
  return { intents: await createAgent().afterPromptStep!(meta, context, root, step, 1), host };
}

const PLAN_FILES = /\/(?:tobe_)?(?:frontend|backend)\.json$/;

describe('tool club: the round through the step', () => {
  it('writes the clean plan in the round file, and none of the four plan files', async () => {
    const value = answer();
    actOf(value, 'lend', 'lend').informs[0].what = 'the tool';
    const { intents, host } = await firstRound(value);
    const round = Object.values(host.files).find(file => file.folder === 'toolClub/pool/l2/frontend20' && file.shortName === 'round-1');
    assert.ok(round, JSON.stringify(intents));
    const written = JSON.parse(round.content) as PlanFrontendRound;
    assert.deepEqual(written.plan.pages, placed(value));
    assert.equal(written.warnings.length, 1);
    assert.deepEqual(host.writes.filter(file => PLAN_FILES.test(file)), []);
  });

  it('sends an act with no step back once, with the reason, and does not cut it', async () => {
    const value = answer();
    actOf(value, 'returns', 'noteReturn').steps = [];
    const { intents, host } = await firstRound(value);
    const added = intents.find((intent): intent is mls.msg.AgentIntentAddStep => intent.type === 'add-step');
    assert.ok(added, JSON.stringify(intents));
    const args = JSON.parse(String((added.step as mls.msg.AIAgentStep).prompt)) as { repairAttempt: number; gateFeedback: string };
    assert.equal(args.repairAttempt, 1);
    assert.match(args.gateFeedback, /L4PLAN_NO_STEP.*noteReturn/);
    assert.deepEqual(host.writes.filter(file => file.includes('/round-')), []);
  });
});

/* The revision over ready screens (d2_397 s1). */

const VERSION = 'pipeline/changes/c1/revisions/r1/l4';
const REVISION = 'l2/frontend20/changes-1.json';
const ruleChange: L4DiffItem = { changeId: 'c1', kind: 'rule', op: 'changed', entity: 'Borrowing', source: 'rules.defs.ts' };
const READY = planFromAnswer(ANSWER.pages).pages;
const NOTHING = { pages: [], removePages: [], removeActs: [], withoutScreen: [], notes: [] };

/** The club with its three screens ready (no open `create` task), an old note and what changed in the L4. */
function readyClub(changes: L4DiffItem[], root = ''): ReturnType<typeof installHost> {
  const host = installHost(root);
  const put = (relative: string, value: object): void => {
    const full = `toolClub/${root}${relative}`;
    const slash = full.lastIndexOf('/');
    const info: Info = { project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: full.slice(slash + 1, -'.json'.length), extension: '.json' };
    const content = JSON.stringify(value);
    host.files[`${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`] = {
      ...info, content, status: 'changed', versionRef: '1', getValueInfo: async () => ({ content }), getContent: async () => content,
    };
  };
  put(`${FRONTEND_PLAN_FILE}.json`, {
    schemaVersion: FRONTEND_PLAN_SCHEMA_VERSION, moduleName: 'toolClub', frontend: 'web',
    pages: READY.map(page => ({ ...page, contract: `l2/toolClub/web/contracts/${page.pageId}.defs.ts` })),
    withoutScreen: ANSWER.withoutScreen,
  });
  put(`${TOBE_FRONTEND_PLAN_FILE}.json`, {
    schemaVersion: TOBE_PLAN_SCHEMA_VERSION, moduleName: 'toolClub', tasks: [],
    notes: [{ subject: 'noteFromBefore', item: 'page:lend' }],
  });
  put('pool/l2/frontend20/changes-1.json', { round: 1, items: changes });
  return host;
}

/** The request of the first round, or with `value` its answer. `file` '' is the round from scratch. */
async function revise(file: string, value?: object, candidate = '', round = 1): Promise<mls.msg.AgentIntent[]> {
  const prompt = { moduleName: 'toolClub', l4Files: true, round, ...(file ? { file } : {}), ...(candidate ? { candidate } : {}) };
  const planId = round === 1 ? 'frontend20' : `frontend20-${round}`;
  const step: mls.msg.AIAgentStep = {
    type: 'agent', stepId: 20, interaction: value ? { payload: [{ type: 'flexible', result: value }] } as unknown as mls.msg.AIInteraction : null,
    stepTitle: planId, status: 'waiting_human_input', nextSteps: [], agentName: 'agentPlannerL2', prompt: JSON.stringify(prompt), rags: [],
    planning: { planId, dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
  };
  const root: mls.msg.AIAgentStep = { ...step, stepId: 1, interaction: null, agentName: 'agentPlannerL4', prompt: '', nextSteps: [step] };
  const context = {
    message: { orderAt: 'msg-1', threadId: 'thread-1', content: '', senderId: 'u' },
    task: { PK: 'task-1', iaCompressed: { nextSteps: [root], longMemory: {} } },
  } as unknown as mls.msg.ExecutionContext;
  const meta: IAgentMeta = { agentName: 'agentPlannerL2', agentProject: 102020, agentFolder: 'agentPlannerL2', agentDescription: 'test', visibility: 'public' };
  const agent = createAgent();
  return value ? agent.afterPromptStep!(meta, context, root, step, 1) : agent.beforePromptStep!(meta, context, root, step, 1);
}

function roundIn(host: ReturnType<typeof installHost>, intents: mls.msg.AgentIntent[], root = '', round = 1): PlanFrontendRound {
  const found = Object.values(host.files).find(file => file.folder === `toolClub/${root}pool/l2/frontend20` && file.shortName === `round-${round}`);
  assert.ok(found, JSON.stringify(intents));
  return JSON.parse(found.content) as PlanFrontendRound;
}

function putPool(host: ReturnType<typeof installHost>, shortName: string, value: object): void {
  const info: Info = { project: PROJECT, level: 4, folder: 'toolClub/pool/l2/frontend20', shortName, extension: '.json' };
  const content = JSON.stringify(value);
  host.files[`${info.project}_${info.level}_${info.folder}/${info.shortName}${info.extension}`] = {
    ...info, content, status: 'changed', versionRef: '1',
    getValueInfo: async () => ({ content }),
    getContent: async () => content,
  };
}

const bytes = (pages: readonly object[]): string[] => pages.map(page => JSON.stringify(page));

describe('tool club: the revision over ready screens', () => {
  it('changes one screen: the others stay byte for byte, changed has only its acts and the notes are of this conversation', async () => {
    const host = readyClub([ruleChange]);
    const asked = await revise(REVISION);
    assert.equal(asked[0].type, 'prompt_ready', JSON.stringify(asked));
    const lend = structuredClone(ANSWER.pages[0]);
    lend.does[2].detail = 'The borrower is told the day of the return.';
    const note = { subject: 'noteOfNow' };
    const done = await revise(REVISION, { ...NOTHING, pages: [lend], notes: [note] });
    const round = roundIn(host, done);
    assert.deepEqual(round.changed, ['web.lend.lend']);
    assert.deepEqual(bytes(round.plan.pages.slice(1)), bytes(READY.slice(1)));
    assert.equal(round.plan.pages[0].does[2].detail, lend.does[2].detail);
    assert.deepEqual(round.removed, []);
    assert.deepEqual(round.notes, [note]);
    assert.deepEqual(host.writes.filter(file => PLAN_FILES.test(file)), []);
  });

  it('with an empty list makes no call and keeps the plan', async () => {
    const host = readyClub([]);
    const intents = await revise(REVISION);
    assert.ok(intents.every(intent => intent.type === 'update-status'), JSON.stringify(intents));
    const round = roundIn(host, intents);
    assert.deepEqual(bytes(round.plan.pages), bytes(READY));
    assert.deepEqual(round.plan.withoutScreen, ANSWER.withoutScreen);
    assert.deepEqual([round.changed, round.removed, round.notes], [[], [], []]);
    assert.deepEqual(host.writes.filter(file => file.includes('/responses/')), []);
  });

  it('takes a screen out, with the reason in removed', async () => {
    const host = readyClub([ruleChange]);
    const kept = READY.filter(page => page.pageId !== 'returns');
    const withoutScreen = checkFrontendPlan({ pages: kept, withoutScreen: ANSWER.withoutScreen }, sources)
      .map(issue => ({ from: issue.where, why: 'Returns are no longer noted here.' }));
    const why = 'The club no longer takes returns at a screen.';
    const done = await revise(REVISION, { ...NOTHING, removePages: [{ pageId: 'returns', why }], withoutScreen });
    const round = roundIn(host, done);
    assert.deepEqual(round.removed, [{ id: 'returns', why }]);
    assert.deepEqual(bytes(round.plan.pages), bytes(kept));
    assert.deepEqual(round.changed, []);
  });

  it('with candidate reads and writes at the root of the version', async () => {
    const root = `${VERSION}/`;
    const host = readyClub([], root);
    const round = roundIn(host, await revise(REVISION, undefined, VERSION), root);
    assert.deepEqual(bytes(round.plan.pages), bytes(READY));
    assert.ok(host.writes.length && host.writes.every(file => file.startsWith(`toolClub/${root}`)), host.writes.join(', '));
  });

  it('without file still refuses to plan from scratch over ready screens', async () => {
    const host = readyClub([ruleChange]);
    const intents = await revise('');
    const [status] = intents as mls.msg.AgentIntentUpdateStatus[];
    assert.equal(status.status, 'failed');
    assert.match(status.traceMsg || '', /does not plan toolClub from scratch: .*has ready screens/u);
    assert.ok(host.writes.every(file => file.endsWith('/log_l2.json')), host.writes.join(', '));
  });

  it('a new screen the model calls settings does not take the place of the ready one', async () => {
    const host = readyClub([ruleChange]);
    const keeper = { ...planFromAnswer([pageOf(ANSWER, 'settingsKeeper')]).pages[0], pageId: 'settings', label: 'Settings' };
    const readyPages = [...READY.filter(page => page.pageId === 'lend' || page.pageId === 'returns'), keeper];
    const stored = host.files[`${PROJECT}_4_toolClub/${FRONTEND_PLAN_FILE}.json`];
    const definition = JSON.parse(stored.content) as { pages: object[] };
    definition.pages = readyPages.map(page => ({ ...page, contract: `l2/toolClub/web/contracts/${page.pageId}.defs.ts` }));
    stored.content = JSON.stringify(definition);
    stored.getContent = async () => stored.content;
    stored.getValueInfo = async () => ({ content: stored.content });

    const desk = pageOf(answer(), 'settingsDesk');
    desk.pageId = 'settings';
    const round = roundIn(host, await revise(REVISION, { ...NOTHING, pages: [desk] }));
    assert.deepEqual(round.plan.pages.map(page => page.pageId), ['lend', 'returns', 'settingsDesk', 'settings']);
    const kept = round.plan.pages.find(page => page.pageId === 'settings');
    assert.ok(kept);
    assert.deepEqual(kept.does.map(action => action.actionId), ['listImplements', 'addImplement', 'retireImplement']);
    assert.equal(kept.label, 'Settings');
    const added = round.plan.pages.find(page => page.pageId === 'settingsDesk');
    assert.ok(added);
    assert.equal(added.label, 'Settings · desk');
    assert.ok(round.changed.every(id => id.startsWith('web.settingsDesk.')));
  });
});

describe('tool club: rounds 2 and 3 keep a ready settings id', () => {
  for (const round of [2, 3]) {
    it(`round ${round}: the model calls the new screen settings and the ready one stays`, async () => {
      const keeper = { ...planFromAnswer([pageOf(ANSWER, 'settingsKeeper')]).pages[0], pageId: 'settings', label: 'Settings' };
      const deskOnly = answer();
      deskOnly.pages = [pageOf(deskOnly, 'settingsDesk')];
      const [desk] = placed(deskOnly, [keeper]);
      const pages = settingsLast(
        [...READY.filter(page => page.pageId === 'lend' || page.pageId === 'returns'), desk, keeper],
        planSettingsPages(journeys, sources.access.actors, [keeper, desk]).map(row => row.pageId),
      );
      const host = installHost();
      const plan = { frontend: 'web', pages, withoutScreen: ANSWER.withoutScreen };
      putPool(host, `round-${round - 1}`, {
        round: round - 1, changed: [], replies: [], warnings: [], removed: [], plan, notes: [],
      });
      putPool(host, `open-${round}`, { round, items: [], offers: [] });
      const sent = pageOf(answer(), 'settingsDesk');
      sent.pageId = 'settings';
      const written = roundIn(host, await revise(`l2/frontend20/open-${round}.json`, {
        pages: [sent], removePages: [], withoutScreen: [], replies: [],
      }, '', round), '', round);
      const kept = written.plan.pages.find(page => page.pageId === 'settings');
      assert.ok(kept);
      assert.deepEqual(kept.does.map(action => action.actionId), ['listImplements', 'addImplement', 'retireImplement']);
      assert.equal(kept.label, 'Settings');
      assert.ok(written.plan.pages.some(page => page.pageId === 'settingsDesk' && page.label === 'Settings · desk'));
      assert.deepEqual(written.changed, []);
    });
  }
});
