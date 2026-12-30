/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/run.ts" enhancement="_blank"/>

import { readJson, readSourceText, writeJson, writeSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { stampDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { grantShowsPath } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';
import { formChoicesFor } from '/_102020_/l2/agentDefsL2/helpers/formChoices.js';
import { l4AddedFieldLines, type L4AddedField } from '/_102020_/l2/agentDefsL2/helpers/l4AddedFields.js';
import type { D2L4Change } from '/_102020_/l2/agentDefsL2/helpers/l4Changes.js';
import { opensRecordPagesFor, type D2RecordOpenFacts } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { originalRequestOf } from '/_102020_/l2/helpers/improveNotes.js';
import { d2NormalizeWriteKey, d2WriteKey, type D2Write } from '/_102020_/l2/helpers/defsInput/writeKey.js';
import type { D2InputSnapshot, D2InputArtifacts, D2SelectedPage, D2RunIdentity } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { buildD2Page11WithExperience, parseD2Page11TemplateReference, gateD2Page11, gateD2Page11Pair, type D2Page11GateSources, type D2Page11Menu, type D2Page11NeedPage } from '/_102020_/l2/agentDefsL2/helpers/page11Gate.js';
import { d2Page11Hash, d2Page11KeepingHistory, renderD2Page11Definition, type D2Page11Definition, type D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { buildD2Page11Needs, type D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2BffL4Slice, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';
import { systemFilledPath } from '/_102020_/l2/agentDefsL2/helpers/d2SystemFilled.js';
import { d2MoleculeTemplateBrief, type D2MoleculeInventory, type D2MoleculeGroup } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';
import { gateD2MoleculeRoles, moleculeDecisionContext } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeSelection.js';
import type { D2PageSelectedTemplate, D2PageTemplateContext } from '/_102020_/l2/agentDefsL2/steps/pages50/templateContext.js';
import { dropGeneratedTs, type D2DropTs } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { completeFormField, d2PageReadEntities, findUncoveredCreateFields, type D2UncoveredCreateField } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';
import { d2FieldOriginInputHash, type D2FieldOriginAnswers, type D2FieldOriginGroup, type D2FieldOriginRecord } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';

export const D2_PAGES_VERSION = '2026-09-30-agent-defs-l2-pages-v2.1' as const;
export const D2_PAGE11_NEEDS_VERSION = '2026-09-30-agent-defs-l2-page11-needs-v1' as const;
export const D2_PAGES_PROMPT_LIMIT_CHARS = 640_000;

export interface D2PagesResponse {
  desktop: { definition: unknown; needs: unknown };
  mobile: { definition: unknown; needs: unknown };
  categoryReason: string;
}
export interface D2PagesReceipt {
  schemaVersion: typeof D2_PAGES_VERSION;
  needsVersion: typeof D2_PAGE11_NEEDS_VERSION;
  project: number;
  module: string;
  pageId: string;
  inputHash: string;
  unitInputHash: string;
  template: { category: string; experience: string; reason: string; reference: string | null; hash: string; catalogHash: string };
  moleculeInventoryHash: string;
  moleculeHashes: Record<string, string>;
  moleculeGroupAssessments?: D2PagesContext['groupAssessments'];
  skillHash: string;
  promptHash: string;
  promptChars: number;
  repairPromptChars: number;
  needsHashes: Record<D2Page11Device, string>;
  sourceHashes: Record<D2Page11Device, string>;
  menuOrigins: Array<{ organismId: string; sourceIndex: number; kind: string; text: string }>;
  /** d2_286: where each required create field the form does not edit comes from. Only when the page had such a field. */
  fieldOrigins?: D2FieldOriginRecord[];
}

export interface D2PagesContext {
  identity: D2RunIdentity;
  snapshot: D2InputSnapshot;
  artifacts: D2InputArtifacts;
  page: D2SelectedPage;
  template: D2PageTemplateContext;
  /** The template known before the answer (`d2KnownPageTemplate`). Absent: the answer chooses the category. */
  knownTemplate?: D2PageSelectedTemplate;
  inventory: D2MoleculeInventory;
  selectedGroups: Record<string, string[]>;
  groupAssessments?: Array<{ organismId: string; groups: Array<{ groupId: string; relevant: boolean; reason?: string }> }>;
  groups: D2MoleculeGroup[];
  moleculeHashes: Record<string, string>;
  skill: string;
  prompt: string;
  /** Shared params used to hint which record page a list opens. Absent: no hint. */
  recordOpenFacts?: D2RecordOpenFacts;
  /** Fields `l4diff.json` added. Absent or empty: the regeneration reason does not mention them. Outside the page hash. */
  l4AddedFields?: L4AddedField[];
  /** L4 changes the page task names. Absent or empty: the regeneration carries no `changes`. Outside the page hash. */
  l4Changes?: D2L4Change[];
}

const PAGES_CHANGES_HOW = 'changes gives each L4 change named in reason, with what the L4 said before and what it says after. Rewrite in approved every sentence that repeats the before or depends on it, so that it says the after. An added item has only after. An added field goes into the text and the needs of each organism where page.plan shows it or asks for it. An added rule goes into the text of each organism where the person meets it, saying what no longer appears, what is refused or what is calculated, unless the text already says so. A removed item has only before: what it said leaves the page. Copy everything else from approved word for word. When a change asks nothing of this page, return approved as it is.';

function record(value: unknown): Record<string, unknown> { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
export function menuOrigins(page: D2SelectedPage, definition?: D2Page11Definition): D2PagesReceipt['menuOrigins'] {
  const assigned = new Set<string>();
  return page.organisms.map((raw, sourceIndex) => {
    const item = record(raw);
    const kind = text(item.kind);
    const organismId = definition ? Object.entries(definition.organisms).find(([id, value]) => value.kind === kind && !assigned.has(id))?.[0] ?? '' : `organism${sourceIndex + 1}`;
    assigned.add(organismId);
    return { organismId, sourceIndex, kind, text: text(item.text) };
  });
}
function owned(identity: D2RunIdentity, pageId: string): Ns5FileInfo { return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/pages50`, shortName: pageId, extension: '.json' }; }
export function sourceInfo(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo { return { project: identity.project, level: 2, folder: `${identity.module}/web/${device}/page11`, shortName: pageId, extension: '.defs.ts' }; }
export function needsInfo(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo { return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/page11Needs`, shortName: `${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}`, extension: '.json' }; }

/** Write rows for the prompt and the unit hash. `actors` stays on `needs.json`; the prompt has no rule for it (d2_314 s2c). */
function writesForPrompt(writes: unknown): unknown {
  if (!Array.isArray(writes)) return writes;
  return writes.map(raw => {
    const row = record(raw);
    if (!Object.prototype.hasOwnProperty.call(row, 'actors')) return raw;
    const copy = { ...row };
    delete copy.actors;
    return copy;
  });
}

const PAGES_PLAN_HOW = 'What was decided for this page. The organism that does an act edits what the act `informs`, no more and no less; a row of `informs` with no field is the text typed to search. The list of a `see` offers a search or a filter for every row the `see` `informs`, however short the list, and its text says so. `order` is how a list opens and `detail` is what the screen does beyond its step. The list and the form of an entity with maintenance CRUD are one grid. A record that another one points to is shown by the field that names it, never by its id. The intent of the page says what `explain` says. A field with "shape" is an object: the organism that edits it asks for each required part, and its text names them. A part that the person cannot know and nothing else gives goes in the notes; never invent its value. "contactChannel" is what is stored when an act registers a contact: when the act already names the kind, the screen does not ask it. "platformRules" is what the platform does by itself.';

/** d2_393: the decision of `frontend_web.json`, with its instruction in the data (like `opensRecordPages`). */
function d2PagesPlan(plan: NonNullable<D2SelectedPage['plan']>): Record<string, unknown> {
  return { explain: plan.explain, shows: plan.shows, does: plan.does, how: PAGES_PLAN_HOW };
}

/** The `page` object of the pages50 decision prompt. Prompt and unit hash share this. */
export function d2PagesPromptPage(context: D2PagesContext): Record<string, unknown> {
  const { page, artifacts } = context;
  const body = { pageId: page.pageId, label: page.label, actors: page.actors, authorityRefs: page.authorityRefs,
    ancestors: page.ancestors, organisms: menuOrigins(page), reads: page.reads, writes: writesForPrompt(page.writes), writeKeys: d2PageWriteKeys(page),
    journeys: Object.fromEntries(page.journeyRefs.map(id => [id, artifacts.journeys[id]])),
    userLanguage: text(record(artifacts.menu).userLanguage) || 'en',
    ...(page.plan ? { plan: d2PagesPlan(page.plan) } : {}) };
  let result: Record<string, unknown> = body;
  if (context.recordOpenFacts) {
    const opensRecordPages = opensRecordPagesFor(page.pageId, artifacts.menu, artifacts.needs, artifacts.access, context.recordOpenFacts);
    if (opensRecordPages.length) result = { ...result, opensRecordPages };
  }
  const formChoices = formChoicesFor(page, artifacts.entities as Record<string, Ns5OntologyAnyEntity>, (record(artifacts.access).grants as unknown[] | undefined) ?? []);
  return formChoices.length ? { ...result, formChoices } : result;
}

function pathGrants(access: unknown): PathGrant[] {
  return ((record(access).grants as unknown[] | undefined) ?? []).flatMap(raw => {
    const grant = record(raw);
    const disclosure = record(grant.disclosure);
    const actorRef = text(grant.actorRef);
    if (!actorRef) return [];
    const strings = (value: unknown): string[] | undefined => Array.isArray(value) ? value.map(text) : undefined;
    const allowedFields = strings(disclosure.allowedFields);
    const deniedFields = strings(disclosure.deniedFields);
    return [{
      actorRef,
      entityRefs: strings(grant.entityRefs) ?? [],
      disclosure: {
        mode: text(disclosure.mode),
        ...(allowedFields ? { allowedFields } : {}),
        ...(deniedFields ? { deniedFields } : {}),
      },
    }];
  });
}

/** The L4 slice of the pages50 decision prompt. All entities go in: a rule linked by one the page does not touch stays out. */
export function d2PagesPromptSlice(context: D2PagesContext): ReturnType<typeof d2BffL4Slice> {
  const { page, artifacts } = context;
  return d2BffL4Slice(
    artifacts.entities as Record<string, Ns5OntologyAnyEntity>,
    (record(artifacts.rules).rules ?? {}) as Record<string, string>,
    page as D2NeedPage,
    [],
    pathGrants(artifacts.access),
  );
}

/** d2_393: a page the plan still has to create. What is on disk for it is a draft, never a version approved to start from. */
export function isD2DraftPage(page: Pick<D2SelectedPage, 'plan' | 'status'> | undefined): boolean {
  return Boolean(page?.plan) && page?.status === 'toCreate';
}

/** The `ontology` object of the pages50 decision prompt. Prompt and unit hash share this. */
export function d2PagesPromptOntology(context: D2PagesContext): Record<string, unknown> {
  return d2PagesPromptSlice(context).entities;
}

/** A page fingerprint avoids invalidating its receipt when another page changes. */
export async function pageUnitInputHash(context: D2PagesContext): Promise<string> {
  const { page, artifacts } = context;
  const storedPage = (record(artifacts.needs).pages as unknown[] | undefined)?.find(item => text(record(item).pageId) === page.pageId) ?? null;
  const needsPage = storedPage && typeof storedPage === 'object'
    ? { ...record(storedPage), writes: writesForPrompt(record(storedPage).writes) }
    : storedPage;
  const promptPage = { ...d2PagesPromptPage(context) };
  delete promptPage.opensRecordPages;
  delete promptPage.formChoices;
  const ontology = d2PagesPromptOntology(context);
  const journeys = Object.fromEntries(page.journeyRefs.map(id => [id, artifacts.journeys[id]]));
  const entityIds = new Set(Object.keys(ontology));
  for (const row of [...page.reads, ...page.writes, ...((record(needsPage).reads as unknown[] | undefined) ?? []), ...((record(needsPage).writes as unknown[] | undefined) ?? [])]) {
    const entity = text(record(row).entity);
    if (entity) entityIds.add(entity);
  }
  for (const binding of page.operationBindings ?? []) entityIds.add(binding.entityId);
  const actors = new Set(page.actors);
  const grants = ((record(artifacts.access).grants as unknown[] | undefined) ?? [])
    .filter(raw => actors.has(text(record(raw).actorRef)) && ((record(raw).entityRefs as unknown[] | undefined) ?? []).some(id => entityIds.has(text(id))))
    .map(raw => {
      const grant = record(raw);
      const disclosure = record(grant.disclosure);
      return canonicalValue({ ...grant,
        entityRefs: [...((grant.entityRefs as string[] | undefined) ?? [])].sort(),
        disclosure: { ...disclosure,
          ...(Array.isArray(disclosure.allowedFields) ? { allowedFields: [...disclosure.allowedFields].sort() } : {}),
          ...(Array.isArray(disclosure.deniedFields) ? { deniedFields: [...disclosure.deniedFields].sort() } : {}),
        },
      });
    })
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return sha256Text(JSON.stringify(canonicalValue({ page: promptPage, needsPage, entities: ontology, journeys,
    userLanguage: text(record(artifacts.menu).userLanguage) || 'en', grants })));
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(source).sort().map(key => [key, canonicalValue(source[key])]));
  }
  return value;
}

/** Category and template pair of `knownTemplate`, as the definitions record them. */
function knownChoice(context: D2PagesContext): { category: string; pair: { category: string; experience: string } } | null {
  const known = context.knownTemplate;
  if (!known) return null;
  const parsed = parseD2Page11TemplateReference(known.reference ?? '');
  if (!known.reference || !parsed) throw new Error(`D2_PAGE11_TEMPLATE_MISSING: ${known.reference}`);
  return { category: parsed.categoryId, pair: { category: known.reference, experience: known.experience } };
}

/** Lists the code already knows for the page decision; each becomes an enum of the tool schema (d2_67). */
export interface D2PageChoiceEnums { writeKeys: string[]; categories: string[]; kinds: string[]; targets: string[]; tags: string[] }
export function d2PageChoiceEnums(context: D2PagesContext): D2PageChoiceEnums {
  const pageIds: string[] = [];
  const walk = (nodes: unknown[]): void => { for (const raw of nodes) {
    const node = record(raw);
    if (text(node.kind) === 'page' && text(node.id)) pageIds.push(text(node.id));
    walk(Array.isArray(node.children) ? node.children : []);
  } };
  walk(Array.isArray(record(context.artifacts.menu).tree) ? record(context.artifacts.menu).tree as unknown[] : []);
  const known = knownChoice(context);
  return {
    writeKeys: d2PageWriteKeys(context.page),
    categories: known ? [known.category] : [...context.template.categories.filter(item => item.experiences?.page11 || item.experiences?.page21).map(item => item.categoryId), 'bespoke'],
    kinds: [...new Set(context.page.organisms.map(raw => text(record(raw).kind)).filter(Boolean))],
    // A submit has no target: '' is the value for it.
    targets: ['', ...new Set(pageIds)],
    tags: [...new Set(context.groups.flatMap(group => group.tags))],
  };
}

/** One page write, calls included, so the schema enum and the gate name the same key. */
function pageWrite(raw: unknown): D2Write {
  const row = record(raw);
  const calls = Array.isArray(row.calls) ? row.calls.map(text).filter(Boolean) : [];
  return { entity: text(row.entity), operation: text(row.operation), transitionRef: text(row.transitionRef), ...(calls.length ? { calls } : {}) };
}

/** The exact write keys of the page; a submit writes one of them (schema enum and prompt list). */
export function d2PageWriteKeys(page: D2SelectedPage): string[] {
  return [...new Set((page.writes as unknown[]).map(raw => d2WriteKey(pageWrite(raw))))];
}

function pageWrites(page: D2SelectedPage): D2Write[] {
  return (page.writes as unknown[]).map(pageWrite);
}

/** `Entity.transition` from the answer resolves to the page's only transition of that entity, or is refused naming the keys. */
function normalizeSubmitWrites(needs: unknown, writes: readonly D2Write[]): unknown {
  const root = record(needs);
  const organisms = record(root.organisms);
  return { ...root, organisms: Object.fromEntries(Object.entries(organisms).map(([id, raw]) => {
    const unit = record(raw);
    const submits = Array.isArray(unit.submits) ? unit.submits.map(item => {
      const submit = record(item);
      return typeof submit.write === 'string' ? { ...submit, write: d2NormalizeWriteKey(submit.write, writes) } : submit;
    }) : unit.submits;
    return [id, { ...unit, submits }];
  })) };
}

/** One entity on the page: bare paths gain its prefix. A read no page actor can see is dropped; edits stay. */
export function normalizeNeedsPaths(needs: unknown, page: D2PagesContext['page'], entities: D2PagesContext['artifacts']['entities'], grants: readonly unknown[]): unknown {
  const cited = new Set<string>();
  for (const row of [...page.reads, ...page.writes]) {
    const entity = text(record(row).entity);
    if (entity) cited.add(entity);
  }
  const only = cited.size === 1 ? [...cited][0] : '';
  const prefixed: string[] = [];
  const removed: string[] = [];
  const systemFilled: string[] = [];
  const root = record(needs);
  const organisms = record(root.organisms);
  const next = { ...root, organisms: Object.fromEntries(Object.entries(organisms).map(([id, raw]) => {
    const unit = record(raw);
    const list = (key: 'reads' | 'edits', dropUnseen: boolean): unknown => {
      if (!Array.isArray(unit[key])) return unit[key];
      const kept: unknown[] = [];
      for (const item of unit[key] as unknown[]) {
        if (typeof item !== 'string') { kept.push(item); continue; }
        const path = only && !/^[A-Z]/u.test(item) ? `${only}.${item}` : item;
        if (path !== item) prefixed.push(path);
        const entityId = path.split('.')[0];
        if (key === 'edits' && systemFilledPath(entities as unknown as Record<string, unknown>, path)) { systemFilled.push(path); continue; }
        if (dropUnseen && /^[A-Z]/u.test(path) && !page.actors.some(actor => grants.some(rawGrant => {
          const grant = record(rawGrant);
          if (text(grant.actorRef) !== actor) return false;
          if (!((grant.entityRefs as unknown[] | undefined) ?? []).some(ref => text(ref) === entityId)) return false;
          const disclosure = record(grant.disclosure);
          return grantShowsPath({
            mode: text(disclosure.mode),
            ...(Array.isArray(disclosure.allowedFields) ? { allowedFields: disclosure.allowedFields.map(text) } : {}),
            ...(Array.isArray(disclosure.deniedFields) ? { deniedFields: disclosure.deniedFields.map(text) } : {}),
          }, path);
        }))) { removed.push(path); continue; }
        kept.push(path);
      }
      return kept;
    };
    return [id, { ...unit, reads: list('reads', true), edits: list('edits', false) }];
  })) };
  console.info(`pages50 ${page.pageId}: prefixed ${JSON.stringify(prefixed)}; removed ${JSON.stringify(removed)}; systemFilled ${JSON.stringify(systemFilled)}`);
  return next;
}

export function buildD2PagesDecisionPrompt(context: D2PagesContext, repair?: { diagnostic: string; previous: unknown }, approved?: D2PreviousPage11 | null): { prompt: string; chars: number } {
  const { page, artifacts } = context;
  const request = originalRequestOf(artifacts.module);
  const slice = d2PagesPromptSlice(context);
  const payload = {
    page: d2PagesPromptPage(context),
    menu: artifacts.menu,
    // Other pages only matter for the writes a navigate may cover; this page keeps its full needs.
    needs: { pages: ((record(artifacts.needs).pages as unknown[] | undefined) ?? []).map(raw => {
      const row = record(raw);
      return text(row.pageId) === page.pageId ? row : { pageId: row.pageId, writes: row.writes };
    }) },
    ontology: slice.entities,
    // d2_380: the rule texts that reach the page. Outside `pageUnitInputHash`.
    ...(Object.keys(slice.rules).length ? { rules: slice.rules } : {}),
    // Disclosure is checked against the page actors' grants only.
    access: { grants: ((record(artifacts.access).grants as unknown[] | undefined) ?? []).filter(raw => page.actors.includes(text(record(raw).actorRef))) },
    categories: context.template.categories.map(item => {
      const row = item as typeof item & { name?: string; description?: string; typicalEntities?: unknown };
      return { categoryId: row.categoryId, name: row.name, description: row.description, typicalEntities: row.typicalEntities };
    }),
    navigation: context.template.navigation,
    moleculeResearch: JSON.parse(moleculeDecisionContext(context.selectedGroups, context.groups, Boolean(context.knownTemplate))),
    ...(context.knownTemplate ? { template: d2MoleculeTemplateBrief(context.knownTemplate) } : {}),
    // d2_71: a regeneration starts from the approved page11 and changes only what the reason asks.
    approved: approved ? { desktop: { definition: approved.definitions.desktop, needs: approved.needs?.desktop }, mobile: { definition: approved.definitions.mobile, needs: approved.needs?.mobile } } : null,
    regeneration: approved ? {
      reason: d2RegenerationReason(context, approved),
      // Outside `pageUnitInputHash`. Absent when the page task names no L4 item.
      ...(context.l4Changes?.length ? { changes: context.l4Changes, changesHow: PAGES_CHANGES_HOW } : {}),
    } : null,
    repair: repair ?? null,
    // d2_380: only the question carries it; `pageUnitInputHash` does not read this object.
    ...(request ? { request } : {}),
  };
  const prompt = JSON.stringify(payload);
  if (prompt.length > D2_PAGES_PROMPT_LIMIT_CHARS) throw new Error(`D2_PAGE11_PROMPT_LIMIT: ${prompt.length} > ${D2_PAGES_PROMPT_LIMIT_CHARS}`);
  return { prompt, chars: prompt.length };
}

/** `readSource` gives the page11 there now, so a rewrite keeps its Studio history; null when there is none. */
export interface D2PagesWriter { writeSource(info: Ns5FileInfo, source: string): Promise<void>; writeJson(info: Ns5FileInfo, value: unknown): Promise<unknown>; readSource?(info: Ns5FileInfo): Promise<string | null>; dropTs?: D2DropTs }
const productionWriter: D2PagesWriter = { writeSource: writeSourceText, writeJson, readSource: info => readSourceText(info).catch(() => null), dropTs: dropGeneratedTs };
/** Every page11 gate the approval runs, for an answer or for an approved page11 under the current inputs. */
export function d2PageIssues(context: D2PagesContext, definitions: Record<D2Page11Device, D2Page11Definition>, needs: Record<D2Page11Device, D2Page11Needs>, promptChars = 0, chosenCategory?: string): Array<{ code: string; path: string; message: string }> {
  const menu = context.artifacts.menu as D2Page11Menu;
  const needPages = record(context.artifacts.needs).pages as D2Page11NeedPage[];
  if (!Array.isArray(needPages)) throw new Error('D2_PAGE11_SOURCE_NEEDS');
  const sources: D2Page11GateSources = { pageId: context.page.pageId, actor: context.page.actors[0], pageActors: context.page.actors, menu,
    needsPages: needPages, entities: context.artifacts.entities as Record<string, Ns5OntologyAnyEntity>,
    access: context.artifacts.access as D2Page11GateSources['access'], categories: context.template.categories,
    templatePaths: context.template.templatePaths, templateOptions: context.template.templateOptions, ...(chosenCategory ? { chosenCategory } : {}),
    moleculeTags: new Set(context.groups.flatMap(group => group.tags)),
    promptTokens: Math.ceil(promptChars / 4) };
  const origins = menuOrigins(context.page, definitions.desktop);
  const groupsByOrganism = Object.fromEntries(origins.map(origin => [origin.organismId, context.selectedGroups[`organism${origin.sourceIndex + 1}`] ?? []]));
  const kindMismatch = Object.keys(definitions.desktop.organisms).filter(id => definitions.mobile.organisms[id]?.kind !== definitions.desktop.organisms[id].kind);
  const issues = [...gateD2Page11Pair(definitions.desktop, definitions.mobile),
    ...kindMismatch.map(id => ({ code: 'D2_PAGE11_DEVICE_KIND', path: `organisms.${id}`, message: `Organism ${id} has different kinds across devices.` })),
    ...(['desktop', 'mobile'] as const).flatMap(device => [
      ...context.page.actors.flatMap(actor => gateD2Page11(definitions[device], needs[device], { ...sources, actor })),
      ...gateD2MoleculeRoles(definitions[device].molecules, groupsByOrganism, context.groups).map(message => ({ code: 'D2_MOLECULE_ROLE_UNSELECTED', path: device, message })),
    ])];
  const seen = new Set<string>();
  return issues.filter(issue => {
    const key = `${issue.code}\u0000${issue.path}\u0000${issue.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The page11 already approved for this page, kept as the base of a regeneration (d2_71). */
export interface D2ApprovedPage11 { definitions: Record<D2Page11Device, D2Page11Definition>; needs: Record<D2Page11Device, D2Page11Needs> }

/**
 * What a regeneration starts from: the approved pair, or (d2_397) on a module with no agent folder the two page11 on
 * disk, with no needs. `writes` then holds the write keys of the shared on disk; absent when there is no shared.
 */
export interface D2PreviousPage11 { definitions: D2ApprovedPage11['definitions']; needs?: D2ApprovedPage11['needs']; writes?: string[] }

/** Molecule tags a page11 chose, with the organisms that use each. */
export function d2ChosenMolecules(definitions: Record<D2Page11Device, D2Page11Definition>): Map<string, Set<string>> {
  const chosen = new Map<string, Set<string>>();
  for (const definition of Object.values(definitions)) {
    for (const [organismId, choices] of Object.entries(definition.molecules)) {
      for (const choice of choices) for (const tag of [choice.preferred, choice.alternative]) {
        if (tag) chosen.set(tag, (chosen.get(tag) ?? new Set()).add(organismId));
      }
    }
  }
  return chosen;
}

/**
 * Why an approved page11 is regenerated: what its current gate refuses, the molecules it chose that left the catalog,
 * and the writes the page gained or lost. The answer keeps everything else (ids, prose, molecules).
 */
export function d2RegenerationReason(context: D2PagesContext, approved: D2PreviousPage11): string[] {
  // With no needs, what the task says comes first: it is the only account of what changed.
  const reasons: string[] = !approved.needs && context.page.why ? [context.page.why] : [];
  const tags = new Set(context.groups.flatMap(group => group.tags));
  for (const [tag, organisms] of d2ChosenMolecules(approved.definitions)) {
    if (!tags.has(tag)) reasons.push(`molecule ${tag} is no longer in the catalog; change it only in ${[...organisms].sort().join(', ')}`);
  }
  const pageKeys = new Set(d2PageWriteKeys(context.page));
  const needs = approved.needs;
  const submitted = needs ? new Set(Object.values(needs).flatMap(device => Object.values(device.organisms).flatMap(unit => unit.submits.map(submit => submit.write))))
    : approved.writes ? new Set(approved.writes) : null;
  if (submitted) {
    for (const key of pageKeys) if (!submitted.has(key)) reasons.push(`the page now writes ${key}; add its submit (or navigate) and keep the rest`);
    for (const key of submitted) if (!pageKeys.has(key)) reasons.push(`the page no longer writes ${key}; remove its submit and keep the rest`);
  }
  if (needs) reasons.push(...needsReasons(context, { definitions: approved.definitions, needs }));
  if (!reasons.length) reasons.push('the generator or the page inputs changed; keep the approved page11 unless a gate refuses it');
  return [...new Set(reasons)];
}

/** The reasons that only the needs of an approved pair can tell. */
function needsReasons(context: D2PagesContext, approved: D2ApprovedPage11): string[] {
  const reasons: string[] = [];
  const edited = new Set(Object.values(approved.needs).flatMap(needs => Object.values(needs.organisms).flatMap(unit => unit.edits)));
  const read = new Set(Object.values(approved.needs).flatMap(needs => Object.values(needs.organisms).flatMap(unit => unit.reads)));
  const formUpdates = (entity: string): boolean => context.page.writes.some(raw => {
    const row = record(raw);
    const from = Array.isArray(row.from) ? row.from.map(text) : [];
    return text(row.entity) === entity && text(row.operation) === 'update' && from.includes('organism:form');
  });
  for (const choice of formChoicesFor(context.page, context.artifacts.entities as Record<string, Ns5OntologyAnyEntity>, (record(context.artifacts.access).grants as unknown[] | undefined) ?? [])) {
    const missingEdits = !edited.has(choice.path);
    const missingReads = formUpdates(choice.entity) && !read.has(choice.path);
    if (!missingEdits && !missingReads) continue;
    const where = missingEdits && missingReads ? 'its edits and in its reads' : missingReads ? 'its reads' : 'its edits';
    reasons.push(`the form that maintains ${choice.entity} chooses a ${choice.to} by ${choice.path}; include that path in ${where}`);
  }
  for (const line of l4AddedFieldLines(context, approved)) reasons.push(line);
  for (const issue of d2PageIssues(context, approved.definitions, approved.needs)) {
    if (issue.code === 'D2_PAGE11_WRITE_UNCOVERED' || issue.code === 'D2_PAGE11_SUBMIT_WRITE' || issue.code === 'D2_PAGE11_MOLECULE_UNKNOWN') continue;
    reasons.push(`${issue.code} at ${issue.path}: ${issue.message}`);
  }
  return reasons;
}

/**
 * The template an approved page11 keeps on regeneration (TASK genome-ux-4, decision 5): when the answer keeps the
 * approved category and the approved template is an allowed alternative of it (experienceIndex.json, chosen by the
 * user), that template and its experience stay instead of the category default. Otherwise null: the code derives the
 * default, as for a page made from scratch.
 */
export function d2KeptPage11Template(context: D2PagesContext, approved: D2PreviousPage11 | null | undefined, category: string): { category: string; experience: string } | null {
  if (!approved || category === 'bespoke') return null;
  const desktop = approved.definitions.desktop.template;
  const mobile = approved.definitions.mobile.template;
  if (desktop.category !== mobile.category || desktop.experience !== mobile.experience) return null;
  if (parseD2Page11TemplateReference(desktop.category)?.categoryId !== category) return null;
  const option = context.template.templateOptions?.get(category)?.find(item => item.reference === desktop.category);
  if (!option || option.isDefault || option.experience !== desktop.experience) return null;
  return { category: option.reference, experience: option.experience };
}

/** The page11 pair the answer builds: the template, the definitions and the needs, before any gate. */
export interface D2PagesDraft { category: string; selectedTemplate: Awaited<ReturnType<D2PagesContext['template']['select']>>; definitions: Record<D2Page11Device, D2Page11Definition>; needs: Record<D2Page11Device, D2Page11Needs> }

export async function d2PagesDraft(context: D2PagesContext, raw: D2PagesResponse, approved: D2PreviousPage11 | null = null): Promise<D2PagesDraft> {
  const known = knownChoice(context);
  const category = known ? known.category : text(record(record(raw.desktop).definition).template && record(record(record(raw.desktop).definition).template).category);
  if (!known && (!category || category !== text(record(record(record(raw.mobile).definition).template).category))) throw new Error('D2_PAGE11_DEVICE_CATEGORY');
  if (!text(raw.categoryReason)) throw new Error('D2_PAGE11_CATEGORY_REASON');
  // The LLM answers the category; the code derives the template, or keeps the approved alternative (d2KeptPage11Template).
  // A template known before the answer wins over whatever the answer says.
  const kept = known ? known.pair : d2KeptPage11Template(context, approved, category);
  const selectedTemplate = context.knownTemplate ?? await context.template.select(category, kept?.category);
  const answered = (definition: unknown): unknown => known && definition && typeof definition === 'object' && !Array.isArray(definition)
    ? { ...definition, template: { category: known.category } } : definition;
  const definitions: Record<D2Page11Device, D2Page11Definition> = {
    desktop: buildD2Page11WithExperience(answered(raw.desktop.definition), context.template.categories, kept),
    mobile: buildD2Page11WithExperience(answered(raw.mobile.definition), context.template.categories, kept),
  };
  const writes = pageWrites(context.page);
  const grants = ((record(context.artifacts.access).grants as unknown[] | undefined) ?? []).filter(raw => context.page.actors.includes(text(record(raw).actorRef)));
  const needs: Record<D2Page11Device, D2Page11Needs> = {
    desktop: buildD2Page11Needs(normalizeSubmitWrites(normalizeNeedsPaths(raw.desktop.needs, context.page, context.artifacts.entities, grants), writes)),
    mobile: buildD2Page11Needs(normalizeSubmitWrites(normalizeNeedsPaths(raw.mobile.needs, context.page, context.artifacts.entities, grants), writes)),
  };
  return { category, selectedTemplate, definitions, needs };
}

/** The gates refused the draft: one error naming every issue. */
export function assertD2PagesIssues(issues: ReadonlyArray<{ code: string; message: string }>): void {
  if (issues.length) throw new Error(issues.map(issue => `${issue.code}: ${issue.message}`).join(' | '));
}

/** Required fields of a create that the form of the draft does not edit and nothing else supplies (d2_286). Empty for most pages. */
export function d2PagesUncoveredFields(context: D2PagesContext, draft: Pick<D2PagesDraft, 'definitions' | 'needs'>): D2UncoveredCreateField[] {
  const pages = ((context.artifacts.needs as { pages?: { pageId?: string; writes?: { entity?: string; operation?: string }[] }[] } | null)?.pages ?? []);
  return findUncoveredCreateFields({ pageId: context.page.pageId, definitions: draft.definitions, needs: draft.needs,
    entities: context.artifacts.entities as Record<string, Ns5OntologyAnyEntity>, grants: (record(context.artifacts.access).grants as unknown[] | undefined) ?? [],
    ancestors: context.page.ancestors, actors: context.page.actors,
    registration: { journeys: Object.values(context.artifacts.journeys), pages } });
}

/** What the origins stage hands to the approval: the answer of each uncovered field and the catalog its tags come from. */
export interface D2PagesOrigins { answers: D2FieldOriginAnswers; groups: readonly D2FieldOriginGroup[] }

export async function approveD2PagesUnit(context: D2PagesContext, raw: D2PagesResponse, promptChars: number, repairPromptChars = 0, writer: D2PagesWriter = productionWriter, approved: D2PreviousPage11 | null = null, originsAnswered?: D2PagesOrigins): Promise<D2PagesReceipt> {
  const draft = await d2PagesDraft(context, raw, approved);
  const { category, selectedTemplate } = draft;
  let { definitions, needs } = draft;
  if (!context.page.actors.length) throw new Error('D2_PAGE11_ACTOR_MISSING');
  // d2_286: a form that omits a required field of its create gets it from the answer of the origins stage. Without the
  // stage (no `originsAnswered`) nothing here runs, so the page, the receipt and the hashes are exactly what they were.
  let fieldOrigins: D2FieldOriginRecord[] | undefined;
  if (originsAnswered) {
    const records: D2FieldOriginRecord[] = [];
    for (const field of d2PagesUncoveredFields(context, draft)) {
      const answer = originsAnswered.answers[field.path];
      if (!answer) throw new Error(`D2_FIELD_ORIGIN_MISSING: ${field.pageId}/${field.path} has no answer`);
      ({ definitions, needs } = completeFormField(definitions, needs, field, answer, originsAnswered.groups,
        { readEntities: d2PageReadEntities(context.page.reads), entities: context.artifacts.entities as Record<string, Ns5OntologyAnyEntity> }));
      if (!records.some(item => item.pageField === field.path)) records.push({ pageField: field.path, origin: answer.origin, reason: answer.reason, inputHash: await d2FieldOriginInputHash(field),
        ...(answer.origin === 'form' ? { groupId: answer.groupId, tag: answer.tag } : {}) });
    }
    if (records.length) fieldOrigins = records;
  }
  const issues = d2PageIssues(context, definitions, needs, Math.max(promptChars, repairPromptChars), category);
  assertD2PagesIssues(issues);
  const origins = menuOrigins(context.page, definitions.desktop);
  if (origins.some(origin => !origin.organismId)) throw new Error('D2_PAGE11_MENU_ORIGIN_MISSING');
  const sourcesText = Object.fromEntries((['desktop', 'mobile'] as const).map(device => [device, renderD2Page11Definition({ ...context.identity, pageId: context.page.pageId, device }, definitions[device])])) as Record<D2Page11Device, string>;
  const needsText = Object.fromEntries((['desktop', 'mobile'] as const).map(device => [device, JSON.stringify(needs[device])])) as Record<D2Page11Device, string>;
  const receipt: D2PagesReceipt = {
    schemaVersion: D2_PAGES_VERSION, needsVersion: D2_PAGE11_NEEDS_VERSION, ...context.identity, pageId: context.page.pageId,
    inputHash: context.snapshot.snapshotHash,
    unitInputHash: await pageUnitInputHash(context),
    template: { category, experience: selectedTemplate.experience, reason: `${raw.categoryReason} ${selectedTemplate.reason}`, reference: selectedTemplate.reference, hash: selectedTemplate.hash, catalogHash: await sha256Text(context.template.catalog) },
    moleculeInventoryHash: context.inventory.sourceHash, moleculeHashes: context.moleculeHashes, moleculeGroupAssessments: context.groupAssessments,
    skillHash: await sha256Text(context.skill), promptHash: await sha256Text(context.prompt), promptChars, repairPromptChars,
    sourceHashes: { desktop: await sha256Text(sourcesText.desktop), mobile: await sha256Text(sourcesText.mobile) },
    needsHashes: { desktop: await sha256Text(needsText.desktop), mobile: await sha256Text(needsText.mobile) },
    menuOrigins: origins,
    ...(fieldOrigins ? { fieldOrigins } : {}),
  };
  for (const device of ['desktop', 'mobile'] as const) {
    // The receipt hashes the definition alone (d2Page11Hash), so the history carried over does not change it.
    const info = sourceInfo(context.identity, context.page.pageId, device);
    const previous = writer.readSource ? await writer.readSource(info) : null;
    if (!previous || await d2Page11Hash(previous) !== receipt.sourceHashes[device]) await writer.dropTs?.(context.identity, context.page.pageId, device);
    const kept = d2Page11KeepingHistory(sourcesText[device], previous);
    await writer.writeSource(info, stampDefsCreatedAt(kept, previous ? [previous] : []));
    await writer.writeJson(needsInfo(context.identity, context.page.pageId, device), needs[device]);
  }
  await writer.writeJson(owned(context.identity, context.page.pageId), receipt);
  return receipt;
}

/** In place of the receipt of a page the run gave up on (l2_d2_410); `registers`: its lines are per register. */
export const D2_PAGES_REFUSAL_VERSION = '2026-12-25-agent-defs-l2-pages-refusal' as const;
export interface D2PagesRefusal { schemaVersion: typeof D2_PAGES_REFUSAL_VERSION; project: number; module: string; pageId: string; taskId: string; diagnostic: string; registers?: true }

export async function readD2PagesRefusal(identity: D2RunIdentity, pageId: string): Promise<D2PagesRefusal | null> {
  const value = await readJson<D2PagesRefusal>(owned(identity, pageId));
  return value?.schemaVersion === D2_PAGES_REFUSAL_VERSION ? value : null;
}

export async function writeD2PagesRefusal(identity: D2RunIdentity, pageId: string, taskId: string, diagnostic: string, registers = false): Promise<void> {
  await writeJson(owned(identity, pageId), { schemaVersion: D2_PAGES_REFUSAL_VERSION, project: identity.project, module: identity.module, pageId, taskId, diagnostic,
    ...(registers ? { registers: true } : {}) } satisfies D2PagesRefusal);
}

export async function readD2PagesReceipt(identity: D2RunIdentity, pageId: string): Promise<D2PagesReceipt | null> { return readJson<D2PagesReceipt>(owned(identity, pageId)); }
