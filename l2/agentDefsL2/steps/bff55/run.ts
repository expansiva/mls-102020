/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/run.ts" enhancement="_blank"/>

import type { PlanPage } from '/_102035_/l2/solution/plan/types.js';
import { displayPath, readJson, readSourceText, writeJson, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { IMPROVE_NOTES_SCHEMA_PROPERTY, originalRequestOf, withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import type { D2CatalogGap, D2RunIdentity } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { readD2Input, readD2InputBundle, assertD2InputSourcesStable } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2WriteByKey, d2WriteKey } from '/_102020_/l2/helpers/defsInput/writeKey.js';
import { d2Page11Base, parseD2Page11Definition, type D2Page11Definition, type D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { buildD2Page11Needs, type D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import {
  addD2RecordVersion, buildD2BffDesign, checkD2Bff, d2BffAccess, d2BffWarningsOf, d2ContractsTypeName, d2CoverageObligation, d2BffL4Slice, d2MenuPages, d2PageJourneySteps, d2PageSubmits, d2WriteRequiredInput, normalizeD2BffDesign, rememberD2BffWarnings, D2_BFF_TYPE_PATTERN, D2_BFF_UPDATE_MODES,
  type D2BffDesign, type D2BffIssue, type D2BffNormalizeFacts, type D2Grant, type D2Menu, type D2NeedPage,
} from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import type { D2ExternalCallSources } from '/_102020_/l2/helpers/defsInput/operationSemantics.js';
import type { D2PageRefusal } from '/_102020_/l2/agentDefsL2/helpers/d2PageSettle.js';
import { d2SharedDeriveIssues, deriveD2Shared } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import { d2JourneyUnserved } from '/_102020_/l2/agentDefsL2/helpers/d2SharedV2.js';
import { readD2PagesReceipt, isD2DraftPage } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import type { D2FieldOriginRecord } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';
import { readPageL4Changes, type D2L4Change } from '/_102020_/l2/agentDefsL2/helpers/l4Changes.js';

export const D2_BFF_VERSION = '2026-10-04-agent-defs-l2-bff-v2' as const;
export const D2_BFF_REFUSAL_VERSION = '2026-10-04-agent-defs-l2-bff-refusal' as const;
export const D2_BFF_PROMPT_LIMIT_CHARS = 640_000;
export const D2_BFF_SYSTEM_PREFIX = `<!-- modelType: reasoning -->
<!-- reasoningEffort: medium -->
<!-- x-tool-strict: true -->`;

/** What the pages50 receipt says about where a required create field the form does not edit comes from (d2_286). */
export type D2BffFieldOrigin = Pick<D2FieldOriginRecord, 'pageField' | 'origin' | 'reason'>;

export interface D2BffContext {
  identity: D2RunIdentity;
  inputHash: string;
  pageId: string;
  userLanguage: string;
  page11: Record<D2Page11Device, D2Page11Definition>;
  page11Text: Record<D2Page11Device, string>;
  drafts: Record<D2Page11Device, D2Page11Needs>;
  draftText: Record<D2Page11Device, string>;
  need: D2NeedPage;
  menu: D2Menu;
  entities: Record<string, Ns5OntologyAnyEntity>;
  grants: D2Grant[];
  rules: Record<string, string>;
  /** The L4 journeys the menu links to this page. */
  journeys: Array<{ journeyId: string; business: unknown }>;
  /** Connection calls for `external` writes. Absent in callers that only build the prompt slice. */
  external?: D2ExternalCallSources;
  prompt: string;
  /** The design approved before, when the page is redone (d2_71). */
  approved: D2BffDesign | null;
  /** d2_286: the origins the pages50 receipt of this page recorded. Absent when it recorded none: nothing of it reaches the prompt. */
  fieldOrigins?: D2BffFieldOrigin[];
  /** Module journeys and needs pages. Absent, a create keeps the fk the answer wrote (d2_317). */
  registration?: D2BffNormalizeFacts['registration'];
  /** d2_380: the user's original request. Outside `unitInput`. Absent when the module has none. */
  request?: string;
  /** d2_393: the page of `frontend_web.json`. Absent on a module planned in the pool. */
  plan?: PlanPage;
  /** d2_398: the actors of the page who are a record of the module. Absent when none is. */
  actorPersons?: D2BffActorPerson[];
  /** d2_397: the contract on disk of a changed page that has no approved design. Outside `unitInput`. */
  previousContract?: string;
  /** L4 changes the page task names. Absent or empty: the prompt carries no `changes`. Outside `unitInput`. */
  l4Changes?: D2L4Change[];
}

/** The record the signed-in person of an actor is. */
export interface D2BffActorPerson { actor: string; entity: string; description: string }

export interface D2BffReceipt {
  schemaVersion: typeof D2_BFF_VERSION;
  project: number;
  module: string;
  pageId: string;
  inputHash: string;
  unitInputHash: string;
  promptHash: string;
  promptChars: number;
  repairPromptChars: number;
  designHash: string;
  /** Present only when the check warned. An older receipt without the field means no warning. */
  warnings?: Array<Pick<D2BffIssue, 'code' | 'path' | 'message'>>;
}

export function bffDesignInfo(identity: D2RunIdentity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/bff`, shortName: pageId, extension: '.json' };
}
export function bffReceiptInfo(identity: D2RunIdentity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/bff55`, shortName: pageId, extension: '.json' };
}
function page11Info(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web/${device}/page11`, shortName: pageId, extension: '.defs.ts' };
}
function draftInfo(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/page11Needs`, shortName: `${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}`, extension: '.json' };
}

/** The page grants as the prompt reads them: page actors only. */
function pageGrants(context: Pick<D2BffContext, 'grants' | 'need'>): unknown[] {
  return context.grants.filter(grant => context.need.actors.includes(grant.actorRef)).map(grant => ({
    grantId: grant.grantId, actor: grant.actorRef, entityRefs: grant.entityRefs, dataScope: grant.dataScope?.mode ?? '',
    ...(grant.dataScope?.anchorEntity ? { anchorEntity: grant.dataScope.anchorEntity } : {}),
    disclosure: grant.disclosure.mode, ...(grant.disclosure.allowedFields ? { allowedFields: grant.disclosure.allowedFields } : {}),
    ...(grant.disclosure.deniedFields?.length ? { deniedFields: grant.disclosure.deniedFields } : {}),
  }));
}

function pageWrites(need: D2NeedPage): Array<{ key: string; operation: string; transitionRef?: string }> {
  return need.writes.flatMap(write => {
    try { return [{ key: d2WriteKey(write), operation: write.operation, ...(write.transitionRef ? { transitionRef: write.transitionRef } : {}) }]; } catch { return []; }
  });
}

const BFF_PLAN_HOW = 'What was decided for this page. The query of a `see` takes every row the `see` `informs` as a filter or a search, even when the page does not mention it; `order` is the order it returns. A command takes what its act `informs`, plus what the write asks for. When one command serves two acts, it asks as required only what every one of them requires, so that each act can be done alone. A list that points to another record brings the field that names it. A field with "shape" keeps its parts: never a yes or no in its place, and never an invented value for a part. "actorPersons" says which record the signed-in person is; the session gives it. The act that registers a contact takes it as "contacts", in the parts of "contactChannel", never the summary that a read returns; the act that ends one takes its value as text. "platformRules" is what the platform does by itself.';

const BFF_PREVIOUS_HOW = 'previousContract is the contract of this page before the change. Keep the route ids, the type names and the field names of everything the change does not reach.';

const BFF_CHANGES_HOW = 'changes gives what the L4 said before and what it says after. The current contract is previousContract, or approved. Change in it only what repeats the before or must obey the after. Add an added rule to the rules of each route that obeys it, and say in the route what it does. Put an added field in the output of each route that brings its record, when plan.shows lists it, and in the input of the command whose act in plan.does informs it. Take a removed item out of every route, with what it said. Copy every other route, type and sentence word for word.';

/** The instruction of the page, as receipt and recorded answer prove it: `prompt.md`, and with a plan also the text that goes with the plan. */
export function d2BffPromptHash(context: Pick<D2BffContext, 'prompt' | 'plan'>): Promise<string> {
  return sha256Text(context.plan ? `${context.prompt}\n${BFF_PLAN_HOW}` : context.prompt);
}

/** Everything A reads except the prompt text: its hash decides reuse. */
function unitInput(context: D2BffContext): Record<string, unknown> {
  const pageOf = (device: D2Page11Device) => ({
    intent: context.page11[device].intent,
    sections: context.page11[device].sections.map(section => ({ id: section.id, priority: section.priority, purpose: section.purpose, organisms: section.organisms })),
    organisms: context.page11[device].organisms,
  });
  return {
    pageId: context.pageId,
    // d2_393: only a page planned in `frontend_web.json` has the key.
    ...(context.plan ? { plan: { explain: context.plan.explain, shows: context.plan.shows, does: context.plan.does, how: BFF_PLAN_HOW } } : {}),
    userLanguage: context.userLanguage,
    actors: context.need.actors,
    page11: { desktop: pageOf('desktop'), mobile: pageOf('mobile') },
    page11Needs: { desktop: context.drafts.desktop.organisms, mobile: context.drafts.mobile.organisms },
    writes: pageWrites(context.need),
    submits: [...d2PageSubmits(context)].map(([intent, write]) => ({ intent, write })),
    l4: d2BffL4Slice(context.entities, context.rules, context.need, [context.drafts.desktop, context.drafts.mobile], context.grants),
    coverage: d2CoverageObligation([context.drafts.desktop, context.drafts.mobile], context.entities),
    journeys: context.journeys,
    journeySteps: d2PageJourneySteps(context.need, context.menu),
    menuPages: d2MenuPages(context.menu),
    grants: pageGrants(context),
    ...(context.actorPersons?.length ? { actorPersons: context.actorPersons } : {}),
    // Only when the page had an origin to record: no key at all otherwise, so the hash and the prompt stay what they were.
    ...(context.fieldOrigins?.length ? { fieldOrigins: context.fieldOrigins } : {}),
  };
}

export async function bffUnitInputHash(context: D2BffContext): Promise<string> {
  return sha256Text(JSON.stringify(unitInput(context)));
}

/** One row per organism that binds the submit. Outside `unitInput`: the reuse hash is that object, and this must not reopen approved pages. */
function submitAsksOf(context: D2BffContext): Array<{ intentId: string; organism: string; writes: string; asks: string[]; formEdits: string[] }> {
  const rows: Array<{ intentId: string; organism: string; writes: string; asks: string[]; formEdits: string[] }> = [];
  for (const device of ['desktop', 'mobile'] as const) {
    for (const [organism, draft] of Object.entries(context.drafts[device].organisms)) {
      for (const submit of draft.submits) {
        const row = rows.find(item => item.intentId === submit.intentId && item.organism === organism);
        if (row) {
          if (!row.writes) row.writes = submit.write;
          for (const edit of draft.edits) if (!row.formEdits.includes(edit)) row.formEdits.push(edit);
        } else {
          rows.push({ intentId: submit.intentId, organism, writes: submit.write, asks: [], formEdits: [...draft.edits] });
        }
      }
    }
  }
  for (const [intentId, write] of d2PageSubmits(context)) {
    if (!rows.some(row => row.intentId === intentId)) rows.push({ intentId, organism: '', writes: write, asks: [], formEdits: [] });
  }
  for (const row of rows) {
    const editsOfSubmit = (['desktop', 'mobile'] as const).flatMap(device => Object.values(context.drafts[device].organisms)
      .filter(draft => draft.submits.some(submit => submit.intentId === row.intentId))
      .flatMap(draft => draft.edits));
    const pageWrite = d2WriteByKey(context.need.writes, row.writes);
    row.asks = pageWrite
      ? pageWrite.operation === 'create'
        ? d2WriteRequiredInput(pageWrite, context.entities, context.external, editsOfSubmit)
        : d2WriteRequiredInput(pageWrite, context.entities, context.external)
      : [];
  }
  return rows;
}

export function buildD2BffPrompt(context: D2BffContext, repair?: { diagnostic: string; previous: unknown }): { systemPrompt: string; humanPrompt: string; chars: number } {
  const systemPrompt = `${D2_BFF_SYSTEM_PREFIX}\n\n${context.prompt}`;
  const humanPrompt = JSON.stringify({ ...unitInput(context), submitAsks: submitAsksOf(context), ...(context.request ? { request: context.request } : {}), ...((context.approved || context.previousContract) && context.l4Changes?.length ? { changes: context.l4Changes, changesHow: BFF_CHANGES_HOW } : {}), ...(context.previousContract ? { previousContract: context.previousContract, previousContractHow: BFF_PREVIOUS_HOW } : {}), approved: context.approved, repair: repair ?? null });
  const chars = systemPrompt.length + humanPrompt.length;
  if (chars > D2_BFF_PROMPT_LIMIT_CHARS) throw new Error(`D2_BFF_PROMPT_LIMIT: ${chars}`);
  return { systemPrompt, humanPrompt, chars };
}

/**
 * The tool schema says what the parser requires, no more and no less (d2_74). The host fills every property, so an
 * optional closed list carries the neutral '' (a page without writes gets [''], never a free string).
 */
export function bffSchemaFor(context: D2BffContext): Record<string, unknown> {
  const slice = d2BffL4Slice(context.entities, context.rules, context.need, [context.drafts.desktop, context.drafts.mobile], context.grants);
  const paths = Object.values(slice.entities).flatMap(entity => ((entity as { fields: Array<{ path: string }> }).fields).map(field => field.path));
  const branches = new Set<string>();
  for (const path of paths) { const parts = path.split('.'); for (let i = 2; i < parts.length; i += 1) branches.add(parts.slice(0, i).join('.')); }
  const enumOf = (values: readonly string[]) => (values.length ? { type: 'string', enum: [...new Set(values)] } : { type: 'string' });
  const optionalEnum = (values: readonly string[]) => ({ type: 'string', enum: ['', ...new Set(values)] });
  const say = (description: string, schema: Record<string, unknown>) => ({ description, ...schema });
  const endpointId = say('Id of an endpoint of this design.', { type: 'string' });
  const submits = [...d2PageSubmits(context).keys()];
  const organisms = [...new Set([...Object.keys(context.page11.desktop.organisms), ...Object.keys(context.page11.mobile.organisms)])];
  const organismId = say('Id of an organism of this page.', enumOf(organisms));
  const origin = row(['kind', 'paths'], {
    kind: say('field: the value of exactly one path; aggregate: a value computed from one or more paths (a count, sum or total); context: the signed-in actor.', { type: 'string', enum: ['field', 'aggregate', 'context'] }),
    paths: say('Entity paths this origin uses: exactly one for field, one or more for aggregate, none for context.', { type: 'array', items: enumOf([...paths, ...branches]) }),
  });
  // Strict hosts keep origin required and accept null on a leaf that names a type (anyOf with { type: 'null' }).
  const originOrNull = say('Where a value leaf comes from; null when the leaf names a type whose fields carry the origins.', { anyOf: [origin, { type: 'null' }] });
  const leaf = row(['name', 'type', 'origin'], {
    name: say('Field name; the parser lower-camel-cases it.', { type: 'string' }),
    type: say('string, number, boolean, a named type, a union of literals, or a list of those.', { type: 'string', pattern: D2_BFF_TYPE_PATTERN }),
    optional: say('True when the caller may omit the value.', { type: 'boolean' }),
    paginated: say('True when a named type or a list is a paged list.', { type: 'boolean' }),
    origin: originOrNull,
  });
  const bindings = row(['organisms', 'commands', 'selections', 'journeys', 'updates'], {
    updates: say('How a command changes a state the page already holds.', { type: 'array', items: row(['endpoint', 'state', 'mode'], {
      endpoint: endpointId,
      state: say('Output key the update changes, as endpoint.field.', { type: 'string', pattern: '^[a-z][A-Za-z0-9]*\\.[a-z][A-Za-z0-9]*$' }),
      mode: say('replace, append, upsert or remove.', { type: 'string', enum: [...D2_BFF_UPDATE_MODES] }),
    }) }),
    organisms: say('Organism fed by one output key.', { type: 'array', items: row(['organism', 'reads'], {
      organism: organismId,
      reads: say('Output key the organism shows, as endpoint.field.', { type: 'string', pattern: '^[a-z][A-Za-z0-9]*\\.[a-z][A-Za-z0-9]*$' }),
    }) }),
    commands: say('Command and the endpoints it refreshes.', { type: 'array', items: row(['endpoint', 'refreshes'], {
      endpoint: endpointId,
      refreshes: say('Endpoint ids the command reloads.', { type: 'array', items: { type: 'string' } }),
    }) }),
    selections: say('Organism whose choice feeds another read.', { type: 'array', items: row(['organism', 'via'], {
      organism: organismId,
      via: say('How the selection is read.', row(['kind', 'ref'], {
        kind: say('query for an endpoint, list for an output key.', { type: 'string', enum: ['query', 'list'] }),
        ref: say('Endpoint id when kind is query, or endpoint.field when kind is list.', { type: 'string' }),
      })),
    }) }),
    journeys: say('Journey step served by this page.', { type: 'array', items: row(['step', 'organisms', 'endpoints'], {
      step: say('Journey step id from the page need.', enumOf(d2PageJourneySteps(context.need, context.menu))),
      organisms: say('Organism ids that serve this step.', { type: 'array', items: enumOf(organisms) }),
      endpoints: say('Endpoint ids that serve this step.', { type: 'array', items: { type: 'string' } }),
      continuesIn: say('Page id where the journey continues, or empty when the step ends here.', optionalEnum(d2ContinuesInPages(context))),
    }) }),
  });
  return row(['types', 'endpoints', 'bindings', 'notes'], {
    types: say('Named types the endpoints cite.', { type: 'array', items: row(['name', 'fields'], {
      name: say('Type name; the parser Pascal-cases it.', { type: 'string' }),
      description: say('Sentence stored on the named type.', { type: 'string' }),
      fields: say('Leaves of the named type.', { type: 'array', items: leaf }),
    }) }),
    endpoints: say('Queries and commands of the page.', { type: 'array', items: row(['id', 'kind', 'when', 'input', 'output', 'rules', 'jsdoc'], {
      id: say('Endpoint id; the parser lower-camel-cases it.', { type: 'string' }),
      kind: say('qry for a read, cmd for a write.', { type: 'string', enum: ['qry', 'cmd'] }),
      when: say('onLoad, interaction, or the id of the submit this command serves (one command per submit).', enumOf(['onLoad', 'interaction', ...submits])),
      writes: say('Write key of a command, or empty for a query.', optionalEnum(pageWrites(context.need).map(item => item.key))),
      input: say('What this command sends. Its write asks for a minimum: on create the required fields of the entity that the form of this submit edits (submitAsks lists them per submit); on update and transition the id and the version, plus the transition payload. Every field a form edits is sent by one of the commands of that form: a form with two buttons splits its fields, and each button sends what its action changes.', { type: 'array', items: leaf }),
      output: say('Leaves the endpoint returns.', { type: 'array', items: leaf }),
      rules: say('Ids of rules from the slice that this endpoint applies.', { type: 'array', items: enumOf(Object.keys(slice.rules)) }),
      jsdoc: say('Contract text the parser keeps for this endpoint.', row(['purpose', 'input', 'processing', 'output'], {
        purpose: say('What the endpoint is for.', { type: 'string' }),
        input: say('What the caller sends.', { type: 'string' }),
        processing: say('What the endpoint does with the input.', { type: 'string' }),
        output: say('What the endpoint returns.', { type: 'string' }),
      })),
    }) }),
    bindings: say('How organisms, commands, selections, journeys and updates use the endpoints.', bindings),
    notes: IMPROVE_NOTES_SCHEMA_PROPERTY,
  });
}

/** Pages of the journeys of this page's steps (menu.meta.journeys). The prompt list of every menu page stays d2MenuPages. */
export function d2ContinuesInPages(context: Pick<D2BffContext, 'need' | 'menu'>): string[] {
  const journeys = new Set(d2PageJourneySteps(context.need, context.menu).map(step => step.split('/')[0]));
  return [...new Set([...journeys].flatMap(id => context.menu.meta?.journeys?.[id] ?? []))];
}

const row = (required: string[], properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required, properties });

