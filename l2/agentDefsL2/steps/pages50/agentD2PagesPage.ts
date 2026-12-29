/// <mls fileReference="_102020_/l2/agentDefsL2/steps/pages50/agentD2PagesPage.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { readJson, readSourceText } from '/_102035_/l2/solution/fs.js';
import { readD2Input, readD2InputBundle, assertD2InputSourcesStable } from '/_102020_/l2/helpers/defsInput/io.js';
import { D2_PAGES_PAGE_AGENT_NAME, d2PagesNextStep, markD2StepApproved, moduleTokenOk, type D2Scope } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { buildD2MoleculeInventory, moleculeGroupPrompt, readD2MoleculeShortlist } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';
import { d2MoleculeCatalogPort } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeCatalog.js';
import { parseD2MoleculeGroupJudgment } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeSelection.js';
import { d2KnownPageTemplate, loadD2PageTemplateContext } from '/_102020_/l2/agentDefsL2/steps/pages50/templateContext.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { IMPROVE_NOTES_SCHEMA_PROPERTY, keepingImproveNotes, withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import { d2Page11WriteDuplicates } from '/_102020_/l2/agentDefsL2/helpers/page11Gate.js';
import { d2LlmModelOf, d2LlmResponseInfo, recordD2LlmResponse, recordD2LlmVerdict, type D2LlmResponseRecord, type D2LlmResponseWriter } from '/_102020_/l2/helpers/llmResponses.js';
import { buildD2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2Page11Base, d2Page11Hash, parseD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { settleD2Pages } from '/_102020_/l2/agentDefsL2/helpers/d2PageSettle.js';
import { logD2Pages, stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { readD2PagesRefusal, writeD2PagesRefusal, type D2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { reusableD2RegisterPage } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { readL4AddedFields } from '/_102020_/l2/agentDefsL2/helpers/l4AddedFields.js';
import { readPageL4Changes } from '/_102020_/l2/agentDefsL2/helpers/l4Changes.js';
import type { D2RecordOpenFacts } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';
import { parseD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { approveD2PagesUnit, assertD2PagesIssues, buildD2PagesDecisionPrompt, d2ChosenMolecules, d2PageChoiceEnums, d2PageIssues, d2PagesDraft, d2PagesPromptSlice, d2PagesUncoveredFields, menuOrigins, isD2DraftPage, type D2ApprovedPage11, type D2PreviousPage11, type D2PageChoiceEnums, type D2PagesDraft, needsInfo, pageUnitInputHash, readD2PagesReceipt, sourceInfo, D2_PAGES_VERSION, D2_PAGE11_NEEDS_VERSION, type D2PagesContext, type D2PagesReceipt, type D2PagesResponse, type D2PagesWriter, D2_PAGES_PROMPT_LIMIT_CHARS } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { addGroupAssessment, type D2UncoveredCreateField } from '/_102020_/l2/agentDefsL2/helpers/d2FieldOrigins.js';
import { D2_FIELD_ORIGINS_SYSTEM_PROMPT, D2_FIELD_ORIGINS_TOOL, d2FieldOriginsPrompt, d2FieldOriginsSchema, parseD2FieldOrigins, partitionD2FieldOrigins, type D2FieldOriginAnswers } from '/_102020_/l2/agentDefsL2/steps/pages50/fieldOrigins.js';
import type { D2MoleculeGroup } from '/_102020_/l2/agentDefsL2/steps/pages50/moleculeContext.js';
import { organismPlanExtras } from '/_102020_/l2/agentDefsL2/steps/pages50/organismPlanFields.js';
import type { Ns5JourneyArtifact, Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';

interface Args { project: number; module: string; scope?: D2Scope; pageId: string; stage: 'groups' | 'decision' | 'origins'; attempt: 1 | 2; selectedGroups?: Record<string, string[]>; groupAssessments?: D2PagesContext['groupAssessments']; diagnostic?: string; previous?: unknown; repairPromptChars?: number;
  /** origins stage: the decision answer (lists already turned into maps) and the size of its prompt, kept until the origins are answered (d2_286). */
  decision?: unknown; decisionPromptChars?: number }
const GROUPS_SYSTEM_PROMPT = `<!-- modelType: reasoning -->
<!-- reasoningEffort: low -->
<!-- x-tool-strict: true -->

Select relevant molecular groups by purpose for every organism. Return exact catalog group IDs.`;
function parseArgs(raw: string): Args {
  let value: unknown; try { value = JSON.parse(raw); } catch { throw new Error('D2_PAGES_ARGS_INVALID'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('D2_PAGES_ARGS_INVALID');
  const args = value as Args;
  if (!Number.isSafeInteger(args.project) || args.project <= 0 || !moduleTokenOk(args.module) || !/^[a-z][A-Za-z0-9_]*$/u.test(args.pageId) || ![1, 2].includes(args.attempt) || !['groups', 'decision', 'origins'].includes(args.stage)) throw new Error('D2_PAGES_ARGS_INVALID');
  if (args.scope !== undefined && args.scope !== 'all' && args.scope !== 'pages') throw new Error('D2_PAGES_ARGS_INVALID');
  if (args.stage !== 'groups' && !args.selectedGroups) throw new Error('D2_PAGES_GROUPS_MISSING');
  if (args.stage === 'origins' && (!args.decision || typeof args.decision !== 'object' || Array.isArray(args.decision))) throw new Error('D2_PAGES_ORIGINS_DECISION_MISSING');
  return args;
}
export function organismSources(page: D2PagesContext['page'], entities: Record<string, Ns5OntologyAnyEntity> = {}): Array<{ id: string; kind: string; text: string }> {
  return page.organisms.map((raw, index) => {
    const item = raw as { kind?: string; text?: string };
    const base = { id: `organism${index + 1}`, kind: item.kind ?? '', text: item.text ?? '' };
    if (!page.plan) return base;
    return { ...base, ...organismPlanExtras(page.plan, page.blockActions?.[index] ?? [], entities) };
  });
}
function toolPayload(value: unknown, name: string): unknown {
  const root = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const candidate = root.type === 'flexible' ? (root.result as Record<string, unknown>)?.arguments : root.arguments ?? root.payload ?? root;
  if (root.type === 'flexible' && (root.result as Record<string, unknown>)?.toolName !== name) throw new Error('D2_PAGES_TOOL_MISMATCH');
  if (typeof candidate !== 'string') return candidate;
  try { return JSON.parse(candidate); } catch { throw new Error('D2_PAGES_TOOL_JSON'); }
}

export function createAgent(): IAgentAsync { return { agentName: D2_PAGES_PAGE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/pages50', agentDescription: 'Research and define one desktop/mobile page11 v2 pair', visibility: 'private', beforePromptStep, afterPromptStep }; }

export async function contextFor(args: Args): Promise<D2PagesContext> {
  const identity = { project: args.project, module: args.module };
  const snapshot = await readD2Input(identity);
  if (!snapshot) throw new Error('D2_PAGES_INPUT_MISSING');
  const bundle = await readD2InputBundle(identity);
  await assertD2InputSourcesStable(bundle);
  const page = snapshot.selection.pages.find(item => item.pageId === args.pageId);
  if (!page || !snapshot.selection.writePageIds.includes(args.pageId)) throw new Error(`D2_PAGES_PAGE_NOT_SELECTED: ${args.pageId}`);
  const [template, inventory, skill, prompt] = await Promise.all([
    loadD2PageTemplateContext(), buildD2MoleculeInventory(d2MoleculeCatalogPort, args.project),
    readSourceText({ project: 102020, level: 2, folder: 'agentDefsL2/skills', shortName: 'genD2Page11Definition', extension: '.ts' }),
    readSourceText({ project: 102020, level: 2, folder: 'agentDefsL2/steps/pages50', shortName: 'prompt', extension: '.md' }),
  ]);
  const selectedGroups = args.selectedGroups ?? {};
  const shortlist = await readD2MoleculeShortlist(d2MoleculeCatalogPort, inventory, selectedGroups);
  const recordOpenFacts = await recordOpenFactsFor(identity, bundle.artifacts, snapshot.selection.pages.map(item => item.pageId));
  const l4AddedFields = await readL4AddedFields(args.project, args.module);
  const l4Changes = await readPageL4Changes(args.project, args.module, { status: page.status, why: page.why });
  const knownTemplate = await d2KnownPageTemplate(template, { pageId: page.pageId, does: page.plan?.does ?? [] }, Object.values(bundle.artifacts.journeys) as Ns5JourneyArtifact[], isD2DraftPage(page));
  return { identity, snapshot, artifacts: bundle.artifacts, page, template, ...(knownTemplate ? { knownTemplate } : {}), inventory, selectedGroups, groupAssessments: args.groupAssessments,
    groups: shortlist.groups, moleculeHashes: shortlist.hashes, skill, prompt, recordOpenFacts, l4AddedFields, ...(l4Changes.length ? { l4Changes } : {}) };
}

/** Shared params on disk. A missing file is the first generation of that page. */
async function recordOpenFactsFor(identity: { project: number; module: string }, artifacts: { needs?: unknown }, pageIds: string[]): Promise<D2RecordOpenFacts> {
  const ids = new Set(pageIds);
  const pages = artifacts.needs && typeof artifacts.needs === 'object' ? (artifacts.needs as { pages?: unknown }).pages : undefined;
  if (Array.isArray(pages)) for (const raw of pages) {
    const pageId = raw && typeof raw === 'object' ? (raw as { pageId?: unknown }).pageId : undefined;
    if (typeof pageId === 'string' && pageId) ids.add(pageId);
  }
  const paramsByPage: D2RecordOpenFacts['paramsByPage'] = {};
  for (const pageId of ids) {
    try {
      const source = await readSourceText({ project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: pageId, extension: '.defs.ts' });
      const normalized = `${source.replace(/\r\n/gu, '\n').replace(/\n*$/u, '')}\n`;
      paramsByPage[pageId] = parseD2SharedV2(normalized).definition.entry.params;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/not found|unavailable|ENOENT/iu.test(message)) console.info(`pages50 record open: shared ${pageId} unread (${message})`);
    }
  }
  return { paramsByPage };
}

export interface D2PagesReusePort {
  readReceipt(identity: { project: number; module: string }, pageId: string): Promise<D2PagesReceipt | null>;
  context(identity: { project: number; module: string }, pageId: string, selectedGroups: Record<string, string[]>): Promise<D2PagesContext>;
  readSource(info: ReturnType<typeof sourceInfo>): Promise<string>;
  readNeeds(info: ReturnType<typeof needsInfo>): Promise<unknown>;
  /** d2_393: the page on disk is a draft (`isD2DraftPage`). Absent in a port that never has one. */
  isDraft?(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
  /** d2_397: the run takes the page as a change. Absent in a port that only reads the approved pair. */
  isChange?(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
}
const reusePort: D2PagesReusePort = {
  readReceipt: readD2PagesReceipt,
  context: (identity, pageId, selectedGroups) => contextFor({ ...identity, pageId, stage: 'groups', attempt: 1, selectedGroups }),
  readSource: readSourceText,
  readNeeds: info => readJson<unknown>(info),
  isDraft: async (identity, pageId) => isD2DraftPage((await readD2Input(identity))?.selection.pages.find(item => item.pageId === pageId)),
  isChange: async (identity, pageId) => (await readD2Input(identity))?.selection.pages.find(item => item.pageId === pageId)?.status === 'toUpdate',
};

/** Full receipt and disk check before scheduling either LLM stage. */
export async function reusableD2Page(identity: { project: number; module: string }, pageId: string, port: D2PagesReusePort = reusePort): Promise<boolean> {
  const receipt = await port.readReceipt(identity, pageId);
  if ((receipt as { register?: boolean } | null)?.register) return reusableD2RegisterPage(identity, pageId);
  if (!receipt || receipt.schemaVersion !== D2_PAGES_VERSION || receipt.needsVersion !== D2_PAGE11_NEEDS_VERSION
    || receipt.project !== identity.project || receipt.module !== identity.module || receipt.pageId !== pageId
    || !receipt.unitInputHash || !receipt.moleculeGroupAssessments) return false;
  const selectedGroups: Record<string, string[]> = {};
  for (const item of receipt.moleculeGroupAssessments) {
    if (!/^organism[1-9][0-9]*$/.test(item.organismId) || selectedGroups[item.organismId]) return false;
    selectedGroups[item.organismId] = item.groups.filter(group => group.relevant).map(group => group.groupId);
  }
  try {
    const context = await port.context(identity, pageId, selectedGroups);
    if (await pageUnitInputHash(context) !== receipt.unitInputHash) return false;
    // An approved alternative template (kept on regeneration) is checked against its own text, not the default.
    const template = await context.template.select(receipt.template.category, receipt.template.reference);
    if (template.experience !== receipt.template.experience || template.reference !== receipt.template.reference || template.hash !== receipt.template.hash) return false;
    // d2_71: the catalog counts only through what this page uses (its template above, its molecules below);
    // index text that does not touch them keeps the page.
    if (await sha256Text(context.skill) !== receipt.skillHash
      || await sha256Text(context.prompt) !== receipt.promptHash) return false;
    const definitions = {} as D2ApprovedPage11['definitions'];
    for (const device of ['desktop', 'mobile'] as const) {
      const source = await port.readSource(sourceInfo(identity, pageId, device));
      const needs = await port.readNeeds(needsInfo(identity, pageId, device));
      if (!needs || await d2Page11Hash(source) !== receipt.sourceHashes[device]
        || await sha256Text(JSON.stringify(needs)) !== receipt.needsHashes[device]) return false;
      // A page11 approved before a gate existed is checked again; refused means redone, not reused.
      if (d2Page11WriteDuplicates(buildD2Page11Needs(needs)).length) return false;
      definitions[device] = parseD2Page11Definition(source).definition;
    }
    // Every molecule the page chose must still be in its groups; a removed or renamed one redoes the page.
    const tags = new Set(context.groups.flatMap(group => group.tags));
    for (const tag of d2ChosenMolecules(definitions).keys()) if (!tags.has(tag)) return false;
    return true;
  } catch { return false; }
}

/** The approved page11 on disk (both devices and drafts), or null when there is none or it no longer parses. */
export async function readApprovedPage11(identity: { project: number; module: string }, pageId: string, port: Pick<D2PagesReusePort, 'readSource' | 'readNeeds' | 'isDraft'> = reusePort): Promise<D2ApprovedPage11 | null> {
  try {
    if (await port.isDraft?.(identity, pageId)) return null;
    const definitions = {} as D2ApprovedPage11['definitions'];
    const needs = {} as D2ApprovedPage11['needs'];
    for (const device of ['desktop', 'mobile'] as const) {
      const source = await port.readSource(sourceInfo(identity, pageId, device));
      const draft = await port.readNeeds(needsInfo(identity, pageId, device));
      if (!source || !draft) return null;
      definitions[device] = parseD2Page11Definition(source).definition;
      needs[device] = buildD2Page11Needs(draft);
    }
    return { definitions, needs };
  } catch { return null; }
}

/** A file of the module that may not exist. Any other read failure goes up. */
async function sourceIfAny(info: ReturnType<typeof sourceInfo>, read: D2PagesReusePort['readSource']): Promise<string | null> {
  try { return await read(info) || null; }
  catch (error) {
    if (error instanceof Error && error.message.includes('file not found')) return null;
    throw error;
  }
}

/**
 * d2_397: a changed page whose needs drafts are gone (the agent folder was cleared) starts from its two page11 on disk,
 * so it keeps its names. null when the page is not a change, has a draft, or lacks one of the two page11.
 */
export async function readDiskPage11(identity: { project: number; module: string }, pageId: string, port: Pick<D2PagesReusePort, 'readSource' | 'readNeeds' | 'isChange'> = reusePort): Promise<D2PreviousPage11 | null> {
  if (!await port.isChange?.(identity, pageId)) return null;
  const definitions = {} as D2ApprovedPage11['definitions'];
  for (const device of ['desktop', 'mobile'] as const) {
    if (await port.readNeeds(needsInfo(identity, pageId, device))) return null;
    const source = await sourceIfAny(sourceInfo(identity, pageId, device), port.readSource);
    if (!source) return null;
    try { definitions[device] = parseD2Page11Definition(source).definition; }
    catch (error) {
      console.info(`pages50 ${pageId}: the ${device} page11 on disk does not parse; redone from nothing (${error instanceof Error ? error.message : String(error)})`);
      return null;
    }
  }
  const shared = await sourceIfAny({ project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: pageId, extension: '.defs.ts' }, port.readSource);
  if (!shared) return { definitions };
  try {
    const { requests } = parseD2SharedV2(`${d2Page11Base(shared).replace(/\r\n/gu, '\n').replace(/\n*$/u, '')}\n`).definition;
    return { definitions, writes: [...new Set(Object.values(requests).flatMap(request => request.writes ? [request.writes] : []))] };
  } catch (error) {
    console.info(`pages50 ${pageId}: the shared on disk does not parse; its writes are not compared (${error instanceof Error ? error.message : String(error)})`);
    return { definitions };
  }
}

/** The base of a regeneration: the approved pair, else (d2_397) what is on disk for a changed page. */
export async function readPreviousPage11(identity: { project: number; module: string }, pageId: string, port: Pick<D2PagesReusePort, 'readSource' | 'readNeeds' | 'isDraft' | 'isChange'> = reusePort): Promise<D2PreviousPage11 | null> {
  return await readApprovedPage11(identity, pageId, port) ?? await readDiskPage11(identity, pageId, port);
}

/** Groups already judged for an approved page: a regeneration goes straight to the decision with them (d2_71). */
export async function approvedPageSeed(identity: { project: number; module: string }, pageId: string, port: D2PagesReusePort = reusePort): Promise<{ selectedGroups: Record<string, string[]>; groupAssessments: NonNullable<D2PagesContext['groupAssessments']> } | null> {
  const receipt = await port.readReceipt(identity, pageId);
  if (!receipt?.moleculeGroupAssessments?.length || !await readApprovedPage11(identity, pageId, port)) return null;
  const selectedGroups = Object.fromEntries(receipt.moleculeGroupAssessments.map(item => [item.organismId, item.groups.filter(group => group.relevant).map(group => group.groupId)]));
  return { selectedGroups, groupAssessments: receipt.moleculeGroupAssessments };
}

/** What the origins stage reads outside the page: the whole molecule catalog (the choices of a `form` answer) and the receipt of the page (answers already given). */
export interface D2PagesOriginsPort {
  catalog(context: D2PagesContext): Promise<D2MoleculeGroup[]>;
  receipt(identity: { project: number; module: string }, pageId: string): Promise<D2PagesReceipt | null>;
}
const originsPort: D2PagesOriginsPort = {
  catalog: async context => (await readD2MoleculeShortlist(d2MoleculeCatalogPort, context.inventory, { all: context.inventory.groups.map(group => group.groupId) })).groups,
  receipt: readD2PagesReceipt,
};

export interface D2PagesPromptPort {
  reusable(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
  context(args: Args): Promise<D2PagesContext>;
  approved?(identity: { project: number; module: string }, pageId: string): Promise<D2PreviousPage11 | null>;
  origins?: D2PagesOriginsPort;
}
const promptPort: D2PagesPromptPort = { reusable: reusableD2Page, context: contextFor, approved: (identity, pageId) => readPreviousPage11(identity, pageId) };

export async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, argsOrPort?: string | D2PagesPromptPort): Promise<mls.msg.AgentIntent[]> {
  try {
    const port = typeof argsOrPort === 'object' ? argsOrPort : promptPort;
    const args = parseArgs(step.prompt || '');
    if (args.stage === 'groups' && await port.reusable(args, args.pageId)) {
      return [updateD2Status(context, parentStep, step, hookSequential, 'completed', `Page11 ${args.pageId} reused without an LLM call or write.`)];
    }
    const data = await port.context(args);
    const isGroups = args.stage === 'groups';
    const approved = isGroups ? null : await (port.approved ?? (async () => null))(args, args.pageId);
    if (args.stage === 'origins') {
      const ask = await originsToAsk(data, args.decision, approved, port.origins ?? originsPort);
      if (!ask.asked.length) throw new Error(`D2_FIELD_ORIGIN_NOTHING_TO_ASK: ${args.pageId}`);
      const humanPrompt = d2FieldOriginsPrompt(ask.asked, ask.groups, args.diagnostic ? { diagnostic: args.diagnostic, previous: args.previous } : undefined);
      return [promptReady(context, parentStep, step, hookSequential, D2_FIELD_ORIGINS_SYSTEM_PROMPT, humanPrompt, D2_FIELD_ORIGINS_TOOL, 'Say where each required create field the form does not edit comes from', d2FieldOriginsSchema(ask.asked, ask.groups))];
    }
    const decision = isGroups ? null : buildD2PagesDecisionPrompt(data, args.diagnostic ? { diagnostic: args.diagnostic, previous: args.previous } : undefined, approved);
    const humanPrompt = isGroups ? `${groupsPrompt(data)}${args.diagnostic ? `\nRepair: ${JSON.stringify({ diagnostic: args.diagnostic, previous: args.previous })}` : ''}` : decision!.prompt;
    const systemPrompt = isGroups ? GROUPS_SYSTEM_PROMPT : `${data.prompt}\n${data.skill}`;
    if (systemPrompt.length + humanPrompt.length > D2_PAGES_PROMPT_LIMIT_CHARS) throw new Error(`D2_PAGE11_PROMPT_LIMIT: ${systemPrompt.length + humanPrompt.length}`);
    const name = isGroups ? 'submitD2MoleculeGroups' : 'submitD2Pages';
    const parameters = isGroups ? groupSchema : await readPageSchema(d2PageChoiceEnums(data));
    return [promptReady(context, parentStep, step, hookSequential, systemPrompt, humanPrompt, name, isGroups ? 'Select molecule catalog groups for each organism' : 'Define desktop and mobile page11 v2 and internal needs drafts', parameters)];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    let args: Args;
    try { args = parseArgs(step.prompt || ''); } catch { return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)]; }
    return giveUpPage(context, parentStep, step, hookSequential, args, diagnostic, typeof argsOrPort === 'object' ? argsOrPort : {});
  }
}

/** No plan to read or nothing can be written: these stop the run (l2_d2_410). */
const PAGES_STOP = ['D2_PAGES_INPUT_MISSING', 'D2_LLM_RESPONSE_RECORD_FAILED', 'D2_DROP_TS_FAILED'];

interface D2PagesSettlePorts {
  reusable?(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
  refusal?(identity: { project: number; module: string }, pageId: string): Promise<D2PagesRefusal | null>;
}

/** A page that cannot be defined gets its line, and the stage ends as if it were answered. */
async function giveUpPage(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number,
  args: Args, diagnostic: string, ports: D2PagesSettlePorts): Promise<mls.msg.AgentIntent[]> {
  const identity = { project: args.project, module: args.module };
  const taskId = context.task?.PK || '';
  const failed = async (reason: string) => {
    await stopD2Log(identity, taskId, reason);
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', reason)];
  };
  if (PAGES_STOP.some(code => diagnostic.startsWith(code))) return failed(diagnostic);
  try {
    await writeD2PagesRefusal(identity, args.pageId, taskId, diagnostic);
    await logD2Pages(identity, taskId, [{ pageId: args.pageId, stage: 'pages50', diagnostics: [diagnostic] }]);
    const data = await readD2Input(identity);
    if (!data) return failed(`D2_PAGES_INPUT_MISSING: ${diagnostic}`);
    return await settlePages(context, parentStep, step, hookSequential, args, identity, data, `Page11 ${args.pageId} refused: ${diagnostic}`, ports);
  } catch (error) {
    return failed(`${args.pageId}: ${diagnostic} (not recorded: ${error instanceof Error ? error.message : String(error)})`);
  }
}

async function settlePages(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args: Args,
  identity: { project: number; module: string }, snapshot: { snapshotHash: string; selection: { writePageIds: string[] } }, trace: string, ports: D2PagesSettlePorts): Promise<mls.msg.AgentIntent[]> {
  const ids = [...snapshot.selection.writePageIds].sort();
  const settlement = await settleD2Pages(context.task?.PK || '', {
    pageIds: async () => ids,
    reusable: pageId => (ports.reusable ?? reusableD2Page)(identity, pageId),
    refusal: pageId => (ports.refusal ?? readD2PagesRefusal)(identity, pageId),
  }, 'D2_PAGES_INPUT_MISSING');
  if (settlement.state === 'pending') return [updateD2Status(context, parentStep, step, hookSequential, 'completed', trace)];
  await markD2StepApproved(identity, 'pages50', settlement.pageIds.map(pageId => `l2/${identity.module}/pipeline/agentDefsL2/pages50/${pageId}.json`), snapshot.snapshotHash);
  return [addD2Step(context, parentStep.stepId, d2Result('Pages ready', '', 'pages50-done')),
    updateD2Status(context, parentStep, step, hookSequential, 'completed', `${trace}; ${settlement.pageIds.length} of ${ids.length} pages ready, next ${d2PagesNextStep(args.scope === 'all' ? 'all' : 'pages')}.`)];
}

/** The group question. `rules` is the same list the decision prompt already carries, once, and only for a page that has a plan. */
function groupsPrompt(data: D2PagesContext): string {
  const rules = data.page.plan ? d2PagesPromptSlice(data).rules : undefined;
  return moleculeGroupPrompt(data.inventory, organismSources(data.page, data.artifacts.entities as Record<string, Ns5OntologyAnyEntity>), data.knownTemplate, rules);
}

function promptReady(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, systemPrompt: string, humanPrompt: string, name: string, description: string, parameters: unknown): mls.msg.AgentIntentPromptReady {
  return { type: 'prompt_ready', args: step.prompt || '', messageId: context.message.orderAt, threadId: context.message.threadId,
    taskId: context.task?.PK || '', hookSequential, parentStepId: parentStep.stepId, systemPrompt, humanPrompt,
    tools: [{ type: 'function', function: { name, description, parameters } }],
    toolChoice: { type: 'function', function: { name } } } as mls.msg.AgentIntentPromptReady;
}

/** d2_286: the fields the decision leaves uncovered, split into those the receipt already answered (kept) and those still to ask. */
interface OriginsToAsk { draft: D2PagesDraft; fields: D2UncoveredCreateField[]; asked: D2UncoveredCreateField[]; known: D2FieldOriginAnswers; groups: D2MoleculeGroup[] }
async function originsToAsk(data: D2PagesContext, decision: unknown, approved: D2PreviousPage11 | null, port: D2PagesOriginsPort): Promise<OriginsToAsk> {
  const draft = await d2PagesDraft(data, decision as D2PagesResponse, approved);
  const fields = d2PagesUncoveredFields(data, draft);
  if (!fields.length) return { draft, fields, asked: [], known: {}, groups: [] };
  const groups = await port.catalog(data);
  const previous = (await port.receipt(data.identity, data.page.pageId))?.fieldOrigins;
  return { draft, fields, groups, ...await partitionD2FieldOrigins(fields, previous, groups) };
}

/** Catalog, environment and input failures: the model cannot correct them, so attempt 1 ends. */
const PAGES_NO_REPAIR = ['D2_PAGE11_ACTOR_DENIED', 'D2_PAGE11_NEEDS_ACTOR', 'D2_PAGES_INPUT_MISSING', 'D2_PAGES_PAGE_NOT_SELECTED', 'D2_PAGE11_TEMPLATE_MISSING', 'D2_PAGE11_CATEGORY_CATALOG_INVALID', 'D2_PAGE11_PROMPT_LIMIT', 'D2_MOLECULE_CATALOG_AMBIGUOUS', 'D2_MOLECULE_GROUP_DUPLICATE', 'D2_MOLECULE_GROUP_UNREADABLE', 'D2_MOLECULE_INDEX_EMPTY', 'D2_MOLECULE_INDEX_INVALID', 'D2_MOLECULE_PURPOSE_MISSING', 'D2_MOLECULE_SOURCE_UNREADABLE', 'D2_MOLECULE_STUDIO_UNAVAILABLE', 'D2_MOLECULE_TAG_DUPLICATE', 'D2_MOLECULE_ARRAY_UNCLOSED', 'D2_MOLECULE_REFERENCE', 'D2_FIELD_ORIGIN_TARGET_NOT_READ', 'D2_FIELD_ORIGIN_ORGANISM', 'D2_DROP_TS_FAILED'];

function pagesSkipsRepair(diagnostic: string): boolean {
  return PAGES_NO_REPAIR.some(code => diagnostic.startsWith(code));
}

/** Everything `afterPromptStep` reads or writes outside the page, so a test can stand in for each (d2_286). All optional. */
export interface D2PagesAfterPorts {
  origins?: D2PagesOriginsPort;
  writer?: D2PagesWriter;
  llmWriter?: D2LlmResponseWriter;
  approved?(identity: { project: number; module: string }, pageId: string): Promise<D2PreviousPage11 | null>;
  reusable?(identity: { project: number; module: string }, pageId: string): Promise<boolean>;
  refusal?(identity: { project: number; module: string }, pageId: string): Promise<D2PagesRefusal | null>;
}

export async function afterPromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, load: (args: Args) => Promise<D2PagesContext> = contextFor, ports: D2PagesAfterPorts = {}): Promise<mls.msg.AgentIntent[]> {
  const args = parseArgs(step.prompt || '');
  const name = args.stage === 'groups' ? 'submitD2MoleculeGroups' : args.stage === 'origins' ? D2_FIELD_ORIGINS_TOOL : 'submitD2Pages';
  let response: unknown;
  let decided: unknown;
  let recorded: { info: ReturnType<typeof d2LlmResponseInfo>; record: D2LlmResponseRecord } | undefined;
  try {
    const data = await load(args);
    // The raw answer is kept before anything reads it (d2_69); each stage and repair is its own attempt.
    const attempt = `${args.stage}-${args.attempt}`;
    const info = d2LlmResponseInfo(args.project, `${args.module}/pipeline/agentDefsL2/pages50/responses`, args.pageId, attempt);
    const approved = args.stage === 'groups' ? null : await (ports.approved ?? readPreviousPage11)(args, args.pageId);
    const originsStage = args.stage === 'origins' ? await originsToAsk(data, args.decision, approved, ports.origins ?? originsPort) : null;
    const repair = args.diagnostic ? { diagnostic: args.diagnostic, previous: args.previous } : undefined;
    const promptChars = args.stage === 'groups' ? 0
      : originsStage ? D2_FIELD_ORIGINS_SYSTEM_PROMPT.length + d2FieldOriginsPrompt(originsStage.asked, originsStage.groups, repair).length
      : data.prompt.length + 1 + data.skill.length + buildD2PagesDecisionPrompt(data, repair, approved).chars;
    recorded = { info, record: await recordD2LlmResponse(info, { attempt, model: d2LlmModelOf(step), promptChars, receivedAt: new Date().toISOString(), raw: step.interaction?.payload?.[0] ?? null }, ports.llmWriter) };
    response = toolPayload(step.interaction?.payload?.[0], name);
    // d2_380: nothing built from the answer sees its notes; only the record above and a repair question carry them.
    if (args.stage === 'decision') { decided = response; response = fromDecisionLists(withoutImproveNotes(response)); }
    if (args.stage === 'groups') {
      const result = parseD2MoleculeGroupJudgment(response, organismSources(data.page, data.artifacts.entities as Record<string, Ns5OntologyAnyEntity>).map(item => item.id), data.inventory);
      const selectedGroups = result.selected;
      await readD2MoleculeShortlist(d2MoleculeCatalogPort, data.inventory, selectedGroups);
      await recordD2LlmVerdict(recorded.info, recorded.record, 'accepted', ports.llmWriter);
      const repairPromptChars = args.diagnostic ? GROUPS_SYSTEM_PROMPT.length + groupsPrompt(data).length + JSON.stringify({ diagnostic: args.diagnostic, previous: args.previous }).length + '\nRepair: '.length : 0;
      return [next(context, parentStep, { ...args, stage: 'decision', selectedGroups, groupAssessments: result.assessments, diagnostic: undefined, previous: undefined, repairPromptChars }),
        updateD2Status(context, parentStep, step, hookSequential, 'completed', `Molecule shortlist ready for ${args.pageId}.`)];
    }
    let receipt: D2PagesReceipt;
    if (originsStage) {
      // The origins stage answers; the decision it carries is approved with the completed form.
      const answers = { ...originsStage.known, ...parseD2FieldOrigins(response, originsStage.asked, originsStage.groups) };
      receipt = await approveWithOrigins(args, data, originsStage, args.decision as D2PagesResponse, args.decisionPromptChars ?? 0, args.repairPromptChars ?? 0, approved, answers, load, ports);
    } else {
      const repairChars = args.diagnostic ? promptChars : args.repairPromptChars ?? 0;
      const found = await originsToAsk(data, response, approved, ports.origins ?? originsPort);
      if (!found.fields.length) receipt = await approveD2PagesUnit(data, response as D2PagesResponse, promptChars, repairChars, ports.writer, approved);
      else {
        // The gates of the decision itself stay with the decision: a refusal is repaired here, as for any page, before any question.
        if (!data.page.actors.length) throw new Error('D2_PAGE11_ACTOR_MISSING');
        assertD2PagesIssues(d2PageIssues(data, found.draft.definitions, found.draft.needs, Math.max(promptChars, repairChars), found.draft.category));
        if (found.asked.length) {
          await recordD2LlmVerdict(recorded.info, recorded.record, 'accepted', ports.llmWriter);
          return [next(context, parentStep, { ...args, stage: 'origins', attempt: 1, diagnostic: undefined, previous: undefined, decision: response, decisionPromptChars: promptChars, repairPromptChars: repairChars }),
            updateD2Status(context, parentStep, step, hookSequential, 'completed', `Origins of ${found.asked.length} required field(s) of ${args.pageId} asked.`)];
        }
        receipt = await approveWithOrigins(args, data, found, response as D2PagesResponse, promptChars, repairChars, approved, found.known, load, ports);
      }
    }
    await recordD2LlmVerdict(recorded.info, recorded.record, 'accepted', ports.llmWriter);
    return await settlePages(context, parentStep, step, hookSequential, args, data.identity, data.snapshot,
      `Page11 ${args.pageId} approved: ${receipt.sourceHashes.desktop}, ${receipt.sourceHashes.mobile}`, ports);
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    if (diagnostic.startsWith('D2_LLM_RESPONSE_RECORD_FAILED')) return giveUpPage(context, parentStep, step, hookSequential, args, diagnostic, ports);
    if (recorded) {
      try { await recordD2LlmVerdict(recorded.info, recorded.record, diagnostic, ports.llmWriter); }
      catch (recordError) {
        const reason = recordError instanceof Error ? recordError.message : String(recordError);
        await stopD2Log(args, context.task?.PK || '', reason);
        return [updateD2Status(context, parentStep, step, hookSequential, 'failed', reason)];
      }
    }
    if (args.attempt === 1 && !pagesSkipsRepair(diagnostic)) return [next(context, parentStep, { ...args, attempt: 2, diagnostic, previous: keepingImproveNotes(response, decided) }),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `One repair scheduled for ${args.pageId}: ${diagnostic}`)];
    return giveUpPage(context, parentStep, step, hookSequential, args, `D2_PAGES_REPAIR_LIMIT: ${diagnostic}`, ports);
  }
}

/**
 * Approves the decision with the answer of each uncovered field. A `form` answer makes its molecule group relevant for the
 * organism (receipt and context, so the molecule gates see the tag); the receipt keeps the answers.
 */
async function approveWithOrigins(args: Args, data: D2PagesContext, found: OriginsToAsk, decision: D2PagesResponse, promptChars: number, repairPromptChars: number,
  approved: D2PreviousPage11 | null, answers: D2FieldOriginAnswers, load: (args: Args) => Promise<D2PagesContext>, ports: D2PagesAfterPorts): Promise<D2PagesReceipt> {
  const menu = menuOrigins(data.page, found.draft.definitions.desktop);
  const selectedGroups: Record<string, string[]> = { ...data.selectedGroups };
  let assessments = data.groupAssessments;
  let widened = false;
  for (const field of found.fields) {
    const answer = answers[field.path];
    if (answer?.origin !== 'form' || !answer.groupId) continue;
    const origin = menu.find(item => item.organismId === field.organismId);
    if (!origin) throw new Error(`D2_FIELD_ORIGIN_ORGANISM: ${field.pageId}/${field.path} organism ${field.organismId} is not in the menu of the page`);
    const id = `organism${origin.sourceIndex + 1}`;
    assessments = addGroupAssessment(assessments, id, answer.groupId);
    if (!selectedGroups[id]?.includes(answer.groupId)) { selectedGroups[id] = [...(selectedGroups[id] ?? []), answer.groupId]; widened = true; }
  }
  const complete = widened ? await load({ ...args, stage: 'decision', selectedGroups, groupAssessments: assessments }) : data;
  return approveD2PagesUnit(complete, decision, promptChars, repairPromptChars, ports.writer, approved, { answers, groups: found.groups });
}

function next(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, args: Args): mls.msg.AgentIntentAddStep {
  return addD2Step(context, parentStep.stepId, { type: 'agent', stepId: 0, interaction: null, stepTitle: `Page11 ${args.pageId} ${args.stage}`, status: 'waiting_human_input', nextSteps: [], agentName: D2_PAGES_PAGE_AGENT_NAME,
    prompt: JSON.stringify(args), rags: [], planning: { planId: `pages50-${args.pageId}-${args.stage}-${args.attempt}`, dependsOn: [], executionMode: 'parallel_dynamic', executionHost: 'client' } } as mls.msg.AIAgentStep);
}

export const groupSchema = { type: 'object', additionalProperties: false, required: ['organisms'], properties: { organisms: { description: 'One row per organism the question lists.', type: 'array', items: { type: 'object', additionalProperties: false, required: ['organismId', 'groups'], properties: { organismId: { description: 'Id of the organism, as the question names it.', type: 'string' }, groups: { description: 'Catalog group ids that fit this organism; each id once.', type: 'array', items: { type: 'string' } } } } } } };
/** The page schema with `write` limited to the page's exact write keys (a page without writes keeps the plain field; its gate refuses any submit). */
export async function readPageSchema(enums: D2PageChoiceEnums = { writeKeys: [], categories: [], kinds: [], targets: [], tags: [] }): Promise<Record<string, unknown>> {
  const [page, needs] = await Promise.all([
    readJson<Record<string, unknown>>({ project: 102020, level: 2, folder: 'agentDefsL2/schemas', shortName: 'page11V2', extension: '.json' }),
    readJson<Record<string, unknown>>({ project: 102020, level: 2, folder: 'agentDefsL2/schemas', shortName: 'page11NeedsV1', extension: '.json' }),
  ]);
  if (!page || !needs) throw new Error('D2_PAGES_SCHEMA_MISSING');
  const { $schema: _pageDialect, $id: _pageId, ...pageShape } = withPageEnums(page, enums);
  const { $schema: _needsDialect, $id: _needsId, ...needsFields } = withWriteEnum(needs, enums.writeKeys);
  const needsShape = structuredClone(needsFields);
  toDecisionList(pageShape, 'organisms', 'object');
  toDecisionList(pageShape, 'molecules', 'list');
  toDecisionList(needsShape, 'organisms', 'object');
  pageShape.description = 'Page definition for this device: template, intent, sections, organisms and molecules.';
  needsShape.description = 'Internal needs of this device: reads, edits, selects and submits per organism.';
  const unit = { type: 'object', additionalProperties: false, description: 'Definition and needs of one device.', required: ['definition', 'needs'], properties: { definition: pageShape, needs: needsShape } };
  return { type: 'object', additionalProperties: false, required: ['desktop', 'mobile', 'categoryReason', 'notes'], properties: { desktop: unit, mobile: unit, categoryReason: { type: 'string', description: 'Why desktop and mobile share this template category.' }, notes: IMPROVE_NOTES_SCHEMA_PROPERTY } };
}

export function withWriteEnum(schema: Record<string, unknown>, writeKeys: readonly string[]): Record<string, unknown> {
  if (!writeKeys.length) return schema;
  const copy = structuredClone(schema) as { properties?: { organisms?: { additionalProperties?: { properties?: { submits?: { items?: { properties?: { write?: Record<string, unknown> } } } } } } } };
  const write = copy.properties?.organisms?.additionalProperties?.properties?.submits?.items?.properties?.write;
  if (!write) throw new Error('D2_PAGES_SCHEMA_WRITE_MISSING');
  write.enum = [...writeKeys];
  return copy as Record<string, unknown>;
}

/** category, organism kind, navigate target and molecule tags are choices inside lists the code knows. */
export function withPageEnums(schema: Record<string, unknown>, enums: D2PageChoiceEnums): Record<string, unknown> {
  const copy = structuredClone(schema) as Record<string, unknown>;
  const at = (path: string[]): Record<string, unknown> => {
    let node: unknown = copy;
    for (const key of path) node = (node as Record<string, unknown> | undefined)?.[key];
    if (!node || typeof node !== 'object') throw new Error(`D2_PAGES_SCHEMA_FIELD_MISSING: ${path.join('.')}`);
    return node as Record<string, unknown>;
  };
  const limit = (path: string[], values: readonly string[]) => { if (values.length) at(path).enum = [...values]; };
  limit(['properties', 'template', 'properties', 'category'], enums.categories);
  limit(['properties', 'organisms', 'additionalProperties', 'properties', 'kind'], enums.kinds);
  limit(['properties', 'organisms', 'additionalProperties', 'properties', 'intents', 'items', 'properties', 'to'], enums.targets);
  limit(['properties', 'molecules', 'additionalProperties', 'items', 'properties', 'preferred'], enums.tags);
  limit(['properties', 'molecules', 'additionalProperties', 'items', 'properties', 'alternative'], enums.tags.length ? ['', ...enums.tags] : []);
  return copy;
}

/** Tool answers list organisms and molecules by `id`. The def and the gates keep the maps. A map answer is unchanged. */
export function fromDecisionLists(response: unknown): unknown {
  if (!response || typeof response !== 'object' || Array.isArray(response)) return response;
  const root = response as Record<string, unknown>;
  let changed = false;
  const out: Record<string, unknown> = { ...root };
  for (const device of ['desktop', 'mobile'] as const) {
    const unit = asRecord(root[device]);
    if (!unit) continue;
    const definition = asRecord(unit.definition);
    const needs = asRecord(unit.needs);
    const organisms = listed(definition?.organisms, `${device}.definition.organisms`, dropId);
    const molecules = listed(definition?.molecules, `${device}.definition.molecules`, item => item.recommendations);
    const needOrganisms = listed(needs?.organisms, `${device}.needs.organisms`, dropId);
    if (!organisms && !molecules && !needOrganisms) continue;
    changed = true;
    out[device] = {
      ...unit,
      definition: definition ? { ...definition, ...(organisms ? { organisms: organisms.map } : {}), ...(molecules ? { molecules: molecules.map } : {}) } : unit.definition,
      needs: needs ? { ...needs, ...(needOrganisms ? { organisms: needOrganisms.map } : {}) } : unit.needs,
    };
  }
  return changed ? out : response;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function dropId(item: Record<string, unknown>): Record<string, unknown> {
  const { id: _id, ...rest } = item;
  return rest;
}
function listed(value: unknown, place: string, take: (item: Record<string, unknown>) => unknown): { map: Record<string, unknown> } | null {
  if (!Array.isArray(value)) return null;
  const map: Record<string, unknown> = {};
  for (const raw of value) {
    const item = asRecord(raw);
    const id = typeof item?.id === 'string' ? item.id : '';
    if (Object.hasOwn(map, id)) throw new Error(`D2_PAGE11_ORGANISM_DUPLICATE: ${place}.${id}`);
    map[id] = take(item ?? {});
  }
  return { map };
}
function toDecisionList(schema: Record<string, unknown>, key: 'organisms' | 'molecules', kind: 'object' | 'list'): void {
  const properties = asRecord(schema.properties);
  const node = asRecord(properties?.[key]);
  const extra = node?.additionalProperties;
  if (!properties || !node || !extra || typeof extra !== 'object' || Array.isArray(extra)) throw new Error(`D2_PAGES_SCHEMA_FIELD_MISSING: ${key}`);
  const copy = structuredClone(node);
  delete copy.additionalProperties;
  copy.type = 'array';
  if (kind === 'object') {
    const item = structuredClone(extra) as Record<string, unknown>;
    const itemProperties = { ...(asRecord(item.properties) ?? {}), id: { type: 'string', description: 'Id of this row, as the answer names it.' } };
    const required = Array.isArray(item.required) ? item.required.map(String) : [];
    if (!required.includes('id')) required.push('id');
    item.properties = itemProperties;
    item.required = required;
    copy.items = item;
  } else {
    const recommendations = structuredClone(extra) as Record<string, unknown>;
    recommendations.description = 'Molecule choices for this organism.';
    copy.items = { type: 'object', additionalProperties: false, required: ['id', 'recommendations'], properties: { id: { type: 'string', description: 'Id of this row, as the answer names it.' }, recommendations } };
  }
  properties[key] = copy;
}
