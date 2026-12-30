/// <mls fileReference="_102020_/l2/helpers/defsInput/fromPlan.test.ts" enhancement="_blank"/>

/** d2_393: the invented tool club of frontend20, read from `frontend_web.json` as the L2 defs read it. No model. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkD2Bff, d2BffL4Slice, type D2BffCheckContext, type D2BffDesign, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { buildD2ContractFromBff } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { gateD2Page11, type D2Page11GateSources } from '/_102020_/l2/agentDefsL2/helpers/page11Gate.js';
import { d2WriteKey } from '/_102020_/l2/helpers/defsInput/writeKey.js';
import { planFromAnswer, type FrontendAnswerPage } from '/_102020_/l2/agentPlannerL2/steps/frontend20/plan.js';
import { buildD2InputSnapshot } from '/_102020_/l2/helpers/defsInput/gate.js';
import { readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2PagesPromptPage, pageUnitInputHash, type D2PagesContext } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { bffUnitInputHash, buildD2BffPrompt, d2BffContextFrom, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';
import type { PlanPage, PlanTask } from '/_102035_/l2/solution/plan/types.js';
import { TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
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
    [`${FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages: value.pages, withoutScreen: [] }),
    [`${TOBE_FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: value.tasks, notes: [] }),
  });
  const bundle = await readD2InputBundle(identity);
  return { bundle, needs: (bundle.artifacts.needs as PoolNeedsFile).pages };
}
const writesOf = (needs: PoolNeedsFile['pages'], pageId: string) => needs.find(page => page.pageId === pageId)!.writes as Array<PoolNeedsFile['pages'][number]['writes'][number] & { actors: string[] }>;
const lines = (needs: PoolNeedsFile['pages'], pageId: string) => writesOf(needs, pageId)
  .map(write => [write.entity, write.operation, write.transitionRef, write.from.join(' '), write.actors.join(' ')]);
const snapshotOf = async (value: Club) => buildD2InputSnapshot(identity, (await read(value)).bundle.artifacts);

describe('d2_401: each menu block names the actions it came from', () => {
  it('keeps action ids beside the plan, in menu order, and off the menu block', async () => {
    const value = club(item => {
      const settings = item.pages.find(page => page.pageId === 'settings')!;
      const add = settings.does.find(action => action.actionId === 'addImplement')!;
      settings.does.push({ ...structuredClone(add), actionId: 'renameImplement', from: ['Implement.update'], informs: add.informs });
    });
    const { bundle } = await read(value);
    const tree = (bundle.artifacts.menu as any).tree as Array<{ id: string; organisms: Array<Record<string, unknown>> }>;
    const settings = tree.find(node => node.id === 'settings')!;
    const returns = tree.find(node => node.id === 'returns')!;
    assert.deepEqual(settings.organisms.map(organism => Object.keys(organism).sort()), [['kind', 'text'], ['kind', 'text'], ['kind', 'text'], ['kind', 'text']]);
    assert.deepEqual((bundle.artifacts as any).blockActions.settings, [
      ['listImplements', 'retireImplement'],
      ['listBorrowers'],
      ['addImplement', 'renameImplement'],
      ['addBorrower'],
    ]);
    assert.deepEqual((bundle.artifacts as any).blockActions.returns, [['listBorrowings'], ['takeBack', 'noteReturn']]);
    const snapshot = await buildD2InputSnapshot(identity, bundle.artifacts);
    const selected = snapshot.selection.pages.find(page => page.pageId === 'settings')!;
    assert.deepEqual(selected.blockActions, (bundle.artifacts as any).blockActions.settings);
    const without = { ...bundle.artifacts, plan: { ...bundle.artifacts.plan } };
    delete without.plan!.settings;
    const bare = await buildD2InputSnapshot(identity, without);
    const dropped = bare.selection.pages.find(page => page.pageId === 'settings')!;
    assert.equal('plan' in dropped, false);
    assert.equal('blockActions' in dropped, false);
  });
});

describe(`d2_393: the input read from ${FRONTEND_PLAN_FILE}.json`, () => {
  it('reads the two plan files and nothing of the pool, and the gate accepts it', async () => {
    const value = club();
    const { bundle } = await read(value);
    const paths = bundle.artifacts.sources.map(source => source.path);
    assert.deepEqual(paths.filter(item => item.endsWith('.json')), [`l4/toolClub/${FRONTEND_PLAN_FILE}.json`, `l4/toolClub/${TOBE_FRONTEND_PLAN_FILE}.json`]);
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

  it(`takes the status of a page from ${TOBE_FRONTEND_PLAN_FILE}.json`, async () => {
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

describe('d2_396: every write of the plan has an operation', () => {
  const acting = (capability: string) => club(value => {
    value.l4['ontology/Implement.defs.ts'].capabilities[capability] = `${capability} of Implement`;
    value.pages.find(page => page.pageId === 'settings')!.does.find(action => action.actionId === 'retireImplement')!.from = [`Implement.${capability}`];
  });

  it('takes a link, an unlink and a capability the catalog does not have as a change of the record', async () => {
    for (const capability of ['link.contact', 'unlink', 'stamp.seal']) {
      const { needs } = await read(acting(capability));
      assert.deepEqual(lines(needs, 'settings')[2], ['Implement', 'update', '', 'journey:settingsKeeper/retireImplement', 'keeper'], capability);
    }
  });

  it('keeps refusing a read capability in a do', async () => {
    for (const capability of ['locate.byText', 'sequence.next']) {
      await assert.rejects(read(acting(capability)), /D2_PLAN_FROM_UNRESOLVED: page settings action retireImplement/, capability);
    }
  });
});

describe('d2_396: two acts with the same write are two writes', () => {
  /** `retireImplement` writes what `froms` says; `renameImplement`, when given, is one more act of the settings. */
  const acts = (froms: string[], rename?: string, change: (value: Club) => void = () => {}) => club(value => {
    value.l4['ontology/Implement.defs.ts'].capabilities.unlink = 'unlink of Implement';
    const does = value.pages.find(page => page.pageId === 'settings')!.does;
    const retire = does.find(action => action.actionId === 'retireImplement')!;
    retire.from = froms;
    if (rename) does.push({ ...structuredClone(retire), actionId: 'renameImplement', from: [rename] });
    change(value);
  });
  const calling = (value: Club) => {
    value.l4['integration.defs.ts'] = { connections: [{ direction: 'call', connectionId: 'shed', operationId: 'closeShelf', usedBy: ['settingsKeeper.retireImplement'] }] };
  };
  const keysOf = async (value: Club) => writesOf((await read(value)).needs, 'settings').map(write => d2WriteKey(write));

  it('names the act in the key of each of the two', async () => {
    assert.deepEqual(await keysOf(acts(['Implement.unlink'], 'Implement.update')),
      ['Borrower.create', 'Implement.create', 'Implement.update+renameImplement', 'Implement.update+retireImplement']);
  });

  it('keeps the bare key of an act alone, even with two from of the same write', async () => {
    assert.deepEqual(await keysOf(acts(['Implement.unlink'])), ['Borrower.create', 'Implement.create', 'Implement.update']);
    assert.deepEqual(await keysOf(acts(['Implement.unlink', 'Implement.update'])), ['Borrower.create', 'Implement.create', 'Implement.update']);
  });

  it('leaves a transition as it was', async () => {
    assert.deepEqual(await keysOf(acts(['Implement.retire'], 'Implement.retire')), ['Borrower.create', 'Implement.create', 'Implement.retire']);
  });

  it('puts only the act in the key of a divided line that also calls a connection', async () => {
    assert.deepEqual(await keysOf(acts(['Implement.unlink'], 'Implement.update', calling)),
      ['Borrower.create', 'Implement.create', 'Implement.update+renameImplement', 'Implement.update+retireImplement']);
  });

  it('passes the gates with one button per key, one route each, and refuses the screen that forgets one', async () => {
    const value = acts(['Implement.unlink'], 'Implement.update');
    const { bundle, needs } = await read(value);
    const need = needs.find(page => page.pageId === 'settings')! as unknown as D2BffCheckContext['need'];
    const buttons = need.writes.map((write, index) => ({ id: `send${index}`, write: d2WriteKey(write) }));
    const entities = bundle.artifacts.entities as D2BffCheckContext['entities'];
    const grants = (bundle.artifacts.access as any).grants;
    const screen = (rows: typeof buttons) => ({
      definition: {
        template: { category: 'bespoke', experience: 'none' }, intent: 'i', molecules: {},
        sections: [{ id: 'main', priority: 'main' as const, purpose: 'p', organisms: ['acts'] }],
        organisms: { acts: { kind: 'actions', text: 't', intents: rows.map(row => ({ id: row.id, kind: 'submit' as const })) } },
      },
      draft: { organisms: { acts: { reads: [], selects: '', edits: ['Borrower.nickname', 'Implement.nickname', 'Implement.details.cost'], submits: rows.map(row => ({ intentId: row.id, write: row.write })) } } },
    });
    const page11 = (rows: typeof buttons) => {
      const { definition, draft } = screen(rows);
      return gateD2Page11(definition, draft, {
        pageId: 'settings', actor: 'keeper', pageActors: need.actors, menu: bundle.artifacts.menu as D2Page11GateSources['menu'],
        needsPages: needs as unknown as D2Page11GateSources['needsPages'], entities, access: { grants },
        categories: [], templatePaths: new Set(), moleculeTags: new Set(),
      }).map(issue => issue.code).filter(code => /^D2_PAGE11_(WRITE|SUBMIT|INPUT)_/.test(code));
    };
    assert.deepEqual(page11(buttons), []);
    assert.deepEqual(page11(buttons.slice(0, -1)), ['D2_PAGE11_WRITE_UNCOVERED']);

    const jsdoc = { purpose: 'p', input: 'i', processing: 'c', output: 'o' };
    const designOf = (rows: typeof buttons): D2BffDesign => ({
      types: [],
      endpoints: rows.map(row => ({ id: `${row.id}Route`, kind: 'cmd' as const, when: row.id, writes: row.write, input: [], output: [], rules: [], jsdoc })),
      bindings: {
        organisms: [], selections: [], updates: [],
        commands: rows.map(row => ({ endpoint: `${row.id}Route`, refreshes: ['acts'] })),
        journeys: [{ step: 'settingsKeeper/retireImplement', organisms: ['acts'], endpoints: rows.map(row => `${row.id}Route`) }],
      },
    });
    const { definition, draft } = screen(buttons);
    const context = {
      need, menu: bundle.artifacts.menu, entities, grants, rules: {},
      page11: { desktop: definition, mobile: definition }, drafts: { desktop: draft, mobile: draft },
    } as unknown as D2BffCheckContext;
    const bff = (design: D2BffDesign) => checkD2Bff(design, context).map(issue => issue.code)
      .filter(code => /^D2_BFF_(SUBMIT|WRITE|COMMAND_TRIGGER|BINDING_STEP)/.test(code));
    assert.deepEqual(bff(designOf(buttons)), []);
    assert.deepEqual(bff(designOf(buttons.slice(0, -1))), ['D2_BFF_SUBMIT_COMMAND', 'D2_BFF_BINDING_STEP']);
    const routes = buildD2ContractFromBff({
      module: 'toolClub', pageId: 'settings', design: designOf(buttons), access: { actors: need.actors, scope: 'organization' } as any, entities, userLanguage: 'en',
    }).routes;
    assert.equal(new Set(routes.map(route => route.route)).size, buttons.length);
    assert.deepEqual(routes.map(route => route.writes), buttons.map(button => button.write));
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

describe('d2_398: the model reads the parts, the platform rules, the person of the actor and the answers of the plan', () => {
  const backend = (does: string, moduleName = 'toolClub') => JSON.stringify({ schemaVersion: '2026-12-23-backend-v2', moduleName, tables: [], operations: [
    { operationId: 'web.lend.lend', kind: 'do', basis: [], does, refuses: [{ when: 'Out.', says: 'Not here.' }], reads: [], writes: [] },
    { operationId: 'web.returns.takeBack', kind: 'do', basis: [], does: 'Takes it back.', refuses: [], reads: [], writes: [] },
    { operationId: 'job.nightly', kind: 'do', basis: [], does: 'Not of a page.', refuses: [], reads: [], writes: [] },
  ] });
  const planFiles = (value: Club): Record<string, string> => ({
    ...l4Files(value.l4),
    [`${FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages: value.pages, withoutScreen: [] }),
    [`${TOBE_FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-tobe-v1', moduleName: 'toolClub', tasks: value.tasks, notes: [] }),
  });
  const contextsOf = async (files: Record<string, string>) => {
    install(files);
    const bundle = await readD2InputBundle(identity);
    const artifacts = bundle.artifacts;
    const snapshot = await buildD2InputSnapshot(identity, artifacts);
    const page = snapshot.selection.pages.find(item => item.pageId === 'lend')!;
    const pages = { identity, snapshot, artifacts, page } as unknown as D2PagesContext;
    const definition = { template: { category: 'list', experience: 'see' }, intent: 'see', sections: [{ id: 'main', priority: 'main', purpose: 'see', organisms: ['organism1'] }],
      organisms: { organism1: { kind: 'list', text: 'see', intents: [] } }, molecules: {} };
    const screen = (device: string) => `/// <mls fileReference="_900001_/l2/toolClub/web/${device}/page11/lend.defs.ts" enhancement="_blank"/>\n\nexport const definition = ${JSON.stringify(definition)} as const;\n`;
    const bff = {
      ...d2BffContextFrom({
        pageId: 'lend', page11Text: { desktop: screen('desktop'), mobile: screen('mobile') }, drafts: { desktop: { organisms: {} }, mobile: { organisms: {} } },
        need: (artifacts.needs as any).pages.find((item: any) => item.pageId === 'lend'), menu: artifacts.menu as any, module: artifacts.module,
        entities: artifacts.entities as any, access: artifacts.access, rules: artifacts.rules, journeys: artifacts.journeys,
        plan: artifacts.plan?.lend,
      }),
      identity, inputHash: snapshot.snapshotHash, prompt: '', approved: null,
    } as D2BffContext;
    return { bundle, snapshot, pages, bff, sent: JSON.parse(buildD2BffPrompt(bff).humanPrompt) };
  };
  const SHAPE_TEXT = 'A field with "shape" is an object: the organism that edits it asks for each required part';
  const ANSWERS_TEXT = '"answers" is what the plan already approved for the server side of each act';

  it('leaves backend.json out of the page plan, in pages50 and bff55, and out of the input snapshot', async () => {
    const value = club();
    const without = await contextsOf(planFiles(value));
    const withPlan = await contextsOf({ ...planFiles(value), 'backend.json': backend('Lends it.') });
    assert.equal('answers' in withPlan.sent.plan, false);
    assert.equal('answers' in (d2PagesPromptPage(withPlan.pages).plan as any), false);
    assert.equal(withPlan.sent.plan.how.includes(ANSWERS_TEXT), false);
    assert.ok(withPlan.sent.plan.how.includes('"actorPersons" says'));
    assert.ok(String((d2PagesPromptPage(withPlan.pages).plan as any).how).endsWith('"platformRules" is what the platform does by itself.'));
    assert.ok(String(withPlan.sent.plan.how).endsWith('"platformRules" is what the platform does by itself.'));
    assert.equal('answers' in without.sent.plan, false);
    assert.equal(withPlan.snapshot.snapshotHash, without.snapshot.snapshotHash);
    assert.equal(withPlan.bundle.files.some(file => file.digest.path === 'l4/toolClub/backend.json'), false);
    const other = await contextsOf({ ...planFiles(value), 'backend.json': backend('Lends it for a week.') });
    assert.equal(await bffUnitInputHash(other.bff), await bffUnitInputHash(withPlan.bff));
    assert.equal(await pageUnitInputHash(other.pages), await pageUnitInputHash(withPlan.pages));
    await contextsOf({ ...planFiles(value), 'backend.json': backend('x', 'otherClub') });
  });

  it('gives a module of the pool no answers and none of the new texts', async () => {
    const planned = (await read(club())).bundle.artifacts;
    const pooled = await contextsOf({
      ...l4Files(club().l4), 'backend.json': backend('Lends it.'),
      'pool/l2/web/menu.json': JSON.stringify(planned.menu), 'pool/l1/web/needs.json': JSON.stringify(planned.needs),
      'pool/l2/web/backend.json': JSON.stringify(planned.backend), 'pool/l2/web/effort.json': JSON.stringify(planned.effort),
    });
    assert.equal('answers' in pooled.bundle.artifacts, false);
    assert.equal('plan' in pooled.sent, false);
    assert.equal('plan' in d2PagesPromptPage(pooled.pages), false);
    for (const text of [SHAPE_TEXT, ANSWERS_TEXT]) assert.equal(JSON.stringify([pooled.sent, d2PagesPromptPage(pooled.pages)]).includes(JSON.stringify(text).slice(1, -1)), false);
  });

  it('says which record the actor is and the anchor of the grant, without adding the entity', async () => {
    const value = club(item => {
      const access = item.l4['access.defs.ts'];
      access.actors.find((actor: any) => actor.actorId === 'desk').personEntity = 'Borrower';
      access.grants.find((grant: any) => grant.actorRef === 'desk').dataScope = { mode: 'assigned', anchorEntity: 'Borrower' };
      item.l4['ontology/Borrower.defs.ts'].description = 'A member of the club.';
    });
    const { sent } = await contextsOf(planFiles(value));
    assert.deepEqual(sent.actorPersons, [{ actor: 'desk', entity: 'Borrower', description: 'A member of the club.' }]);
    assert.equal(sent.grants.find((grant: any) => grant.anchorEntity)?.anchorEntity, 'Borrower');
    const plain = await contextsOf(planFiles(club()));
    assert.equal('actorPersons' in plain.sent, false);
  });

  const need = { pageId: 'p', actors: [], reads: [{ entity: 'Member' }], writes: [] } as unknown as D2NeedPage;
  const slice = (entity: Record<string, unknown>) => d2BffL4Slice({ Member: entity } as any, { 'rule-own': 'Own.' }, need, []);

  it('opens the platform objects, gives the text of the platform rules and the channel a person types', () => {
    const { entities, rules } = slice({
      capabilities: { 'link.contact': 'A number.' }, rules: ['rule-own', 'rule-person-privacy-consent-required-br-eu'],
      record: { fields: { consent: { type: 'object', of: 'PrivacyConsent' }, homes: { type: 'object', of: 'Address', collection: true } } },
    });
    const member = entities.Member as any;
    const [consent, homes] = member.fields;
    assert.deepEqual(consent.shape.filter((part: any) => part.required).map((part: any) => part.name), ['consentedAt', 'consentVersion', 'channel']);
    assert.equal(homes.collection, true);
    const address = homes.shape as Array<{ name: string; values?: string[]; shape?: Array<{ name: string }> }>;
    assert.ok(address.find(part => part.name === 'type')!.values!.includes('Residential'));
    assert.deepEqual(address.find(part => part.shape)!.shape!.map(part => part.name), ['lat', 'lng']);
    assert.deepEqual(member.contactChannel.map((part: any) => part.name), ['contactType', 'value']);
    assert.deepEqual(Object.keys(member.platformRules), ['rule-person-privacy-consent-required-br-eu']);
    assert.match(member.platformRules['rule-person-privacy-consent-required-br-eu'], /privacy consent/);
    assert.deepEqual(rules, { 'rule-own': 'Own.' });
  });

  it('adds nothing to an entity without a platform object, rule or contact', () => {
    const member = slice({ rules: ['rule-own'], record: { fields: { name: { type: 'string' }, note: { type: 'object' } } } }).entities.Member as any;
    assert.deepEqual(Object.keys(member), ['title', 'description', 'displayField', 'fields', 'transitions', 'relationships', 'capabilities', 'rules']);
    assert.deepEqual(member.fields, [{ path: 'Member.name', type: 'string' }, { path: 'Member.note', type: 'object' }]);
  });
});

describe('l2_d2_409: the tasks of a page with registers, one case per line of the table of the form', () => {
  const shows = (value: Club, pageId: string, ...entities: string[]) => {
    value.pages.find(page => page.pageId === pageId)!.registers = entities
      .map(entity => ({ entity, title: entity, singular: entity, explain: '', confirm: 'Sure?' }));
  };
  const task = (item: string, what: PlanTask['do']): PlanTask => ({ item, do: what, why: `${item} ${what}` });
  const statuses = async (change: (value: Club) => void) => {
    const { bundle } = await read(club(change));
    const screens = (bundle.artifacts.effort as any).screens as Array<{ pageId: string; status: string }>;
    return Object.fromEntries(screens.map(screen => [screen.pageId, screen.status]));
  };
  const page = async (tasks: PlanTask[], entities = ['Implement']) => (await statuses(value => {
    shows(value, 'settings', ...entities);
    value.tasks = tasks;
  })).settings;

  it('data of a register: register change, with or without a task of the page', async () => {
    assert.equal(await page([task('register:Implement', 'change')]), 'toUpdate');
    assert.equal(await page([task('register:Other', 'change')]), 'done');
  });

  it('entered an existing page: register create and page change', async () => {
    assert.equal(await page([task('register:Implement', 'create'), task('page:settings', 'change')]), 'toUpdate');
    assert.equal(await page([task('register:Implement', 'create')]), 'toUpdate');
  });

  it('left the page: register remove and page change; the last one removes the page', async () => {
    assert.equal(await page([task('register:Borrower', 'remove'), task('page:settings', 'change')]), 'toUpdate');
    assert.equal(await page([task('register:Implement', 'remove'), task('page:settings', 'remove')], []), 'toRemove');
  });

  it('only order or texts: page change with no register task', async () => {
    assert.equal(await page([task('page:settings', 'change')]), 'toUpdate');
  });

  it('changed profile: register change and the two pages', async () => {
    const found = await statuses(value => {
      shows(value, 'returns', 'Implement');
      value.tasks = [task('register:Implement', 'change'), task('page:settings', 'change'), task('page:returns', 'change')];
    });
    assert.deepEqual([found.settings, found.returns], ['toUpdate', 'toUpdate']);
  });

  it('the task of the page wins: a new page is toCreate even with a register that changed', async () => {
    assert.equal(await page([task('page:settings', 'create'), task('register:Implement', 'change')]), 'toCreate');
  });
});

describe('l2_d2_426: a missing tobe file is no task', () => {
  async function readWithoutTobe(): Promise<{ bundle: Awaited<ReturnType<typeof readD2InputBundle>>; pageIds: string[] }> {
    const value = club();
    install({
      ...l4Files(value.l4),
      [`${FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages: value.pages, withoutScreen: [] }),
    });
    const bundle = await readD2InputBundle(identity);
    return { bundle, pageIds: value.pages.map(page => page.pageId) };
  }

  it('leaves the file out of the sources and writes no page when every def is ready', async () => {
    const { bundle, pageIds } = await readWithoutTobe();
    const paths = bundle.artifacts.sources.map(source => source.path);
    assert.deepEqual(paths.filter(item => item.endsWith('.json')), [`l4/toolClub/${FRONTEND_PLAN_FILE}.json`]);
    const effort = bundle.artifacts.effort as { screens: Array<{ pageId: string; status: string }> };
    assert.ok(effort.screens.every(screen => screen.status === 'done' || screen.status === 'toRemove'));
    assert.deepEqual(effort.screens.filter(screen => screen.status === 'toCreate' || screen.status === 'toUpdate'), []);
    const snapshot = await buildD2InputSnapshot(identity, bundle.artifacts, null, [], pageIds);
    assert.deepEqual(snapshot.selection.writePageIds, []);
  });

  it('writes only the page whose def is not ready', async () => {
    const { bundle, pageIds } = await readWithoutTobe();
    const missing = pageIds[0];
    const snapshot = await buildD2InputSnapshot(identity, bundle.artifacts, null, [], pageIds.filter(id => id !== missing));
    assert.deepEqual(snapshot.selection.writePageIds, [missing]);
  });

  it('names an unreadable tobe file and does not treat it as no task', async () => {
    const value = club();
    install({
      ...l4Files(value.l4),
      [`${FRONTEND_PLAN_FILE}.json`]: JSON.stringify({ schemaVersion: '2026-12-23-frontend-v2', moduleName: 'toolClub', frontend: 'web', pages: value.pages, withoutScreen: [] }),
      [`${TOBE_FRONTEND_PLAN_FILE}.json`]: '{',
    });
    await assert.rejects(readD2InputBundle(identity), new RegExp(`INVALID_JSON_SOURCE: .*${TOBE_FRONTEND_PLAN_FILE}\\.json`, 'u'));
  });
});

describe('l2_d2_425: neither plan nor menu names the missing plan', () => {
  it('names the plan, and a pool menu keeps the old read', async () => {
    install({});
    await assert.rejects(readD2InputBundle(identity), new RegExp(`D2_PLAN_MISSING: .*${FRONTEND_PLAN_FILE}\\.json`, 'u'));
    install({ 'pool/l2/web/menu.json': '{"tree":[]}' });
    await assert.rejects(readD2InputBundle(identity), (error: Error) => !error.message.includes('D2_PLAN_MISSING'));
  });
});