export interface D2BffWriter { writeJson(info: Ns5FileInfo, value: unknown): Promise<unknown> }
const productionWriter: D2BffWriter = { writeJson };

/**
 * B: the answer passes the tool format (field leaves take the ontology name and type) and the fact checks, and the
 * shared code derives from it passes D (d2_75): a binding that leaves an organism unfed goes back to A. Otherwise the
 * whole list of findings is the refusal.
 */
export function d2BffApproved(context: D2BffContext, raw: unknown): D2BffDesign {
  const format: D2BffIssue[] = [];
  const forms: NonNullable<D2BffNormalizeFacts['forms']>[number][] = [];
  for (const device of ['desktop', 'mobile'] as const) {
    for (const [organism, row] of Object.entries(context.drafts[device].organisms)) {
      forms.push({ organism, edits: row.edits, writes: row.submits.map(submit => submit.write) });
    }
  }
  const design = normalizeD2BffDesign(buildD2BffDesign(withoutImproveNotes(raw), format), context.entities, d2ContractsTypeName(context.pageId), {
    writes: context.need.writes, external: context.external, ...(context.registration ? { registration: context.registration } : {}),
    forms, actors: context.need.actors, grants: context.grants, ...(context.plan ? { plan: context.plan } : {}),
  });
  const checked = checkD2Bff(design, context);
  const issues = [...format, ...checked, ...d2JourneyUnserved(context.need, design.bindings.journeys)];
  if (!issues.length) {
    const access = d2BffAccess(design, context.need, context.grants);
    const input = { ...context, design, access: { actors: access.actors, grants: access.grants }, siblings: [] };
    issues.push(...d2SharedDeriveIssues(input, deriveD2Shared(input)));
  }
  if (issues.length) throw new Error(issues.map(issue => `${issue.code}: ${issue.message}`).join(' | '));
  rememberD2BffWarnings(design, checked.warnings);
  return design;
}

