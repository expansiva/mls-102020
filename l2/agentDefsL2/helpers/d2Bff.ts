/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Bff.ts" enhancement="_blank"/>

import { resolvableFieldPaths } from '/_102035_/l2/solution/ontologyPaths.js';
import type { PlanPage } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import mdm from '/_102034_/l4/ontology/mdm.defs.js';
import type { D2Page11Definition, D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs, D2Page11OrganismNeeds } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { derivedPathStays, isIdentity, isMdmPlatformPath, pageActorsSeePath, type PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';
import { d2ExternalCallAsk, explainD2ExternalCall, type D2ExternalCallGap, type D2ExternalCallSources } from '/_102020_/l2/helpers/defsInput/operationSemantics.js';
import { externalConnectionId } from '/_102020_/l2/helpers/connections/catalogPath.js';
import { d2WriteBaseKey, d2WriteByKey, d2WriteKey } from '/_102020_/l2/helpers/defsInput/writeKey.js';
import { systemFilledPath } from '/_102020_/l2/agentDefsL2/helpers/d2SystemFilled.js';
export { systemFilledPath };
import { filledOutsideForm, type FilledBy } from '/_102020_/l2/helpers/defsInput/filledBy.js';
import { d2CreateRequiredInput, d2RequiredRelationTargets, d2TransitionPayload } from '/_102020_/l2/agentDefsL2/helpers/d2WriteInput.js';
import { createRegistersPerson, requiredRecordFieldsTo } from '/_102020_/l2/helpers/createRegistersPerson.js';

/**
 * d2_73: the BFF of one page, designed by the LLM (bff55 A) and checked by code (bff55 B). The code checks facts only:
 * coverage of what the organisms read, the input each submit's write asks for, origins, rules and enums that exist in
 * L4 and are visible to the page actors, and nothing outside the plan. How many endpoints, their shape, paging, filters
 * and names are the design's (P8). Origins stay in the pipeline; the contract never carries them.
 */

export interface D2NeedRead { entity: string; derived: string[]; from: string[]; family?: string; scope?: string }
export interface D2NeedWrite { entity: string; operation: string; transitionRef?: string; calls?: readonly string[]; from?: readonly string[]; actors?: string[] }
export interface D2NeedPage { pageId: string; actors: string[]; reads: D2NeedRead[]; writes: D2NeedWrite[] }
export interface D2MenuNode { id: string; kind: string; children?: D2MenuNode[] }
export interface D2Menu {
  tree: D2MenuNode[];
  authorities: Record<string, string[]>;
  meta?: { journeys?: Record<string, string[]> };
  userLanguage?: string;
}
export interface D2Grant {
  grantId: string;
  actorRef: string;
  entityRefs: string[];
  dataScope?: { mode: string; anchorEntity?: string };
  disclosure: { mode: string; allowedFields?: string[]; deniedFields?: string[] };
}

export type D2BffOriginKind = 'field' | 'aggregate' | 'context';
export interface D2BffOrigin { kind: D2BffOriginKind; paths: string[] }
export interface D2BffLeaf {
  /** For a field leaf of a type or an input, the path in the ontology relative to the root entity (`details.total`, `customer.name`), d2_79. */
  name: string;
  type: string;
  optional?: boolean;
  origin?: D2BffOrigin;
  /** The page cannot write this leaf. Set when the field comes from a platform type (`mdm.types`) marked `derived` (d2_121). */
  derived?: boolean;
  /** A list the page pages: the contract renders `{ items: T[]; page; pageSize; hasMore }` (d2_79). */
  paginated?: boolean;
}
export interface D2BffType { name: string; description: string; fields: D2BffLeaf[] }
export interface D2BffJsdoc { purpose: string; input: string; processing: string; output: string }
export interface D2BffEndpoint {
  id: string;
  kind: 'qry' | 'cmd';
  /** `onLoad`, `interaction`, or the id of the submit intent a command serves. */
  when: string;
  /** The write key (`Entity.<transitionRef>` for a transition), only on a command. */
  writes?: string;
  input: D2BffLeaf[];
  output: D2BffLeaf[];
  rules: string[];
  jsdoc: D2BffJsdoc;
}
/**
 * The links of the page, designed by A (d2_75): where each organism that reads is fed (`<endpointId>.<key>`), which
 * queries a command reloads, how a selection resolves, and which organisms and endpoints serve each journey step.
 */
export interface D2BffBindings {
  organisms: Array<{ organism: string; reads: string }>;
  commands: Array<{ endpoint: string; refreshes: string[] }>;
  selections: Array<{ organism: string; via: { query: string } | { list: string } }>;
  journeys: Array<{ step: string; organisms: string[]; endpoints: string[]; continuesIn?: string }>;
  /** Where each endpoint's output lands (d2_78): a source cited in organisms, and how it changes it. */
  updates: Array<{ endpoint: string; state: string; mode: D2BffUpdateMode }>;
}
export type D2BffUpdateMode = 'replace' | 'append' | 'upsert' | 'remove';
export const D2_BFF_UPDATE_MODES: readonly D2BffUpdateMode[] = ['replace', 'append', 'upsert', 'remove'];
export interface D2BffDesign { types: D2BffType[]; endpoints: D2BffEndpoint[]; bindings: D2BffBindings }
export interface D2BffIssue { code: string; path: string; message: string }
/** Refusals in the array; warnings (same shape) on `.warnings`. A spread keeps only the refusals. */
export type D2BffChecked = D2BffIssue[] & { warnings: D2BffIssue[] };

/** An L4 enum value is a plain string or `{ value, title }` (`Ns5OntologyValueV3`); both name the same value. */
export function d2EnumValue(item: string | { value: string }): string {
  return typeof item === 'string' ? item : item.value;
}

export interface D2BffTypeRef { base: 'string' | 'number' | 'boolean' | 'enum' | 'ref'; values: string[]; ref: string; list: boolean }

const PATH = /^[A-Z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+$/u;
const TYPE = /^(?:(string|number|boolean)|([A-Z][A-Za-z0-9]*)|('[^'\\]+'(?:\s*\|\s*'[^'\\]+')*))(\[\])?$/u;
/** The type grammar of a leaf, for the tool schema: a scalar, a named type or a union of literals, `[]` for a list. */
export const D2_BFF_TYPE_PATTERN = TYPE.source;

export function parseD2BffType(type: string): D2BffTypeRef | null {
  const match = TYPE.exec(type.trim());
  if (!match) return null;
  const list = Boolean(match[4]);
  if (match[1]) return { base: match[1] as 'string' | 'number' | 'boolean', values: [], ref: '', list };
  if (match[2]) return { base: 'ref', values: [], ref: match[2], list };
  const values = [...match[3].matchAll(/'([^'\\]+)'/gu)].map(item => item[1]);
  return { base: 'enum', values, ref: '', list };
}

export function renderD2BffType(ref: D2BffTypeRef): string {
  // A string leaf may carry the named alias `Money` (`ref`). The value stays an exact decimal text.
  const one = ref.base === 'enum' ? ref.values.map(value => `'${value}'`).join(' | ') : ref.base === 'ref' ? ref.ref : (ref.ref || ref.base);
  if (!ref.list) return one;
  return ref.base === 'enum' && ref.values.length > 1 ? `Array<${one}>` : `${one}[]`;
}

/** Words of a name the answer wrote, whatever its case or separators. */
const words = (raw: string): string[] => raw.split(/[^A-Za-z0-9]+/u).filter(Boolean);
/** lowerCamel of a leaf name or endpoint id the answer wrote (d2_76): the case is form, never a refusal. */
export function d2LowerCamel(raw: string, fallback: string): string {
  const joined = words(raw).map((part, index) => (index ? part[0].toUpperCase() : part[0].toLowerCase()) + part.slice(1)).join('');
  if (!joined) return fallback;
  return /^[0-9]/u.test(joined) ? `x${joined}` : joined;
}
/** PascalCase of a type name the answer wrote (d2_76). */
export function d2PascalCase(raw: string, fallback: string): string {
  const joined = words(raw).map(part => part[0].toUpperCase() + part.slice(1)).join('');
  if (!joined) return fallback;
  return /^[0-9]/u.test(joined) ? `T${joined}` : joined;
}

/**
 * Tool format of the answer (not a design gate). d2_76: everything the code can fix is normalized before any check
 * (case of names and ids, identical duplicates, references that follow a renamed id or key); what the strict schema
 * already guarantees is an internal assertion (`D2_BFF_ASSERT`, no repair cycle); only content the code cannot derive
 * is refused (`D2_BFF_FORMAT`).
 */
export function buildD2BffDesign(value: unknown, collected?: D2BffIssue[]): D2BffDesign {
  const assert = (path: string, what: string): never => { throw new Error(`D2_BFF_ASSERT: ${path}: ${what}`); };
  const fail = (path: string, what: string): never => { throw new Error(`D2_BFF_FORMAT: ${path}: ${what}`); };
  // Rules that still leave a design (d2_82): collected, they join the verdict; otherwise they throw as before.
  const note = (path: string, what: string): void => {
    if (!collected) fail(path, what);
    else collected.push({ code: 'D2_BFF_FORMAT', path, message: `${path}: ${what}` });
  };
  const root = record(value) ?? assert('design', 'not an object');
  if (!Array.isArray(root.types) || !Array.isArray(root.endpoints)) assert('design', 'types and endpoints are lists');

  const typeNames = new Map<string, string>();
  const rawTypes: Array<{ name: string; description: string; fields: unknown[] }> = [];
  (root.types as unknown[]).forEach((raw, index) => {
    const row = record(raw) ?? assert(`types.${index}`, 'not an object');
    const written = typeof row.name === 'string' ? row.name : '';
    const name = d2PascalCase(written, `Type${index + 1}`);
    if (!Array.isArray(row.fields)) assert(`types.${name}.fields`, 'not a list');
    if (!(row.fields as unknown[]).length) note(`types.${name}.fields`, 'a named type has at least one field');
    const type = { name, description: typeof row.description === 'string' ? row.description.trim() : '', fields: row.fields as unknown[] };
    const same = rawTypes.find(item => item.name === name);
    if (same && JSON.stringify(same) !== JSON.stringify(type)) fail(`types.${name}`, 'declared twice with different fields');
    if (written) typeNames.set(written, name);
    typeNames.set(name, name);
    if (!same) rawTypes.push(type);
  });
  const typeOf = (ref: string): string | undefined => typeNames.get(ref) ?? typeNames.get(d2PascalCase(ref, ''));

  const leaves = (rows: unknown, path: string, renamed?: Map<string, string>): D2BffLeaf[] => {
    if (!Array.isArray(rows)) assert(path, 'not a list');
    const out: D2BffLeaf[] = [];
    (rows as unknown[]).forEach((raw, index) => {
      const row = record(raw) ?? assert(`${path}.${index}`, 'not an object');
      const written = typeof row.name === 'string' ? row.name : '';
      const name = d2LowerCamel(written, `field${index + 1}`);
      const parsed = parseD2BffType(typeof row.type === 'string' ? row.type : '') ?? assert(`${path}.${name}.type`, `${JSON.stringify(row.type)} is not string, number, boolean, a named type or a union of literals, with [] for a list`);
      let ref = parsed;
      if (parsed.base === 'ref') {
        const target = typeOf(parsed.ref) ?? fail(`${path}.${name}.type`, `named type ${parsed.ref} is not declared in types`);
        ref = { ...parsed, ref: target };
      }
      // A leaf that names a type has its origins in that type: whatever origin it carries is ignored (d2_74).
      // A type the MDM catalog owns is the exception: the leaf keeps the origin the answer wrote. The normalizer
      // drops it again unless this page replaces that type with the MDM shape (d2_341).
      const keepOrigin = ref.base === 'ref' && ref.ref in mdmTypeTable();
      const origin = (ref.base === 'ref' && !keepOrigin) || row.origin === undefined || row.origin === null ? undefined : parseOrigin(row.origin, `${path}.${name}.origin`, assert, note);
      if (ref.base !== 'ref' && !origin) assert(`${path}.${name}.origin`, 'a value leaf names its origin');
      // A named type marked paginated is a paged list (d2_79). The list form is applied after an envelope unwraps.
      const leaf: D2BffLeaf = { name, type: renderD2BffType(ref), ...(row.optional === true ? { optional: true } : {}), ...(origin && (ref.base !== 'ref' || keepOrigin) ? { origin } : {}), ...(row.paginated === true && (ref.list || ref.base === 'ref') ? { paginated: true } : {}) };
      if (written && written !== name) renamed?.set(written, name);
      const same = out.find(item => item.name === name);
      if (same && JSON.stringify(same) !== JSON.stringify(leaf)) fail(`${path}.${name}`, 'declared twice with different types or origins');
      if (!same) out.push(leaf);
    });
    return out;
  };
  // Every named type the answer cites and does not declare is refused at once (d2_238): a repair that names only the first
  // leaves the others to the next answer, and the single repair round runs out. One of them keeps the message as it was.
  const undeclared: string[] = [];
  const scan = (rows: unknown, path: string): void => {
    if (!Array.isArray(rows)) return;
    rows.forEach((raw, index) => {
      const row = record(raw);
      if (!row) return;
      const parsed = parseD2BffType(typeof row.type === 'string' ? row.type : '');
      if (parsed?.base !== 'ref' || typeOf(parsed.ref)) return;
      const name = d2LowerCamel(typeof row.name === 'string' ? row.name : '', `field${index + 1}`);
      undeclared.push(`${path}.${name}.type: named type ${parsed.ref} is not declared in types`);
    });
  };
  for (const type of rawTypes) scan(type.fields, `types.${type.name}.fields`);
  (root.endpoints as unknown[]).forEach((raw, index) => {
    const row = record(raw);
    if (!row) return;
    const id = d2LowerCamel(typeof row.id === 'string' ? row.id : '', `endpoint${index + 1}`);
    scan(row.input, `endpoints.${id}.input`);
    scan(row.output, `endpoints.${id}.output`);
  });
  if (undeclared.length) throw new Error(`D2_BFF_FORMAT: ${undeclared.join('; ')}`);
  const types: D2BffType[] = rawTypes.map(type => ({ name: type.name, description: type.description, fields: leaves(type.fields, `types.${type.name}.fields`) }));

  const endpointIds = new Map<string, string>();
  const outputKeys = new Map<string, Map<string, string>>();
  const endpoints: D2BffEndpoint[] = [];
  (root.endpoints as unknown[]).forEach((raw, index) => {
    const row = record(raw) ?? assert(`endpoints.${index}`, 'not an object');
    const written = typeof row.id === 'string' ? row.id : '';
    const id = d2LowerCamel(written, `endpoint${index + 1}`);
    if (row.kind !== 'qry' && row.kind !== 'cmd') assert(`endpoints.${id}.kind`, 'qry or cmd');
    const when = typeof row.when === 'string' ? row.when.trim() : '';
    if (!when) assert(`endpoints.${id}.when`, 'onLoad, interaction or a submit intent id');
    // A query writes nothing: a write the host filled in is dropped, never refused (d2_74). A command keeps it for B.2/B.4.
    const writes = row.kind === 'cmd' && typeof row.writes === 'string' ? row.writes.trim() : '';
    if (row.kind === 'cmd' && !writes) note(`endpoints.${id}.writes`, 'a command names its write');
    const doc = record(row.jsdoc) ?? assert(`endpoints.${id}.jsdoc`, 'not an object');
    const jsdoc = {} as D2BffJsdoc;
    for (const key of ['purpose', 'input', 'processing', 'output'] as const) {
      const text = typeof doc[key] === 'string' ? (doc[key] as string).trim() : '';
      if (!text) note(`endpoints.${id}.jsdoc.${key}`, 'empty');
      jsdoc[key] = text;
    }
    if (!Array.isArray(row.rules) || !row.rules.every(item => typeof item === 'string')) assert(`endpoints.${id}.rules`, 'a list of rule ids');
    const renamed = new Map<string, string>();
    const endpoint: D2BffEndpoint = {
      id, kind: row.kind as 'qry' | 'cmd', when, ...(writes ? { writes } : {}),
      input: leaves(row.input, `endpoints.${id}.input`), output: leaves(row.output, `endpoints.${id}.output`, renamed),
      rules: [...new Set(row.rules as string[])], jsdoc,
    };
    const same = endpoints.find(item => item.id === id);
    if (same && JSON.stringify(same) !== JSON.stringify(endpoint)) fail(`endpoints.${id}`, 'declared twice with different content');
    if (written) endpointIds.set(written, id);
    endpointIds.set(id, id);
    outputKeys.set(id, new Map([...(outputKeys.get(id) ?? []), ...renamed]));
    if (!same) endpoints.push(endpoint);
  });

  // References follow a renamed endpoint id or output key; an unknown one stays as written for B to name.
  const endpointRef = (value: string): string => endpointIds.get(value) ?? endpointIds.get(d2LowerCamel(value, value)) ?? value;
  const keyRef = (value: string): string => {
    const dot = value.indexOf('.');
    if (dot <= 0) return value;
    const id = endpointRef(value.slice(0, dot));
    const key = value.slice(dot + 1);
    return `${id}.${outputKeys.get(id)?.get(key) ?? (endpoints.find(item => item.id === id)?.output.some(leaf => leaf.name === key) ? key : d2LowerCamel(key, key))}`;
  };
  const bindings = parseBindings(root.bindings, assert);
  return {
    types, endpoints,
    bindings: {
      organisms: bindings.organisms.map(row => ({ ...row, reads: keyRef(row.reads) })),
      commands: bindings.commands.map(row => ({ endpoint: endpointRef(row.endpoint), refreshes: row.refreshes.map(endpointRef) })),
      selections: bindings.selections.map(row => ({ ...row, via: 'query' in row.via ? { query: endpointRef(row.via.query) } : { list: keyRef(row.via.list) } })),
      journeys: bindings.journeys.map(row => ({ ...row, endpoints: row.endpoints.map(endpointRef) })),
      updates: bindings.updates.map(row => ({ ...row, endpoint: endpointRef(row.endpoint), state: keyRef(row.state) })),
    },
  };
}

function parseBindings(value: unknown, fail: (path: string, what: string) => never): D2BffBindings {
  const root = record(value) ?? fail('bindings', 'not an object');
  const list = (key: string): Record<string, unknown>[] => {
    if (!Array.isArray(root[key])) fail(`bindings.${key}`, 'not a list');
    return (root[key] as unknown[]).map((raw, index) => record(raw) ?? fail(`bindings.${key}.${index}`, 'not an object'));
  };
  const text = (row: Record<string, unknown>, key: string, at: string): string => {
    if (typeof row[key] !== 'string') fail(`${at}.${key}`, 'not a string');
    return (row[key] as string).trim();
  };
  const texts = (row: Record<string, unknown>, key: string, at: string): string[] => {
    if (!Array.isArray(row[key]) || !(row[key] as unknown[]).every(item => typeof item === 'string')) fail(`${at}.${key}`, 'a list of strings');
    return [...new Set((row[key] as string[]).map(item => item.trim()).filter(Boolean))];
  };
  return {
    organisms: list('organisms').map((row, index) => ({ organism: text(row, 'organism', `bindings.organisms.${index}`), reads: text(row, 'reads', `bindings.organisms.${index}`) })),
    commands: list('commands').map((row, index) => ({ endpoint: text(row, 'endpoint', `bindings.commands.${index}`), refreshes: texts(row, 'refreshes', `bindings.commands.${index}`) })),
    selections: list('selections').map((row, index) => {
      const at = `bindings.selections.${index}`;
      const via = record(row.via) ?? fail(`${at}.via`, 'not an object');
      const ref = text(via, 'ref', `${at}.via`);
      if (via.kind !== 'query' && via.kind !== 'list') fail(`${at}.via.kind`, 'query or list');
      return { organism: text(row, 'organism', at), via: via.kind === 'query' ? { query: ref } : { list: ref } };
    }),
    journeys: list('journeys').map((row, index) => {
      const at = `bindings.journeys.${index}`;
      const continuesIn = typeof row.continuesIn === 'string' ? row.continuesIn.trim() : '';
      return { step: text(row, 'step', at), organisms: texts(row, 'organisms', at), endpoints: texts(row, 'endpoints', at), ...(continuesIn ? { continuesIn } : {}) };
    }),
    updates: list('updates').map((row, index) => {
      const at = `bindings.updates.${index}`;
      if (!D2_BFF_UPDATE_MODES.includes(row.mode as D2BffUpdateMode)) fail(`${at}.mode`, D2_BFF_UPDATE_MODES.join(', '));
      return { endpoint: text(row, 'endpoint', at), state: text(row, 'state', at), mode: row.mode as D2BffUpdateMode };
    }),
  };
}

/**
 * A leaf that carries one field takes the field's key as its name and the type the contract gives that field (d2_75):
 * the answer's choice is overwritten, never refused. Two leaves of one list that derive the same name keep the root
 * entity's leaf as is and prefix the others with their entity. Bindings follow the renamed output keys.
 * Two leaves of one field in a query input keep the names the answer wrote. Two leaves of one field in a type keep the
 * name and the type the answer wrote (`textId: string`) and stay distinct (d2_120). A command input folds them.
 * A command that writes an external entity keeps every input name the answer wrote: that name is the connection
 * call's input. The type still comes from the ontology. An entity or mdm command still takes the field key.
 */
/** Journeys and needs pages of the module, so a create can see whether something else registers the role (d2_317). */
export interface D2ModuleRegistration {
  journeys: readonly unknown[];
  pages: readonly { pageId: string; writes?: readonly { entity?: string; operation?: string }[] }[];
  /** The page of this design. A write of the role on this page is not another page. */
  pageId?: string;
}

/** Optional facts so a command can gain `expectVersion`. Absent, the design is unchanged (d2_207). */
export interface D2BffNormalizeFacts {
  writes?: readonly D2NeedWrite[];
  external?: D2ExternalCallSources;
  /** Absent, a create that registers a person keeps the fk the answer wrote (d2_317). */
  registration?: D2ModuleRegistration;
  /**
   * Organisms that edit and submit, page actors and their grants. Absent, no choice list is added (d2_328).
   * A role whose display field the page actors cannot read is recorded on the design and gains no query.
   */
  forms?: readonly { organism: string; edits: readonly string[]; writes: readonly string[] }[];
  actors?: readonly string[];
  grants?: readonly D2Grant[];
  /** d2_398: the page of the plan. With it, a command receives contacts only when its act cites `link.contact`. */
  plan?: Pick<PlanPage, 'does'>;
}

/** A choice list that was not added because the page actors cannot read the role's display field (d2_328). */
export interface D2FormChoiceSkip { entity: string; field: string }
const formChoiceSkips = new WeakMap<D2BffDesign, D2FormChoiceSkip[]>();
export function d2FormChoiceSkips(design: D2BffDesign): D2FormChoiceSkip[] {
  return formChoiceSkips.get(design) ?? [];
}

const expectVersionLeaf = (type: string): D2BffLeaf => ({ name: 'expectVersion', type, origin: { kind: 'context', paths: [] } });
const recordVersionLeaf = (type: string): D2BffLeaf => ({ name: 'version', type, origin: { kind: 'context', paths: [] } });
const RECORD_VERSION_NOTE = ' version: the version of the record read, sent back as expectVersion.';

const VERSION_WORD = /\bversion\b/;
const VERSION_DENIAL = /\bno\b|\bnot\b|\bnone\b|\bnever\b|\bwithout\b/;

/**
 * When the code adds the `expectVersion` leaf, drop clauses that deny a version and name the call (d2_207 s1b).
 * A text that already says `expectVersion` stays as the model wrote it.
 */
export function cleanVersionDenials(text: string, operationId: string): string {
  if (text.includes('expectVersion')) return text;
  const denies = (clause: string): boolean => VERSION_WORD.test(clause) && VERSION_DENIAL.test(clause);
  const ended = text.endsWith('.');
  const kept = text.split('. ').flatMap(sentence => {
    const clauses = sentence.split('; ');
    const next = clauses.filter(clause => clause !== '' && !denies(clause));
    if (!next.length) return [];
    if (next[0] !== clauses[0]) next[0] = `${next[0][0].toUpperCase()}${next[0].slice(1)}`;
    return [next.join('; ')];
  });
  let body = kept.join('. ');
  if (ended && body && !body.endsWith('.')) body = `${body}.`;
  const line = `expectVersion: the version of the record, asked by ${operationId}.`;
  return body ? `${body} ${line}` : line;
}

const directTypeRef = (leaf: D2BffLeaf): string => {
  const parsed = parseD2BffType(leaf.type);
  return parsed?.base === 'ref' && !parsed.list ? parsed.ref : '';
};

/**
 * Puts `version` on a view the page already reads when an external command sends `expectVersion`
 * and the call returns a required version (d2_209). Idempotent: a second pass returns the same design.
 * The leaf may already be on the input (saved design, or written by the model).
 */
export function addD2RecordVersion(design: D2BffDesign, entitiesOf: Record<string, Ns5OntologyAnyEntity>, facts: D2BffNormalizeFacts): D2BffDesign {
  if (!facts.writes || !facts.external) return design;
  const readViews = new Set(design.endpoints.filter(item => item.kind === 'qry').flatMap(item => item.output.map(directTypeRef)).filter(Boolean));
  const versionOfView = new Map<string, string>();
  const commandType = new Map<string, string>();
  for (const endpoint of design.endpoints) {
    if (endpoint.kind !== 'cmd' || !endpoint.writes) continue;
    const written = entityOf(endpoint.writes);
    if ((entitiesOf[written] as { kind?: string } | undefined)?.kind !== 'external') continue;
    if (!endpoint.input.some(row => row.name === 'expectVersion')) continue;
    const pageWrite = d2WriteByKey(facts.writes, endpoint.writes);
    if (!pageWrite) continue;
    const ask = externalAsk(pageWrite, entitiesOf, facts.external);
    if (!ask?.returnsVersion || ask.versionType === '') continue;
    commandType.set(endpoint.id, ask.versionType);
    for (const name of endpoint.output.map(directTypeRef)) if (readViews.has(name)) versionOfView.set(name, ask.versionType);
  }
  if (!commandType.size && !versionOfView.size) return design;
  let changed = false;
  const endpoints = design.endpoints.map(endpoint => {
    const wanted = commandType.get(endpoint.id);
    if (!wanted) return endpoint;
    const index = endpoint.input.findIndex(row => row.name === 'expectVersion');
    if (index < 0 || endpoint.input[index].type === wanted) return endpoint;
    changed = true;
    const input = endpoint.input.slice();
    input[index] = { ...endpoint.input[index], type: wanted };
    return { ...endpoint, input };
  });
  const types = design.types.map(type => {
    const wanted = versionOfView.get(type.name);
    if (!wanted) return type;
    const index = type.fields.findIndex(field => field.name === 'version');
    if (index < 0) {
      changed = true;
      return { ...type, description: `${type.description}${RECORD_VERSION_NOTE}`, fields: [...type.fields, recordVersionLeaf(wanted)] };
    }
    if (type.fields[index].type === wanted) return type;
    changed = true;
    const fields = type.fields.slice();
    fields[index] = { ...type.fields[index], type: wanted };
    return { ...type, fields };
  });
  if (!changed) return design;
  return { ...design, endpoints: endpoints.some((endpoint, index) => endpoint !== design.endpoints[index]) ? endpoints : design.endpoints, types: types.some((type, index) => type !== design.types[index]) ? types : design.types };
}

export function normalizeD2BffDesign(raw: D2BffDesign, entitiesOf: Record<string, Ns5OntologyAnyEntity>, reservedTypeName = '', facts?: D2BffNormalizeFacts): D2BffDesign {
  // The contract interface of the page owns its name: a type that took it is renamed, with its references (d2_76).
  let design = raw;
  if (reservedTypeName && raw.types.some(type => type.name === reservedTypeName)) {
    let to = `${reservedTypeName}Shape`;
    while (raw.types.some(type => type.name === to)) to = `${to}X`;
    const retype = (leaf: D2BffLeaf): D2BffLeaf => { const ref = parseD2BffType(leaf.type); return ref?.base === 'ref' && ref.ref === reservedTypeName ? { ...leaf, type: renderD2BffType({ ...ref, ref: to }) } : leaf; };
    design = {
      ...raw,
      types: raw.types.map(type => ({ ...type, name: type.name === reservedTypeName ? to : type.name, fields: type.fields.map(retype) })),
      endpoints: raw.endpoints.map(endpoint => ({ ...endpoint, input: endpoint.input.map(retype), output: endpoint.output.map(retype) })),
    };
  }
  design = paginateD2BffDesign(design);
  const platformTypes = new Set<string>();
  // A field leaf of a type or an input keeps its path in the ontology (d2_79): relative to the root entity, or under the
  // other entity's name when it is a join. An output key stays one name (bindings and states point at it).
  const fix = (rows: D2BffLeaf[], at: string, fallbackRoot = '', nested = true, keepSameOrigin = false, mountChains: string[][] = [], nameUnderField = false, keepAnswerNames = false, writtenRoot = false, fromOutput = false): { rows: D2BffLeaf[]; renamed: Map<string, string> } => {
    const field = (leaf: D2BffLeaf): string => (leaf.origin?.kind === 'field' ? leaf.origin.paths[0] : '');
    // A query input uses two leaves of one field as two roles (from/to). They keep the names the answer wrote.
    // A type with several leaves of one field keeps each answer name and type (d2_120). A command input folds them.
    // An external command keeps every answer name: the gate matches the connection call's input, not the field key.
    const originCounts = new Map<string, number>();
    if (keepSameOrigin || nameUnderField) for (const path of rows.map(field).filter(Boolean)) originCounts.set(path, (originCounts.get(path) ?? 0) + 1);
    const keepsName = (leaf: D2BffLeaf): boolean => keepAnswerNames || (keepSameOrigin && (originCounts.get(field(leaf)) ?? 0) > 1);
    const underField = (leaf: D2BffLeaf): boolean => nameUnderField && (originCounts.get(field(leaf)) ?? 0) > 1;
    // The root: the entity of the `Entity.id` leaf, the written entity of a command input, else the entity most fields
    // come from (a line without its id still belongs to its own entity; the others are joins).
    const counted = new Map<string, number>();
    for (const path of rows.map(field).filter(Boolean)) counted.set(entityOf(path), (counted.get(entityOf(path)) ?? 0) + 1);
    const majority = [...counted].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    // The input of a command that writes an entity has that entity as root: an `Entity.id` leaf of another entity is a join (d2_252).
    const root = writtenRoot && fallbackRoot ? fallbackRoot : rows.map(field).find(path => path.split('.').length === 2 && path.endsWith('.id'))?.split('.')[0] ?? (fallbackRoot || majority);
    const lowerFirst = (value: string): string => `${value[0].toLowerCase()}${value.slice(1)}`;
    const pathName = (path: string): string => { const entity = entityOf(path); const rel = path.slice(entity.length + 1); return entity === root ? rel : `${lowerFirst(entity)}.${rel}`; };
    const fullName = (leaf: D2BffLeaf): string => { const path = field(leaf); return path ? (nested ? pathName(path) : path.split('.').slice(-1)[0]) : leaf.name; };
    // A type mounted on a parent field keeps the path relative to that field (d2_104, d2_106, d2_110). For each chain of
    // field names that mounts the type, the prefix is the longest tail of the chain that every root-entity field leaf
    // starts with; the chains must agree, else nothing is cut. Join leaves (another entity) do not vote and are not cut.
    const named = rows.filter(leaf => field(leaf) && entityOf(field(leaf)) === root).map(fullName);
    const tailOf = (chain: string[]): string => {
      for (let start = 0; start < chain.length; start++) {
        const prefix = `${chain.slice(start).join('.')}.`;
        if (named.every(name => name.startsWith(prefix) && name.length > prefix.length)) return prefix;
      }
      return '';
    };
    const tails = new Set(mountChains.map(tailOf));
    const mountPrefix = named.length && tails.size === 1 ? [...tails][0] : '';
    const derivedName = (leaf: D2BffLeaf): string => {
      const name = fullName(leaf);
      const path = field(leaf);
      return path && entityOf(path) === root && mountPrefix && name.startsWith(mountPrefix) ? name.slice(mountPrefix.length) : name;
    };
    const counts = new Map<string, number>();
    for (const leaf of rows) counts.set(derivedName(leaf), (counts.get(derivedName(leaf)) ?? 0) + 1);
    const renamed = new Map<string, string>();
    // An aggregate of a money field is the named decimal text `Money`, as the field itself (d2_240, d2_327).
    const exactMoney = (leaf: D2BffLeaf): D2BffLeaf => {
      const first = leaf.origin?.kind === 'aggregate' ? leaf.origin.paths[0] : undefined;
      if (!first || fieldAt(entitiesOf[entityOf(first)], first)?.type !== 'money') return leaf;
      const ref = parseD2BffType(leaf.type);
      if (!ref || (ref.base !== 'number' && ref.base !== 'string')) return leaf;
      return { ...leaf, type: renderD2BffType({ base: 'string', values: [], ref: 'Money', list: ref.list }) };
    };
    const out = rows.map(leaf => {
      const path = field(leaf);
      if (!path) return exactMoney(leaf);
      const entity = entityOf(path);
      let name = keepsName(leaf) || underField(leaf) ? leaf.name : derivedName(leaf);
      if (!nested && (counts.get(name) ?? 0) > 1 && entity !== root) name = `${lowerFirst(entity)}${name[0].toUpperCase()}${name.slice(1)}`;
      const type = underField(leaf) ? null : d2OntologyLeafType(entitiesOf[entity], path);
      const ref = parseD2BffType(leaf.type);
      // A platform `object of X` takes the MDM type, including its list, whatever type the answer wrote (d2_121).
      if (type?.base === 'ref') platformTypes.add(type.ref);
      const next = { ...leaf, name, type: type && ref ? renderD2BffType(type.base === 'ref' ? type : { ...type, list: ref.list }) : leaf.type };
      // d2_312: an output field leaf is optional exactly when some origin path is not required in L4. The answer's
      // `optional` stays for input leaves and for aggregate or context origins. A path that is not in L4 is left as written.
      if (fromOutput && leaf.origin?.kind === 'field') {
        const optional = l4OutputFieldOptional(entitiesOf, leaf.origin.paths);
        if (optional === true) next.optional = true;
        else if (optional === false) delete next.optional;
      }
      if (next.name !== leaf.name) renamed.set(leaf.name, next.name);
      return next;
    });
    // The same field twice is one leaf (d2_76); two different leaves under one name cannot be told apart.
    // A query input is the exception: the two roles of one field stay two leaves.
    const unique: D2BffLeaf[] = [];
    for (const leaf of out) {
      if (keepsName(leaf) || underField(leaf)) { unique.push(leaf); continue; }
      const same = unique.find(item => item.name === leaf.name);
      if (!same) { unique.push(leaf); continue; }
      if (JSON.stringify(same.origin) !== JSON.stringify(leaf.origin)) throw new Error(`D2_BFF_FORMAT: ${at}.${leaf.name}: two leaves with different origins carry the same name after the ontology names were applied.`);
    }
    return { rows: unique, renamed };
  };
  const replaceNames = (text: string, renamed: Map<string, string>): string => {
    if (!renamed.size) return text;
    const keys = [...renamed.keys()].sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`\\b(?:${keys.map(key => key.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('|')})\\b`, 'gu');
    return text.replace(pattern, match => renamed.get(match) ?? match);
  };
  // The chains of field names that mount each type, from the outermost type or endpoint leaf down (d2_106, d2_110).
  // A cycle stops the chain. An endpoint leaf is a root of the chain (parent is not a type).
  const mounts: Array<{ parent: string; field: string; child: string }> = [];
  for (const type of design.types) {
    for (const row of type.fields) {
      const ref = parseD2BffType(row.type);
      if (ref?.base === 'ref') mounts.push({ parent: type.name, field: row.name, child: ref.ref });
    }
  }
  for (const endpoint of design.endpoints) {
    for (const row of [...endpoint.input, ...endpoint.output]) {
      const ref = parseD2BffType(row.type);
      if (ref?.base === 'ref') mounts.push({ parent: `#${endpoint.id}`, field: row.name, child: ref.ref });
    }
  }
  const chainsOf = (name: string, seen: string[] = []): string[][] => {
    const incoming = mounts.filter(mount => mount.child === name && mount.parent !== name && !seen.includes(mount.parent));
    if (!incoming.length) return [[]];
    return incoming.flatMap(mount => chainsOf(mount.parent, [...seen, name]).map(chain => [...chain, mount.field]));
  };
  const citedFromOutput = new Set<string>();
  const pending: string[] = [];
  const cite = (typeText: string): void => {
    const parsed = parseD2BffType(typeText);
    if (parsed?.base !== 'ref' || citedFromOutput.has(parsed.ref)) return;
    citedFromOutput.add(parsed.ref);
    pending.push(parsed.ref);
  };
  for (const endpoint of design.endpoints) for (const row of endpoint.output) cite(row.type);
  while (pending.length) {
    const name = pending.pop()!;
    const type = design.types.find(item => item.name === name);
    if (!type) continue;
    for (const row of type.fields) cite(row.type);
  }
  const types = design.types.map(type => ({ ...type, fields: fix(type.fields, `types.${type.name}.fields`, '', true, false, chainsOf(type.name), true, false, false, citedFromOutput.has(type.name)).rows }));
  const outputs = new Map<string, Map<string, string>>();
  const contactInput = { on: false };
  const endpoints = design.endpoints.map(endpoint => {
    const output = fix(endpoint.output, `endpoints.${endpoint.id}.output`, '', false, false, [], false, false, false, true);
    outputs.set(endpoint.id, output.renamed);
    const written = endpoint.writes ? entityOf(endpoint.writes) : '';
    const keepCallNames = endpoint.kind === 'cmd' && (entitiesOf[written] as { kind?: string } | undefined)?.kind === 'external';
    const cited = facts?.plan && endpoint.kind === 'cmd' && endpoint.writes && createOrUpdate(endpoint.writes) ? contactCitedBy(facts.plan, endpoint.writes) : undefined;
    const input = fix(cited ? withoutUncitedContactOrigin(endpoint.input, entitiesOf, cited) : endpoint.input, `endpoints.${endpoint.id}.input`, written, true, endpoint.kind === 'qry', [], false, keepCallNames, endpoint.kind === 'cmd' && !keepCallNames);
    const notes: string[] = [];
    const writtenInput = endpoint.kind === 'cmd' ? commandWriteInput(input.rows, endpoint.writes ?? '', entitiesOf, contactInput, facts?.registration, notes, cited) : input.rows;
    const pageWrite = facts?.writes && endpoint.writes ? d2WriteByKey(facts.writes, endpoint.writes) : undefined;
    const versionAsk = pageWrite && keepCallNames && facts?.external && !input.rows.some(row => row.name === 'expectVersion')
      ? externalAsk(pageWrite, entitiesOf, facts.external) : undefined;
    const versionLeaf = versionAsk?.expectsVersion === true;
    const inputDoc = appendInputNotes(replaceNames(withoutGeneratedInputNotes(endpoint.jsdoc.input), input.renamed), notes);
    return {
      ...endpoint,
      input: versionLeaf ? [...writtenInput, expectVersionLeaf(versionAsk?.versionType || 'number')] : writtenInput,
      output: output.rows,
      jsdoc: {
        ...endpoint.jsdoc,
        input: versionLeaf && versionAsk ? cleanVersionDenials(inputDoc, versionAsk.operationId) : inputDoc,
        output: replaceNames(endpoint.jsdoc.output, output.renamed),
      },
    };
  });
  const ref = (value: string): string => {
    const dot = value.indexOf('.');
    if (dot <= 0) return value;
    const key = value.slice(dot + 1);
    return `${value.slice(0, dot)}.${outputs.get(value.slice(0, dot))?.get(key) ?? key}`;
  };
  const bindings = design.bindings;
  const platform = addMdmTypes(types, platformTypes);
  const typesKept = platform.types.map(type => ({ ...type, fields: withoutUnreplacedRefOrigin(type.fields, platform.replaced) }));
  const endpointsKept = endpoints.map(endpoint => ({
    ...endpoint,
    input: withoutUnreplacedRefOrigin(endpoint.input, platform.replaced),
    output: withoutUnreplacedRefOrigin(endpoint.output, platform.replaced),
  }));
  return addD2ListDisplayFields(addD2FormChoiceLists(addD2RecordVersion({
    types: contactInput.on ? withContactChannelInput(typesKept) : typesKept, endpoints: endpointsKept,
    bindings: {
      ...bindings,
      organisms: bindings.organisms.map(row => ({ ...row, reads: ref(row.reads) })),
      selections: bindings.selections.map(row => ('list' in row.via ? { ...row, via: { list: ref(row.via.list) } } : row)),
      updates: bindings.updates.map(row => ({ ...row, state: ref(row.state) })),
    },
  }, entitiesOf, facts ?? {}), entitiesOf, facts ?? {}), entitiesOf, facts ?? {});
}

