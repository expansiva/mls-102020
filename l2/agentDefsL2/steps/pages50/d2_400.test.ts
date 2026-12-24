/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/d2_400.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import type { Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';
import { PLAN_SETTINGS_PAGE_ID, type PlanPage } from '/_102035_/l2/solution/plan/types.js';
import { parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { d2SkillText } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeCatalog.js';
import { moleculeGroupPrompt, type D2MoleculeGroup, type D2MoleculeInventory } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';
import { moleculeDecisionContext } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeSelection.js';
import { d2KnownPageTemplate, loadD2PageTemplateContext, D2_SETTINGS_TEMPLATE, type D2PageTemplateContext } from '/_102020_/l2/agentDefsL2/steps/pages50/templateContext.js';
import { buildD2PagesDecisionPrompt, d2PageChoiceEnums, d2PageIssues, d2PagesDraft, isD2DraftPage, type D2PagesContext, type D2PagesResponse, type D2PreviousPage11 } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';

// d2_400: the plan's settings page takes its template before the question. The module below is invented.

const collabux = (path: string): URL => new URL(`../../../../l4/collabux/${path}`, import.meta.url);
const { category, experience } = D2_SETTINGS_TEMPLATE;
const modelFile = `templates/${category}/${experience}.md`;
const modelReference = `_102020_/l4/collabux/${modelFile}`;
const defaultReference = `_102020_/l4/collabux/templates/${category}/page21.md`;

/** The real template context, read from l4/collabux through the studio store; `index` replaces experienceIndex.json. */
async function templates(index?: string): Promise<D2PageTemplateContext> {
  const stor = mls.stor as unknown as { files: unknown; getKeyToFile: (info: { folder: string; shortName: string; extension: string }) => string };
  const previousFiles = stor.files;
  const previousKey = stor.getKeyToFile;
  const paths = ['templates/categoryList.json', 'templates/experienceIndex.json', 'navigation.md', modelFile, `templates/${category}/page21.md`];
  stor.getKeyToFile = info => `${info.folder}/${info.shortName}${info.extension}`;
  stor.files = Object.fromEntries(paths.map(path => [`collabux/${path}`, { status: 'active',
    getContent: async () => index !== undefined && path === 'templates/experienceIndex.json' ? index : readFileSync(collabux(path), 'utf8') }]));
  try {
    const context = await loadD2PageTemplateContext();
    // `select` reads the store when it is called: the texts it needs are read here, while the store is in place.
    const selected = new Map<string, Awaited<ReturnType<D2PageTemplateContext['select']>>>();
    for (const reference of [undefined, ...(context.templateOptions?.get(category) ?? []).map(option => option.reference).filter(item => item === modelReference)]) {
      selected.set(reference ?? '', await context.select(category, reference));
    }
    return { ...context, select: async (_category, reference) => selected.get(reference ?? '') ?? selected.get('')! };
  } finally {
    stor.files = previousFiles;
    stor.getKeyToFile = previousKey;
  }
}

const organisms = [{ kind: 'list', text: 'Places.' }, { kind: 'form', text: 'Keep a place.' }];
type Status = 'toCreate' | 'toUpdate';

async function settingsContext(template: D2PageTemplateContext, options: { pageId?: string; status?: Status; planned?: boolean; recognized?: boolean } = {}): Promise<D2PagesContext> {
  const pageId = options.pageId ?? PLAN_SETTINGS_PAGE_ID;
  const writes = [{ entity: 'Place', operation: 'create', transitionRef: '', from: [] }];
  const reads = [{ entity: 'Place' }];
  // A Settings screen is the one actor its steps cite. A page whose id only looks like one cites nothing.
  const recognized = options.recognized !== false && options.planned !== false;
  const does = recognized ? [{ steps: ['keepPlaces.keep'] }] : [];
  const journeys = recognized ? { keepPlaces: { group: 'settings', journeyId: 'keepPlaces', business: { actorRef: 'clerk', steps: [{ stepId: 'keep' }] } } } : {};
  const plan = { id: pageId, explain: 'Keep the places.', shows: [], does } as unknown as PlanPage;
  const page = { pageId, label: 'Settings', actors: ['clerk'], authorityRefs: [], ancestors: [], journeyRefs: [], organisms, reads, writes,
    endpoints: [], usecases: [], destinations: [], status: options.status ?? 'toCreate' as const, ...(options.planned === false ? {} : { plan }) };
  const menu = { tree: [{ id: pageId, kind: 'page', organisms }], authorities: { clerk: [pageId] } };
  const needs = { pages: [{ pageId, actors: ['clerk'], reads, writes }] };
  const entities = { Place: { schemaVersion: '2026-09-17-ns5-ontology-v3.1', entityId: 'Place', displayField: 'name',
    record: { fields: { id: { type: 'string', required: true, derived: true }, name: { type: 'string', required: true } } } } };
  const access = { grants: [{ grantId: 'clerkGrant', actorRef: 'clerk', entityRefs: ['Place'], disclosure: { mode: 'fullRecord' } }] };
  const known = await d2KnownPageTemplate(template, { pageId, does: page.plan?.does ?? [] }, Object.values(journeys) as Ns5JourneyArtifact[], isD2DraftPage(page));
  return { identity: { project: 102047, module: 'fixtureDesk' }, snapshot: { snapshotHash: 'sha256:fixture' } as D2PagesContext['snapshot'],
    artifacts: { menu, needs, entities, access, journeys, module: {} } as unknown as D2PagesContext['artifacts'], page, template,
    ...(known ? { knownTemplate: known } : {}),
    inventory: { catalogProject: null, selectedBy: null, directDependencies: [], groups: [], sourceHash: 'sha256:inventory' },
    selectedGroups: { organism1: [], organism2: [] }, groups: [], moleculeHashes: {}, skill: 'skill', prompt: 'prompt' };
}

function decision(answered: string): D2PagesResponse {
  const definition = { template: { category: answered }, intent: 'Keep the places.',
    sections: [{ id: 'main', priority: 'main', purpose: 'Keep the places.', organisms: ['placeList', 'placeForm'] }],
    organisms: { placeList: { kind: 'list', text: 'Places.', intents: [] }, placeForm: { kind: 'form', text: 'Keep a place.', intents: [{ id: 'createPlace', kind: 'submit', to: '' }] } },
    molecules: {} };
  const needs = { organisms: { placeList: { reads: ['Place.name'], edits: [], selects: '', submits: [] },
    placeForm: { reads: ['Place.name'], edits: ['Place.name'], selects: '', submits: [{ intentId: 'createPlace', write: 'Place.create' }] } } };
  return { desktop: { definition, needs }, mobile: { definition: structuredClone(definition), needs: structuredClone(needs) }, categoryReason: 'Places.' };
}

const templateOf = (draft: Awaited<ReturnType<typeof d2PagesDraft>>) => [draft.definitions.desktop.template, draft.definitions.mobile.template];

void test('d2_400 s1: experienceIndex.json registers the settings template and its file exists', async () => {
  assert.equal(existsSync(collabux(modelFile)), true);
  const option = (await templates()).templateOptions?.get(category)?.find(item => item.experience === experience);
  assert.equal(option?.reference, modelReference);
});

void test('d2_400 s1: a planned settings page to create takes the template on both devices, whatever the answer says', async () => {
  const loaded = await templates();
  for (const pageId of [PLAN_SETTINGS_PAGE_ID, 'settingsClerk']) {
    assert.equal((await settingsContext(loaded, { pageId })).knownTemplate?.reference, modelReference, pageId);
  }
  const context = await settingsContext(loaded);
  assert.equal(context.knownTemplate?.reference, modelReference);
  assert.deepEqual(d2PageChoiceEnums(context).categories, [category]);
  for (const answered of [category, 'inventoryControl', 'bespoke', 'notACategory']) {
    const draft = await d2PagesDraft(context, decision(answered));
    assert.equal(draft.category, category, answered);
    assert.deepEqual(templateOf(draft), [{ category: modelReference, experience }, { category: modelReference, experience }], answered);
    assert.equal(draft.selectedTemplate.reference, modelReference);
    assert.deepEqual(d2PageIssues(context, draft.definitions, draft.needs, 0, draft.category), [], answered);
  }
  // Devices that answer different categories are one template too.
  const mixed = decision(category);
  (mixed.mobile.definition as { template: { category: string } }).template.category = 'inventoryControl';
  assert.equal((await d2PagesDraft(context, mixed)).category, category);
});

/** The approved pair of a page whose template is `reference`. */
async function approvedWith(context: D2PagesContext, reference: string, name: string): Promise<D2PreviousPage11> {
  const draft = await d2PagesDraft(context, decision(category));
  const definitions = {} as D2PreviousPage11['definitions'];
  for (const device of ['desktop', 'mobile'] as const) definitions[device] = { ...draft.definitions[device], template: { category: reference, experience: name } } as ReturnType<typeof parseD2Page11Definition>['definition'];
  return { definitions };
}

void test('d2_400 s1: a settings page to change keeps the template it was approved with', async () => {
  const template = await templates();
  const context = await settingsContext(template, { status: 'toUpdate' });
  assert.equal(context.knownTemplate, undefined);
  const defaultExperience = (await template.select(category)).experience;
  for (const [reference, name] of [[defaultReference, defaultExperience], [modelReference, experience]]) {
    const draft = await d2PagesDraft(context, decision(category), await approvedWith(context, reference, name));
    assert.deepEqual(templateOf(draft), [{ category: reference, experience: name }, { category: reference, experience: name }]);
  }
});

void test('d2_400 s1: settings without a plan and any other page are as before', async () => {
  const template = await templates();
  for (const options of [{ planned: false }, { pageId: 'places', recognized: false }, { pageId: 'settingsDesk', recognized: false }]) {
    const context = await settingsContext(template, options);
    assert.equal(context.knownTemplate, undefined);
    assert.equal(Object.hasOwn(context, 'knownTemplate'), false);
    assert.ok(d2PageChoiceEnums(context).categories.includes('bespoke'));
    assert.equal((await d2PagesDraft(context, decision(category))).definitions.desktop.template.category, defaultReference);
  }
});

void test('d2_400 s1: an index without the template keeps the default and says which one is missing', async () => {
  const template = await templates('{"categories":{}}');
  const lines: string[] = [];
  const info = console.info;
  console.info = (...args: unknown[]) => { lines.push(args.map(String).join(' ')); };
  let context: D2PagesContext;
  try { context = await settingsContext(template); } finally { console.info = info; }
  assert.equal(context.knownTemplate, undefined);
  assert.equal(lines.length, 1);
  assert.match(lines[0], new RegExp(`${category}/${experience}`, 'u'));
  assert.equal((await d2PagesDraft(context, decision(category))).definitions.desktop.template.category, defaultReference);
});

const group: D2MoleculeGroup = { groupId: 'groupa', purpose: 'Lists', indexReference: '/a/index', usageReference: '/a/usage',
  tags: ['groupa--ml-first', 'groupa--ml-second', 'groupa--ml-silent'], scenarios: [{ scenario: 'a scenario', recommended: ['groupa--ml-first'] }], indexSource: '',
  indexText: ['## Molecules (3)', '', '- **groupa--ml-first** — Edits a record on its row.', "  Import: `import '/a.js';`",
    '- **groupa--ml-second** \u00b7 density: compact \u2014 Opens a form in place of the list.', "  Import: `import '/b.js';`", '- **groupa--ml-silent**'].join('\n'),
  usageSource: '', usageText: 'usage' };
const inventory: D2MoleculeInventory = { catalogProject: null, selectedBy: null, directDependencies: [], sourceHash: 'sha256:inventory',
  groups: [{ groupId: 'groupa', purpose: 'Lists', indexReference: '/a/index', count: 3 }] };
const asked = [{ id: 'organism1', kind: 'list', text: 'Places.' }];
const selected = { organism1: ['groupa'] };
// The two questions exactly as HEAD before d2_400 wrote them.
const headGroups = JSON.stringify({ organisms: asked, groups: inventory.groups, instruction: 'For each organism, return only the relevant catalog group ids. Omit the organism or return an empty list when none apply. Do not return a reason. Do not infer from group name. No match is valid.' });
const headDecision = JSON.stringify({ organisms: selected, groups: [{ groupId: group.groupId, purpose: group.purpose, tags: group.tags, scenarios: group.scenarios }] });
const described = [{ tag: 'groupa--ml-first', description: 'Edits a record on its row.' }, { tag: 'groupa--ml-second', description: 'Opens a form in place of the list.' }, { tag: 'groupa--ml-silent' }];

interface Brief { experience: string; text: string; how: string }
function assertBrief(brief: Brief | undefined): void {
  assert.equal(brief?.experience, experience);
  assert.equal(brief?.text, readFileSync(collabux(modelFile), 'utf8'));
  assert.equal(brief?.how, 'This page follows this template: choose the groups and the molecules that let it work as the text says, reading what each molecule does. A list and its form may be one molecule when the template edits the record in the list or in its place. When a molecule outside what the template asks serves this page better, choose it and say why in the `role` of that choice.');
}

void test('d2_400 s2: the group question carries the known template, and without it is the same string as before', async () => {
  const context = await settingsContext(await templates());
  assert.equal(moleculeGroupPrompt(inventory, asked), headGroups);
  assert.equal(moleculeGroupPrompt(inventory, asked, undefined), headGroups);
  const { template, ...rest } = JSON.parse(moleculeGroupPrompt(inventory, asked, context.knownTemplate)) as { template: Brief };
  assertBrief(template);
  assert.equal(JSON.stringify(rest), headGroups);
});

void test('d2_400 s2: the decision question says what each molecule does only when the template is known', async () => {
  assert.equal(moleculeDecisionContext(selected, [group]), headDecision);
  assert.equal(moleculeDecisionContext(selected, [group], false), headDecision);
  assert.deepEqual((JSON.parse(moleculeDecisionContext(selected, [group], true)) as { groups: Array<{ molecules: unknown }> }).groups[0].molecules, described);
  const template = await templates();
  const withGroups = async (status: Status) => ({ ...await settingsContext(template, { status }), selectedGroups: selected, groups: [group] });
  type Payload = { template?: Brief; moleculeResearch: { groups: Array<{ molecules?: unknown }> } };
  const known = await withGroups('toCreate');
  const sent = buildD2PagesDecisionPrompt(known);
  const payload = JSON.parse(sent.prompt) as Payload;
  assertBrief(payload.template);
  assert.deepEqual(payload.moleculeResearch.groups[0].molecules, described);
  assert.equal(sent.chars, sent.prompt.length);
  const plain = JSON.parse(buildD2PagesDecisionPrompt(await withGroups('toUpdate')).prompt) as Payload;
  assert.equal(Object.hasOwn(plain, 'template'), false);
  assert.equal(JSON.stringify(plain.moleculeResearch), headDecision);
});

void test('d2_400 s2: every molecule of the catalog on disk has a description in its group index', async () => {
  const root = new URL('../../../../../mls-102040/l2/molecules/', import.meta.url);
  const folders = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory() && existsSync(new URL(`${entry.name}/index.defs.ts`, root))).map(entry => entry.name);
  let molecules = 0;
  for (const folder of folders) {
    const source = readFileSync(new URL(`${folder}/index.defs.ts`, root), 'utf8');
    const indexText = d2SkillText(source);
    const groupId = /export const group = '([^']+)'/u.exec(source)?.[1] ?? '';
    const tags = [...source.matchAll(/\{ tag: '([^']+)'/gu)].map(match => match[1]);
    const read = { ...group, groupId, tags, indexText };
    const described = (JSON.parse(moleculeDecisionContext({ organism1: [groupId] }, [read], true)) as { groups: Array<{ molecules: Array<{ tag: string; description?: string }> }> }).groups[0].molecules;
    assert.deepEqual(described.filter(item => !item.description).map(item => item.tag), [], folder);
    molecules += described.length;
  }
  assert.ok(molecules > 100, String(molecules));
});