export async function approveD2BffUnit(context: D2BffContext, raw: unknown, promptChars: number, repairPromptChars = 0, writer: D2BffWriter = productionWriter): Promise<D2BffReceipt> {
  const design = d2BffApproved(context, raw);
  const warnings = d2BffWarningsOf(design);
  const receipt: D2BffReceipt = {
    schemaVersion: D2_BFF_VERSION, ...context.identity, pageId: context.pageId, inputHash: context.inputHash,
    unitInputHash: await bffUnitInputHash(context), promptHash: await d2BffPromptHash(context),
    promptChars, repairPromptChars, designHash: await sha256Text(JSON.stringify(design)),
    ...(warnings.length ? { warnings } : {}),
  };
  await writer.writeJson(bffDesignInfo(context.identity, context.pageId), design);
  await writer.writeJson(bffReceiptInfo(context.identity, context.pageId), receipt);
  return receipt;
}

export async function readD2BffReceipt(identity: D2RunIdentity, pageId: string): Promise<D2BffReceipt | null> {
  const value = await readJson<D2BffReceipt>(bffReceiptInfo(identity, pageId));
  return value?.schemaVersion === D2_BFF_VERSION ? value : null;
}

export async function readD2BffRefusal(identity: D2RunIdentity, pageId: string): Promise<D2PageRefusal | null> {
  const value = await readJson<D2PageRefusal>(bffReceiptInfo(identity, pageId));
  return value?.schemaVersion === D2_BFF_REFUSAL_VERSION ? value : null;
}

