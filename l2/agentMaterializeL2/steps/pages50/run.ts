/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/run.ts" enhancement="_blank"/>

// pages50, one page × device: context and prompt for the LLM, then approval of its answer.
// The page sees the shared only through the declaration shared40 saved (web/shared/<pageId>Dts.txt).
// Approval = normalize a molecule tag that carries the project number → move the i18n catalogue before the class → gate → write web/<device>/<genome>/<pageId>.ts → Studio compile → receipt. The genome is the page folder:
// page11, or a UX variant such as page21 (14/10/2026) that has its own page11 defs and reuses the page's shared. The receipt holds
// the hash of the whole prompt context: any change in the declaration, page11, template, tokens, molecule
// contracts, locales or prompt regenerates the page; an unchanged context reuses it with no LLM call.

import { readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { readL4Module, renderL4Slice, resolveL4Refs } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { compileWithDeclaration } from '/_102020_/l2/agentMaterializeL2/helpers/studioDeclaration.js';
import { m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import { L2_PRIMARY_GENOME, moleculeGroupFolder, parseL2Page11, type L2Page11Definition, type L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { parseL2Shared, type L2SharedDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { parseL2Contract, typeMembers, type L2ContractDefinition, type L2ContractRoute } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';
import { m4OwnedFile, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4Page11Hashes, m4PriorDefsMatch, m4UnitDefsHash, type M4InputSnapshot, type M4PriorInput } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { loadMoleculeCatalog, m4DefsInfo, moleculeIndexInfo, templateInfo, type M4InputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { M4_DEFS_CHANGED, M4_REUSE_FINGERPRINT, deleteGeneratedFile, m4DefsAllowKeep, m4SharedReuseBlocker, readM4Prior, readM4Snapshot, sharedDeclarationInfo, sharedSourceInfo, storedHash, studioSharedPort, undoGeneratedWrite, type M4SharedPort } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { m4NestedSelectionMembers } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import { m4SharedClassName } from '/_102020_/l2/agentMaterializeL2/steps/shared40/gate.js';
import {
  M4_MOLECULE_LIBRARY, M4_SCENARY_IMPORT, M4_SCENARY_TAG, gateM4PageSource, m4MoleculeEvents, m4MoleculeImport, m4MoleculeProject, m4MoleculeProjects, m4MoleculeSurfaceLine, m4ResolveMoleculeProject, m4TargetMoleculeImport, m4PageHistory, m4PageOnlyRequests, m4PageClassName, m4PageMoleculeTags, m4PagePath, m4PageTag, m4SharedImport, type M4PageTarget,
} from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';
import { extractExportedObject } from '/_102020_/l2/helpers/assistantCatalog/asSource.js';
import { defsWithoutHistory, type DefsHistoryEntry } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';

export const M4_PAGE_VERSION = '2026-10-05-materialize-l2-v4-page-v1' as const;
export const M4_PAGE_TOOL = 'submitPageTs' as const;
/**
 * Off by decision of Guilherme (01/10/2026): he judges the final page himself. The gate still runs and
 * every issue is recorded in the receipt and the trace; only the Studio compile refuses a page.
 * Set to true to make the contract errors refuse again.
 */
export const M4_PAGE_GATE_ENFORCED = false;
/** One generation plus up to three focused repairs (agentFix style, as shared40); an environment failure stops at once. */
export const M4_PAGE_MAX_ATTEMPTS = 4;
export const M4_DEVICES: readonly L2Page11Device[] = ['desktop', 'mobile'];

export interface M4PageContext {
  identity: M4RunIdentity;
  pageId: string;
  device: L2Page11Device;
  /** The page folder: page11 or a UX variant (page21…). */
  genome: string;
  prompt: string;
  target: M4PageTarget;
  humanPrompt: string;
  contextHash: string;
  /** The DATA of the page: its page11 unit (defs, contract, L4) and the shared declaration it codes against. Compared for reuse. */
  dataHash: string;
  /** Own defs of this page (contract, shared, this device's page11, and its history when there is one). The L4 slice is not part of it. */
  defsHash: string;
  /** The shared declaration the page codes against; the repair prompt sends it again. */
  declaration: string;
  /**
   * The row types (contract projections) the declaration only imports. Without them the page saw
   * `MovimentacaoEstoqueLoad` by name and guessed `dataHora` from the organism text ("data e hora") for
   * `movimentadoEm`, in every run and every repair (controleEstoque, 02/10/2026).
   */
  rowTypes: string;
  /**
   * What each route returns, copied from the contract. The declaration only names `Output<'route'>`;
   * this is the shape (`{ items, page, pageSize, hasMore }` and the rest). '' when the contract has no route.
   */
  routeOutputs: string;
  /** The platform types (MDM ontology of 102034) the contract uses, with the meaning of each field; '' when none. */
  platformTypes: string;
  /** The Studio edit history of the page11: how many entries the generation was given, and which were dropped. Absent = none. */
  history?: M4PageHistoryReport;
}
export interface M4PageHistoryReport { given: number; dropped: Array<{ entry: string; reason: string }> }
export interface M4PageReceipt {
  schemaVersion: typeof M4_PAGE_VERSION;
  project: number;
  module: string;
  pageId: string;
  device: L2Page11Device;
  /** Absent in receipts of page11 written before 14/10/2026. */
  genome?: string;
  /** What the LLM was sent (prompt included). Recorded, never compared: a prompt or template change regenerates nothing until --force. */
  contextHash: string;
  /** The data fingerprint compared for reuse; absent in receipts before 22/10/2026, which are adopted. */
  dataHash?: string;
  /** Own defs of this page, without the L4 slice. Absent on receipts written before d2_371. */
  defsHash?: string;
  fingerprint?: typeof M4_REUSE_FINGERPRINT;
  sourcePath: string;
  sourceHash: string;
  attempt: number;
  /** The design decisions the LLM returned with the page (concept, views, decisions). */
  design: M4PageDesign | null;
  /** Design observations of the gate: recorded, never a refusal. */
  advisories: Array<{ code: string; message: string }>;
  /** The Studio edit history the page was generated with (28/10/2026); absent when the page11 has none. */
  history?: M4PageHistoryReport;
  /**
   * Form fields of this page, `command:path:type:required`, sorted. Absent on receipts written before
   * that list existed; those stay on the old check and gain the list the next time the receipt is written.
   */
  formFields?: string[];
}

export interface M4PageDesign { concept: string; views: Array<{ id: string; purpose: string }>; decisions: string }

/** The shared40 port plus a compile that does not require a declaration. */
export type M4PagePort = M4SharedPort;
export const studioPagePort: M4PagePort = { ...studioSharedPort, compile: (info, source) => compileWithDeclaration(info, source, false) };

export const pagePromptInfo: Ns5FileInfo = { project: 102020, level: 2, folder: 'agentMaterializeL2/steps/pages50', shortName: 'prompt', extension: '.md' };
export const pageRepairPromptInfo: Ns5FileInfo = { ...pagePromptInfo, shortName: 'promptRepair' };
export function pageSourceInfo(identity: M4RunIdentity, pageId: string, device: L2Page11Device, genome: string = L2_PRIMARY_GENOME): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web/${device}/${genome}`, shortName: pageId, extension: '.ts' };
}
const ownedFolder = (identity: M4RunIdentity) => `${identity.module}/pipeline/agentMaterializeL2/pages50`;
/** page11 keeps the names it always had (`minhas_despesasDesktop`); a variant adds its folder (`minhas_despesasDesktopPage21`). */
const unitName = (pageId: string, device: L2Page11Device, genome: string = L2_PRIMARY_GENOME) => `${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}${genome === L2_PRIMARY_GENOME ? '' : `${genome[0].toUpperCase()}${genome.slice(1)}`}`;
export function pageReceiptInfo(identity: M4RunIdentity, pageId: string, device: L2Page11Device, genome: string = L2_PRIMARY_GENOME): Ns5FileInfo {
  return { ...m4OwnedFile(identity, unitName(pageId, device, genome)), folder: ownedFolder(identity) };
}
export function pageAttemptInfo(identity: M4RunIdentity, pageId: string, device: L2Page11Device, attempt: number, genome: string = L2_PRIMARY_GENOME): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: ownedFolder(identity), shortName: `${unitName(pageId, device, genome)}Attempt${attempt}`, extension: '.txt' };
}

/**
 * Base color token names of the first theme of l2/designSystem.ts (variants and _dark- keys dropped). The key may be
 * bare (`color: {`, hand-written) or quoted (`"color": {`, what the DS editor writes with JSON.stringify).
 */
export function designTokenNames(source: string): string[] {
  const key = /"?\bcolor"?\s*:\s*\{/u.exec(source);
  if (!key) return [];
  // From the brace on: a quoted key would otherwise be read as a token name itself.
  const start = key.index + key[0].length - 1;
  const block = source.slice(start, source.indexOf('}', start));
  return [...new Set([...block.matchAll(/"([a-z0-9-]+)"\s*:/gu)].map(match => match[1]).filter(name => !/-(?:hover|focus|disabled)$/u.test(name) && !name.startsWith('_dark-')))];
}

/**
 * Catalogue keys of module.defs.ts productLanguages, default first: the whole code in lower case ('pt-BR' → 'pt-br').
 * The same key agentAddLanguage writes (`normalizeLocale`, map key 'pt-br', const pageMessage_pt_br), and the one the
 * runtime matches first (getMessageKey: exact `lang`, then two letters). Until 14/10/2026 it was cut to two letters,
 * so pt-BR and pt-PT fell on the same `pt`, and agentAddLanguage could not find the `pt` a page already had.
 */
export function productLocales(moduleSource: string): string[] {
  const list = /"productLanguages"\s*:\s*\[([^\]]*)\]/u.exec(moduleSource)?.[1] ?? '';
  const languages = [...list.matchAll(/"([^"]+)"/gu)].map(match => match[1]);
  const fallback = /"defaultLanguage"\s*:\s*"([^"]+)"/u.exec(moduleSource)?.[1];
  const ordered = [fallback, ...languages].filter((item): item is string => Boolean(item));
  const keys = [...new Set(ordered.map(m4LocaleKey).filter(Boolean))];
  return keys.length ? keys : ['en'];
}

/** l4/<module>/pool/l2/web/backend.json — the L2 plan (page → usecase). Absent: the page names no outside system. */
export function backendPlanInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: `${identity.module}/pool/l2/web`, shortName: 'backend', extension: '.json' };
}
/** l4/<module>/integration.defs.ts — call connections and the titles of outside systems. */
export function integrationDefsInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 4, folder: identity.module, shortName: 'integration', extension: '.defs.ts' };
}

async function readOptional(port: Pick<M4PagePort, 'exists' | 'read'>, info: Ns5FileInfo): Promise<string | null> {
  return port.exists(info) ? await port.read(info) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * With `frontend.json` (`sees`: the `from` of every `see` of the page, not null), the pairs come from it: a
 * `connection.operation` names the connection; an `Entity.capability` counts as a `list` and a `read` of the entity.
 *
 * Systems this page reads from outside the module, or [] when it reads none.
 * `endpoints[].page` → `usecaseRef` → `usecases[]` (`entity` + `operation` `list`/`read`) matched to
 * `connections[]` of `direction: 'call'` (`entityRefs`, `effect`). Titles come from `externalSystems`, never from route text.
 * A missing plan or integration file is no system and no error. A plan that exists but is not JSON is an error.
 */
export function m4OutsideSystemsSection(moduleId: string, pageId: string, backendText: string | null, integrationText: string | null, sees: readonly string[] | null = null): string[] {
  if ((backendText === null && !sees) || integrationText === null) return [];
  let backend: unknown;
  try { backend = sees ? {} : JSON.parse(backendText!) as unknown; }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`M4_PAGE_BACKEND_UNREADABLE: l4/${moduleId}/pool/l2/web/backend.json: ${message}`);
  }
  const plan = asRecord(backend);
  const integration = asRecord(extractExportedObject(integrationText));
  if (!plan || !integration) return [];
  const usecases = new Map<string, { entity: string; operation: string }>();
  for (const item of Array.isArray(plan.usecases) ? plan.usecases : []) {
    const row = asRecord(item);
    const usecaseId = asText(row?.usecaseId);
    const entity = asText(row?.entity);
    const operation = asText(row?.operation);
    if (usecaseId && entity && (operation === 'list' || operation === 'read')) usecases.set(usecaseId, { entity, operation });
  }
  const pairs: Array<{ entity: string; operation: string }> = [];
  for (const item of Array.isArray(plan.endpoints) ? plan.endpoints : []) {
    const row = asRecord(item);
    if (asText(row?.page) !== pageId) continue;
    const usecase = usecases.get(asText(row?.usecaseRef));
    if (usecase && !pairs.some(pair => pair.entity === usecase.entity && pair.operation === usecase.operation)) pairs.push(usecase);
  }
  const connections = (Array.isArray(integration.connections) ? integration.connections : []).map(asRecord);
  const named = new Set<string>();
  for (const from of sees ?? []) {
    const call = connections.find(row => asText(row?.direction) === 'call' && `${asText(row?.connectionId)}.${asText(row?.operationId)}` === from);
    if (call) { named.add(asText(call.connectionId)); continue; }
    const entity = from.split('.')[0];
    for (const operation of ['list', 'read']) pairs.push({ entity, operation });
  }
  if (!pairs.length && !named.size) return [];
  const systems = new Map<string, { title: string; settings: Array<{ id: string; title: string }> }>();
  for (const item of Array.isArray(integration.externalSystems) ? integration.externalSystems : []) {
    const row = asRecord(item);
    const id = asText(row?.id);
    const title = asText(row?.title);
    if (!id || !title || systems.has(id)) continue;
    const settings: Array<{ id: string; title: string }> = [];
    for (const setting of Array.isArray(row?.settings) ? row.settings : []) {
      const field = asRecord(setting);
      const settingId = asText(field?.id);
      const settingTitle = asText(field?.title);
      if (settingId && settingTitle) settings.push({ id: settingId, title: settingTitle });
    }
    systems.set(id, { title, settings });
  }
  const chosen: string[] = [];
  for (const row of connections) {
    if (asText(row?.direction) !== 'call') continue;
    const effect = asText(row?.effect);
    const refs = Array.isArray(row?.entityRefs) ? row.entityRefs.map(asText) : [];
    const connectionId = asText(row?.connectionId);
    const hit = named.has(connectionId) || pairs.some(pair => pair.operation === effect && refs.includes(pair.entity));
    if (hit && systems.has(connectionId) && !chosen.includes(connectionId)) chosen.push(connectionId);
  }
  if (!chosen.length) return [];
  const link = `/monitor/external-systems?module=${moduleId}`;
  return [
    '# Systems outside this page',
    ...chosen.flatMap(id => {
      const system = systems.get(id);
      if (!system) return [];
      const settings = system.settings.map(item => `${item.id} → ${item.title}`).join('; ');
      return [`- ${system.title}; link: ${link}${settings ? `; settings: ${settings}` : ''}`];
    }),
    '',
  ];
}

/** The line the prompt repeats: a `refused` from a listed call is a screen state, with catalogue words. */
export const M4_CONNECTION_REFUSED_LINE = 'a request error with code \'refused\' from one of these calls is a state of the screen: a neutral title and a catalogue text saying, in this page\'s words, that the system refused for this person or record; never the raw message, never "could not open"';

function journeyStepKey(step: string): string {
  return step.trim().replaceAll('/', '.');
}

/** Journey steps this page serves. A step with no organism is only forwarded (`continuesIn`). */
export function m4ServedJourneySteps(journeys: readonly { step: string; organisms: readonly string[] }[]): string[] {
  return journeys.filter(item => item.organisms.length > 0).map(item => item.step);
}

function operationDescription(catalogText: string | null, operationId: string, fallback: string): string {
  const catalog = catalogText ? asRecord(extractExportedObject(catalogText)) : null;
  for (const item of Array.isArray(catalog?.operations) ? catalog.operations : []) {
    const row = asRecord(item);
    if (asText(row?.operationId) !== operationId) continue;
    const description = asText(row?.description);
    if (description) return description;
  }
  return fallback;
}

/** One call this page makes: `<connectionId>.<operationId>` and the description the section shows. */
export interface M4ConnectionCall { id: string; description: string }

/**
 * Call connections whose `usedBy` names a journey step of this page, or [] when none do.
 * The operation description is read from the connection catalogue (`operations[]`); the integration
 * description is the reserve when that catalogue is missing. A missing integration is no section.
 */
export function m4ConnectionCalls(moduleId: string, journeySteps: readonly string[], integrationText: string | null, catalogs: ReadonlyMap<string, string | null>): M4ConnectionCall[] {
  void moduleId;
  if (integrationText === null) return [];
  const integration = asRecord(extractExportedObject(integrationText));
  if (!integration) return [];
  const steps = new Set(journeySteps.map(journeyStepKey).filter(Boolean));
  if (!steps.size) return [];
  const calls: M4ConnectionCall[] = [];
  for (const item of Array.isArray(integration.connections) ? integration.connections : []) {
    const row = asRecord(item);
    if (asText(row?.direction) !== 'call') continue;
    const usedBy = Array.isArray(row?.usedBy) ? row.usedBy.map(asText) : [];
    if (!usedBy.some(step => steps.has(step))) continue;
    const connectionId = asText(row?.connectionId);
    const operationId = asText(row?.operationId);
    if (!connectionId || !operationId) continue;
    calls.push({ id: `${connectionId}.${operationId}`, description: operationDescription(catalogs.get(connectionId) ?? null, operationId, asText(row?.description)) });
  }
  return calls;
}

/** Calls whose description says they can answer `refused` (the word, not a longer token). */
export function m4RefusingConnections(calls: readonly M4ConnectionCall[]): string[] {
  return calls.filter(call => /\brefused\b/u.test(call.description)).map(call => call.id);
}

/** The `# Connections this page calls` lines, or [] when the page calls none. */
export function m4ConnectionCallsLines(calls: readonly M4ConnectionCall[]): string[] {
  if (!calls.length) return [];
  return ['# Connections this page calls', ...calls.map(call => `- ${call.id}: ${call.description}`), M4_CONNECTION_REFUSED_LINE, ''];
}

/** The `# Connections this page calls` section, or [] when the page calls none. */
export function m4ConnectionCallsSection(moduleId: string, journeySteps: readonly string[], integrationText: string | null, catalogs: ReadonlyMap<string, string | null>): string[] {
  return m4ConnectionCallsLines(m4ConnectionCalls(moduleId, journeySteps, integrationText, catalogs));
}

/** Connection catalogues (102034) for the call connections this page's journey steps name. */
async function m4ConnectionCatalogs(port: Pick<M4PagePort, 'exists' | 'read'>, integrationText: string | null, journeySteps: readonly string[]): Promise<Map<string, string | null>> {
  const catalogs = new Map<string, string | null>();
  const integration = integrationText ? asRecord(extractExportedObject(integrationText)) : null;
  const steps = new Set(journeySteps.map(journeyStepKey).filter(Boolean));
  for (const item of Array.isArray(integration?.connections) ? integration.connections : []) {
    const row = asRecord(item);
    if (asText(row?.direction) !== 'call') continue;
    const usedBy = Array.isArray(row?.usedBy) ? row.usedBy.map(asText) : [];
    if (!usedBy.some(step => steps.has(step))) continue;
    const connectionId = asText(row?.connectionId);
    if (!connectionId || catalogs.has(connectionId)) continue;
    const info: Ns5FileInfo = { project: 102034, level: 2, folder: 'shared/contracts/connections', shortName: connectionId, extension: '.ts' };
    catalogs.set(connectionId, port.exists(info) ? await port.read(info) : null);
  }
  return catalogs;
}

export async function buildM4PageContext(identity: M4RunIdentity, pageId: string, device: L2Page11Device, port: M4PagePort = studioPagePort, snapshot?: M4InputSnapshot, genome: string = L2_PRIMARY_GENOME): Promise<M4PageContext> {
  const snap = snapshot ?? await readM4Snapshot(identity, port);
  const page = snap.pages.find(item => item.pageId === pageId);
  if (!page || page.status !== 'accepted') throw new Error(`M4_PAGE_NOT_ACCEPTED: ${pageId}`);
  const blocker = await m4SharedReuseBlocker(identity, pageId, port, snap);
  if (blocker) throw new Error(`M4_PAGE_SHARED_NOT_READY: the shared of ${pageId} is not reusable (${blocker}); shared40 must approve it first.`);

  // A variant must be accepted by input20 (its page11 parses and needs no shared member the page11 does not have).
  const variant = genome === L2_PRIMARY_GENOME ? null : page.variants?.find(item => item.genome === genome);
  if (genome !== L2_PRIMARY_GENOME && variant?.status !== 'accepted') throw new Error(`M4_PAGE_NOT_ACCEPTED: ${pageId} ${genome}`);
  const expected = variant ? variant.inputs[device]?.sha256 : page.inputs[device]?.sha256;
  const fileSource = await port.read(m4DefsInfo(identity, device, pageId, genome));
  // input20 records the page11 without its Studio edit history (helpers/defsHistory); the history is read here, fresh.
  const page11Source = defsWithoutHistory(fileSource);
  if (await sha256Text(page11Source) !== expected) throw new Error(`M4_PAGE_INPUT_STALE: ${pageId} ${device}${variant ? ` ${genome}` : ''} changed after input20; run the agent again.`);
  const { definition: page11, history: fileHistory } = parseL2Page11(fileSource);
  // Where each molecule comes from: the project's own copy first (Studio "Personalizar", or a molecule the
  // project created and the user swapped to), then the dependencies, then the library.
  const resolveMolecule = m4MoleculeResolver(identity.project, m4ProjectDependencies(identity.project), port);
  const history = m4PageHistory(page11, fileHistory, tag => resolveMolecule(tag) !== null);
  const shared = parseL2Shared(await port.read(m4DefsInfo(identity, 'shared', pageId))).definition;
  const declaration = await port.read(sharedDeclarationInfo(identity, pageId));
  // What the shared starts by itself is read from its code; the other requests are the page's to start.
  const sharedInfo = sharedSourceInfo(identity, pageId);
  const sharedText = port.exists(sharedInfo) ? await port.read(sharedInfo) : '';
  const pageOnlyRequests = m4PageOnlyRequests(shared, sharedText, Object.values(page.methods ?? {}));
  const contractSource = await port.read(m4DefsInfo(identity, 'contract', pageId));
  const rowTypes = m4RowTypes(contractSource);
  const routeOutputs = m4RouteOutputs(contractSource);
  const platformTypes = await m4PlatformTypes(contractSource, port);
  const template = templateInfo(page11.template.category);
  const templateText = template && port.exists(template) ? await port.read(template) : '';
  const designSystem: Ns5FileInfo = { project: identity.project, level: 2, folder: '', shortName: 'designSystem', extension: '.ts' };
  const tokens = port.exists(designSystem) ? designTokenNames(await port.read(designSystem)) : [];
  const moduleInfo: Ns5FileInfo = { project: identity.project, level: 4, folder: identity.module, shortName: 'module', extension: '.defs.ts' };
  const locales = port.exists(moduleInfo) ? productLocales(await port.read(moduleInfo)) : ['en'];

  const tags = m4PageMoleculeTags(page11, history.kept);
  const moleculeProjects = m4MoleculeProjects(tags, resolveMolecule);
  const groups = new Map<string, { index: string; usage: string }>();
  for (const tag of tags) {
    const folder = moleculeGroupFolder(tag);
    if (groups.has(folder)) continue;
    const index = await port.read(moleculeIndexInfo(tag));
    const usageRef = /usageContract\s*=\s*'\/_(\d+)_\/l(\d)\/([^']+)\/([^'/]+)'/u.exec(index);
    const usage = usageRef ? await port.read({ project: Number(usageRef[1]), level: Number(usageRef[2]), folder: usageRef[3], shortName: usageRef[4], extension: '.ts' }) : '';
    groups.set(folder, { index, usage });
  }
  // The skill of each recommended molecule (its own .defs.ts), next to the group usage contract: the group
  // contract only says what the siblings share; the skill says what this tag does (06/10/2026: atendimento,
  // desktop and mobile guessed differently what ml-search-bar emits when its text is cleared).
  const skills: Array<{ tag: string; skill: string }> = [];
  for (const tag of tags) {
    // A copy's skill when it has one (it may have been changed with the copy), else the library's.
    const copy = m4MoleculeFile(tag, moleculeProjects[tag] ?? M4_MOLECULE_LIBRARY, '.defs.ts');
    const info = port.exists(copy) ? copy : m4MoleculeFile(tag, M4_MOLECULE_LIBRARY, '.defs.ts');
    const source = port.exists(info) ? await port.read(info) : '';
    const skill = /export const skill = `([\s\S]*?)`;/u.exec(source)?.[1]?.trim() ?? '';
    if (skill) skills.push({ tag, skill });
  }

  const l4Context = page.l4 ? await readL4Module(identity.project, identity.module, { listDefs: (project, folder) => port.listDefs(project, folder, 4), exists: port.exists, read: port.read }) : null;
  const l4Slice = l4Context && page.l4 ? resolveL4Refs(l4Context, page.l4) : null;
  const l4 = l4Slice ? renderL4Slice(l4Slice) : '';
  const l4Fields = l4Slice && !l4Slice.wide
    ? l4Slice.entities.flatMap(entity => entity.fields.filter(field => field.title).map(field => ({ entityId: entity.entityId, path: field.path, title: field.title })))
    : [];
  const integrationText = await readOptional(port, integrationDefsInfo(identity));
  const journeySteps = m4ServedJourneySteps(shared.journeys);
  const frontendPlan = await readM4Plan(identity, port);
  const sees = frontendPlan ? (frontendPlan.pages.find(item => item.pageId === pageId)?.does ?? []).filter(action => action.kind === 'see').flatMap(action => action.from) : null;
  const outsideSystems = m4OutsideSystemsSection(identity.module, pageId, frontendPlan ? null : await readOptional(port, backendPlanInfo(identity)), integrationText, sees);
  const connectionCatalogs = await m4ConnectionCatalogs(port, integrationText, journeySteps);
  const connectionCalls = m4ConnectionCalls(identity.module, journeySteps, integrationText, connectionCatalogs);
  const refusingConnections = m4RefusingConnections(connectionCalls);

  const scenaryInfo: Ns5FileInfo = { project: 102020, level: 2, folder: 'molecules', shortName: 'ml-scenary', extension: '.defs.ts' };
  const scenarySource = port.exists(scenaryInfo) ? await port.read(scenaryInfo) : '';
  const scenaryContract = /export const skill = `([\s\S]*?)`;/u.exec(scenarySource)?.[1]?.trim() ?? '';

  const target: M4PageTarget = {
    ...identity, pageId, device, page11,
    ...(genome === L2_PRIMARY_GENOME ? {} : { genome }),
    sharedClassName: m4SharedClassName(identity.module, pageId),
    locales, tokens,
    methods: page.methods ?? {},
    moleculeEvents: await m4PageMoleculeEvents(tags, port, moleculeProjects),
    pageOnlyRequests,
    sharedSource: sharedText,
    sharedDefs: shared,
    navigations: page.navigations ?? [],
    ...(refusingConnections.length ? { refusingConnections } : {}),
    contract: parseL2Contract(contractSource).definition,
    ...(history.kept.length ? { history: history.kept } : {}),
    ...(Object.keys(moleculeProjects).length ? { moleculeProjects } : {}),
  };
  const prompt = await port.read(pagePromptInfo);
  const parts = [
    '# Target',
    `- path: ${m4PagePath(target)}`,
    `- device: ${device}`,
    `- tag: ${m4PageTag(identity.project, identity.module, device, pageId, genome)}`,
    `- class: ${m4PageClassName(identity.module, device, pageId, genome)} extends ${target.sharedClassName}`,
    `- shared import: ${m4SharedImport(target)}`,
    `- locales (default first): ${locales.join(', ')}`,
    '',
    '# Intents → the shared method each one calls',
    ...(Object.keys(target.methods ?? {}).length ? Object.entries(target.methods ?? {}).map(([intent, method]) => `- ${intent} → this.${method}(…)`) : ['- none']),
    '',
    `# Shared declaration — web/shared/${pageId}.d.ts`,
    '```ts', declaration.trim(), '```',
    '',
    `# Row types — web/contracts/${pageId}.defs.ts (the only fields a row has)`,
    '```ts', rowTypes, '```',
    '',
    ...m4RouteOutputsSection(pageId, routeOutputs),
    ...m4PlatformTypesSection(platformTypes),
    `# Page definition — web/${device}/${genome}/${pageId}.defs.ts`,
    '```ts', page11Source.trim(), '```',
    '',
    ...m4PageHistorySection(history.kept),
    '# Journeys',
    '```json', JSON.stringify(shared.journeys, null, 2), '```',
    '',
    '# Business context (L4): labels, meanings, rules, journeys, actors',
    l4 || '(the module has no L4 context)',
    '',
    ...outsideSystems,
    ...m4ConnectionCallsLines(connectionCalls),
    `# Template — ${page11.template.category}`,
    templateText.trim() || '(template not found)',
    '',
    '# Design tokens (color)',
    tokens.length ? tokens.join(', ') : '(no design system: use neutral structural utilities only)',
    '',
    ...m4FormFieldsSection({ page11: target.page11, contract: target.contract, sharedDefs: target.sharedDefs, l4Fields }),
    '# Molecules of this page',
    ...(tags.length ? (await Promise.all(tags.map(async tag => {
      const info = m4MoleculeFile(tag, moleculeProjects[tag] ?? M4_MOLECULE_LIBRARY, '.ts');
      let surface = '';
      try { if (port.exists(info)) surface = m4MoleculeSurfaceLine(tag, await port.read(info)); } catch { /* unreadable: the line is omitted */ }
      return [`- <${tag}> — import '${m4TargetMoleculeImport(target, tag)}'`, ...(surface ? [surface] : [])];
    }))).flat() : ['(none: this page has no molecule recommendation. Build it with semantic HTML and Tailwind only, and import no molecule.)']),
    '',
    ...[...groups.entries()].flatMap(([folder, group]) => [`## Usage contract — ${folder}`, group.usage.trim() || '(usage contract not found)', '']),
    ...skills.flatMap(item => [`## Molecule — <${item.tag}>`, item.skill, '']),
    `## Scene host (optional, your decision) — <${M4_SCENARY_TAG}>, import '${M4_SCENARY_IMPORT}'`,
    scenaryContract || '(scene host contract not found: do not use scenes)',
  ];
  const humanPrompt = parts.join('\n');
  const unitHash = (variant ? variant.units : page.units).find(item => item.kind === device)?.inputHash ?? '';
  const dataHash = await sha256Text([unitHash, await storedHash(declaration)].join('\n'));
  const defsHash = await m4UnitDefsHash(page, device, (await m4Page11Hashes(fileSource)).history, genome);
  return {
    identity, pageId, device, genome, prompt, target, humanPrompt, contextHash: await sha256Text(`${prompt}\n---\n${humanPrompt}`), dataHash, defsHash, declaration, rowTypes, routeOutputs, platformTypes,
    ...(fileHistory.length ? { history: { given: history.kept.length, dropped: history.dropped } } : {}),
  };
}

/**
 * The Studio edits the user made on the previous version of this page, as one prompt section ('' lines when none).
 * The rule of how to honour them is in prompt.md; this section is the data, in the order they were last changed.
 */
export function m4PageHistorySection(history: readonly DefsHistoryEntry[]): string[] {
  if (!history.length) return [];
  return [
    '# User edits to keep — Studio history of this page (oldest change first)',
    '```json', JSON.stringify(history, null, 2), '```',
    '',
  ];
}

/**
 * The events each molecule of the page dispatches, read from its .ts (the code, not the description, decides what
 * reaches the page), plus the scene host. A molecule whose source cannot be read is left out, so it is not checked.
 */
/** A molecule's own file in `project`: `molecules/<group>/<name><extension>`. */
export function m4MoleculeFile(tag: string, project: number, extension: '.ts' | '.defs.ts'): Ns5FileInfo {
  return { project, level: 2, folder: `molecules/${moleculeGroupFolder(tag)}`, shortName: tag.slice(tag.indexOf('--') + 2), extension };
}

/** The dependencies of `project` as the runtime sees them; none outside the Studio (tests, a cold session). */
export function m4ProjectDependencies(project: number): number[] {
  try {
    const found = mls.l5.getProjectDependencies(project, false);
    return Array.isArray(found) ? found : [];
  } catch {
    return [];
  }
}

/** tag → the project the page takes it from (m4ResolveMoleculeProject over the port), one lookup per tag. */
export function m4MoleculeResolver(project: number, dependencies: readonly number[], port: Pick<M4PagePort, 'exists'>): (tag: string) => number | null {
  const order = [project, ...dependencies];
  const known = new Map<string, number | null>();
  return (tag: string) => {
    if (!known.has(tag)) known.set(tag, m4ResolveMoleculeProject(tag, order, candidate => port.exists(m4MoleculeFile(tag, candidate, '.ts'))));
    return known.get(tag) ?? null;
  };
}

export async function m4PageMoleculeEvents(tags: string[], port: Pick<M4PagePort, 'exists' | 'read'>, moleculeProjects: Record<string, number> = {}): Promise<Record<string, string[]>> {
  const sources: Array<[string, Ns5FileInfo]> = [
    // The events of the copy the page imports: a copy changed with IA may dispatch others.
    ...tags.map(tag => [tag, m4MoleculeFile(tag, moleculeProjects[tag] ?? M4_MOLECULE_LIBRARY, '.ts')] as [string, Ns5FileInfo]),
    [M4_SCENARY_TAG, { project: 102020, level: 2, folder: 'molecules', shortName: 'ml-scenary', extension: '.ts' }],
  ];
  const moleculeEvents: Record<string, string[]> = {};
  for (const [tag, info] of sources) {
    try {
      if (!port.exists(info)) continue;
      moleculeEvents[tag] = m4MoleculeEvents(await port.read(info));
    } catch { /* unreadable: not checked */ }
  }
  return moleculeEvents;
}

/** The MDM ontology of the platform: the meaning of each field of the platform types (Address, ContactSummary…). */
export const M4_PLATFORM_ONTOLOGY: Ns5FileInfo = { project: 102034, level: 1, folder: 'mdm/defs', shortName: 'ontology', extension: '.ts' };

/**
 * The ontology entries (`export const <Name> = { … } as const;`, with the comment above it) of every type the contract
 * declares under the same name, verbatim: the descriptions and examples say what each field holds (22/10/2026: the
 * mobile company_setup wrote the neighborhood and the complement both into `line3`). A missing ontology is an error.
 */
export async function m4PlatformTypes(contractSource: string, port: Pick<M4PagePort, 'exists' | 'read'>): Promise<string> {
  if (!port.exists(M4_PLATFORM_ONTOLOGY)) throw new Error(`M4_PAGE_ONTOLOGY_MISSING: ${displayPath(M4_PLATFORM_ONTOLOGY)} not found.`);
  const ontology = await port.read(M4_PLATFORM_ONTOLOGY);
  const names = [...new Set([...contractSource.matchAll(/^export interface (\w+)/gmu)].map(match => match[1]))];
  const entries: string[] = [];
  for (const name of names) {
    const start = ontology.search(new RegExp(`^export const ${name} = \\{`, 'mu'));
    if (start < 0) continue;
    const end = ontology.indexOf('} as const;', start);
    if (end < 0) throw new Error(`M4_PAGE_ONTOLOGY_UNREADABLE: ${displayPath(M4_PLATFORM_ONTOLOGY)}: ${name} has no closing "} as const;".`);
    const doc = /(\/\*\*[\s\S]*?\*\/)\s*$/u.exec(ontology.slice(Math.max(0, ontology.lastIndexOf('// ----', start)), start))?.[1];
    entries.push([doc, ontology.slice(start, end + '} as const;'.length)].filter(Boolean).join('\n'));
  }
  return entries.join('\n\n');
}

function m4PlatformTypesSection(platformTypes: string): string[] {
  return platformTypes ? [`# Platform types — meaning of each field (${displayPath(M4_PLATFORM_ONTOLOGY)})`, '```ts', platformTypes, '```', ''] : [];
}

const M4_MONEY_LINE = "// a decimal written as text, like '12.50': use Number(value) to format it or to give it to a molecule that takes a number; a number that comes from a molecule goes back as String(value)";
const M4_RECORD_ID_LINE = '// A field that holds the id of a record is for calls and for the selection; it is never shown to the person. Show the name that comes with it; when none comes, leave it out.';

/**
 * The projection interfaces of the contract (no route map): the exact shape of every row the shared exposes.
 * On top, the simple type aliases of the contract those rows use, as written (d2_394: `Money` reached the page
 * by name only).
 */
export function m4RowTypes(contractSource: string): string {
  const { definition } = parseL2Contract(contractSource);
  const rows = definition.projections.map(item => `export interface ${item.name} {\n${item.body.replace(/\n$/u, '')}\n}`).join('\n\n');
  if (!rows) return '(the contract declares no row type)';
  const bodies = definition.projections.map(item => item.body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/gu, '')).join('\n');
  const aliases = [...contractSource.replace(/\r\n/gu, '\n').matchAll(/^export type (\w+) = [^\n{}]+;$/gmu)]
    .filter(match => new RegExp(`\\b${match[1]}\\b`, 'u').test(bodies))
    .map(match => (match[1] === 'Money' ? `${M4_MONEY_LINE}\n${match[0]}` : match[0]));
  return [M4_RECORD_ID_LINE, ...aliases, '', rows].join('\n');
}

/** One block per route: a comment naming `Output<'route'>` and the output type as written in the contract. '' when there is no route. */
export function m4RouteOutputs(contractSource: string): string {
  const { definition } = parseL2Contract(contractSource);
  if (!definition.routes.length) return '';
  return definition.routes.map(route => `// Output<'${route.route}'> (${route.kind})\n${route.output}`).join('\n\n');
}

/** One field the person types in a form, taken from the command input of the contract. */
export interface M4FormField {
  command: string;
  organism: string;
  path: string;
  type: string;
  required: boolean;
  title?: string;
  molecule?: string;
}

/** Titles of L4 fields, so a form field can carry the label when the ontology has one. */
export interface M4FormFieldTitle { entityId: string; path: string; title: string }

export interface M4FormFieldSource {
  page11: L2Page11Definition;
  contract?: L2ContractDefinition;
  sharedDefs?: L2SharedDefinition;
  l4Fields?: readonly M4FormFieldTitle[];
}

/**
 * The fields a person fills, one list per form command (a `kind: form` organism and its submit intent).
 * `id` and `version`, and a member that arrives from the page selection (`contextInputs`), are not fields.
 */
export function m4FormFields(target: M4FormFieldSource): M4FormField[] {
  const shared = target.sharedDefs;
  const contract = target.contract;
  if (!shared || !contract) return [];
  const found: M4FormField[] = [];
  for (const [organism, row] of Object.entries(target.page11.organisms)) {
    if (row.kind !== 'form') continue;
    for (const intent of row.intents) {
      if (intent.kind !== 'submit') continue;
      const requestId = formRequestKey(shared, intent.id);
      if (!requestId || shared.requests[requestId]?.kind !== 'cmd') continue;
      const route = contract.routes.find(item => item.requestId === requestId);
      if (!route) continue;
      const entityId = route.writes?.split('.')[0] ?? '';
      const hidden = contextMemberNames(shared, route);
      for (const leaf of inputLeaves(route.input)) {
        if (leaf.path === 'id' || leaf.path === 'version' || hidden.has(leaf.path.split('.')[0])) continue;
        const title = target.l4Fields?.find(field => field.path === leaf.path && (!entityId || field.entityId === entityId))?.title;
        const molecule = moleculeFor(target.page11, organism, entityId, leaf.path);
        found.push({
          command: requestId, organism, path: leaf.path, type: leaf.type, required: !leaf.optional,
          ...(title ? { title } : {}),
          ...(molecule ? { molecule } : {}),
        });
      }
    }
  }
  return found;
}

/** The named decimal alias stands for the text it names, so a form signature does not change when only the name does. */
function formFieldSignatureType(type: string): string {
  return type.replace(/\bMoney\b/gu, 'string');
}

/** Stable ordered signature of the form fields. Title and molecule are not part of it. */
export function m4FormFieldSignatures(fields: readonly M4FormField[]): string[] {
  return fields.map(field => `${field.command}:${field.path}:${formFieldSignatureType(field.type)}:${field.required}`).sort();
}

/**
 * What changed between a receipt that already stored `formFields` and today's signature.
 * `null` when the receipt has no list, or the lists match. A missing list is not a change.
 */
export function m4FormFieldsDrift(saved: readonly string[] | undefined, today: readonly string[]): string | null {
  if (!saved) return null;
  const previous = [...saved].sort();
  const current = [...today].sort();
  if (previous.join('\n') === current.join('\n')) return null;
  const commandOf = (item: string) => item.slice(0, Math.max(item.indexOf(':'), 0));
  const restOf = (item: string) => item.slice(commandOf(item).length + 1);
  const commands = [...new Set([...previous, ...current].map(commandOf))].filter(Boolean).sort();
  const parts = commands.flatMap(command => {
    const before = previous.filter(item => commandOf(item) === command).map(restOf);
    const after = current.filter(item => commandOf(item) === command).map(restOf);
    const added = after.filter(item => !before.includes(item));
    const removed = before.filter(item => !after.includes(item));
    if (!added.length && !removed.length) return [];
    return [`${command} added ${added.join(', ')}, removed ${removed.join(', ')}`];
  });
  return `the form fields changed: ${parts.join('; ')}`;
}

function pageFormSignatures(target: M4PageTarget): string[] {
  return m4FormFieldSignatures(m4FormFields({ page11: target.page11, contract: target.contract, sharedDefs: target.sharedDefs }));
}

/** The prompt section, or [] when the page has no form field (the rest of the prompt stays as it is). */
export function m4FormFieldsSection(target: M4FormFieldSource): string[] {
  const fields = m4FormFields(target);
  if (!fields.length) return [];
  const groups = new Map<string, M4FormField[]>();
  for (const field of fields) {
    const key = `${field.command}\0${field.organism}`;
    groups.set(key, [...(groups.get(key) ?? []), field]);
  }
  const lines = ['# Form fields (from the contract): every one needs a control in its form'];
  for (const list of groups.values()) {
    const head = list[0];
    // A nested id that is the page's selection (`x: { id }`) asks for no control. m4FormFields keeps it: receipts sign it.
    const route = target.contract!.routes.find(item => item.requestId === head.command)!;
    const selected = m4NestedSelectionMembers(target.sharedDefs!, route);
    const typed = list.filter(field => !selected.some(item => item.member === field.path));
    if (typed.length) lines.push(`- ${head.command} (${head.organism}): ${typed.map(formFieldPhrase).join('; ')}`);
    for (const item of selected) lines.push(`- ${head.command} (${head.organism}): ${item.member} comes from the page's selection (${item.state}), never from a text field`);
  }
  lines.push('In a client.requiredMissing error, details.stateKeys holds full state keys: each one ends with the path of its field, or with the name of the selection. Match the ending.');
  lines.push('');
  return lines;
}

function formFieldPhrase(field: M4FormField): string {
  const notes: string[] = [];
  if (field.title) notes.push(`"${field.title}"`);
  if (field.molecule) notes.push(`molecule ${field.molecule}`);
  const tail = notes.length ? ` (${notes.join('; ')})` : '';
  return `${field.path} — ${formFieldType(field.type)}, ${field.required ? 'required' : 'optional'}${tail}`;
}

/** `string` is text; a union of string literals is `one of a|b`; every other type is written as the contract has it. */
function formFieldType(type: string): string {
  const trimmed = type.trim();
  if (trimmed === 'string') return 'text';
  const parts = trimmed.split('|').map(part => part.trim());
  if (parts.length > 1 && parts.every(part => /^'(?:[^'\\]|\\.)*'$/u.test(part))) return `one of ${parts.map(part => part.slice(1, -1)).join('|')}`;
  return trimmed;
}

function formRequestKey(shared: L2SharedDefinition, ref: string): string | null {
  if (shared.requests[ref]) return ref;
  return Object.entries(shared.requests).find(([, request]) => request.trigger === ref)?.[0] ?? null;
}

/** Top-level input members that the page already has from a `select:` entry param (the person does not type them). */
function contextMemberNames(shared: L2SharedDefinition, route: L2ContractRoute): Set<string> {
  const names = new Set<string>();
  for (const member of route.inputMembers) {
    const param = shared.entry.params[member.name];
    if (!param?.effect.startsWith('select:')) continue;
    const state = Object.entries(shared.states).find(([, item]) => item.source === `entry.params.${member.name}`)?.[0];
    if (state) names.add(member.name);
  }
  return names;
}

function moleculeFor(page11: L2Page11Definition, organism: string, entityId: string, path: string): string | undefined {
  const rows = page11.molecules[organism] ?? [];
  const match = rows.find(row => row.role === path) ?? (entityId ? rows.find(row => row.role === `${entityId}.${path}`) : undefined);
  return match?.preferred;
}

interface InputLeaf { path: string; type: string; optional: boolean }

/** Leaves of an inline input type, nested objects by dotted path. A `?` on the leaf or on an ancestor makes it optional. */
function inputLeaves(typeText: string, prefix = '', ancestorOptional = false): InputLeaf[] {
  const trimmed = typeText.trim();
  if (!trimmed.startsWith('{')) return [];
  const out: InputLeaf[] = [];
  for (const member of typeMembers(trimmed)) {
    const path = prefix ? `${prefix}.${member.name}` : member.name;
    const optional = ancestorOptional || member.optional;
    const nested = member.type.trim();
    if (nested.startsWith('{')) out.push(...inputLeaves(nested, path, optional));
    else out.push({ path, type: member.type.trim(), optional });
  }
  return out;
}

function m4RouteOutputsSection(pageId: string, routeOutputs: string): string[] {
  if (!routeOutputs) return [];
  return [
    `# Route outputs — web/contracts/${pageId}.defs.ts (what each request returns; the declaration's Output<…> types are these)`,
    '```ts', routeOutputs, '```',
    '',
  ];
}

export function buildM4PagePrompt(context: M4PageContext): { systemPrompt: string; humanPrompt: string } {
  return { systemPrompt: context.prompt, humanPrompt: context.humanPrompt };
}

/**
 * A focused repair (agentFix style, as shared40): fix the listed errors in the refused file and change
 * nothing else, against the real shared declaration. Not the generation prompt again.
 */
export async function buildM4PageRepairPrompt(context: M4PageContext, repair: { diagnostic: string; previous: string; design?: unknown }, port: Pick<M4PagePort, 'read'> = studioPagePort): Promise<{ systemPrompt: string; humanPrompt: string }> {
  const { target } = context;
  const parts = [
    '# Target',
    `- path: ${m4PagePath(target)}`,
    `- tag: ${m4PageTag(target.project, target.module, target.device, target.pageId, target.genome)}`,
    `- class: ${m4PageClassName(target.module, target.device, target.pageId, target.genome)} extends ${target.sharedClassName}`,
    `- locales (every one needs every key): ${target.locales.join(', ')}`,
    '',
    '# Errors',
    '```text', repair.diagnostic.trim(), '```',
    '',
    '# Refused file',
    '```ts', repair.previous.trim() || '(the previous answer had no source)', '```',
    '',
    '# Design of the refused answer (keep it)',
    '```json', JSON.stringify(repair.design ?? null, null, 2), '```',
    '',
    `# Shared declaration — web/shared/${target.pageId}.d.ts`,
    '```ts', context.declaration.trim(), '```',
    '',
    `# Row types — web/contracts/${target.pageId}.defs.ts (the only fields a row has)`,
    '```ts', context.rowTypes, '```',
    ...(context.routeOutputs ? ['', ...m4RouteOutputsSection(target.pageId, context.routeOutputs).slice(0, -1)] : []),
    ...(context.platformTypes ? ['', ...m4PlatformTypesSection(context.platformTypes).slice(0, -1)] : []),
  ];
  return { systemPrompt: await port.read(pageRepairPromptInfo), humanPrompt: parts.join('\n') };
}

/** `groupentertext--ml-enter-text-102040` → the tag without the project number, when that form is a molecule. */
const SUFFIXED_MOLECULE = /\b(group[a-z0-9]*--ml-[a-z][a-z0-9-]*)-(\d+)\b/gu;

/**
 * The page LLM sometimes names a molecule with the project number (the convention of this project's own
 * elements). Before the gate, a `group…--ml-…-<digits>` whose form without the suffix is in the molecule
 * index becomes that form, in the tag and in its import. One report line per tag; never a refusal.
 * A suffix whose bare tag is not indexed is left for the gate.
 */
export async function normalizeSuffixedMoleculeTags(source: string, port: M4PagePort, target: Pick<M4PageTarget, 'moleculeProjects'> = {}): Promise<{ text: string; lines: string[] }> {
  const found = [...source.matchAll(SUFFIXED_MOLECULE)].map(match => ({ base: match[1], full: `${match[1]}-${match[2]}` }));
  const bases = [...new Set(found.map(item => item.base))];
  if (!bases.length) return { text: source, lines: [] };
  const catalog: M4InputPort = { exists: port.exists, read: port.read, readJson: port.readJson, listDefs: (project, folder, level) => port.listDefs(project, folder, level ?? 2) };
  const listed = await loadMoleculeCatalog(bases, catalog);
  let text = source;
  const lines: string[] = [];
  for (const full of [...new Set(found.map(item => item.full))].sort()) {
    const base = full.replace(/-\d+$/u, '');
    if (!listed(base)) continue;
    const baseImport = m4TargetMoleculeImport(target, base);
    text = text.split(m4MoleculeImport(full, m4MoleculeProject(target, base))).join(baseImport);
    text = text.split(m4MoleculeImport(full)).join(baseImport);
    text = text.split(full).join(base);
    lines.push(`${full} -> ${base}`);
  }
  return { text, lines };
}

const I18N_START = '/// **collab_i18n_start**';
const I18N_END = '/// **collab_i18n_end**';

/** Index of the first top-level `@customElement` or `export class` line, or -1. */
function m4PageClassLine(text: string): number {
  const match = /^(?:@customElement|export class)/mu.exec(text);
  return match?.index ?? -1;
}

function lineOpens(text: string, index: number): boolean {
  return index === 0 || text[index - 1] === '\n';
}

/** The catalogue block declares only its own names, at column 0. Anything else stays put and the gate refuses the position. */
function catalogueBlockIsClosed(block: string): boolean {
  for (const line of block.split('\n')) {
    const declared = /^(?:export\s+)?(?:const|let|var|function|class|type|interface|enum|namespace|import)\s+([A-Za-z_$][\w$]*)?/u.exec(line);
    if (!declared) continue;
    if (line.startsWith('export ') || line.startsWith('import ')) return false;
    const name = declared[1] ?? '';
    if (name !== 'PageMessageType' && name !== 'pageMessages' && !/^pageMessage_[A-Za-z0-9_]+$/u.test(name)) return false;
  }
  return true;
}

/**
 * When the model leaves the catalogue after the class, move the whole marker block to just before the
 * first top-level `@customElement` / `export class`, with one blank line on each side. Already in place,
 * or not a closed block: the same text, byte for byte.
 */
export function m4MoveI18nBeforeClass(text: string): string {
  const start = text.indexOf(I18N_START);
  const end = text.indexOf(I18N_END);
  if (start < 0 || end < start || !lineOpens(text, start) || !lineOpens(text, end)) return text;
  const endLine = text.indexOf('\n', end);
  const blockEnd = endLine < 0 ? text.length : endLine + 1;
  const anchor = m4PageClassLine(text);
  if (anchor < 0 || start < anchor) return text;
  const block = text.slice(start, blockEnd);
  if (!catalogueBlockIsClosed(block)) return text;
  const without = text.slice(0, start) + text.slice(blockEnd);
  let prefix = without.slice(0, anchor);
  const suffix = without.slice(anchor);
  if (!prefix.endsWith('\n\n')) prefix = prefix.endsWith('\n') ? `${prefix}\n` : `${prefix}\n\n`;
  const body = block.endsWith('\n') ? block : `${block}\n`;
  return `${prefix}${body}\n${suffix}`;
}

export async function approveM4Page(context: M4PageContext, source: unknown, attempt: number, port: M4PagePort = studioPagePort, design: unknown = null): Promise<M4PageReceipt> {
  if (typeof source !== 'string' || !source.trim()) throw new Error('M4_PAGE_EMPTY: submitPageTs.source must be the whole file.');
  const raw = source.replace(/\r\n/gu, '\n').replace(/\n*$/u, '\n');
  const normalized = await normalizeSuffixedMoleculeTags(raw, port, context.target);
  const text = m4MoveI18nBeforeClass(normalized.text);
  const i18nMoved = text !== normalized.text;
  const issues = gateM4PageSource(text, context.target);
  // While the gate is not enforced, nothing here refuses: every issue goes to the receipt.
  const errors = issues.filter(item => item.severity === 'error');
  // `always` issues refuse even while the gate is off (view switching by hand, 02/10/2026).
  const refusing = M4_PAGE_GATE_ENFORCED ? errors : errors.filter(item => item.always);
  if (refusing.length) throw new Error(`M4_PAGE_GATE:\n${refusing.map(item => `${item.code}: ${item.message}`).join('\n')}`);
  const info = pageSourceInfo(context.identity, context.pageId, context.device, context.genome);
  const previous = port.exists(info) ? await port.read(info) : null;
  await port.writeText(info, text);
  let compiled: Awaited<ReturnType<M4PagePort['compile']>>;
  try {
    compiled = await port.compile(info, text);
  } catch (error) {
    return undoGeneratedWrite(port, info, previous, error);
  }
  if (compiled.errors.length) return undoGeneratedWrite(port, info, previous, new Error(`M4_PAGE_COMPILE:\n${compiled.errors.join('\n')}`));
  const receipt: M4PageReceipt = {
    schemaVersion: M4_PAGE_VERSION, ...context.identity, pageId: context.pageId, device: context.device,
    ...(context.genome === L2_PRIMARY_GENOME ? {} : { genome: context.genome }),
    contextHash: context.contextHash, dataHash: context.dataHash, defsHash: context.defsHash, fingerprint: M4_REUSE_FINGERPRINT, sourcePath: displayPath(info), sourceHash: await storedHash(await port.read(info)), attempt,
    design: m4PageDesign(design),
    advisories: [
      ...normalized.lines.map(message => ({ code: 'M4_PAGE_MOLECULE_SUFFIX', message })),
      ...(i18nMoved ? [{ code: 'M4_PAGE_I18N_MOVED', message: 'the catalogue block moved before the page class' }] : []),
      ...issues.filter(item => !M4_PAGE_GATE_ENFORCED || item.severity === 'advisory').map(item => ({ code: item.code, message: `${item.severity === 'error' ? '[contract] ' : ''}${item.message}` })),
    ],
    ...(context.history ? { history: context.history } : {}),
    formFields: pageFormSignatures(context.target),
  };
  await port.writeJson(pageReceiptInfo(context.identity, context.pageId, context.device, context.genome), receipt);
  // The review receipt is the review's own artifact. Dropping it is what sends this page back to review.
  if (context.genome === L2_PRIMARY_GENOME) {
    const { reviewReceiptInfo } = await import('/_102020_/l2/agentMaterializeL2/steps/review55/run.js');
    const remove = port.deleteText ?? deleteGeneratedFile;
    await remove(reviewReceiptInfo(context.identity, context.pageId, context.device));
  }
  return receipt;
}

/** The page `.ts` exists. A `page11/<page>.defs.ts` with the same short name does not count. The receipt does not decide. */
export async function reusableM4Page(identity: M4RunIdentity, pageId: string, device: L2Page11Device, port: M4PagePort = studioPagePort, snapshot?: M4InputSnapshot, genome: string = L2_PRIMARY_GENOME): Promise<boolean> {
  void snapshot;
  return port.exists(pageSourceInfo(identity, pageId, device, genome));
}

/**
 * The receipt matches what `buildM4PageContext` would hash today. Existence of the `.ts` is not enough:
 * a contract change moves `dataHash`, and the page is checked again.
 */
export async function m4PageCurrent(identity: M4RunIdentity, pageId: string, device: L2Page11Device, genome: string, port: M4PagePort, snapshot: M4InputSnapshot): Promise<boolean> {
  const receipt = await port.readJson<M4PageReceipt>(pageReceiptInfo(identity, pageId, device, genome));
  if (!receipt?.fingerprint || receipt.dataHash === undefined) return false;
  const context = await buildM4PageContext(identity, pageId, device, port, snapshot, genome);
  return receipt.fingerprint === M4_REUSE_FINGERPRINT && receipt.dataHash === context.dataHash;
}

export interface M4ExistingPageCheck {
  verdict: 'reused' | 'kept' | 'repair';
  diagnostic?: string;
  previous?: string;
  design?: M4PageDesign | null;
}

/**
 * The page file on disk is attempt 1. Current receipt → `reused` (no compile). Otherwise the same
 * `approveM4Page` the gate already uses: it compiles, and on success rewrites the receipt (`kept`).
 * A refusal restores the disk file and comes back as `repair`. An environment failure is rethrown.
 */
export async function m4CheckExistingPage(identity: M4RunIdentity, pageId: string, device: L2Page11Device, genome: string, port: M4PagePort, snapshot: M4InputSnapshot, prior?: M4PriorInput | null): Promise<M4ExistingPageCheck> {
  const info = pageSourceInfo(identity, pageId, device, genome);
  if (!port.exists(info)) throw new Error(`M4_PAGE_MISSING: ${displayPath(info)} does not exist`);
  const page = snapshot.pages.find(item => item.pageId === pageId);
  const fileSource = page && port.exists(m4DefsInfo(identity, device, pageId, genome)) ? await port.read(m4DefsInfo(identity, device, pageId, genome)) : '';
  const defsHash = page ? await m4UnitDefsHash(page, device, fileSource ? (await m4Page11Hashes(fileSource)).history : '', genome) : '';
  const resolvedPrior = prior === undefined ? await readM4Prior(identity, port) : prior;
  const receiptInfo = pageReceiptInfo(identity, pageId, device, genome);
  if (await m4PageCurrent(identity, pageId, device, genome, port, snapshot)) {
    const receipt = await port.readJson<M4PageReceipt>(receiptInfo);
    if (receipt && receipt.defsHash !== defsHash) await port.writeJson(receiptInfo, { ...receipt, defsHash });
    return { verdict: 'reused' };
  }
  const previous = await port.read(info);
  const receipt = await port.readJson<M4PageReceipt>(receiptInfo);
  const context = await buildM4PageContext(identity, pageId, device, port, snapshot, genome);
  const design = receipt?.design ?? null;
  // A receipt that already recorded form fields is never `kept` once that list differs. The reuse key stays `dataHash`.
  const drift = m4FormFieldsDrift(receipt?.formFields, pageFormSignatures(context.target));
  if (drift) return { verdict: 'repair', diagnostic: drift, previous, design };
  if (receipt && page && !m4DefsAllowKeep(receipt.defsHash, context.defsHash, resolvedPrior, m4PriorDefsMatch(page, resolvedPrior?.pages ?? null, device, genome))) {
    return { verdict: 'repair', diagnostic: M4_DEFS_CHANGED, previous, design };
  }
  try {
    await approveM4Page(context, previous, receipt?.attempt ?? 1, port, design);
    return { verdict: 'kept' };
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    if (m4PageEnvironmentFailure(diagnostic)) throw error instanceof Error ? error : new Error(diagnostic);
    return { verdict: 'repair', diagnostic, previous, design };
  }
}

export async function recordM4PageAttempt(identity: M4RunIdentity, pageId: string, device: L2Page11Device, attempt: number, source: unknown, diagnostic: string, port: Pick<M4PagePort, 'writeText'> = studioPagePort, genome: string = L2_PRIMARY_GENOME): Promise<void> {
  const body = typeof source === 'string' ? source : JSON.stringify(source ?? null, null, 2);
  await port.writeText(pageAttemptInfo(identity, pageId, device, attempt, genome), `/* refused: ${diagnostic.replace(/\*\//gu, '* /')} */\n\n${body}\n`);
}

/** Same rule as shared40: a compile failure the generated code did not cause spends no repair. */
export function m4PageEnvironmentFailure(diagnostic: string): boolean {
  return diagnostic.startsWith('M4_PAGE_COMPILE:')
    && /Studio imports unavailable|Studio TypeScript compiler is unavailable|Studio model is unavailable|Studio compiler returned no result|Studio compile failed/u.test(diagnostic);
}

/** The tool arguments of the LLM answer: `{ design, source }`, as an object or a JSON string. */
export function m4PageToolAnswer(payload: unknown): { source: unknown; design: unknown } {
  const root = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const result = root.type === 'flexible' ? root.result as Record<string, unknown> | undefined : undefined;
  if (result && result.toolName !== M4_PAGE_TOOL) throw new Error(`M4_PAGE_TOOL_MISMATCH: expected ${M4_PAGE_TOOL}.`);
  let args: unknown = result ? result.arguments : root.arguments ?? root.payload ?? root;
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch { throw new Error('M4_PAGE_TOOL_JSON: the tool arguments are not JSON.'); }
  }
  const row = args && typeof args === 'object' ? args as Record<string, unknown> : {};
  return { source: row.source, design: row.design ?? null };
}

export function m4PageToolSource(payload: unknown): unknown {
  return m4PageToolAnswer(payload).source;
}

/** Keeps the design answer only in its declared shape; anything else is recorded as null. */
export function m4PageDesign(value: unknown): M4PageDesign | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const views = Array.isArray(row.views) ? row.views.filter((item): item is { id: string; purpose: string } => Boolean(item) && typeof (item as { id?: unknown }).id === 'string' && typeof (item as { purpose?: unknown }).purpose === 'string') : [];
  return { concept: typeof row.concept === 'string' ? row.concept : '', views: views.map(view => ({ id: view.id, purpose: view.purpose })), decisions: typeof row.decisions === 'string' ? row.decisions : '' };
}

export const m4PageToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['design', 'source'],
  properties: {
    design: {
      type: 'object',
      description: 'The design the page source follows: concept, views and decisions.',
      additionalProperties: false,
      required: ['concept', 'views', 'decisions'],
      properties: {
        concept: { type: 'string', description: 'The idea of the screen in two or three sentences.' },
        views: {
          type: 'array',
          description: 'Each view or scene with its purpose; empty when the page is one view.',
          items: { type: 'object', additionalProperties: false, required: ['id', 'purpose'], properties: { id: { type: 'string', description: 'Id of this view.' }, purpose: { type: 'string', description: 'What this view is for.' } } },
        },
        decisions: { type: 'string', description: 'The design choices that matter and why: where you followed the template, departed from the section order, chose an alternative molecule.' },
      },
    },
    source: { type: 'string', description: 'The whole TypeScript file of the page, starting with the /// <mls fileReference …/> line.' },
  },
} as const;