/** Record fields of `entityId` whose type is `record`, with the role each one points at. */
export function recordFkTargets(entity: Ns5OntologyAnyEntity | undefined, entityId: string, keep: (field: SliceField) => boolean = () => true): Array<{ path: string; to: string }> {
  const out: Array<{ path: string; to: string }> = [];
  const walk = (fields: Record<string, SliceField & { to?: string | string[] }> | undefined, prefix: string): void => {
    for (const [id, field] of Object.entries(fields ?? {})) {
      if (id === 'id' || id === 'version') continue;
      const path = `${prefix}.${id}`;
      if (field.fields) walk(field.fields, path);
      if (field.type !== 'record' || !keep(field)) continue;
      const targets = Array.isArray(field.to) ? field.to : field.to ? [field.to] : [];
      for (const to of targets) if (to) out.push({ path, to });
    }
  };
  walk((entity as { record?: { fields?: Record<string, SliceField & { to?: string | string[] }> } } | undefined)?.record?.fields, entityId);
  return out;
}

/** A query already returns a field of `entityId` (d2_328): the page can choose, so no list is added. */
function queryReadsEntity(design: D2BffDesign, entityId: string): boolean {
  return design.endpoints.some(endpoint => endpoint.kind === 'qry' && d2BffValueLeaves(endpoint.output, design).some(item =>
    item.leaf.origin?.kind === 'field' && item.leaf.origin.paths.some(path => entityOf(path) === entityId)));
}