/**
 * The design on disk as it was written (d2_77): it was normalized once, before writing, and is never parsed again (the
 * saved form is the design, not the tool answer). null only when no receipt approves a design; a missing, unreadable or
 * changed file is an error that names the cause.
 */
export async function readApprovedD2Bff(identity: D2RunIdentity, pageId: string, port: { readReceipt: typeof readD2BffReceipt; readDesign: (info: Ns5FileInfo) => Promise<unknown> } = { readReceipt: readD2BffReceipt, readDesign: readJson }): Promise<D2BffDesign | null> {
  const receipt = await port.readReceipt(identity, pageId);
  if (!receipt) return null;
  const where = displayPath(bffDesignInfo(identity, pageId));
  let design: unknown;
  try { design = await port.readDesign(bffDesignInfo(identity, pageId)); }
  catch (error) { throw new Error(`D2_BFF_APPROVED_UNREADABLE: ${where}: ${error instanceof Error ? error.message : String(error)}`); }
  if (design === null || design === undefined) throw new Error(`D2_BFF_APPROVED_MISSING: ${where} is absent although its receipt approves a design.`);
  const hash = await sha256Text(JSON.stringify(design));
  if (hash !== receipt.designHash) throw new Error(`D2_BFF_APPROVED_CHANGED: ${where} hashes to ${hash}, its receipt approves ${receipt.designHash}.`);
  return design as D2BffDesign;
}

