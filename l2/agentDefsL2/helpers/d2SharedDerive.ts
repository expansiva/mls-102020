/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2SharedDerive.ts" enhancement="_blank"/>

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import mdm from '/_102034_/l4/ontology/mdm.defs.js';
import type { D2Page11Definition, D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2BffTypeRoot, entryRecords, firstQueryListingRecord, parseD2BffType, type D2BffDesign, type D2BffEndpoint, type D2BffLeaf, type D2Menu, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { gateD2SharedV2 } from '/_102020_/l2/agentDefsL2/helpers/d2SharedV2.js';
import type { D2SharedV2Definition, D2SharedV2Issue } from '/_102020_/l2/helpers/sharedV2/format.js';

/**
 * d2_75: the shared is written by code. It transcribes the design of A (endpoints and bindings) and derives only facts:
 * entry params (rule 8: URL, then local storage; d2_94: required from the query leaf, else false), the page's rule ids,
 * and descriptions taken from the JSDoc and the named types. No description is an identifier; no state takes a function
 * as source. Forms, functions and fields are not derived (d2_94).
 */
export interface D2SharedDeriveInput {
  pageId: string;
  page11: Record<D2Page11Device, D2Page11Definition>;
  drafts: Record<D2Page11Device, D2Page11Needs>;
  need: D2NeedPage;
  menu: D2Menu;
  design: D2BffDesign;
  access: { actors: string[]; grants: string[] };
  entities: Record<string, Ns5OntologyAnyEntity>;
  /** The other selected pages, for the navigations that open this one with an id. */
  siblings: Array<{ pageId: string; page11: D2Page11Definition; drafts: D2Page11Needs[] }>;
  /**
   * d2_397: the entry params of the shared on disk, given when a ready page outside the round navigates here.
   * That page is not among the siblings, so its `select:` params continue while their organism exists.
   */
  openedParams?: D2SharedV2Definition['entry']['params'];
  /**
   * d2_330: module id, its product languages, and the module language (`userLanguage`).
   * Absent on callers that only check other facts: then `requiredLabels` and `ruleLabels` are omitted.
   */
  labels?: { module: string; languages: readonly string[]; language: string };
  /**
   * d2_338: rule id → the one sentence in `rules.defs.ts`. Absent: `ruleLabels` is omitted.
   * Read through `ns5RuleRecord` so either artifact form arrives as this map.
   */
  rules?: Readonly<Record<string, string>>;
}

const camel = (value: string): string => (value ? value[0].toLowerCase() + value.slice(1) : value);
const pascal = (value: string): string => (value ? value[0].toUpperCase() + value.slice(1) : value);
const SOURCES: Array<'url' | 'localStorage'> = ['url', 'localStorage'];
const URL_SOURCES: Array<'url'> = ['url'];

/**
 * d2_335b: a required record param that arrives by url names the first qry that lists R.
 * R is the entity `entryRecords` already binds to that param. No list, an optional param, no url, or an external R: the field stays absent.
 */
function withRecordChoice(input: D2SharedDeriveInput, name: string, param: D2SharedV2Definition['entry']['params'][string]): D2SharedV2Definition['entry']['params'][string] {
  if (!param.required || !param.sources.includes('url')) return param;
  const entity = entryRecords(input.design, Object.keys(input.entities)).find(row => row.param === name)?.entity;
  if (!entity || (input.entities[entity] as { kind?: string } | undefined)?.kind === 'external') return param;
  const choice = firstQueryListingRecord(input.design, entity, name);
  return choice ? { ...param, choice } : param;
}

/** d2_335: a required record id on `select:` is remembered like a filter (url, then localStorage). An optional one stays in the URL. */
function selectParam(target: string, required: boolean): D2SharedV2Definition['entry']['params'][string] {
  return { type: 'string', sources: required ? SOURCES : URL_SOURCES, effect: `select:${target}`, persist: required, required };
}
const sortedUnique = (ids: string[]): string[] => [...new Set(ids)].sort();
const uniqueInOrder = (ids: string[]): string[] => [...new Set(ids)];

export function deriveD2Shared(input: D2SharedDeriveInput): D2SharedV2Definition {
  const { design } = input;
  const endpoint = (id: string): D2BffEndpoint | undefined => design.endpoints.find(item => item.id === id);
  const organisms = mergedOrganisms(input);

  const requests: D2SharedV2Definition['requests'] = {};
  for (const item of design.endpoints) {
    const command = design.bindings.commands.find(row => row.endpoint === item.id);
    // d2_326: declared refreshes stay. A command that writes E also reloads each onLoad query whose output
    // originates in E, except a paged query, one whose states this command already replaces, and one a form
    // reads when this command does not replace that output.
    const declared = command?.refreshes ?? [];
    const added = item.kind === 'cmd' ? onLoadRefreshesForWrite(design, organisms, item) : [];
    // d2_398: the shared has no way to take a row out of a state, so the state it leaves is read again.
    const refreshes = uniqueInOrder([...declared, ...added, ...(item.kind === 'cmd' ? refreshesForRemove(design, item.id) : [])]);
    requests[item.id] = {
      kind: item.kind,
      trigger: item.when === 'interaction' ? item.id : item.when,
      ...(item.writes ? { writes: item.writes } : {}),
      returns: item.output.map(leaf => leaf.name),
      ...(refreshes.length > 0 ? { refreshes } : {}),
    };
  }
  const rules = sortedUnique(design.endpoints.flatMap(item => item.rules));

  // States: one per endpoint output key an organism reads from.
  const refs = [...new Set(design.bindings.organisms.map(row => row.reads))];
  const keyCount = new Map<string, number>();
  for (const ref of refs) keyCount.set(ref.split('.')[1], (keyCount.get(ref.split('.')[1]) ?? 0) + 1);
  const states: D2SharedV2Definition['states'] = {};
  for (const ref of refs) {
    const [endpointId, key] = ref.split('.');
    const id = (keyCount.get(key) ?? 0) > 1 ? `${endpointId}${pascal(key)}` : key;
    // d2_80: the state lists every organism that reads its source.
    const readers = design.bindings.organisms.filter(row => row.reads === ref).map(row => row.organism);
    states[id] = { source: ref, description: leafDescription(endpoint(endpointId), key, design), organisms: sortedUnique(readers) };
  }

  // Selections: the selected id lives in an entry param; the state of the selection is the item that id resolves.
  // Precedence of entry params (d2_78): a filter, then a navigation, and a selection's select: wins over both.
  // A param is required when its name is a non-optional onLoad input, or when that input originates at this entity's id (d2_319).
  const requiredByLoad = onLoadRequiredNames(design);
  // d2_397: a kept param takes the place a navigation has; what this round derives wins over it.
  const filters = filterParams(input);
  const params: D2SharedV2Definition['entry']['params'] = { ...filters, ...openedParams(input, organisms, requiredByLoad, filters), ...navigationParams(input, requiredByLoad) };
  const selected = new Set<string>();
  // d2_320: the id chosen inside the form, of a list whose entity is a record fk that organism edits alone, is the draft.
  const draftFields = new Set<string>();
  for (const row of design.bindings.selections) {
    const entity = selectionEntity(row.via, design);
    if (!entity) continue;
    const param = `${camel(entity)}Id`;
    const organism = organisms.get(row.organism);
    const target = organism?.selects || row.organism;
    const fk = organism && organism.selects === '' && 'list' in row.via
      ? organism.edits.find(path => recordFkTo(path, entity, input.entities))
      : undefined;
    if (fk) {
      draftFields.add(fk.split('.').pop() ?? '');
      continue;
    }
    if (!selected.has(param)) params[param] = selectParam(target, requiredByLoad.has(param));
    selected.add(param);
    const stateId = `selected${entity}`;
    // d2_80: the selecting organism and its target, over every selection that lands in this state.
    const feeds = sortedUnique([...(states[stateId]?.organisms ?? []), row.organism, target]);
    states[stateId] = { source: `entry.params.${param}`, description: `the id of the ${entity} selected in ${row.organism}`, organisms: feeds };
  }
  // Prefill: an id an organism edits may come in the URL. Selection, navigation and filter keep their params.
  // A draft fk (d2_320) is not prefilled from the URL.
  for (const [organismId, row] of organisms) {
    for (const path of row.edits) {
      const name = path.split('.').slice(-1)[0];
      if (name.endsWith('Id') && !params[name] && !draftFields.has(name)) params[name] = { type: 'string', sources: SOURCES, effect: `prefill:${organismId}`, persist: false, required: false };
    }
  }

  for (const [name, param] of Object.entries(params)) params[name] = withRecordChoice(input, name, param);

  const requiredLabels = requiredLabelMap(input, params);
  const ruleLabels = ruleLabelMap(input, rules);
  return {
    entry: { params },
    requests,
    states,
    journeys: design.bindings.journeys.map(row => ({ step: row.step, organisms: row.organisms, ...(row.continuesIn ? { continuesIn: row.continuesIn } : {}) })),
    rules,
    access: input.access,
    ...(requiredLabels ? { requiredLabels } : {}),
    ...(ruleLabels ? { ruleLabels } : {}),
  };
}

/** D over the derived shared (d2_70): the code's own output passes its own fact checks. */
export function d2SharedDeriveIssues(input: D2SharedDeriveInput, definition: D2SharedV2Definition): D2SharedV2Issue[] {
  return gateD2SharedV2(definition, { page11: input.page11, drafts: input.drafts, need: input.need, menu: input.menu, design: input.design, entities: input.entities });
}

interface OrganismRow { kind: string; text: string; section: string; intents: Array<{ id: string; kind: string; to?: string }>; reads: string[]; edits: string[]; selects: string; submits: Array<{ intentId: string; write: string }> }

function mergedOrganisms(input: Pick<D2SharedDeriveInput, 'page11' | 'drafts'>): Map<string, OrganismRow> {
  const out = new Map<string, OrganismRow>();
  for (const device of ['desktop', 'mobile'] as const) {
    const page = input.page11[device];
    for (const [id, organism] of Object.entries(page.organisms)) {
      const draft = input.drafts[device].organisms[id] ?? { reads: [], edits: [], selects: '', submits: [] };
      const row = out.get(id) ?? { kind: organism.kind, text: organism.text, section: page.sections.find(section => section.organisms.includes(id))?.id ?? '', intents: [], reads: [], edits: [], selects: '', submits: [] };
      for (const intent of organism.intents) if (!row.intents.some(item => item.id === intent.id)) row.intents.push(intent);
      row.reads = [...new Set([...row.reads, ...draft.reads])];
      row.edits = [...new Set([...row.edits, ...draft.edits])];
      row.selects = row.selects || draft.selects;
      for (const submit of draft.submits) if (!row.submits.some(item => item.intentId === submit.intentId)) row.submits.push(submit);
      out.set(id, row);
    }
  }
  return out;
}

function outputType(item: D2BffEndpoint | undefined, design: D2BffDesign): string {
  for (const leaf of item?.output ?? []) {
    const ref = parseD2BffType(leaf.type);
    if (ref?.base === 'ref' && d2BffTypeRoot(ref.ref, design)) return ref.ref;
  }
  return '';
}

function listItemType(ref: string, design: D2BffDesign): string {
  const [endpointId, key] = ref.split('.');
  const leaf = design.endpoints.find(item => item.id === endpointId)?.output.find(row => row.name === key);
  const type = leaf ? parseD2BffType(leaf.type) : null;
  return type?.base === 'ref' ? type.ref : '';
}

/** `Entity.field` of type record whose `to` names the list entity. Anything else is not the form's own fk. */
function recordFkTo(path: string, target: string, entities: Record<string, Ns5OntologyAnyEntity>): boolean {
  const parts = path.split('.');
  if (parts.length !== 2) return false;
  const entity = entities[parts[0]] as { record?: { fields?: Record<string, { type?: string; to?: readonly string[] }> } } | undefined;
  const field = entity?.record?.fields?.[parts[1]];
  return field?.type === 'record' && (field.to ?? []).includes(target);
}

/** The entity a selection picks: the root of the detail the query returns, or of the list item; else the id the query takes. */
function selectionEntity(via: { query: string } | { list: string }, design: D2BffDesign): string {
  if ('list' in via) return d2BffTypeRoot(listItemType(via.list, design), design);
  const query = design.endpoints.find(item => item.id === via.query);
  const root = d2BffTypeRoot(outputType(query, design), design);
  if (root) return root;
  const id = (query?.input ?? []).flatMap(leaf => (leaf.origin?.kind === 'field' ? leaf.origin.paths : [])).find(path => path.split('.').length === 2 && path.endsWith('.id'));
  return id?.split('.')[0] ?? '';
}

function leafDescription(item: D2BffEndpoint | undefined, key: string, design: D2BffDesign): string {
  const leaf = item?.output.find(row => row.name === key);
  const ref = leaf ? parseD2BffType(leaf.type) : null;
  const type = ref?.base === 'ref' ? design.types.find(row => row.name === ref.ref) : undefined;
  if (type) {
    if (ref?.list && type.description) return `the list of ${type.description}`;
    return type.description || '';
  }
  // A scalar key has no type of its own; the response JSDoc describes the whole output.
  return `the ${key} that ${item?.id ?? ''} returns`;
}

/** `Entity.id` among an organism's reads. A longer path, or a field that is not the id, does not count. */
function entityIdRead(reads: string[] | undefined): string {
  const path = reads?.find(item => item.split('.').length === 2 && item.endsWith('.id'));
  return path?.split('.')[0] ?? '';
}

/** A `navigate` to this page. A return to the list (`backTo…`) does not open the list with the record id (d2_193). */
export function d2IntentOpensPage(intent: { id: string; kind: string; to?: string }, pageId: string): boolean {
  return intent.kind === 'navigate' && intent.to === pageId && !intent.id.startsWith('backTo');
}

function openedParams(input: D2SharedDeriveInput, organisms: Map<string, OrganismRow>, requiredByLoad: Set<string>, filters: D2SharedV2Definition['entry']['params']): D2SharedV2Definition['entry']['params'] {
  const params: D2SharedV2Definition['entry']['params'] = {};
  for (const [name, param] of Object.entries(input.openedParams ?? {})) {
    const target = param.effect.startsWith('select:') ? param.effect.slice('select:'.length) : '';
    if (organisms.has(target) && !filters[name]) params[name] = selectParam(target, requiredByLoad.has(name));
  }
  return params;
}

/** A sibling page that navigates here opens this page with the record's id (rule 8). The effect names the organism here that reads that entity. */
function navigationParams(input: D2SharedDeriveInput, requiredByLoad: Set<string>): D2SharedV2Definition['entry']['params'] {
  const params: D2SharedV2Definition['entry']['params'] = {};
  const readers = mergedOrganisms(input);
  const organismFor = (entity: string): string => {
    for (const [id, row] of readers) if (row.reads.some(path => path.split('.')[0] === entity)) return id;
    return '';
  };
  for (const sibling of input.siblings) {
    if (sibling.pageId === input.pageId) continue;
    const draft = (id: string) => sibling.drafts.map(row => row.organisms[id]).find(Boolean);
    for (const [id, organism] of Object.entries(sibling.page11.organisms)) {
      for (const intent of organism.intents) {
        if (!d2IntentOpensPage(intent, input.pageId)) continue;
        const source = draft(id);
        const selected = source?.selects ? draft(source.selects) : undefined;
        const target = selected ?? source;
        // The id the source reads, else the id the organism it selects reads, else the first read.
        const entity = entityIdRead(source?.reads) || entityIdRead(selected?.reads) || target?.reads[0]?.split('.')[0] || '';
        const reader = organismFor(entity);
        if (!entity || !reader) continue;
        const name = `${camel(entity)}Id`;
        params[name] = params[name] ?? selectParam(reader, requiredByLoad.has(name));
      }
    }
  }
  return params;
}

/** Entities named by an output leaf's origin, including fields of a referenced type. */
function outputEntities(design: D2BffDesign, item: D2BffEndpoint): Set<string> {
  const entities = new Set<string>();
  const seen = new Set<string>();
  const walk = (leaf: D2BffLeaf): void => {
    for (const path of leaf.origin?.paths ?? []) {
      const entity = path.split('.')[0];
      if (entity) entities.add(entity);
    }
    const ref = parseD2BffType(leaf.type);
    if (ref?.base !== 'ref' || !ref.ref || seen.has(ref.ref)) return;
    seen.add(ref.ref);
    for (const field of design.types.find(row => row.name === ref.ref)?.fields ?? []) walk(field);
  };
  for (const leaf of item.output) walk(leaf);
  return entities;
}

/** `page` or `pageSize` on the query input: reloading would drop the current page (d2_326). */
function queryIsPaged(item: D2BffEndpoint): boolean {
  return item.input.some(leaf => leaf.name === 'page' || leaf.name === 'pageSize');
}

/** Every `<query>.<output key>` is a state this command's `bindings.updates` already replaces. */
function commandReplacesQuery(design: D2BffDesign, commandId: string, query: D2BffEndpoint): boolean {
  const keys = query.output.map(leaf => `${query.id}.${leaf.name}`);
  if (keys.length === 0) return false;
  const states = new Set(design.bindings.updates.filter(row => row.endpoint === commandId).map(row => row.state));
  return keys.every(key => states.has(key));
}

/** A form organism reads this query's output. Kind comes from the page11 already on the derive input (desktop wins). */
function formReadsQuery(organisms: Map<string, OrganismRow>, design: D2BffDesign, queryId: string): boolean {
  return design.bindings.organisms.some(row => row.reads.split('.')[0] === queryId && organisms.get(row.organism)?.kind === 'form');
}

/** onLoad queries to add to a command that writes E. Declared refreshes are not decided here. */
function onLoadRefreshesForWrite(design: D2BffDesign, organisms: Map<string, OrganismRow>, command: D2BffEndpoint): string[] {
  const entity = command.writes?.split('.')[0] ?? '';
  if (!entity) return [];
  const added: string[] = [];
  for (const query of design.endpoints) {
    if (query.kind !== 'qry' || query.when !== 'onLoad' || queryIsPaged(query)) continue;
    if (!outputEntities(design, query).has(entity)) continue;
    if (commandReplacesQuery(design, command.id, query)) continue;
    if (formReadsQuery(organisms, design, query.id)) continue;
    added.push(query.id);
  }
  return added;
}

/** For each state the command takes rows from: the unpaged query that replaces it, else the query the state comes from. */
function refreshesForRemove(design: D2BffDesign, commandId: string): string[] {
  const isQuery = (id: string): boolean => design.endpoints.some(item => item.id === id && item.kind === 'qry');
  return design.bindings.updates.filter(row => row.endpoint === commandId && row.mode === 'remove').flatMap(removed => {
    const replacing = design.bindings.updates.find(row => row.state === removed.state && row.mode === 'replace'
      && design.endpoints.some(item => item.id === row.endpoint && item.kind === 'qry' && !queryIsPaged(item)));
    const query = replacing?.endpoint ?? removed.state.split('.')[0];
    return isQuery(query) ? [query] : [];
  });
}

const PLATFORM_LABEL_IDS = new Set(['name', 'docType', 'docId', 'countryCode']);

interface Titled { title?: string; titles?: Readonly<Record<string, string>> }

/** `titles[language]`, else the module language, else `title`. No title: the key stays out (d2_330 s1b). */
function phrase(source: Titled | undefined, language: string, moduleLanguage: string): string | null {
  const own = source?.titles?.[language];
  if (own) return own;
  return source?.titles?.[moduleLanguage] ?? source?.title ?? null;
}

function fieldNode(entities: Record<string, Ns5OntologyAnyEntity>, path: string): Titled | undefined {
  let fields = (entities[path.split('.')[0]] as { record?: { fields?: Record<string, Titled & { fields?: Record<string, Titled> }> } } | undefined)?.record?.fields;
  let field: (Titled & { fields?: Record<string, Titled> }) | undefined;
  for (const part of path.split('.').slice(1)) {
    field = fields?.[part];
    if (!field) return undefined;
    fields = field.fields;
  }
  return field;
}

/** Platform identification fields titled per language (rt370). Missing titles: the key stays out of the map. */
function platformNode(id: string): Titled | null {
  const field = mdm.groups.identification.fields[id as keyof typeof mdm.groups.identification.fields] as Titled | undefined;
  if (!field?.titles && !field?.title) return null;
  return field ?? null;
}

function labelForPath(entities: Record<string, Ns5OntologyAnyEntity>, path: string, language: string, moduleLanguage: string): string | null {
  const id = path.split('.').pop() ?? '';
  if (!id) return null;
  if (PLATFORM_LABEL_IDS.has(id)) {
    const platform = platformNode(id);
    if (!platform) return null;
    return phrase(platform, language, moduleLanguage);
  }
  return phrase(fieldNode(entities, path), language, moduleLanguage);
}

/** First field origin whose leaf name is this entry param. */
function paramOriginPath(design: D2BffDesign, name: string): string {
  for (const item of design.endpoints) {
    for (const leaf of item.input) {
      if (leaf.name.split('.').pop() !== name || leaf.origin?.kind !== 'field') continue;
      const path = leaf.origin.paths[0];
      if (path) return path;
    }
  }
  return '';
}

/**
 * d2_330: keys the shared publishes when it follows the mold.
 * A required command leaf is `<command>Draft.<leaf>`. A required entry param is its own name.
 * A selection is `selected<Entity>`, titled by the entity the selection resolves, not by the organism.
 * A draft path the model invented, and a state that is not one of these, is left out.
 */
type LabelSlot = { kind: 'path'; path: string } | { kind: 'id'; id: string } | { kind: 'entity'; entity: string };

function requiredLabelMap(input: D2SharedDeriveInput, params: D2SharedV2Definition['entry']['params']): D2SharedV2Definition['requiredLabels'] {
  const where = input.labels;
  if (!where?.module || where.languages.length === 0) return undefined;
  const rows = new Map<string, LabelSlot>();
  const note = (member: string, slot: LabelSlot): void => {
    const key = `ui.${where.module}.${input.pageId}.${member}`;
    if (!rows.has(key)) rows.set(key, slot);
  };
  for (const item of input.design.endpoints) {
    if (item.kind !== 'cmd') continue;
    for (const leaf of item.input) {
      if (leaf.optional === true) continue;
      const path = leaf.origin?.kind === 'field' ? leaf.origin.paths[0] ?? '' : '';
      note(`${item.id}Draft.${leaf.name}`, path ? { kind: 'path', path } : { kind: 'id', id: leaf.name.split('.').pop() ?? leaf.name });
    }
  }
  for (const [name, param] of Object.entries(params)) {
    if (!param.required) continue;
    const path = paramOriginPath(input.design, name);
    note(name, path ? { kind: 'path', path } : { kind: 'id', id: name });
  }
  const seenEntity = new Set<string>();
  for (const row of input.design.bindings.selections) {
    const entity = selectionEntity(row.via, input.design);
    if (!entity || seenEntity.has(entity)) continue;
    seenEntity.add(entity);
    note(`selected${entity}`, { kind: 'entity', entity });
  }
  if (rows.size === 0) return undefined;
  return textsByLanguage(where.languages, (language, labels) => {
    for (const key of [...rows.keys()].sort()) {
      const text = labelText(input.entities, rows.get(key)!, language, where.language);
      if (text) labels[key] = text;
    }
  });
}

/**
 * d2_338: each rule id on this page, with the L4 sentence, and only in the module language.
 * Another product language does not receive a copy. An id with no sentence is left out.
 * No rules on the page, no catalog, or no product language: the field is omitted.
 */
function ruleLabelMap(input: D2SharedDeriveInput, ruleIds: readonly string[]): D2SharedV2Definition['ruleLabels'] {
  const where = input.labels;
  const catalog = input.rules;
  if (!where?.module || where.languages.length === 0 || !catalog || ruleIds.length === 0) return undefined;
  return textsByLanguage(where.languages, (language, labels) => {
    if (language !== where.language) return;
    for (const id of ruleIds) {
      const text = catalog[id];
      if (text) labels[id] = text;
    }
  });
}

/** One map per product language. A language whose map is empty is left out; an empty result is omitted. */
function textsByLanguage(
  languages: readonly string[],
  fill: (language: string, labels: Record<string, string>) => void,
): Record<string, Record<string, string>> | undefined {
  const out: Record<string, Record<string, string>> = {};
  for (const language of [...new Set(languages)]) {
    const labels: Record<string, string> = {};
    fill(language, labels);
    if (Object.keys(labels).length > 0) out[language] = labels;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function labelText(entities: Record<string, Ns5OntologyAnyEntity>, slot: LabelSlot, language: string, moduleLanguage: string): string | null {
  if (slot.kind === 'entity') return phrase(entities[slot.entity] as Titled | undefined, language, moduleLanguage);
  if (slot.kind === 'path') return labelForPath(entities, slot.path, language, moduleLanguage);
  return null;
}

function onLoadRequiredNames(design: D2BffDesign): Set<string> {
  const names = new Set<string>();
  for (const item of design.endpoints) {
    if (item.kind !== 'qry' || item.when !== 'onLoad') continue;
    for (const leaf of item.input) {
      if (leaf.optional === true) continue;
      names.add(leaf.name.split('.').slice(-1)[0]);
      if (leaf.origin?.kind !== 'field') continue;
      for (const path of leaf.origin.paths) {
        const [entity, field] = path.split('.');
        if (!entity || field !== 'id' || path.split('.').length !== 2) continue;
        names.add(`${camel(entity)}Id`);
      }
    }
  }
  return names;
}

/** The inputs of the onLoad queries that filter what the page shows survive a reload (rule 8). page and pageSize do not. */
function filterParams(input: D2SharedDeriveInput): D2SharedV2Definition['entry']['params'] {
  const params: D2SharedV2Definition['entry']['params'] = {};
  const readerOf = (ref: string): string | undefined => input.design.bindings.organisms.find(row => row.reads === ref)?.organism;
  for (const item of input.design.endpoints.filter(row => row.kind === 'qry' && row.when === 'onLoad')) {
    // The organism that reads what the query brings: its own output, or the state it updates. No reader, no filter.
    const target = input.design.bindings.organisms.find(row => row.reads.split('.')[0] === item.id)?.organism
      ?? input.design.bindings.updates.filter(row => row.endpoint === item.id).map(row => readerOf(row.state)).find(Boolean);
    if (!target) continue;
    for (const leaf of item.input) {
      const path = leaf.origin?.kind === 'field' ? leaf.origin.paths[0] : '';
      if (path.split('.').length === 2 && path.endsWith('.id')) continue; // the selected id is the selection's param
      // An entry param is one URL name: the last segment of a nested input (d2_79).
      const name = leaf.name.split('.').slice(-1)[0];
      if (name === 'page' || name === 'pageSize' || params[name]) continue;
      const ref = parseD2BffType(leaf.type);
      params[name] = { type: ref?.base === 'number' || ref?.base === 'boolean' ? ref.base : 'string', sources: SOURCES, effect: `filter:${target}`, persist: true, required: leaf.optional !== true };
    }
  }
  return params;
}