/** Value leaves under `rows`, with whether the leaf sits inside a list (`parseD2BffType`, d2_335). */
function leavesInList(rows: readonly D2BffLeaf[], design: Pick<D2BffDesign, 'types'>, inList = false, seen: ReadonlySet<string> = new Set()): Array<{ leaf: D2BffLeaf; inList: boolean }> {
  const out: Array<{ leaf: D2BffLeaf; inList: boolean }> = [];
  for (const leaf of rows) {
    const ref = parseD2BffType(leaf.type);
    const here = inList || Boolean(ref?.list);
    if (ref?.base === 'ref') {
      if (seen.has(ref.ref)) continue;
      if (leaf.origin) out.push({ leaf, inList: here });
      const type = design.types.find(item => item.name === ref.ref);
      if (type) out.push(...leavesInList(type.fields, design, here, new Set([...seen, ref.ref])));
    } else out.push({ leaf, inList: here });
  }
  return out;
}

const leafName = (name: string): string => name.split('.').at(-1) ?? name;
const camelId = (entityId: string): string => `${entityId[0].toLowerCase()}${entityId.slice(1)}Id`;
const isRecordIdName = (name: string): boolean => name === 'id' || /Id$/u.test(name);
const idPathOf = (paths: readonly string[]): string | undefined => paths.find(path => path.split('.').length === 2 && path.endsWith('.id'));

/** The record an onLoad query requires: origin `R.id`, else `<camel(E)>Id`, else the first `X.id` of that query's output (d2_335). */
export function entryRecords(design: D2BffDesign, entityIds: readonly string[]): Array<{ param: string; entity: string; queryId: string }> {
  const out: Array<{ param: string; entity: string; queryId: string }> = [];
  for (const query of design.endpoints) {
    if (query.kind !== 'qry' || query.when !== 'onLoad') continue;
    for (const leaf of query.input) {
      if (leaf.optional === true) continue;
      const name = leafName(leaf.name);
      if (name === 'page' || name === 'pageSize' || !isRecordIdName(name) || out.some(row => row.param === name)) continue;
      const fromOrigin = leaf.origin?.kind === 'field' ? idPathOf(leaf.origin.paths) : undefined;
      if (fromOrigin) {
        const entity = entityOf(fromOrigin);
        out.push({ param: camelId(entity), entity, queryId: query.id });
        continue;
      }
      const byName = entityIds.filter(id => camelId(id) === name);
      if (byName.length === 1) {
        out.push({ param: name, entity: byName[0], queryId: query.id });
        continue;
      }
      const firstId = idPathOf(leavesInList(query.output, design).flatMap(row => row.leaf.origin?.kind === 'field' ? row.leaf.origin.paths : []));
      if (firstId) out.push({ param: name, entity: entityOf(firstId), queryId: query.id });
    }
  }
  return out;
}

/** First qry, in design order, that lists rows of R: a leaf inside a list has origin exactly `R.id` and the input does not require that id (d2_335). */
export function firstQueryListingRecord(design: D2BffDesign, entityId: string, param: string): string | undefined {
  const idPath = `${entityId}.id`;
  return design.endpoints.find(endpoint => {
    if (endpoint.kind !== 'qry') return false;
    const requiresId = endpoint.input.some(leaf => leaf.optional !== true && (leafName(leaf.name) === param || (leaf.origin?.kind === 'field' && leaf.origin.paths.includes(idPath))));
    if (requiresId) return false;
    return leavesInList(endpoint.output, design).some(row => row.inList && row.leaf.origin?.kind === 'field' && row.leaf.origin.paths.includes(idPath));
  })?.id;
}

/** A query lists rows of R when a leaf inside a list has origin exactly `R.id` and the input does not require that id (d2_335). */
function queryListsRecord(design: D2BffDesign, entityId: string, param: string): boolean {
  return firstQueryListingRecord(design, entityId, param) !== undefined;
}

function openingReader(design: D2BffDesign, queryId: string): string | undefined {
  const direct = design.bindings.organisms.find(row => row.reads.split('.')[0] === queryId)?.organism;
  if (direct) return direct;
  return design.bindings.updates
    .filter(row => row.endpoint === queryId)
    .map(row => design.bindings.organisms.find(item => item.reads === row.state)?.organism)
    .find((item): item is string => Boolean(item));
}