/** Connection calls the way `d2BffContextFrom` puts them on the context. */
function d2ExternalSources(input: {
  integration?: unknown;
  journeys: Record<string, unknown>;
  catalogs?: Record<string, string>;
  catalogGaps?: Record<string, D2CatalogGap>;
}): D2ExternalCallSources {
  return {
    connections: Array.isArray((input.integration as { connections?: unknown } | null)?.connections)
      ? (input.integration as { connections: unknown[] }).connections
      : [],
    journeys: input.journeys,
    catalogs: input.catalogs ?? {},
    catalogGaps: input.catalogGaps ?? {},
  };
}

/** Facts for `addD2RecordVersion`. Null when the page has no need. */
export function d2NormalizeFactsFrom(artifacts: {
  needs?: unknown;
  integration?: unknown;
  journeys?: Record<string, unknown>;
  catalogs?: Record<string, string>;
  catalogGaps?: Record<string, D2CatalogGap>;
}, pageId: string): D2BffNormalizeFacts | null {
  const need = ((artifacts.needs as { pages?: D2NeedPage[] } | null)?.pages ?? []).find(item => item.pageId === pageId);
  if (!need) return null;
  const pages = (artifacts.needs as { pages?: D2NeedPage[] } | null)?.pages ?? [];
  return {
    writes: need.writes,
    external: d2ExternalSources({
      integration: artifacts.integration,
      journeys: artifacts.journeys ?? {},
      catalogs: artifacts.catalogs,
      catalogGaps: artifacts.catalogGaps,
    }),
    registration: {
      journeys: Object.values(artifacts.journeys ?? {}),
      pages: pages.map(page => ({ pageId: page.pageId, writes: page.writes })),
      pageId,
    },
  };
}

