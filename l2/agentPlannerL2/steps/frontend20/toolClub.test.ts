/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/toolClub.test.ts" enhancement="_blank"/>

/**
 * d2_392 s3: an invented tool lending club, with no model. `fixtures/toolClub/answer.json` is written by hand in
 * the shape of the strict tool. The check is the one of `mls-102035`: a case it does not cover yet is `todo`,
 * with the expected code. The codes of the new checks are proposed here; l4_p4_444 s2 names them.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { createAgent } from '/_102020_/l2/agentPlannerL2/agentPlannerL2.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { planActionActors } from '/_102035_/l2/solution/plan/actors.js';
import { checkFrontendPlan, type L4PlanSources } from '/_102035_/l2/solution/plan/check.js';
import type { FrontendPlanDraft, PlanFrontendRound, PlanWithoutScreen } from '/_102035_/l2/solution/plan/types.js';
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
const ANSWER = json<Answer>('answer.json');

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
const codesOf = (value: Answer): string[] => checkFrontendPlan(planOf(value), sources).map(issue => issue.code);
function returnsWith(code: string, change: (value: Answer) => void): void {
  const codes = codesOf(answer(change));
  assert.ok(codes.includes(code), `expected ${code}, got: ${codes.join(', ') || 'no issue'}`);
}

/** Settings out, with the reasons: what the check of today accepts (it asks every actor of a page for every act). */
function businessOnly(): Answer {
  return answer(value => {
    value.pages = value.pages.filter(page => page.pageId !== 'settings');
    value.withoutScreen.push(...[
      'Implement.create', 'Implement.update', 'Borrower.create',
      'settingsKeeper.addImplement', 'settingsKeeper.retireImplement', 'settingsDesk.addBorrower',
    ].map(from => ({ from, why: 'Left out of this case.' })));
  });
}