const DISPLAY_NOTE = (name: string): string => `${name}: each item also brings this field, which is how a person recognises the record.`;

/** Named list item types under `rows`, including a list nested in a named type. `…Option` stays out. */
function namedListItems(rows: readonly D2BffLeaf[], types: readonly D2BffType[], seen: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (const leaf of rows) {
    const ref = parseD2BffType(leaf.type);
    if (ref?.base !== 'ref' || seen.has(ref.ref)) continue;
    if (ref.list) {
      if (!ref.ref.endsWith('Option')) out.push(ref.ref);
      continue;
    }
    const type = types.find(item => item.name === ref.ref);
    if (type) out.push(...namedListItems(type.fields, types, new Set([...seen, ref.ref])));
  }
  return out;
}

/** Non-list named types under `typeName`, with the field path that mounts each one. */
function mountedTypes(typeName: string, types: readonly D2BffType[], mount: string, seen: ReadonlySet<string> = new Set()): Array<{ typeName: string; mount: string }> {
  if (seen.has(typeName)) return [];
  const type = types.find(item => item.name === typeName);
  if (!type) return [];
  const out = [{ typeName, mount }];
  for (const leaf of type.fields) {
    const ref = parseD2BffType(leaf.type);
    if (ref?.base !== 'ref' || ref.list) continue;
    out.push(...mountedTypes(ref.ref, types, mount ? `${mount}.${leaf.name}` : leaf.name, new Set([...seen, typeName])));
  }
  return out;
}

function itemLeaves(typeName: string, types: readonly D2BffType[]): D2BffLeaf[] {
  return mountedTypes(typeName, types, '').flatMap(slot => types.find(item => item.name === slot.typeName)?.fields ?? []);
}

/**
 * A named list in a query output whose item carries `E.id`, and whose other fields of `E` are identity or derived,
 * also brings `E`'s display field (the name and type it has in the ontology, origin `field`). An external entity,
 * a missing, derived or record display field, a field some page actor cannot see, and a `…Option` type stay out.
 * A path already split across nested types lands in the nested type that owns that prefix. A second pass adds nothing.
 */
function addD2ListDisplayFields(design: D2BffDesign, entitiesOf: Record<string, Ns5OntologyAnyEntity>, facts: D2BffNormalizeFacts): D2BffDesign {
  const actors = facts.actors;
  const grants = facts.grants;
  if (!actors || !grants) return design;
  const types = design.types.map(type => ({ ...type, fields: type.fields.slice() }));
  let changed = false;
  const endpoints = design.endpoints.map(endpoint => {
    if (endpoint.kind !== 'qry') return endpoint;
    const notes: string[] = [];
    for (const typeName of namedListItems(endpoint.output, types)) {
      const leaves = itemLeaves(typeName, types);
      const entities: string[] = [];
      for (const leaf of leaves) {
        if (leaf.origin?.kind !== 'field') continue;
        for (const path of leaf.origin.paths) {
          if (path.split('.').length === 2 && path.endsWith('.id') && !entities.includes(entityOf(path))) entities.push(entityOf(path));
        }
      }
      for (const entity of entities) {
        const own = leaves.flatMap(leaf => {
          if (leaf.origin?.kind !== 'field') return [];
          return leaf.origin.paths.filter(path => entityOf(path) === entity).map(path => ({ path, derived: leaf.derived === true }));
        });
        if (own.some(row => !isIdentity(row.path) && !row.derived && fieldAt(entitiesOf[entity], row.path)?.derived !== true)) continue;
        const view = entitiesOf[entity] as { displayField?: string; kind?: string } | undefined;
        const display = view?.displayField ?? '';
        if (!view || view.kind === 'external' || !display) continue;
        const displayPath = `${entity}.${display}`;
        const field = fieldAt(entitiesOf[entity], displayPath) as (SliceField & { to?: string | string[] }) | undefined;
        if (!field || field.derived === true || field.type === 'record' || field.to) continue;
        const typed = d2OntologyLeafType(entitiesOf[entity], displayPath);
        if (!typed) continue;
        if (!actors.every(actor => granted(displayPath, [actor], grants))) continue;
        if (leaves.some(leaf => leaf.origin?.kind === 'field' && leaf.origin.paths.includes(displayPath))) continue;
        const slots = mountedTypes(typeName, types, '').filter(slot => !slot.mount || display === slot.mount || display.startsWith(`${slot.mount}.`));
        const slot = slots.sort((a, b) => b.mount.length - a.mount.length)[0];
        if (!slot) continue;
        const name = slot.mount ? display.slice(slot.mount.length + 1) : display;
        if (!name || name === slot.mount) continue;
        const target = types.find(item => item.name === slot.typeName);
        if (!target || target.fields.some(leaf => leaf.name === name)) continue;
        const added: D2BffLeaf = { name, type: renderD2BffType(typed), origin: { kind: 'field', paths: [displayPath] } };
        if (l4OutputFieldOptional(entitiesOf, [displayPath])) added.optional = true;
        target.fields.push(added);
        changed = true;
        if (!notes.includes(DISPLAY_NOTE(name))) notes.push(DISPLAY_NOTE(name));
      }
    }
    if (!notes.length) return endpoint;
    return { ...endpoint, jsdoc: { ...endpoint.jsdoc, output: appendInputNotes(endpoint.jsdoc.output, notes) } };
  });
  if (!changed) return design;
  return { ...design, types, endpoints };
}

/**
 * A form that edits a `record` fk by a field leaf gains `list<R>` when no query of the page reads R (d2_328).
 * A page whose onLoad requires a record id gains the same `list<R>` when no query lists `R.id` inside a list (d2_335).
 * The output is `{ options: <R>Option[] }`, `onLoad`, empty input. The display field must be readable by every
 * page actor; otherwise the role is recorded and the query is not added. A create that registers the person has
 * already dropped the fk, and a context origin is not a field leaf, so both stay out. An external entity gains no
 * entry list.
 */
function addD2FormChoiceLists(design: D2BffDesign, entitiesOf: Record<string, Ns5OntologyAnyEntity>, facts: D2BffNormalizeFacts): D2BffDesign {
  const forms = facts.forms;
  const actors = facts.actors;
  const grants = facts.grants;
  if (!actors || !grants) return design;
  const formRows = forms ?? [];
  const skips: D2FormChoiceSkip[] = [];
  const wanted = new Map<string, { display: string; organisms: Set<string> }>();
  const covered = (roleId: string): boolean => queryReadsEntity(design, roleId) || design.endpoints.some(endpoint => endpoint.id === `list${roleId}`);
  for (const endpoint of forms ? design.endpoints : []) {
    if (endpoint.kind !== 'cmd' || !endpoint.writes) continue;
    const written = entityOf(endpoint.writes);
    for (const fk of recordFkTargets(entitiesOf[written], written)) {
      const carries = endpoint.input.some(leaf => leaf.origin?.kind === 'field' && leaf.origin.paths.includes(fk.path));
      if (!carries || covered(fk.to)) continue;
      // The form is the organism that submits the command. Its edits list can omit the fk the command already carries.
      const organisms = formRows.filter(form => form.writes.some(write => write === endpoint.writes || write.split('+').includes(endpoint.writes!))).map(form => form.organism);
      if (!organisms.length) continue;
      const role = entitiesOf[fk.to] as { displayField?: string } | undefined;
      const display = role?.displayField ?? '';
      const displayPath = display ? `${fk.to}.${display}` : '';
      const readable = displayPath && d2OntologyLeafType(entitiesOf[fk.to], displayPath) && actors.every(actor => granted(displayPath, [actor], grants));
      if (!readable) {
        if (!skips.some(row => row.entity === fk.to && row.field === display)) skips.push({ entity: fk.to, field: display });
        continue;
      }
      const row = wanted.get(fk.to) ?? { display, organisms: new Set<string>() };
      for (const organism of organisms) row.organisms.add(organism);
      wanted.set(fk.to, row);
    }
  }
  for (const entry of entryRecords(design, Object.keys(entitiesOf))) {
    if (wanted.has(entry.entity) || design.endpoints.some(endpoint => endpoint.id === `list${entry.entity}`)) continue;
    if (queryListsRecord(design, entry.entity, entry.param)) continue;
    const role = entitiesOf[entry.entity] as { displayField?: string; kind?: string } | undefined;
    if (!role || role.kind === 'external') continue;
    const display = role.displayField ?? '';
    const displayPath = display ? `${entry.entity}.${display}` : '';
    const readable = displayPath && d2OntologyLeafType(entitiesOf[entry.entity], displayPath) && actors.every(actor => granted(displayPath, [actor], grants));
    if (!readable) {
      if (!skips.some(row => row.entity === entry.entity && row.field === display)) skips.push({ entity: entry.entity, field: display });
      continue;
    }
    const organism = openingReader(design, entry.queryId);
    if (!organism) continue;
    const row = wanted.get(entry.entity) ?? { display, organisms: new Set<string>() };
    row.organisms.add(organism);
    wanted.set(entry.entity, row);
  }
  if (!wanted.size) {
    formChoiceSkips.set(design, skips);
    return design;
  }
  const types = design.types.slice();
  const endpoints = design.endpoints.slice();
  const organisms = design.bindings.organisms.slice();
  for (const [roleId, row] of wanted) {
    const typeName = `${roleId}Option`;
    const idPath = `${roleId}.id`;
    const displayPath = `${roleId}.${row.display}`;
    const leafOf = (name: string, path: string): D2BffLeaf => {
      const typed = d2OntologyLeafType(entitiesOf[roleId], path);
      const leaf: D2BffLeaf = { name, type: typed ? renderD2BffType(typed) : 'string', origin: { kind: 'field', paths: [path] } };
      if (l4OutputFieldOptional(entitiesOf, [path])) leaf.optional = true;
      return leaf;
    };
    if (!types.some(type => type.name === typeName)) {
      types.push({ name: typeName, description: '', fields: [leafOf('id', idPath), leafOf(row.display, displayPath)] });
    }
    const id = `list${roleId}`;
    endpoints.push({
      id, kind: 'qry', when: 'onLoad', input: [], rules: [],
      output: [{ name: 'options', type: `${typeName}[]` }],
      jsdoc: {
        purpose: `Lists ${roleId} so the form can choose one.`,
        input: 'None.',
        processing: `Reads ${roleId} the page actors can see.`,
        output: `Options with the id and the display field of ${roleId}.`,
      },
    });
    for (const organism of [...row.organisms].sort()) {
      const reads = `${id}.options`;
      if (!organisms.some(item => item.organism === organism && item.reads === reads)) organisms.push({ organism, reads });
    }
  }
  const next: D2BffDesign = { ...design, types, endpoints, bindings: { ...design.bindings, organisms } };
  formChoiceSkips.set(next, skips);
  return next;
}

/** Leaves that only page a list, whatever name the answer gave them (d2_79). */
const PAGING = /^(page|pagina|pageNumber|pageSize|tamanhoPagina|total|totalItems|totalItens|totalCount|hasMore\w*|temMais\w*|cursor\w*|next\w*|proxim\w*)$/iu;
const PAGING_INPUT = /(^page$|^pagina|Page$|^pageSize$|PageSize$|cursor|^offset$|^limit$)/iu;
const pagingLeaf = (leaf: D2BffLeaf): boolean => leaf.origin?.kind !== 'field' && PAGING.test(leaf.name) && !parseD2BffType(leaf.type)?.list && parseD2BffType(leaf.type)?.base !== 'ref';

/**
 * One form of paged list (d2_79): `{ items: T[]; page; pageSize; hasMore }` out, `page` and `pageSize` in. A list A marks
 * as paginated, a type that only wraps one list with paging leaves, or a list with paging siblings becomes that form;
 * the variants are normalized, never refused. A list that is not paged stays `T[]`.
 */
export function paginateD2BffDesign(design: D2BffDesign): D2BffDesign {
  const envelopes = new Map<string, string>();
  for (const type of design.types) {
    const lists = type.fields.filter(leaf => parseD2BffType(leaf.type)?.list);
    if (lists.length === 1 && type.fields.length > 1 && type.fields.every(leaf => leaf === lists[0] || pagingLeaf(leaf))) envelopes.set(type.name, lists[0].type);
  }
  const fold = (rows: D2BffLeaf[]): D2BffLeaf[] => {
    const unwrapped = rows.map(leaf => {
      const ref = parseD2BffType(leaf.type);
      return ref?.base === 'ref' && !ref.list && envelopes.has(ref.ref) ? { ...leaf, type: envelopes.get(ref.ref)!, paginated: true } : leaf;
    });
    const lists = unwrapped.filter(leaf => parseD2BffType(leaf.type)?.list);
    const siblings = unwrapped.filter(pagingLeaf);
    const folded = lists.length !== 1 || !siblings.length ? unwrapped : unwrapped.filter(leaf => !siblings.includes(leaf)).map(leaf => (leaf === lists[0] ? { ...leaf, paginated: true } : leaf));
    // A named type that is still marked paginated is the item of the page, written as T[].
    return folded.map(leaf => {
      const ref = parseD2BffType(leaf.type);
      return leaf.paginated && ref?.base === 'ref' && !ref.list ? { ...leaf, type: renderD2BffType({ ...ref, list: true }) } : leaf;
    });
  };
  const types = design.types.filter(type => !envelopes.has(type.name)).map(type => ({ ...type, fields: fold(type.fields) }));
  const pagedType = (name: string, seen = new Set<string>()): boolean => {
    if (seen.has(name)) return false;
    const type = types.find(item => item.name === name);
    return Boolean(type?.fields.some(leaf => leaf.paginated || (parseD2BffType(leaf.type)?.base === 'ref' && pagedType(parseD2BffType(leaf.type)!.ref, new Set([...seen, name])))));
  };
  const context = (name: string): D2BffLeaf => ({ name, type: 'number', origin: { kind: 'context', paths: [] } });
  const endpoints = design.endpoints.map(endpoint => {
    const output = fold(endpoint.output);
    const paged = output.some(leaf => leaf.paginated || (parseD2BffType(leaf.type)?.base === 'ref' && pagedType(parseD2BffType(leaf.type)!.ref)));
    const input = endpoint.input.filter(leaf => leaf.origin?.kind === 'field' || !PAGING_INPUT.test(leaf.name));
    return { ...endpoint, output, input: paged ? [...input, context('page'), context('pageSize')] : input };
  });
  return { ...design, types, endpoints };
}

interface MdmTypeField { type?: string; required?: boolean; derived?: boolean; filledBy?: FilledBy; values?: ReadonlyArray<string | { value: string }>; of?: string; collection?: boolean; description?: string }

function mdmTypeTable(): Record<string, Record<string, MdmTypeField>> {
  return mdm.types as unknown as Record<string, Record<string, MdmTypeField>>;
}

const CONTACT_CHANNEL_INPUT = 'ContactChannelInput';

/** `link.contact` on the entity: the person types a channel, and the platform links it. */
function declaresLinkContact(entity: Ns5OntologyAnyEntity | undefined): boolean {
  const caps = (entity as { capabilities?: Record<string, unknown> } | undefined)?.capabilities;
  return Boolean(caps && Object.prototype.hasOwnProperty.call(caps, 'link.contact'));
}

/** The operation of a write key, without the suffix of a split line. A key with no `Entity.name` shape has none. */
function writeOperation(writes: string): string {
  try { return d2WriteBaseKey(writes).slice(entityOf(writes).length + 1); } catch { return ''; }
}

/** `Entity.create` / `Entity.update`. A transition key (`Entity.<name>`) is neither. */
function createOrUpdate(writes: string): boolean {
  const op = writeOperation(writes);
  return op === 'create' || op === 'update';
}

