/// <mls fileReference="_102020_/l2/helpers/defsInput/fromPlan.test.ts" enhancement="_blank"/>

/** d2_393: the invented tool club of frontend20, read from `frontend.json` as the L2 defs read it. No model. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { buildD2InputSnapshot } from '/_102020_/l2/helpers/defsInput/gate.js';
import { readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2PagesPromptPage, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { buildD2BffPrompt, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import type { PlanPage, PlanTask } from '/_102035_/l2/solution/plan/types.js';
import type { PoolNeedsFile } from '/_102035_/l2/solution/poolPlan.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const json = (name: string): any => JSON.parse(readFileSync(path.join(HERE, '../../agentPlannerL2/steps/frontend20/fixtures/toolClub', name), 'utf8'));
const PROJECT = 900001;
const identity = { project: PROJECT, module: 'toolClub' };

interface Club { l4: Record<string, any>; pages: PlanPage[]; tasks: PlanTask[] }

/** The fixture with a CRUD settings, and `retire` as a transition that an `update` step cites. */
function club(change: (value: Club) => void = () => {}): Club {
  const l4 = json('l4.json');
  for (const grant of l4['access.defs.ts'].grants) grant.dataScope.mode = 'organization';
  l4['ontology/Implement.defs.ts'].transitions = [{ transitionId: 'retire', from: ['kept'], to: 'retired', by: ['keeper'] }];
  const pages = planFromAnswer((json('answer.json').pages) as FrontendAnswerPage[]).pages as PlanPage[];
  const settings = pages.find(page => page.pageId === 'settings')!;
  for (const row of settings.shows) row.maintenance = 'CRUD';
  settings.does.find(action => action.actionId === 'retireImplement')!.from = ['Implement.retire'];
  const value = { l4, pages, tasks: pages.map(page => ({ item: `page:${page.pageId}`, do: 'create' as const, why: 'new' })) };
  change(value);
  return value;
}

function install(files: Record<string, string>): void {
  const stored: Record<string, unknown> = {};
  const keyOf = (i: any): string => `${i.project}_${i.level}_${i.folder}/${i.shortName}${i.extension}`;
  for (const [relative, content] of Object.entries(files)) {
    const full = `toolClub/${relative}`;
    const slash = full.lastIndexOf('/');
    const name = full.slice(slash + 1);
    const extension = name.endsWith('.defs.ts') ? '.defs.ts' : '.json';
    stored[keyOf({ project: PROJECT, level: 4, folder: full.slice(0, slash), shortName: name.slice(0, -extension.length), extension })] = {
      getValueInfo: async () => ({ content }),
    };
  }
  const refuse = (): never => { throw new Error('nothing is written'); };
  (globalThis as any).mls = { actualProject: PROJECT, stor: { files: stored, getKeyToFile: keyOf, addOrUpdateFile: refuse, localStor: { setContent: refuse } } };
}

function l4Files(l4: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(l4).map(([name, value]) => [name, `export const data = ${JSON.stringify(value)} as const;\n`]));
}

async function read(value: Club) {
  install({
    ...l4Files(value.l4),
    'frontend.json': JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages: value.pages, withoutScreen: [] }),
    'tobe_frontend.json': JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: value.tasks, notes: [] }),
  });
  const bundle = await readD2InputBundle(identity);
  return { bundle, needs: (bundle.artifacts.needs as PoolNeedsFile).pages };
}
const writesOf = (needs: PoolNeedsFile['pages'], pageId: string) => needs.find(page => page.pageId === pageId)!.writes as Array<PoolNeedsFile['pages'][number]['writes'][number] & { actors: string[] }>;
const lines = (needs: PoolNeedsFile['pages'], pageId: string) => writesOf(needs, pageId)
  .map(write => [write.entity, write.operation, write.transitionRef, write.from.join(' '), write.actors.join(' ')]);
const snapshotOf = async (value: Club) => buildD2InputSnapshot(identity, (await read(value)).bundle.artifacts);