/** The approved design, then `version` on a view the page already reads (d2_209). The stored file stays as approved. */
export async function readUsableD2Bff(
  identity: D2RunIdentity,
  pageId: string,
  artifacts: Parameters<typeof d2NormalizeFactsFrom>[0],
  entities: Record<string, Ns5OntologyAnyEntity>,
  port: { readReceipt: typeof readD2BffReceipt; readDesign: (info: Ns5FileInfo) => Promise<unknown> } = { readReceipt: readD2BffReceipt, readDesign: readJson },
): Promise<D2BffDesign | null> {
  const design = await readApprovedD2Bff(identity, pageId, port);
  if (!design) return design;
  const facts = d2NormalizeFactsFrom(artifacts, pageId);
  if (!facts) return design;
  return addD2RecordVersion(design, entities, facts);
}

export async function loadD2BffContext(identity: D2RunIdentity, pageId: string): Promise<D2BffContext> {
  const snapshot = await readD2Input(identity);
  if (!snapshot) throw new Error('D2_BFF_INPUT_MISSING');
  const bundle = await readD2InputBundle(identity);
  await assertD2InputSourcesStable(bundle);
  if (!snapshot.selection.writePageIds.includes(pageId)) throw new Error(`D2_BFF_PAGE_NOT_SELECTED: ${pageId}`);
  const devices = ['desktop', 'mobile'] as const;
  // Without the Studio history: the prompt and the parse see the definition alone.
  const texts = await Promise.all(devices.map(async device => { const text = await readSourceText(page11Info(identity, pageId, device)); return text ? d2Page11Base(text) : text; }));
  const drafts = await Promise.all(devices.map(device => readJson<unknown>(draftInfo(identity, pageId, device))));
  if (texts.some(text => !text) || drafts.some(draft => !draft)) throw new Error(`D2_BFF_PAGE11_MISSING: ${pageId}`);
  const prompt = await readSourceText({ project: 102020, level: 2, folder: 'agentDefsL2/steps/bff55', shortName: 'prompt', extension: '.md' });
  const artifacts = bundle.artifacts;
  const need = (artifacts.needs as { pages: D2NeedPage[] }).pages.find(item => item.pageId === pageId);
  if (!need) throw new Error(`D2_BFF_NEEDS_PAGE: ${pageId}`);
  const fieldOrigins = (await readD2PagesReceipt(identity, pageId))?.fieldOrigins?.map(({ pageField, origin, reason }) => ({ pageField, origin, reason }));
  const selected = snapshot.selection.pages.find(item => item.pageId === pageId);
  const approved = isD2DraftPage(selected) ? null : await readApprovedD2Bff(identity, pageId);
  // contracts70 only replaces the contract after this step: what is there is the one before the change.
  const previousContract = !approved && selected?.status === 'toUpdate' ? await readPreviousContract(identity, pageId) : '';
  const l4Changes = approved || previousContract
    ? await readPageL4Changes(identity.project, identity.module, { status: selected?.status ?? '', why: selected?.why })
    : [];
  return {
    ...d2BffContextFrom({
      pageId, page11Text: { desktop: texts[0], mobile: texts[1] }, drafts: { desktop: drafts[0], mobile: drafts[1] },
      need, menu: artifacts.menu as D2Menu, module: artifacts.module, entities: artifacts.entities as Record<string, Ns5OntologyAnyEntity>,
      access: artifacts.access, rules: artifacts.rules, journeys: artifacts.journeys,
      integration: artifacts.integration, catalogs: artifacts.catalogs, catalogGaps: artifacts.catalogGaps,
      plan: artifacts.plan?.[pageId],
    }),
    identity, inputHash: snapshot.snapshotHash, prompt,
    approved,
    ...(previousContract ? { previousContract } : {}),
    ...(l4Changes.length ? { l4Changes } : {}),
    ...(fieldOrigins?.length ? { fieldOrigins } : {}),
    registration: d2NormalizeFactsFrom(artifacts, pageId)?.registration,
  };
}