function roleLeaf(leaf: D2BffLeaf, entityId: string, roleId: string, fkNames: readonly string[]): boolean {
  const roleName = `${roleId[0].toLowerCase()}${roleId.slice(1)}`;
  const paths = leaf.origin?.kind === 'field' ? leaf.origin.paths : [];
  if (fkNames.some(fk => paths.some(path => path === `${entityId}.${fk}` || path.endsWith(`.${fk}`)) || leaf.name === fk || leaf.name.endsWith(`.${fk}`))) return true;
  if (paths.some(path => path === `${roleId}.id`)) return true;
  return leaf.name === roleName || leaf.name === `${roleName}.id`;
}

/** Roles whose required record on E the create replaces with the person's identification (d2_317). One decision for the input and the gate. */
function personsRegisteredOnCreate(
  entity: Ns5OntologyAnyEntity | undefined,
  entitiesOf: Record<string, Ns5OntologyAnyEntity>,
  registration: D2ModuleRegistration | undefined,
  routeReceivesFk: (roleId: string, fkNames: readonly string[]) => boolean,
): Array<{ roleId: string; role: Ns5OntologyAnyEntity; fkNames: string[] }> {
  if (!registration || !entity) return [];
  const out: Array<{ roleId: string; role: Ns5OntologyAnyEntity; fkNames: string[] }> = [];
  for (const [roleId, role] of Object.entries(entitiesOf)) {
    const fkNames = requiredRecordFieldsTo(entity, roleId);
    if (!fkNames.length || !routeReceivesFk(roleId, fkNames)) continue;
    if (!createRegistersPerson({
      written: entity,
      role,
      roleId,
      journeys: registration.journeys,
      pages: registration.pages,
      pageId: registration.pageId,
      routeReceivesFk: true,
    })) continue;
    out.push({ roleId, role, fkNames });
  }
  return out;
}

/** Identification fields a person types. `filledBy` system, platform or module stays out. Types come from the platform ontology. */
function personIdentificationInput(): D2BffLeaf[] {
  const fields = (mdm as { groups?: { identification?: { fields?: Record<string, MdmTypeField> } } }).groups?.identification?.fields ?? {};
  return Object.entries(fields).filter(([, field]) => !filledOutsideForm(field.filledBy)).map(([name, field]) => ({
    name,
    type: mdmFieldType(field),
    ...(!field.required ? { optional: true } : {}),
  }));
}

const GENERATED_CONTACT_NOTE = / ?contacts(?: \(optional\))?: the \S+'s contact channels as ContactChannelInput \(contactType, value\), stored by the platform; not the ContactSummary of a read\.?/gu;
const GENERATED_IDENTIFICATION_NOTE = / ?\S+ is given by its identification \([^)]*\), not by its id; the server creates or links the person\.?/gu;

/** Drops the lines this file appends, so a second normalize does not rename or repeat them. */
function withoutGeneratedInputNotes(text: string): string {
  return text.replace(GENERATED_CONTACT_NOTE, '').replace(GENERATED_IDENTIFICATION_NOTE, '').trim();
}

function appendInputNotes(text: string, notes: readonly string[]): string {
  const fresh = [...new Set(notes)].filter(line => line && !text.includes(line));
  if (!fresh.length) return text;
  const body = text && !/[.!?]\s*$/u.test(text) ? `${text}.` : text;
  return body ? `${body} ${fresh.join(' ')}` : fresh.join(' ');
}

function contactOrigin(entityId: string): D2BffOrigin {
  return { kind: 'field', paths: [`${entityId}.details.base.contacts`] };
}

function contactNote(entityId: string, optional: boolean): string {
  return `contacts${optional ? ' (optional)' : ''}: the ${entityId}'s contact channels as ContactChannelInput (contactType, value), stored by the platform; not the ContactSummary of a read.`;
}

function carriesContactOrigin(leaf: D2BffLeaf, entityId: string): boolean {
  return leaf.origin?.kind === 'field' && leaf.origin.paths.includes(contactOrigin(entityId).paths[0]);
}

/**
 * d2_398: whether the act of a command cites `<Entity>.link.contact`. The act is the suffix of the write key; without one,
 * a create is the act that creates or registers that record, and an update the act that writes it by `link.contact`.
 */
function contactCitedBy(plan: Pick<PlanPage, 'does'>, writes: string): (entityId: string) => boolean {
  const written = entityOf(writes);
  const base = d2WriteBaseKey(writes);
  const suffix = writes.slice(base.length + 1);
  const acts = plan.does.filter(action => action.kind === 'do');
  const named = acts.filter(action => action.actionId === suffix);
  const own = named.length ? named : acts.filter(action => action.from.some(from => (writeOperation(writes) === 'create'
    ? from === `${written}.create` || from.startsWith(`${written}.register.`)
    : from === `${written}.link.contact`)));
  return entityId => own.some(action => action.from.includes(`${entityId}.link.contact`));
}

/**
 * d2_398: a text leaf that points at the contacts of a record, in a command whose act does not link a contact (the number
 * to close), is not a contact to store. It keeps the name and type of the answer and loses the origin.
 */
function withoutUncitedContactOrigin(rows: D2BffLeaf[], entitiesOf: Record<string, Ns5OntologyAnyEntity>, cited: (entityId: string) => boolean): D2BffLeaf[] {
  return rows.map(leaf => {
    const type = parseD2BffType(leaf.type);
    if (type?.base !== 'string' || type.ref || leaf.origin?.kind !== 'field') return leaf;
    const entityId = entityOf(leaf.origin.paths[0] ?? '');
    if (!declaresLinkContact(entitiesOf[entityId]) || !carriesContactOrigin(leaf, entityId) || cited(entityId)) return leaf;
    const next = { ...leaf };
    delete next.origin;
    return next;
  });
}

function identificationNote(roleId: string): string {
  const names = personIdentificationInput().map(leaf => leaf.name);
  return `${roleId} is given by its identification (${names.join(', ')}), not by its id; the server creates or links the person.`;
}

/** The identification leaves this function adds carry no field origin. A later normalize still recognizes them. */
function codeAskedIdentification(rows: readonly D2BffLeaf[]): boolean {
  const required = personIdentificationInput().filter(leaf => !leaf.optional);
  return required.length > 0 && required.every(leaf => rows.some(row => row.name === leaf.name && row.origin === undefined));
}

/** `contacts` for `entityId`. A leaf that already names that contact group is replaced, not kept beside it. */
function putContacts(rows: D2BffLeaf[], entityId: string, notes: string[], replaceNote: boolean, optional: boolean): D2BffLeaf[] {
  if (replaceNote) {
    for (let index = notes.length - 1; index >= 0; index -= 1) if (/^contacts(?: \(optional\))?:/u.test(notes[index])) notes.splice(index, 1);
  }
  const note = contactNote(entityId, optional);
  if (!notes.includes(note)) notes.push(note);
  const path = contactOrigin(entityId).paths[0];
  const without = rows.filter(leaf => leaf.name !== 'contacts' && !(leaf.origin?.kind === 'field' && leaf.origin.paths.includes(path)));
  return [...without, { name: 'contacts', type: `${CONTACT_CHANNEL_INPUT}[]`, ...(optional ? { optional: true } : {}), origin: contactOrigin(entityId) }];
}

/**
 * Drops a `filledBy` system, platform or module leaf from a command input. The record's own `id` and `version` stay, except on
 * create, where the server assigns them. An `id` of another entity stays too: a list sends the chosen record.
 * Create/update of an entity with `link.contact` gains `contacts`,
 * carrying the origin of that entity's contact group. A leaf that already carries the same origin is replaced.
 * A create that registers a person drops that person's fk and asks for the identification fields (d2_317).
 * d2_398: on a page of the plan (`cited`), `contacts` goes only to a command whose act cites `link.contact`, only in place
 * of a leaf the answer gave that origin, and it is optional only when the answer's leaf was.
 * Each entry added or replaced here appends one English line to `notes`, for the command's input jsdoc.
 */
function commandWriteInput(rows: D2BffLeaf[], writes: string, entitiesOf: Record<string, Ns5OntologyAnyEntity>, contactInput: { on: boolean }, registration: D2ModuleRegistration | undefined, notes: string[], cited?: (entityId: string) => boolean): D2BffLeaf[] {
  const writtenId = entityOf(writes);
  const creating = writeOperation(writes) === 'create';
  const dropsSystemFilled = (path: string): boolean => {
    if (!systemFilledPath(entitiesOf, path)) return false;
    if (!isIdentity(path)) return true;
    return creating && (path === `${writtenId}.id` || path === `${writtenId}.version`);
  };
  const kept = rows.filter(leaf => !(leaf.origin?.kind === 'field' && leaf.origin.paths.some(dropsSystemFilled)));
  let next = kept.length === rows.length ? rows : kept;
  const entityId = entityOf(writes);
  const op = writeOperation(writes);
  const giveContacts = (target: string, replaceNote: boolean): void => {
    let optional = true;
    if (cited) {
      // `rows`: the leaf of the answer is already out of `next`, as a field the platform fills.
      const asked = rows.filter(leaf => carriesContactOrigin(leaf, target));
      if (!asked.length || !cited(target)) return;
      optional = asked.every(leaf => leaf.optional === true);
    }
    contactInput.on = true;
    next = putContacts(next, target, notes, replaceNote, optional);
  };
  if (op === 'create') {
    for (const { roleId, role, fkNames } of personsRegisteredOnCreate(entitiesOf[entityId], entitiesOf, registration, (roleId, fkNames) => next.some(leaf => roleLeaf(leaf, entityId, roleId, fkNames)))) {
      next = next.filter(leaf => !roleLeaf(leaf, entityId, roleId, fkNames));
      const present = new Set(next.map(leaf => leaf.name));
      next = [...next, ...personIdentificationInput().filter(leaf => !present.has(leaf.name))];
      const identified = identificationNote(roleId);
      if (!notes.includes(identified)) notes.push(identified);
      if (declaresLinkContact(role)) giveContacts(roleId, false);
    }
    // The foreign key is already gone on a second normalize. The identification leaves (no origin) are what this
    // function wrote, so the same line and the role's contacts are written again.
    const written = entitiesOf[entityId];
    if (registration && written && codeAskedIdentification(next)) {
      for (const [roleId, role] of Object.entries(entitiesOf)) {
        const fkNames = requiredRecordFieldsTo(written, roleId);
        if (!fkNames.length || next.some(leaf => roleLeaf(leaf, entityId, roleId, fkNames))) continue;
        if (!createRegistersPerson({
          written, role, roleId, journeys: registration.journeys, pages: registration.pages, pageId: registration.pageId, routeReceivesFk: true,
        })) continue;
        const identified = identificationNote(roleId);
        if (!notes.includes(identified)) notes.push(identified);
        if (declaresLinkContact(role)) giveContacts(roleId, false);
      }
    }
  }
  if (!writes || !createOrUpdate(writes) || !declaresLinkContact(entitiesOf[entityId])) return next;
  // A line split by its act: only the command that asked for the contacts carries them.
  if (writes.includes('+') && !rows.some(leaf => carriesContactOrigin(leaf, entityId))) return next;
  giveContacts(entityId, true);
  return next;
}

/** One part of a platform object, as the prompt of A reads it (d2_398). */
export interface D2SliceShapePart { name: string; type: string; required?: boolean; values?: string[]; description?: string; collection?: boolean; shape?: D2SliceShapePart[] }

/** The parts of the platform type `of`. A type already open above is not opened again. */
export function mdmShape(of: string, open: ReadonlySet<string> = new Set()): D2SliceShapePart[] {
  const table = mdmTypeTable();
  return Object.entries(table[of] ?? {}).map(([name, field]) => {
    const nested = field.type === 'object' && field.of && field.of in table && field.of !== of && !open.has(field.of) ? mdmShape(field.of, new Set([...open, of])) : undefined;
    return {
      name, type: field.type ?? '', ...(field.required ? { required: true } : {}),
      ...(field.values?.length ? { values: field.values.map(d2EnumValue) } : {}),
      ...(field.description ? { description: field.description } : {}),
      ...(field.collection ? { collection: true } : {}),
      ...(nested ? { shape: nested } : {}),
    };
  });
}

/** The platform text of each rule id the entity cites. Not rules of the request: no route can cite them. */
function platformRulesOf(ids: readonly string[]): Record<string, string> {
  const table = (mdm as unknown as { rules?: Record<string, string> }).rules ?? {};
  return Object.fromEntries(ids.filter(id => Object.prototype.hasOwnProperty.call(table, id)).map(id => [id, table[id]]));
}

/** `contactType` and `value` of the platform ContactChannel. `isVerified` and `verifiedAt` stay out. */
function contactChannelInputFields(): D2BffLeaf[] {
  const fromTypes = mdmTypeTable().ContactChannel;
  const fromSubtype = (mdm as { subtypes?: { ContactChannel?: { fields?: Record<string, MdmTypeField> } } }).subtypes?.ContactChannel?.fields;
  const fields = fromTypes?.contactType ? fromTypes : fromSubtype;
  const contactType = fields?.contactType;
  const value = fields?.value;
  if (!contactType || contactType.type !== 'enum' || !contactType.values?.length || !value) {
    throw new Error('D2_BFF_CONTACT_CHANNEL: ContactChannel.contactType is missing from the platform ontology');
  }
  return [
    { name: 'contactType', type: mdmFieldType(contactType) },
    { name: 'value', type: mdmFieldType(value) },
  ];
}

function withContactChannelInput(types: D2BffType[]): D2BffType[] {
  const fields = contactChannelInputFields();
  const index = types.findIndex(type => type.name === CONTACT_CHANNEL_INPUT);
  if (index < 0) return [...types, { name: CONTACT_CHANNEL_INPUT, description: '', fields }];
  if (JSON.stringify(types[index].fields) === JSON.stringify(fields)) return types;
  const next = types.slice();
  next[index] = { ...types[index], fields };
  return next;
}

/** Contract type of one field of a platform type (`mdm.types`). Nested `object of Y` stays a ref when Y is known. */
function mdmFieldType(field: MdmTypeField): string {
  if (field.type === 'object' && field.of && field.of in mdmTypeTable()) return field.collection ? `${field.of}[]` : field.of;
  if (field.type === 'enum' && field.values?.length) return renderD2BffType({ base: 'enum', values: field.values.map(d2EnumValue), ref: '', list: false });
  if (field.type === 'number') return 'number';
  if (field.type === 'boolean') return 'boolean';
  return 'string';
}

function mdmTypeLeaves(name: string): D2BffLeaf[] {
  return Object.entries(mdmTypeTable()[name] ?? {}).map(([key, field]) => ({
    name: key,
    type: mdmFieldType(field),
    ...(!field.required ? { optional: true } : {}),
    ...(field.derived === true || filledOutsideForm(field.filledBy) ? { derived: true } : {}),
  }));
}

/**
 * Types an ontology `object of X` resolved to (d2_121). A response type of the same name is replaced by the MDM shape.
 * Nested `of` names are included. A name that is not in `mdm.types` is left as the answer wrote it.
 */