describe('d2_393: the input read from frontend.json', () => {
  it('reads the two plan files and nothing of the pool, and the gate accepts it', async () => {
    const value = club();
    const { bundle } = await read(value);
    const paths = bundle.artifacts.sources.map(source => source.path);
    assert.deepEqual(paths.filter(item => item.endsWith('.json')), ['l4/toolClub/frontend.json', 'l4/toolClub/tobe_frontend.json']);
    const snapshot = await buildD2InputSnapshot(identity, bundle.artifacts);
    assert.deepEqual(snapshot.selection.writePageIds, ['lend', 'returns', 'settings']);
    assert.deepEqual(snapshot.selection.pages[0].plan, value.pages[0]);
    assert.deepEqual(snapshot.selection.pages[2].actors, ['desk', 'keeper']);
  });

  it('gives each page of one journey only the writes its own actions cite', async () => {
    const { needs } = await read(club(value => {
      const [lend, returns] = value.pages;
      lend.does.push(...returns.does.splice(returns.does.findIndex(action => action.actionId === 'noteReturn'), 1));
    }));
    assert.deepEqual(lines(needs, 'lend').map(line => line.slice(0, 4)), [
      ['Borrowing', 'create', '', 'journey:lendImplement/writeBorrowing'],
      ['Borrowing', 'update', '', 'journey:returnAtDesk/noteReturn'],
    ]);
    assert.deepEqual(lines(needs, 'returns'), [
      ['Borrowing', 'update', '', 'journey:returnAtDesk/takeBack journey:returnAtShed/takeBack', 'desk keeper'],
    ]);
  });

  it('writes the transition the from cites, not the effect of the step, and keeps the actors of each act', async () => {
    const { needs } = await read(club());
    assert.deepEqual(lines(needs, 'settings'), [
      ['Borrower', 'create', '', 'journey:settingsDesk/addBorrower', 'desk'],
      ['Implement', 'create', '', 'journey:settingsKeeper/addImplement', 'keeper'],
      ['Implement', 'transition', 'retire', 'journey:settingsKeeper/retireImplement', 'keeper'],
    ]);
  });

  it('puts the transition of a CRUD table in its list, with the text of the L4 and no actions organism', async () => {
    const { bundle } = await read(club());
    const tree = (bundle.artifacts.menu as any).tree as Array<{ id: string; organisms: Array<{ kind: string; text: string }> }>;
    const settings = tree.find(node => node.id === 'settings')!;
    assert.deepEqual(settings.organisms.map(organism => organism.kind), ['list', 'list', 'form', 'form']);
    assert.equal(settings.organisms[0].text, 'seeImplements\nseeImplements.\nBrings also the retired ones.\nretireImplement\nretireImplement.');
    assert.deepEqual(tree.find(node => node.id === 'returns')!.organisms.map(organism => organism.kind), ['list', 'actions']);
  });

  it('leaves out of a list the steps a do of the page cites, unless none is left', async () => {
    const { bundle, needs } = await read(club(value => { value.pages[0].does[0].steps.push('lendImplement.writeBorrowing'); }));
    const tree = (bundle.artifacts.menu as any).tree as Array<{ id: string; organisms: Array<{ kind: string; text: string }> }>;
    const textsOf = (pageId: string) => tree.find(node => node.id === pageId)!.organisms.map(organism => organism.text);
    assert.doesNotMatch(textsOf('lend')[0], /writeBorrowing/);
    assert.match(textsOf('lend')[0], /findImplement/);
    assert.match(textsOf('returns')[0], /takeBack/);
    assert.ok(needs[0].reads.find(row => row.entity === 'Implement')!.from.includes('journey:lendImplement/writeBorrowing'));
  });

  it('reads the record a linking inform points to', async () => {
    const { needs } = await read(club(value => {
      const lend = value.pages[0];
      lend.does = lend.does.filter(action => action.actionId !== 'listBorrowers');
      lend.shows = lend.shows.filter(row => row.entity !== 'Borrower');
    }));
    assert.deepEqual(needs[0].reads.map(row => row.entity), ['Borrower', 'Borrowing', 'Implement']);
  });

  it('takes the status of a page from tobe_frontend.json', async () => {
    const value = club(item => {
      item.tasks = [{ item: 'page:lend', do: 'create', why: 'a' }, { item: 'page:returns', do: 'change', why: 'b' }, { item: 'page:gone', do: 'remove', why: 'c' }];
    });
    const { bundle } = await read(value);
    const effort = bundle.artifacts.effort as any;
    assert.deepEqual(effort.screens.map((screen: any) => [screen.pageId, screen.status]), [['lend', 'toCreate'], ['returns', 'toUpdate'], ['settings', 'done'], ['gone', 'toRemove']]);
    assert.deepEqual(effort.totals.screens, { toCreate: 1, toUpdate: 1, toRemove: 1, done: 1 });
    assert.deepEqual((bundle.artifacts.menu as any).meta.removed.map((node: any) => node.id), ['gone']);
  });

  it('refuses a from that names nothing, with page, action and address', async () => {
    await assert.rejects(read(club(value => { value.pages[0].does[2].from = ['Borrowing.vanish']; })),
      /D2_PLAN_FROM_UNRESOLVED: page lend action lend from 'Borrowing\.vanish'/);
  });
});