/** `web/contracts/<page>.defs.ts` without the Studio history; '' when the page has none. */
async function readPreviousContract(identity: D2RunIdentity, pageId: string): Promise<string> {
  try {
    const source = await readSourceText({ project: identity.project, level: 2, folder: `${identity.module}/web/contracts`, shortName: pageId, extension: '.defs.ts' });
    return source ? d2Page11Base(source) : '';
  } catch (error) {
    if (error instanceof Error && error.message.includes('file not found')) return '';
    throw error;
  }
}

/** One row per page actor whose login is a role record (`personEntity` of `access`). */
function actorPersonsOf(actors: readonly string[], access: unknown, entities: Record<string, Ns5OntologyAnyEntity>): D2BffActorPerson[] {
  const rows = (access as { actors?: Array<{ actorId: string; personEntity?: string }> } | null)?.actors ?? [];
  return rows.filter(row => row.personEntity && actors.includes(row.actorId)).map(row => ({
    actor: row.actorId, entity: row.personEntity as string,
    description: (entities[row.personEntity as string] as { description?: string } | undefined)?.description ?? '',
  }));
}

/** The pure part of the context: the page pair and the L4 slices it needs. */
export function d2BffContextFrom(input: {
  pageId: string;
  page11Text: Record<D2Page11Device, string>;
  drafts: Record<D2Page11Device, unknown>;
  need: D2NeedPage;
  menu: D2Menu;
  module: unknown;
  entities: Record<string, Ns5OntologyAnyEntity>;
  access: unknown;
  rules: unknown;
  journeys: Record<string, unknown>;
  integration?: unknown;
  catalogs?: Record<string, string>;
  catalogGaps?: Record<string, D2CatalogGap>;
  plan?: PlanPage;
}): Omit<D2BffContext, 'identity' | 'inputHash' | 'prompt' | 'approved'> {
  const linked = Object.entries(input.menu.meta?.journeys ?? {}).filter(([, pages]) => pages.includes(input.pageId)).map(([id]) => id).sort();
  const journeys = linked.flatMap(journeyId => {
    const value = input.journeys[journeyId] as { business?: unknown } | undefined;
    return value ? [{ journeyId, business: value.business ?? value }] : [];
  });
  const request = originalRequestOf(input.module);
  const actorPersons = actorPersonsOf(input.need.actors, input.access, input.entities);
  return {
    ...(actorPersons.length ? { actorPersons } : {}),
    ...(request ? { request } : {}),
    pageId: input.pageId,
    ...(input.plan ? { plan: input.plan } : {}),
    userLanguage: input.menu.userLanguage || (input.module as { userLanguage?: string } | null)?.userLanguage || 'en',
    page11: { desktop: parseD2Page11Definition(input.page11Text.desktop).definition, mobile: parseD2Page11Definition(input.page11Text.mobile).definition },
    page11Text: input.page11Text,
    drafts: { desktop: buildD2Page11Needs(input.drafts.desktop), mobile: buildD2Page11Needs(input.drafts.mobile) },
    draftText: { desktop: JSON.stringify(input.drafts.desktop), mobile: JSON.stringify(input.drafts.mobile) },
    need: input.need,
    menu: input.menu,
    entities: input.entities,
    grants: ((input.access as { grants?: D2Grant[] } | null)?.grants ?? []),
    rules: ((input.rules as { rules?: Record<string, string> } | null)?.rules ?? {}),
    journeys,
    external: d2ExternalSources(input),
  };
}