function addMdmTypes(types: D2BffType[], resolved: ReadonlySet<string>): { types: D2BffType[]; replaced: ReadonlySet<string> } {
  const table = mdmTypeTable();
  const wanted = new Set<string>();
  const queue = [...resolved];
  const take = (rows: readonly D2BffLeaf[]): void => {
    for (const leaf of rows) {
      const ref = parseD2BffType(leaf.type);
      if (ref?.base === 'ref' && ref.ref in table) queue.push(ref.ref);
    }
  };
  while (queue.length) {
    const name = queue.pop()!;
    if (wanted.has(name) || !(name in table)) continue;
    wanted.add(name);
    take(mdmTypeLeaves(name));
  }
  if (!wanted.size) return { types, replaced: wanted };
  const kept = types.filter(type => !wanted.has(type.name));
  return { types: [...kept, ...[...wanted].map(name => ({ name, description: '', fields: mdmTypeLeaves(name) }))], replaced: wanted };
}

/** A field origin kept on an MDM type name is real only when this page replaced that type. Other origins stay (d2_74, d2_327). */
function withoutUnreplacedRefOrigin(rows: D2BffLeaf[], replaced: ReadonlySet<string>): D2BffLeaf[] {
  const table = mdmTypeTable();
  return rows.map(leaf => {
    const parsed = parseD2BffType(leaf.type);
    if (leaf.origin?.kind !== 'field' || parsed?.base !== 'ref' || !(parsed.ref in table) || replaced.has(parsed.ref)) return leaf;
    const next = { ...leaf };
    delete next.origin;
    return next;
  });
}

/** The contract type of one ontology field, as the v2 contract of main renders it; null for a branch. */
export function d2OntologyLeafType(entity: Ns5OntologyAnyEntity | undefined, path: string): D2BffTypeRef | null {
  const field = fieldAt(entity, path);
  if (!field) return null;
  // A platform object with no fields of its own takes the named type from the MDM ontology (d2_121).
  if (field.type === 'object' && !field.fields && field.of && field.of in mdmTypeTable()) return { base: 'ref', values: [], ref: field.of, list: Boolean(field.collection) };
  if (field.fields) return null;
  if (field.type === 'enum' && field.values?.length) return { base: 'enum', values: field.values.map(d2EnumValue), ref: '', list: false };
  if (field.type === 'boolean') return { base: 'boolean', values: [], ref: '', list: false };
  if (field.type === 'integer' || field.type === 'number' || field.type === 'decimal') return { base: 'number', values: [], ref: '', list: false };
  // money is the named alias `Money` (`type Money = string`): the value stays an exact decimal text (d2_240, d2_327).
  if (field.type === 'money') return { base: 'string', values: [], ref: 'Money', list: false };
  return { base: 'string', values: [], ref: '', list: false };
}

/** The root entity of a named type: the one of its `Entity.id` leaf, else the single entity of its field leaves. */
export function d2BffTypeRoot(name: string, design: Pick<D2BffDesign, 'types'>): string {
  const type = design.types.find(item => item.name === name);
  if (!type) return '';
  const paths = type.fields.flatMap(leaf => (leaf.origin?.kind === 'field' ? leaf.origin.paths : []));
  const id = paths.find(path => path.split('.').length === 2 && path.endsWith('.id'));
  if (id) return entityOf(id);
  if (type.fields.some(leaf => leaf.origin?.kind === 'aggregate')) return '';
  const entities = new Set(paths.map(entityOf));
  return entities.size === 1 ? [...entities][0] : '';
}

/**
 * Reads the backend must feed (d2_82). A create-only form lists its edits in `reads`; those paths are not loaded.
 * An update or a transition still asks for every read, because the current value comes from the backend.
 */
export function d2FedReads(row: D2Page11OrganismNeeds): string[] {
  const createOnly = row.submits.length > 0 && row.submits.every(submit => /^[A-Za-z]\w*\.create(?:\+[A-Za-z][A-Za-z0-9]*)*$/u.test(submit.write));
  if (!createOnly) return row.reads;
  const edits = new Set(row.edits);
  return row.reads.filter(path => !edits.has(path));
}

/**
 * The coverage A owes (d2_77): every Entity.path an organism reads and the backend feeds, from the page drafts, with the
 * derived fields marked and the organisms that read each one. B.1 refuses by the same list; the prompt states it so the design starts complete.
 */
export function d2CoverageObligation(drafts: readonly D2Page11Needs[], entities: Record<string, Ns5OntologyAnyEntity>): Array<{ path: string; derived: boolean; organisms: string[] }> {
  const rows = new Map<string, Set<string>>();
  for (const draft of drafts) for (const [id, row] of Object.entries(draft.organisms)) for (const path of d2FedReads(row)) rows.set(path, (rows.get(path) ?? new Set()).add(id));
  return [...rows].sort(([a], [b]) => a.localeCompare(b)).map(([path, organisms]) => ({ path, derived: Boolean(fieldAt(entities[entityOf(path)], path)?.derived), organisms: [...organisms].sort() }));
}

/** The name of the contract interface of a page (`renderD2ContractV2`). */
export function d2ContractsTypeName(pageId: string): string { return `${pageId[0].toUpperCase()}${pageId.slice(1)}Contracts`; }

/** The journey steps of the page: steps of the journeys the menu links to it, as the needs list them. */
export function d2PageJourneySteps(need: D2NeedPage, menu: D2Menu): string[] {
  const linked = new Set(Object.entries(menu.meta?.journeys ?? {}).filter(([, pages]) => pages.includes(need.pageId)).map(([id]) => id));
  const steps = need.reads.flatMap(read => read.from.filter(item => item.startsWith('journey:')).map(item => item.slice('journey:'.length)));
  return [...new Set(steps.filter(step => linked.has(step.split('/')[0])))];
}

export function d2MenuPages(menu: D2Menu): string[] {
  const ids: string[] = [];
  const walk = (nodes: D2Menu['tree']): void => { for (const node of nodes) { if (node.kind === 'page') ids.push(node.id); walk(node.children ?? []); } };
  walk(menu.tree);
  return ids;
}

function parseOrigin(value: unknown, path: string, assert: (path: string, what: string) => never, fail: (path: string, what: string) => void): D2BffOrigin {
  const row = record(value) ?? assert(path, 'not an object');
  if (row.kind !== 'field' && row.kind !== 'aggregate' && row.kind !== 'context') assert(`${path}.kind`, 'field, aggregate or context');
  const paths = row.kind === 'context' ? [] : (Array.isArray(row.paths) ? row.paths : []);
  if (!paths.every(item => typeof item === 'string' && PATH.test(item))) assert(`${path}.paths`, 'each path is Entity.path');
  if (row.kind === 'field' && paths.length !== 1) fail(`${path}.paths`, 'a field origin names exactly one Entity.path');
  if (row.kind === 'aggregate' && !paths.length) fail(`${path}.paths`, 'an aggregate names the Entity.path values it uses');
  return { kind: row.kind as D2BffOriginKind, paths: row.kind === 'context' ? [] : [...new Set(paths as string[])] };
}

/** Every value leaf under a list of leaves, through named types; `at` is the dotted leaf path for messages. */
export function d2BffValueLeaves(rows: readonly D2BffLeaf[], design: Pick<D2BffDesign, 'types'>, at = '', seen: ReadonlySet<string> = new Set()): Array<{ at: string; leaf: D2BffLeaf }> {
  const out: Array<{ at: string; leaf: D2BffLeaf }> = [];
  for (const leaf of rows) {
    const here = at ? `${at}.${leaf.name}` : leaf.name;
    const ref = parseD2BffType(leaf.type);
    if (ref?.base === 'ref') {
      if (seen.has(ref.ref)) continue;
      // The leaf that points at a platform type still names the ontology path (d2_121). Its fields do not.
      if (leaf.origin) out.push({ at: here, leaf });
      const type = design.types.find(item => item.name === ref.ref);
      if (type) out.push(...d2BffValueLeaves(type.fields, design, here, new Set([...seen, ref.ref])));
    } else out.push({ at: here, leaf });
  }
  return out;
}

const covers = (origin: string, target: string): boolean => target === origin || target.startsWith(`${origin}.`);
const externalCallGapMessage = (entityId: string, operation: string, gap: D2ExternalCallGap, unresolved?: string): string => {
  const write = `${entityId}.${operation}`;
  if (gap === 'act') return `external write ${write} has no act for this entity and operation.`;
  if (gap === 'call') return `external write ${write} has no call line whose usedBy names that act.`;
  if (gap === 'ownNotGenerated' || gap === 'siblingNotGenerated') return unresolved || `external write ${write} is unresolved (${gap}).`;
  return `external write ${write} has no catalog for the connection, or the catalog has no call operation for that line.`;
};
const entityOf = (path: string): string => path.split('.')[0];

export interface D2BffCheckContext {
  page11: Record<D2Page11Device, D2Page11Definition>;
  drafts: Record<D2Page11Device, D2Page11Needs>;
  need: D2NeedPage;
  menu: D2Menu;
  entities: Record<string, Ns5OntologyAnyEntity>;
  grants: readonly D2Grant[];
  rules: Record<string, string>;
  /** Set when the page can write an `external` entity. `entity` and `mdm` never read it. */
  external?: D2ExternalCallSources;
  /** Absent, a create still asks for the foreign key the form edits (d2_317). */
  registration?: D2ModuleRegistration;
}

/** The submit intents of the page (desktop and mobile) with the write each one's draft binds. */
export function d2PageSubmits(context: Pick<D2BffCheckContext, 'page11' | 'drafts'>): Map<string, string> {
  const out = new Map<string, string>();
  for (const device of ['desktop', 'mobile'] as const) {
    for (const organism of Object.values(context.page11[device].organisms)) {
      for (const intent of organism.intents) if (intent.kind === 'submit' && !out.has(intent.id)) out.set(intent.id, '');
    }
    for (const row of Object.values(context.drafts[device].organisms)) {
      for (const submit of row.submits) if (!out.get(submit.intentId)) out.set(submit.intentId, submit.write);
    }
  }
  return out;
}

function externalAsk(write: D2NeedWrite, entities: Record<string, Ns5OntologyAnyEntity>, external: D2ExternalCallSources) {
  const entity = entities[write.entity];
  const connectionId = externalConnectionId(entity);
  return d2ExternalCallAsk({
    entityId: write.entity, operation: write.operation, transitionRef: write.transitionRef, entity,
    connections: external.connections ?? [], journeys: external.journeys ?? {},
    catalogText: external.catalogs[connectionId] ?? '',
    unresolved: external.catalogGaps?.[connectionId],
  });
}

function commandInputMessage(command: D2BffEndpoint, write: D2NeedWrite, context: D2BffCheckContext, missing: string[]): string {
  const callTokens = missing.filter(token => !token.includes('.'));
  const fieldTokens = missing.filter(token => token.includes('.'));
  const parts: string[] = [];
  if (callTokens.length) {
    const op = externalAsk(write, context.entities, context.external ?? { connections: [], journeys: {}, catalogs: {} })?.operationId ?? write.operation;
    parts.push(callTokens.map(name => `the connection operation ${op} asks for ${name}: add an input leaf named ${name}`).join('; '));
  }
  if (fieldTokens.length) parts.push(`command ${command.id} (${command.writes}) asks for ${fieldTokens.join(', ')}; each input leaf that fills a stored value names that Entity.path as a field origin.`);
  return parts.join(' ');
}

/** What a write asks for (d2_72, s4f1r2): on create the required fields of the entity that this submit's edits cover, except a path `systemFilledPath` marks; on update the id and the version; on transition the payload plus the id and the version. An `external` entity asks only for the connection call's input names.
 * A required `r` is covered when some edit `e` has `e === r` or `r.startsWith(e + '.')` or `e.startsWith(r + '.')` (d2_239 parent and child).
 * A create does not ask for its required relation ids nor the link to the person (d2_262): the model decides from the journey whether the form or the server fills them. */
export function d2WriteRequiredInput(write: D2NeedWrite, entities: Record<string, Ns5OntologyAnyEntity>, external?: D2ExternalCallSources, createEdits?: readonly string[]): string[] {
  const entityId = write.entity;
  const entity = entities[entityId];
  const identity = [`${entityId}.id`, `${entityId}.version`];
  if ((entity as { kind?: string } | undefined)?.kind === 'external') {
    const connectionId = externalConnectionId(entity);
    const ask = d2ExternalCallAsk({
      entityId, operation: write.operation, transitionRef: write.transitionRef, entity,
      connections: external?.connections ?? [], journeys: external?.journeys ?? {},
      catalogText: external?.catalogs[connectionId] ?? '',
      unresolved: external?.catalogGaps?.[connectionId],
    });
    if (!ask) return [];
    return [...ask.names, ...(ask.expectsVersion ? ['expectVersion'] : [])];
  }
  if (write.operation === 'transition') return [...new Set([...d2TransitionPayload(entity, entityId, write.transitionRef ?? ''), ...identity])];
  if (write.operation === 'update') return identity;
  if (write.operation !== 'create') return identity;
  const edits = createEdits ?? [];
  return d2CreateRequiredInput(entity, entityId).filter(path => !systemFilledPath(entities, path) && edits.some(edit => edit === path || path.startsWith(`${edit}.`) || edit.startsWith(`${path}.`)));
}

/** An aggregate origin is visible to an actor whose grants on that entity are all `aggregateOnly` (d2_367). A field origin is not. */
function aggregateOnlySees(kind: D2BffOriginKind | undefined, path: string, actor: string, grants: readonly D2Grant[]): boolean {
  if (pageActorsSeePath(path, [actor], grants)) return true;
  if (kind !== 'aggregate') return false;
  const onEntity = grants.filter(grant => grant.actorRef === actor && grant.entityRefs.includes(entityOf(path)));
  return onEntity.length > 0 && onEntity.every(grant => grant.disclosure.mode === 'aggregateOnly');
}