describe('d2_393: the plan reaches the model, only where there is one', () => {
  const contextOf = async (value: Club, poolOnly = false) => {
    const planned = (await read(value)).bundle.artifacts;
    let artifacts = planned;
    if (poolOnly) {
      const file = (item: unknown) => JSON.stringify(item);
      install({
        ...l4Files(value.l4),
        'pool/l2/web/menu.json': file(planned.menu),
        'pool/l1/web/needs.json': file(planned.needs),
        'pool/l2/web/backend.json': file(planned.backend),
        'pool/l2/web/effort.json': file(planned.effort),
      });
      artifacts = (await readD2InputBundle(identity)).artifacts;
    }
    const snapshot = await buildD2InputSnapshot(identity, artifacts);
    return { identity, snapshot, artifacts, page: snapshot.selection.pages[0] } as unknown as D2PagesContext;
  };
  const bffPrompt = (context: D2PagesContext) => JSON.parse(buildD2BffPrompt({
    pageId: context.page.pageId, userLanguage: 'en', prompt: '', approved: null,
    page11: { desktop: { sections: [], organisms: {} }, mobile: { sections: [], organisms: {} } },
    drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
    need: (context.artifacts.needs as any).pages[0], menu: context.artifacts.menu, entities: context.artifacts.entities,
    grants: (context.artifacts.access as any).grants, rules: {}, journeys: [],
    ...(context.page.plan ? { plan: context.page.plan } : {}),
  } as unknown as D2BffContext).humanPrompt);

  it('sends explain, shows, does and how in pages50 and bff55, and the key changes with the plan', async () => {
    const context = await contextOf(club());
    const sent = d2PagesPromptPage(context).plan as Record<string, unknown>;
    assert.deepEqual(Object.keys(sent), ['explain', 'shows', 'does', 'how']);
    assert.match(String(sent.how), /^What was decided for this page\. The organism/);
    assert.match(String(sent.how), /for every row the `see` `informs`, however short the list, and its text says so\./);
    assert.match(bffPrompt(context).plan.how, /^What was decided for this page\. The query of a `see`/);
    const other = await contextOf(club(value => { value.pages[0].explain.more = 'Other.'; }));
    assert.notEqual(await pageUnitInputHash(context), await pageUnitInputHash(other));
  });

  it('keeps a module of the pool without the key, reading the four pool files', async () => {
    const context = await contextOf(club(), true);
    assert.equal('plan' in context.page, false);
    assert.equal('plan' in d2PagesPromptPage(context), false);
    assert.equal('plan' in bffPrompt(context), false);
    assert.deepEqual(context.snapshot.sources.map(source => source.path).filter(item => item.endsWith('.json')), [
      'l4/toolClub/pool/l1/web/needs.json', 'l4/toolClub/pool/l2/web/backend.json', 'l4/toolClub/pool/l2/web/effort.json', 'l4/toolClub/pool/l2/web/menu.json',
    ]);
  });
});