describe('tool club: the plan of the answer', () => {
  it('has one settings screen, the last, each act with its step and each actor with only their acts', () => {
    const { pages } = planOf(answer());
    assert.deepEqual(pages.map(page => page.pageId), ['lend', 'returns', 'settings']);
    const settings = pages[2];
    assert.deepEqual(settings.does.map(action => [action.actionId, action.steps, planActionActors(action.steps, journeys)]), [
      ['listImplements', ['settingsKeeper.seeImplements'], ['keeper']],
      ['addImplement', ['settingsKeeper.addImplement'], ['keeper']],
      ['retireImplement', ['settingsKeeper.retireImplement'], ['keeper']],
      ['listBorrowers', ['settingsDesk.seeBorrowers'], ['desk']],
      ['addBorrower', ['settingsDesk.addBorrower'], ['desk']],
    ]);
    assert.deepEqual([...settings.actors].sort(), planActionActors(settings.does.flatMap(action => action.steps), journeys).sort());
  });

  it('drops the empty detail, order and what', () => {
    const { pages, warnings } = planFromAnswer(answer().pages);
    assert.deepEqual(warnings, []);
    const retire = pages[2].does[2];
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
  it('accepts the business screens, a do with one step of each actor included', () => {
    assert.deepEqual(checkFrontendPlan(planOf(businessOnly()), sources), []);
  });

  it('accepts the settings screen of two actors', { todo: 'l4_p4_444 s2: access and denied field by who does the act' }, () => {
    assert.deepEqual(checkFrontendPlan(planOf(answer()), sources), []);
  });

  it('returns a settings step outside the settings screen', { todo: 'L4PLAN_SETTINGS_PAGE' }, () => {
    returnsWith('L4PLAN_SETTINGS_PAGE', value => {
      const moved = pageOf(value, 'settings').does.splice(1, 1);
      pageOf(value, 'lend').does.push({ ...moved[0], actionId: 'registerImplement' });
    });
  });

  it('returns a business act inside the settings screen', { todo: 'L4PLAN_SETTINGS_PAGE' }, () => {
    returnsWith('L4PLAN_SETTINGS_PAGE', value => { pageOf(value, 'settings').does.push(actOf(value, 'lend', 'lend')); });
  });

  it('returns an act with no step', { todo: 'L4PLAN_NO_STEP' }, () => {
    returnsWith('L4PLAN_NO_STEP', value => { actOf(value, 'returns', 'noteReturn').steps = []; });
  });

  it('returns a do with two steps of the same actor', { todo: 'L4PLAN_STEP_ACTOR' }, () => {
    returnsWith('L4PLAN_STEP_ACTOR', value => { actOf(value, 'returns', 'takeBack').steps.push('returnAtDesk.noteReturn'); });
  });

  it('returns a screen with an actor no act has', { todo: 'L4PLAN_PAGE_ACTORS' }, () => {
    returnsWith('L4PLAN_PAGE_ACTORS', value => { pageOf(value, 'lend').actors.push('keeper'); });
  });

  it('returns an inform with no field and no what', { todo: 'L4PLAN_INFORM_WHAT' }, () => {
    returnsWith('L4PLAN_INFORM_WHAT', value => { actOf(value, 'returns', 'listBorrowings').informs[0].what = ''; });
  });

  it('returns an order by a field that does not exist', { todo: 'L4PLAN_UNKNOWN_FIELD for order' }, () => {
    returnsWith('L4PLAN_UNKNOWN_FIELD', value => { actOf(value, 'lend', 'listImplements').order = ['Implement.colour']; });
  });

  it('returns an order by a field denied to the actor', { todo: 'L4PLAN_FIELD_DENIED for order' }, () => {
    const plan = businessOnly();
    actOf(plan, 'lend', 'listImplements').order = ['Implement.details.cost'];
    assert.ok(codesOf(plan).includes('L4PLAN_FIELD_DENIED'));
  });

  for (const key of ['short', 'more'] as const) {
    it(`returns an explain with '${key}' empty`, { todo: 'L4PLAN_EXPLAIN_EMPTY' }, () => {
      returnsWith('L4PLAN_EXPLAIN_EMPTY', value => { pageOf(value, 'lend').explain[key] = ''; });
    });
  }
});

/* The round through the step: needs part B (d2_392 s2). */

const PROJECT = 900001;
interface Info { project: number; level: number; folder: string; shortName: string; extension: string }
interface Stored extends Info {
  status: string; versionRef: string; content: string;
  getValueInfo: () => Promise<{ content: string }>;
  getContent: () => Promise<string>;
}

function installHost(): { files: Record<string, Stored>; writes: string[] } {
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
    const full = `toolClub/${relative}`;
    const slash = full.lastIndexOf('/');
    seed({ project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: full.slice(slash + 1, -'.defs.ts'.length), extension: '.defs.ts' },
      `export const data = ${JSON.stringify(content)} as const;\n`);
  }
  for (const name of ['prompt.md', 'rules.md', 'frontend.schema.json']) {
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

describe('tool club: the round through the step (part B)', () => {
  it('writes the clean plan in the round file, and none of the four plan files', async () => {
    const value = businessOnly();
    actOf(value, 'lend', 'lend').informs[0].what = 'the tool';
    const { intents, host } = await firstRound(value);
    const round = Object.values(host.files).find(file => file.folder === 'toolClub/pool/l2/frontend20' && file.shortName === 'round-1');
    assert.ok(round, JSON.stringify(intents));
    const written = JSON.parse(round.content) as PlanFrontendRound;
    assert.deepEqual(written.plan.pages, planFromAnswer(value.pages).pages);
    assert.equal(written.warnings.length, 1);
    assert.deepEqual(host.writes.filter(file => PLAN_FILES.test(file)), []);
  });

  it('sends an act with no step back once, with the reason, and does not cut it', { todo: 'L4PLAN_NO_STEP' }, async () => {
    const value = businessOnly();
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