export function checkD2Bff(design: D2BffDesign, context: D2BffCheckContext): D2BffChecked {
  const issues: D2BffIssue[] = [];
  const add = (code: string, path: string, message: string): void => { issues.push({ code, path, message: `${path}: ${message}` }); };
  const warnings: D2BffIssue[] = [];
  const actors = context.need.actors;
  const outputOrigins = design.endpoints.flatMap(endpoint => d2BffValueLeaves(endpoint.output, design).flatMap(item => item.leaf.origin?.paths ?? []));

  // B.1 coverage: what an organism reads leaves some endpoint as the origin of an output leaf, or inside an aggregate.
  for (const device of ['desktop', 'mobile'] as const) {
    for (const [organismId, row] of Object.entries(context.drafts[device].organisms)) {
      for (const path of d2FedReads(row)) {
        if (d2ReadCovered(path, outputOrigins, context.entities)) continue;
        if (issues.some(item => item.code === 'D2_BFF_COVERAGE' && item.path === `organisms.${organismId}.reads.${path}`)) continue;
        const leaves = ontologyLeaves(context.entities[entityOf(path)], path);
        const missing = leaves?.filter(leaf => !outputOrigins.some(origin => covers(origin, leaf))) ?? [];
        const delivered = (leaves?.length ?? 0) - missing.length;
        const message = leaves && delivered > 0
          ? `organism ${organismId} reads ${path}, and the page delivers ${delivered} of ${leaves.length} leaves of ${path}; missing: ${missing.map(leaf => leaf.slice(path.length + 1)).join(', ')}.`
          : `organism ${organismId} reads ${path}, and no output leaf of the page's endpoints names it as origin (field or aggregate).`;
        add('D2_BFF_COVERAGE', `organisms.${organismId}.reads.${path}`, message);
      }
    }
  }

  // B.2 actions: one command per submit. The command asks only for the write's minimum. The form asks that some command of the organism carries each edit.
  const submits = d2PageSubmits(context);
  for (const [intentId, write] of submits) {
    const commands = design.endpoints.filter(endpoint => endpoint.kind === 'cmd' && endpoint.when === intentId);
    if (commands.length !== 1) {
      add('D2_BFF_SUBMIT_COMMAND', `submits.${intentId}`, `submit ${intentId} has ${commands.length} commands with when = ${intentId}; it needs exactly one.`);
      continue;
    }
    const command = commands[0];
    if (write && command.writes !== write) add('D2_BFF_SUBMIT_WRITE', `endpoints.${command.id}.writes`, `submit ${intentId} writes ${write} in the page draft, and its command writes ${command.writes}.`);
    const pageWrite = d2WriteByKey(context.need.writes, command.writes ?? '');
    if (!pageWrite) continue; // reported by B.4
    const leaves = d2BffValueLeaves(command.input, design);
    const carried = leaves.filter(item => item.leaf.origin?.kind === 'field').flatMap(item => item.leaf.origin!.paths);
    // The contact group the code adds is the channel list, not a field of the related record the form chose.
    const relatedCover = (path: string): boolean => d2RequiredRelationTargets(context.entities[pageWrite.entity], pageWrite.entity).some(rel =>
      rel.via === path && carried.some(origin => entityOf(origin) === rel.to && origin !== `${rel.to}.details.base.contacts`));
    if ((context.entities[pageWrite.entity] as { kind?: string } | undefined)?.kind === 'external') {
      const connectionId = externalConnectionId(context.entities[pageWrite.entity]);
      const unresolved = context.external?.catalogGaps?.[connectionId];
      const gap = explainD2ExternalCall({
        entityId: pageWrite.entity, operation: pageWrite.operation, transitionRef: pageWrite.transitionRef,
        entity: context.entities[pageWrite.entity],
        connections: context.external?.connections ?? [], journeys: context.external?.journeys ?? {},
        catalogText: context.external?.catalogs[connectionId] ?? '',
        unresolved,
      }).gap;
      if (gap) add('D2_EXTERNAL_CALL_UNRESOLVED', `endpoints.${command.id}.writes`, externalCallGapMessage(pageWrite.entity, pageWrite.operation, gap, unresolved?.message));
    }
    const requiredIdentification = personIdentificationInput().filter(leaf => !leaf.optional);
    const inputAsksForPerson = requiredIdentification.length > 0
      && requiredIdentification.every(leaf => command.input.some(row => row.name === leaf.name));
    const registered = pageWrite.operation === 'create'
      ? personsRegisteredOnCreate(context.entities[pageWrite.entity], context.entities, context.registration, () => inputAsksForPerson)
      : [];
    const replacedFk = (token: string): boolean => registered.some(role => role.fkNames.some(fk => token === `${pageWrite.entity}.${fk}` || token.endsWith(`.${fk}`)));
    const editsOfSubmit = (['desktop', 'mobile'] as const).flatMap(device => Object.values(context.drafts[device].organisms)
      .filter(row => row.submits.some(submit => submit.intentId === intentId))
      .flatMap(row => row.edits));
    const asked = pageWrite.operation === 'create'
      ? d2WriteRequiredInput(pageWrite, context.entities, context.external, editsOfSubmit)
      : d2WriteRequiredInput(pageWrite, context.entities, context.external);
    const missing = asked.filter(token => replacedFk(token) ? false : token.includes('.')
      ? !carried.some(origin => covers(origin, token)) && !relatedCover(token) && !objectNodeCarried(token, carried, context.entities)
      : !leaves.some(item => item.leaf.name === token));
    if (missing.length) add('D2_BFF_COMMAND_INPUT', `endpoints.${command.id}.input`, commandInputMessage(command, pageWrite, context, missing));
  }
  // An organism with edits and no submit is not refused: s4f4 counts those. One with submits refuses each edit no command of those submits carries.
  for (const device of ['desktop', 'mobile'] as const) {
    for (const [organismId, row] of Object.entries(context.drafts[device].organisms)) {
      if (!row.edits.length || !row.submits.length) continue;
      const intentIds = new Set(row.submits.map(submit => submit.intentId));
      const formCommands = design.endpoints.filter(endpoint => endpoint.kind === 'cmd' && intentIds.has(endpoint.when));
      const replacedFk = (edit: string): boolean => formCommands.some(command => {
        const pageWrite = d2WriteByKey(context.need.writes, command.writes ?? '');
        if (!pageWrite || pageWrite.operation !== 'create') return false;
        const requiredIdentification = personIdentificationInput().filter(leaf => !leaf.optional);
        const asks = requiredIdentification.length > 0 && requiredIdentification.every(leaf => command.input.some(row => row.name === leaf.name));
        return personsRegisteredOnCreate(context.entities[pageWrite.entity], context.entities, context.registration, () => asks)
          .some(role => role.fkNames.some(fk => edit === `${pageWrite.entity}.${fk}` || edit.endsWith(`.${fk}`)));
      });
      const unsent = row.edits.filter(edit => {
        if (systemFilledPath(context.entities, edit)) return false;
        if ((context.entities[entityOf(edit)] as { kind?: string } | undefined)?.kind === 'external') return false;
        if (replacedFk(edit)) return false;
        return !formCommands.some(command => {
          const carried = d2BffValueLeaves(command.input, design).filter(item => item.leaf.origin?.kind === 'field').flatMap(item => item.leaf.origin!.paths);
          const pageWrite = d2WriteByKey(context.need.writes, command.writes ?? '');
          const relatedCover = (path: string): boolean => !!pageWrite && d2RequiredRelationTargets(context.entities[pageWrite.entity], pageWrite.entity).some(rel =>
            rel.via === path && carried.some(origin => entityOf(origin) === rel.to && origin !== `${rel.to}.details.base.contacts`));
          return carried.some(origin => covers(origin, edit)) || objectNodeCarried(edit, carried, context.entities) || relatedCover(edit);
        });
      });
      const names = formCommands.map(command => command.id).join(', ');
      for (const edit of unsent) {
        add('D2_BFF_FORM_FIELD_UNSENT', `organisms.${organismId}.edits.${edit}`, `organism ${organismId} edits ${edit}, and no command of its submits (${names}) carries it: put ${edit}, as a field origin, in the input of the command whose action changes it.`);
      }
    }
  }
  // B.4 nothing beyond the plan: a command writes what the page may write and serves a submit of this page.
  const allowed = new Set(context.need.writes.flatMap(write => { try { return [d2WriteKey(write)]; } catch { return []; } }));
  for (const endpoint of design.endpoints) {
    if (endpoint.kind === 'cmd') {
      if (!allowed.has(endpoint.writes ?? '')) add('D2_BFF_WRITE_OUTSIDE', `endpoints.${endpoint.id}.writes`, `${endpoint.writes} is not a write of this page in the plan (${[...allowed].join(', ') || 'none'}).`);
      if (!submits.has(endpoint.when)) add('D2_BFF_COMMAND_TRIGGER', `endpoints.${endpoint.id}.when`, `${endpoint.when} is not a submit intent of this page (${[...submits.keys()].join(', ') || 'none'}).`);
    } else if (endpoint.when !== 'onLoad' && endpoint.when !== 'interaction') {
      add('D2_BFF_QUERY_TRIGGER', `endpoints.${endpoint.id}.when`, `a query runs onLoad or on interaction, not ${endpoint.when}.`);
    }
  }

  // B.3 facts of L4: origins exist and some page actor sees them; rules exist; enum literals are values of the field.
  const leafSets = [
    ...design.types.map(type => ({ at: `types.${type.name}`, rows: type.fields })),
    ...design.endpoints.flatMap(endpoint => [{ at: `endpoints.${endpoint.id}.input`, rows: endpoint.input }, { at: `endpoints.${endpoint.id}.output`, rows: endpoint.output }]),
  ];
  for (const set of leafSets) {
    for (const leaf of set.rows) {
      const at = `${set.at}.${leaf.name}`;
      for (const path of leaf.origin?.paths ?? []) {
        const entity = context.entities[entityOf(path)];
        if (!entity || !resolvableFieldPaths(entity).includes(path)) add('D2_BFF_ORIGIN_UNKNOWN', at, `origin ${path} is not a field of the L4 ontology.`);
        else if (!isIdentity(path)) {
          const blind = actors.filter(actor => !aggregateOnlySees(leaf.origin?.kind, path, actor, context.grants));
          if (blind.length) add('D2_BFF_ORIGIN_GRANT', at, `origin ${path} is not visible to ${blind.join(', ')} by its grants.`);
        }
      }
      const ref = parseD2BffType(leaf.type);
      if (ref?.base === 'enum' && leaf.origin?.kind === 'field') {
        const field = fieldAt(context.entities[entityOf(leaf.origin.paths[0])], leaf.origin.paths[0]);
        const values = field?.type === 'enum' ? (field.values ?? []).map(d2EnumValue) : null;
        if (!values) add('D2_BFF_ENUM', at, `${leaf.origin.paths[0]} is not an enum in L4.`);
        else {
          const extra = ref.values.filter(item => !values.includes(item));
          if (extra.length) add('D2_BFF_ENUM', at, `${extra.map(item => `'${item}'`).join(', ')} is not a value of ${leaf.origin.paths[0]} (${values.map(item => `'${item}'`).join(', ')}).`);
        }
      }
    }
  }
  for (const endpoint of design.endpoints) {
    for (const rule of endpoint.rules) if (!(rule in context.rules)) add('D2_BFF_RULE_UNKNOWN', `endpoints.${endpoint.id}.rules`, `rule ${rule} does not exist in the L4 rules.`);
  }
  issues.push(...checkD2BffBindings(design, context));
  // d2_262: a command-input warning is said after B.3 and does not refuse. d2_315: an origin a page actor cannot see refuses.
  for (const warning of warnings) console.warn(`${warning.code} (warning): page ${context.need.pageId} ${warning.message}`);
  const checked = issues as D2BffChecked;
  checked.warnings = warnings;
  return checked;
}

/** Warnings of a design `d2BffApproved` just accepted. Absent when approval threw or never ran. Not stored on the design: the design hash is the design alone. */
const warningsByDesign = new WeakMap<D2BffDesign, D2BffIssue[]>();
export function rememberD2BffWarnings(design: D2BffDesign, warnings: readonly D2BffIssue[]): void {
  warningsByDesign.set(design, [...warnings]);
}
export function d2BffWarningsOf(design: D2BffDesign): D2BffIssue[] {
  return warningsByDesign.get(design) ?? [];
}

export interface D2BffAccess { actors: string[]; grants: string[]; scope: string }

/** Per-route access recorded by `d2BffAccess` on the design the contracts later render: the routes that differ from the page access. */
const writeAccessByDesign = new WeakMap<D2BffDesign, Map<string, D2BffAccess>>();

/** The access object `d2BffAccess` returned, tied to the design that produced it (d2_314 s3c). A hand-built access has no mark. */
const writeAccessByReturned = new WeakMap<D2BffAccess, { design: D2BffDesign; byEndpoint: Map<string, D2BffAccess> }>();

/** Access of one route, when its write names its actors or its records have another scope. Absent keeps the page access. */
export function d2BffWriteAccess(design: D2BffDesign, endpointId: string): D2BffAccess | undefined {
  return writeAccessByDesign.get(design)?.get(endpointId);
}

/**
 * Route access when `access` is the object `d2BffAccess` returned for `design`.
 * A literal access (no mark) returns undefined, and the caller keeps it on every route.
 * A marked access from another design throws: falling back to the page would reopen the write.
 */
export function d2BffMarkedWriteAccess(access: D2BffAccess, design: D2BffDesign, endpointId: string, pageId: string): D2BffAccess | undefined {
  const mark = writeAccessByReturned.get(access);
  if (!mark) return undefined;
  if (mark.design !== design) throw new Error(`D2_BFF_WRITE_ACCESS_DESIGN_MISMATCH: page ${pageId} route ${endpointId}`);
  return mark.byEndpoint.get(endpointId);
}

/**
 * The page access, as a query states it: page actors, their grants over the entities the endpoints touch, the scope.
 * A command that fulfills a needs write takes that write's actors and the grants of those roles on the write entity.
 * A grant whose disclosure mode is `aggregateOnly` never enters a write route (same mark as the route grant rule).
 * The scope is per route, by the records it returns or writes (`routeScope`); with none reached by a grant, the access keeps its own.
 */
export function d2BffAccess(design: D2BffDesign, need: D2NeedPage, grants: readonly D2Grant[]): D2BffAccess {
  const touched = new Set<string>();
  for (const endpoint of design.endpoints) {
    if (endpoint.writes) touched.add(entityOf(endpoint.writes));
    for (const item of [...d2BffValueLeaves(endpoint.input, design), ...d2BffValueLeaves(endpoint.output, design)]) for (const path of item.leaf.origin?.paths ?? []) touched.add(entityOf(path));
  }
  const page = accessOf(need.actors, grants.filter(grant => grant.entityRefs.some(id => touched.has(id))), need);
  const byEndpoint = new Map<string, D2BffAccess>();
  for (const endpoint of design.endpoints) {
    const write = endpoint.kind === 'cmd' && endpoint.writes ? d2WriteByKey(need.writes, endpoint.writes) : undefined;
    let access = page;
    if (write?.actors) {
      const onEntity = grants.filter(grant => grant.entityRefs.includes(write.entity) && grant.disclosure.mode !== 'aggregateOnly');
      access = { ...accessOf(write.actors, onEntity, need), actors: write.actors };
    }
    const usable = write?.actors ? grants.filter(grant => grant.disclosure.mode !== 'aggregateOnly') : grants;
    const scope = routeScope(endpoint, design, access.actors, usable, access.scope);
    if (scope && scope !== access.scope) access = { ...access, scope };
    if (access !== page) byEndpoint.set(endpoint.id, access);
  }
  writeAccessByDesign.set(design, byEndpoint);
  writeAccessByReturned.set(page, { design, byEndpoint });
  return page;
}

/** The records a route returns: the root of each output leaf, looking inside a type that has no root of its own. */
function outputRoots(rows: readonly D2BffLeaf[], design: Pick<D2BffDesign, 'types'>, seen: ReadonlySet<string> = new Set()): string[] {
  return rows.flatMap(leaf => {
    const ref = parseD2BffType(leaf.type);
    if (ref?.base !== 'ref') return leaf.origin?.kind === 'field' ? leaf.origin.paths.map(entityOf) : [];
    const root = d2BffTypeRoot(ref.ref, design);
    if (root) return [root];
    if (seen.has(ref.ref)) return [];
    return outputRoots(design.types.find(item => item.name === ref.ref)?.fields ?? [], design, new Set([...seen, ref.ref]));
  });
}

/**
 * The scope of the access to what the route returns or writes, the most restrictive one: any mode other than
 * `organization` is more restrictive than it. The scope the route already had (`current`), when among the modes found and
 * not `organization`, is kept. A record only read to compose another is no root. Undefined: no grant reaches a root.
 */
function routeScope(endpoint: D2BffEndpoint, design: D2BffDesign, actors: readonly string[], grants: readonly D2Grant[], current?: string): string | undefined {
  const roots = new Set([...outputRoots(endpoint.output, design), ...(endpoint.writes ? [entityOf(endpoint.writes)] : [])]);
  const modes = grants.filter(grant => actors.includes(grant.actorRef) && grant.entityRefs.some(id => roots.has(id)))
    .flatMap(grant => (grant.dataScope?.mode ? [grant.dataScope.mode] : []));
  if (current && current !== 'organization' && modes.includes(current)) return current;
  return modes.find(mode => mode !== 'organization') ?? modes[0];
}

function accessOf(actors: readonly string[], grants: readonly D2Grant[], need: D2NeedPage): D2BffAccess {
  const chosen = grants.filter(grant => actors.includes(grant.actorRef));
  return { actors: [...actors], grants: [...new Set(chosen.map(item => item.grantId))], scope: chosen[0]?.dataScope?.mode || (need.reads[0]?.scope ?? 'organization') };
}

/** The entities a page touches (reads, writes, drafted paths), as the prompt of A reads them, and the rule texts that reach them. */
export function d2BffL4Slice(entities: Record<string, Ns5OntologyAnyEntity>, rules: Record<string, string>, need: D2NeedPage, drafts: readonly D2Page11Needs[], grants?: readonly PathGrant[]): { entities: Record<string, unknown>; rules: Record<string, string> } {
  const touched = new Set<string>([...need.reads.map(read => read.entity), ...need.writes.map(write => write.entity)]);
  for (const draft of drafts) for (const row of Object.values(draft.organisms)) for (const path of [...row.reads, ...row.edits]) touched.add(entityOf(path));
  const linkedBy = (entity: Ns5OntologyAnyEntity | undefined): string[] => {
    const view = entity as { rules?: string[]; transitions?: Array<{ ruleRefs?: string[] }> } | undefined;
    return [...(view?.rules ?? []), ...(view?.transitions ?? []).flatMap(item => item.ruleRefs ?? [])];
  };
  const linkedAnywhere = new Set(Object.values(entities).flatMap(linkedBy));
  const reached = new Set<string>();
  const out: Record<string, unknown> = {};
  for (const entityId of [...touched].sort()) {
    const entity = entities[entityId];
    if (!entity) continue;
    for (const rule of linkedBy(entity)) reached.add(rule);
    const view = entity as {
      title?: string; description?: string; displayField?: string;
      capabilities?: Record<string, string>;
      relationships?: Record<string, { to?: string; via?: string; cardinality?: string; required?: unknown }>;
      transitions?: Array<{ transitionId?: string; from?: string[]; to?: string; by?: string[]; payload?: string[]; ruleRefs?: string[]; description?: string }>;
      record?: { fields?: Record<string, SliceField> };
      rules?: string[];
    };
    const fields: Array<Record<string, unknown>> = [];
    const walk = (rows: Record<string, SliceField> | undefined, prefix: string): void => {
      for (const [key, field] of Object.entries(rows ?? {})) {
        const path = `${prefix}.${key}`;
        if (field.fields) { walk(field.fields, path); continue; }
        if (grants && field.derived === true && !derivedPathStays(path, need.actors, grants)) continue;
        fields.push({
          path, type: field.type ?? '', ...(field.required ? { required: true } : {}), ...(field.derived ? { derived: true } : {}),
          ...(filledOutsideForm(field.filledBy) ? { filledBy: field.filledBy } : {}),
          ...(field.values?.length ? { values: field.values.map(d2EnumValue) } : {}),
          ...(field.min !== undefined ? { min: field.min } : {}), ...(field.max !== undefined ? { max: field.max } : {}), ...(field.maxLength !== undefined ? { maxLength: field.maxLength } : {}),
          ...(field.title ? { title: field.title } : {}), ...(field.description ? { description: field.description } : {}),
          ...(field.type === 'object' && field.of && field.of in mdmTypeTable()
            // A field the platform fills is read, never typed: its parts stay out.
            ? { ...(systemFilledPath(entities, path) ? {} : { shape: mdmShape(field.of) }), ...(field.collection ? { collection: true } : {}) } : {}),
        });
      }
    };
    if (view.record?.fields) walk(view.record.fields, entityId);
    else for (const path of resolvableFieldPaths(entity).slice(1)) fields.push({ path });
    const platformRules = platformRulesOf(view.rules ?? []);
    out[entityId] = {
      title: view.title ?? '', description: view.description ?? '', displayField: view.displayField ?? '', fields,
      transitions: (view.transitions ?? []).map(item => ({ transitionId: item.transitionId, from: item.from, to: item.to, by: item.by, payload: item.payload ?? [], ruleRefs: item.ruleRefs ?? [], description: item.description ?? '' })),
      relationships: Object.values(view.relationships ?? {}).map(rel => ({ to: rel.to, via: rel.via, cardinality: rel.cardinality, required: Boolean(rel.required) })),
      capabilities: view.capabilities ?? {},
      rules: view.rules ?? [],
      ...(Object.keys(platformRules).length ? { platformRules } : {}),
      ...(declaresLinkContact(entity) ? { contactChannel: contactChannelInputFields() } : {}),
    };
  }
  // A rule no entity links (a calculation, a registration rule) still binds what the page shows or writes.
  for (const rule of Object.keys(rules)) if (!linkedAnywhere.has(rule)) reached.add(rule);
  return { entities: out, rules: Object.fromEntries([...reached].filter(id => id in rules).sort().map(id => [id, rules[id]])) };
}

interface SliceField { type?: string; required?: boolean; derived?: boolean; filledBy?: FilledBy; title?: string; description?: string; min?: number; max?: number; maxLength?: number; values?: Array<string | { value: string }>; of?: string; collection?: boolean; fields?: Record<string, SliceField> }

/** Scalar paths the ontology lists under an object node, at any depth. Undefined when `path` is not an object node. */
function ontologyLeaves(entity: Ns5OntologyAnyEntity | undefined, path: string): string[] | undefined {
  const field = fieldAt(entity, path);
  if (!field?.fields) return undefined;
  const out: string[] = [];
  const walk = (prefix: string, fields: Record<string, SliceField>): void => {
    for (const [name, child] of Object.entries(fields)) {
      const childPath = `${prefix}.${name}`;
      if (child.fields) walk(childPath, child.fields);
      else out.push(childPath);
    }
  };
  walk(path, field.fields);
  return out;
}

/**
 * A read is covered when some origin covers the path, or when the path is an ontology object node and every leaf under
 * it (derived included) is covered. One leaf never covers its parent.
 */
export function d2ReadCovered(path: string, origins: readonly string[], entities: Record<string, Ns5OntologyAnyEntity>): boolean {
  if (origins.some(origin => covers(origin, path))) return true;
  const leaves = ontologyLeaves(entities[entityOf(path)], path);
  return !!leaves?.length && leaves.every(leaf => origins.some(origin => covers(origin, leaf)));
}

/** d2_266: a command input token that is an ontology object node (a collection or not) is carried by at least one leaf under it. */
function objectNodeCarried(token: string, carried: readonly string[], entities: Record<string, Ns5OntologyAnyEntity>): boolean {
  const leaves = ontologyLeaves(entities[entityOf(token)], token);
  return !!leaves?.length && leaves.some(leaf => carried.some(origin => origin.startsWith(`${token}.`) && covers(origin, leaf)));
}

/**
 * Whether one field path is required in L4. The leaf, and a relationship whose `via` is the path, need
 * `required: true`. A parent group blocks only when it says `required: false` (d2_312 s1c): a missing key is not optional.
 * Null when the path is not a field of the entity, so the origin gate still names it.
 */
function l4FieldPathRequired(entitiesOf: Record<string, Ns5OntologyAnyEntity>, path: string): boolean | null {
  const entity = entitiesOf[entityOf(path)] as { record?: { fields?: Record<string, SliceField> }; relationships?: Record<string, { via?: string; required?: unknown }> } | undefined;
  const parts = path.split('.').slice(1);
  if (!entity?.record?.fields || !parts.length) return null;
  let fields: Record<string, SliceField> | undefined = entity.record.fields;
  let prefix = entityOf(path);
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    const field: SliceField | undefined = fields?.[part];
    if (!field) return null;
    prefix = `${prefix}.${part}`;
    const parent = index < parts.length - 1;
    if (parent ? field.required === false : field.required !== true) return false;
    for (const rel of Object.values(entity.relationships ?? {})) {
      if (rel.via === prefix && rel.required !== true) return false;
    }
    fields = field.fields;
  }
  return true;
}

/** True when the output leaf is optional, false when every path is required, null when a path is not in L4. */
function l4OutputFieldOptional(entitiesOf: Record<string, Ns5OntologyAnyEntity>, paths: readonly string[]): boolean | null {
  if (!paths.length) return null;
  let optional = false;
  for (const path of paths) {
    const required = l4FieldPathRequired(entitiesOf, path);
    if (required === null) return null;
    if (!required) optional = true;
  }
  return optional;
}

export function fieldAt(entity: Ns5OntologyAnyEntity | undefined, path: string): SliceField | undefined {
  let fields = (entity as { record?: { fields?: Record<string, SliceField> } } | undefined)?.record?.fields;
  const parts = path.split('.').slice(1);
  let field: SliceField | undefined;
  for (const part of parts) {
    field = fields?.[part];
    if (!field) return undefined;
    fields = field.fields;
  }
  return field;
}

function granted(path: string, actors: readonly string[], grants: readonly D2Grant[]): boolean {
  return actors.some(actor => pageActorsSeePath(path, [actor], grants));
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

/** B over the links (d2_75): only facts. Whether a reload or a link is the best one is the design's. */
function checkD2BffBindings(design: D2BffDesign, context: D2BffCheckContext): D2BffIssue[] {
  const issues: D2BffIssue[] = [];
  const add = (code: string, path: string, message: string): void => { issues.push({ code, path, message: `${path}: ${message}` }); };
  const organisms = new Set((['desktop', 'mobile'] as const).flatMap(device => Object.keys(context.page11[device].organisms)));
  const readers = new Set<string>();
  const selectors = new Set<string>();
  for (const device of ['desktop', 'mobile'] as const) {
    for (const [id, row] of Object.entries(context.drafts[device].organisms)) {
      if (d2FedReads(row).length) readers.add(id);
      if (row.selects) selectors.add(id);
    }
  }
  const endpoint = (id: string) => design.endpoints.find(item => item.id === id);
  const outputRef = (value: string, at: string): void => {
    const dot = value.indexOf('.');
    const found = dot > 0 ? endpoint(value.slice(0, dot)) : undefined;
    if (!found || !found.output.some(leaf => leaf.name === value.slice(dot + 1))) add('D2_BFF_BINDING_REF', at, `${value} is not <endpointId>.<output key> of an endpoint of the page.`);
  };
  const query = (id: string, at: string): void => {
    if (endpoint(id)?.kind !== 'qry') add('D2_BFF_BINDING_QUERY', at, `${id} is not a query of the page.`);
  };
  // d2_80: an organism may have one or more sources; two identical rows count once.
  const bound = new Map<string, Set<string>>();
  design.bindings.organisms.forEach((row, index) => {
    const at = `bindings.organisms.${index}`;
    if (!organisms.has(row.organism)) add('D2_BFF_BINDING_ORGANISM', at, `organism ${row.organism} is not on the page.`);
    bound.set(row.organism, (bound.get(row.organism) ?? new Set<string>()).add(row.reads));
    outputRef(row.reads, `${at}.reads`);
  });
  for (const id of readers) {
    if (!bound.get(id)?.size) add('D2_BFF_BINDING_ORGANISM', `bindings.organisms.${id}`, `organism ${id} reads and has no source in bindings.organisms.`);
  }
  design.bindings.commands.forEach((row, index) => {
    const at = `bindings.commands.${index}`;
    if (endpoint(row.endpoint)?.kind !== 'cmd') add('D2_BFF_BINDING_COMMAND', at, `${row.endpoint} is not a command of the page.`);
    row.refreshes.forEach((id, position) => query(id, `${at}.refreshes.${position}`));
  });
  const selecting = new Set<string>();
  design.bindings.selections.forEach((row, index) => {
    const at = `bindings.selections.${index}`;
    selecting.add(row.organism);
    if (!organisms.has(row.organism)) add('D2_BFF_BINDING_ORGANISM', at, `organism ${row.organism} is not on the page.`);
    if ('query' in row.via) query(row.via.query, `${at}.via`);
    else outputRef(row.via.list, `${at}.via`);
  });
  for (const id of selectors) if (!selecting.has(id)) add('D2_BFF_BINDING_SELECTION', `bindings.selections.${id}`, `organism ${id} selects and has no row in bindings.selections.`);
  const steps = new Set(d2PageJourneySteps(context.need, context.menu));
  design.bindings.journeys.forEach((row, index) => {
    const at = `bindings.journeys.${index}`;
    if (!steps.has(row.step)) add('D2_BFF_BINDING_STEP', at, `${row.step} is not a journey step of this page (${[...steps].join(', ') || 'none'}).`);
    for (const id of row.organisms) if (!organisms.has(id)) add('D2_BFF_BINDING_ORGANISM', `${at}.organisms`, `organism ${id} is not on the page.`);
    for (const id of row.endpoints) if (!endpoint(id)) add('D2_BFF_BINDING_REF', `${at}.endpoints`, `${id} is not an endpoint of the page.`);
    // continuesIn names a page the menu links to this step's journey. Any other page of the menu is refused.
    if (row.continuesIn) {
      const journeyId = row.step.split('/')[0];
      const accepted = context.menu.meta?.journeys?.[journeyId] ?? [];
      if (!accepted.includes(row.continuesIn)) add('D2_BFF_BINDING_PAGE', `${at}.continuesIn`, `${row.step} continues in ${row.continuesIn}, which is not a page of journey ${journeyId} (${accepted.join(', ') || 'none'}).`);
    }
  });
  // A write line split by its calls is its own action: each of its steps lists the command of that line.
  const submitByWrite = new Map([...d2PageSubmits(context)].map(([intent, write]) => [write, intent]));
  for (const write of context.need.writes) {
    if (!(write.calls ?? []).length) continue;
    let key = '';
    try { key = d2WriteKey(write); } catch { continue; }
    const intent = submitByWrite.get(key) ?? '';
    // d2_217: a call line this page does not submit belongs to the page that sends it.
    if (!intent) continue;
    const command = design.endpoints.find(item => item.kind === 'cmd' && item.when === intent);
    const stepIds = (write.from ?? []).flatMap(item => item.startsWith('journey:') ? [item.slice('journey:'.length)] : []);
    for (const step of stepIds) {
      const bound = design.bindings.journeys.find(item => item.step === step);
      if (!command || !bound?.endpoints.includes(command.id)) {
        add('D2_BFF_BINDING_STEP', `bindings.journeys.${step}`, `${step} is the step of write ${key} and must list its command${command ? ` ${command.id}` : ''} in endpoints.`);
      }
    }
  }
  // d2_78: every endpoint has a destination, declared, never deduced by key or type.
  const sources = new Set(design.bindings.organisms.map(row => row.reads));
  design.bindings.updates.forEach((row, index) => {
    const at = `bindings.updates.${index}`;
    if (!endpoint(row.endpoint)) add('D2_BFF_BINDING_REF', `${at}.endpoint`, `${row.endpoint} is not an endpoint of the page.`);
    if (!sources.has(row.state)) add('D2_BFF_BINDING_UPDATE', `${at}.state`, `${row.state} is not a source in bindings.organisms; an update lands in a state an organism reads.`);
  });
  const updated = new Set(design.bindings.updates.map(row => row.endpoint));
  const refreshing = new Set(design.bindings.commands.filter(row => row.refreshes.length).map(row => row.endpoint));
  for (const item of design.endpoints) {
    // A query whose own output an organism reads already lands in that state.
    const bound = [...sources].some(ref => ref.split('.')[0] === item.id);
    if (item.kind === 'cmd' && !updated.has(item.id) && !refreshing.has(item.id)) add('D2_BFF_DESTINATION', `endpoints.${item.id}`, `command ${item.id} has no destination: declare where its output lands (bindings.updates) or what it reloads (bindings.commands.refreshes).`);
    if (item.kind === 'qry' && item.when === 'interaction' && !updated.has(item.id) && !bound) add('D2_BFF_DESTINATION', `endpoints.${item.id}`, `query ${item.id} has no destination: declare the state it changes (bindings.updates) or bind an organism to its output.`);
  }
  return issues;
}
