/// <mls fileReference="_102020_/l2/agentDefsL2/steps/shared60/run.ts" enhancement="_blank"/>

import { fileExists, readJson, readSourceText, writeJson, writeSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { stampDefsCreatedAt, withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import type { D2RunIdentity } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { readD2Input, readD2InputBundle, assertD2InputSourcesStable } from '/_102020_/l2/helpers/defsInput/io.js';
import { d2Page11Base, parseD2Page11Definition, type D2Page11Definition, type D2Page11Device } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import { buildD2Page11Needs, type D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2BffAccess, type D2Grant, type D2Menu, type D2NeedPage } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';
import { parseD2SharedV2, renderD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { d2IntentOpensPage, d2SharedDeriveIssues, deriveD2Shared, type D2SharedDeriveInput } from '/_102020_/l2/agentDefsL2/helpers/d2SharedDerive.js';
import { ns5RuleRecord } from '/_102035_/l2/solution/rulesView.js';
import type { Ns5RulesAny } from '/_102035_/l2/solution/types.js';
import { dropGeneratedTs, type D2DropTs } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { d2RegisterPageIds, writeD2RegisterShared } from '/_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.js';
import { readD2PagesRefusal } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { readD2BffRefusal, readUsableD2Bff } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

/** d2_75: the shared is derived by code from the approved BFF; no LLM call. */
export const D2_SHARED_VERSION = '2026-10-13-agent-defs-l2-shared-v5' as const;
export const D2_SHARED_REFUSAL_VERSION = '2026-10-04-agent-defs-l2-shared-refusal-v2' as const;

export interface D2SharedReceipt {
  schemaVersion: typeof D2_SHARED_VERSION;
  project: number;
  module: string;
  pageId: string;
  inputHash: string;
  page11Hashes: Record<D2Page11Device, string>;
  draftHashes: Record<D2Page11Device, string>;
  designHash: string;
  siblingsHash: string;
  sourceHash: string;
}

export interface D2SharedPage {
  identity: D2RunIdentity;
  inputHash: string;
  page11Text: Record<D2Page11Device, string>;
  draftText: Record<D2Page11Device, string>;
  derive: D2SharedDeriveInput;
}

export interface D2SharedExisting { source: string | null; receipt: D2SharedReceipt | null }
export interface D2SharedWriter { writeSource(info: Ns5FileInfo, source: string): Promise<void>; writeJson(info: Ns5FileInfo, value: unknown): Promise<unknown>; dropTs?: D2DropTs }
const productionWriter: D2SharedWriter = { writeSource: writeSourceText, writeJson, dropTs: dropGeneratedTs };

export function sharedInfo(identity: D2RunIdentity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web/shared`, shortName: pageId, extension: '.defs.ts' };
}
export function receiptInfo(identity: D2RunIdentity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/shared60`, shortName: pageId, extension: '.json' };
}
export function page11File(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web/${device}/page11`, shortName: pageId, extension: '.defs.ts' };
}
export function draftFile(identity: D2RunIdentity, pageId: string, device: D2Page11Device): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/page11Needs`, shortName: `${pageId}${device === 'desktop' ? 'Desktop' : 'Mobile'}`, extension: '.json' };
}

export async function readD2SharedReceipt(identity: D2RunIdentity, pageId: string): Promise<D2SharedReceipt | null> {
  const value = await readJson<D2SharedReceipt>(receiptInfo(identity, pageId));
  return value?.schemaVersion === D2_SHARED_VERSION ? value : null;
}

/** The shared source of one page, or the named refusal when the code's own output fails its fact checks (d2_70). */
export function d2SharedSourceFor(page: D2SharedPage): string {
  const definition = deriveD2Shared(page.derive);
  const issues = d2SharedDeriveIssues(page.derive, definition);
  if (issues.length) throw new Error(`D2_SHARED_SELF_CHECK: ${issues.map(issue => `${issue.code}: ${issue.message}`).join(' | ')}`);
  return renderD2SharedV2({ ...page.identity, pageId: page.derive.pageId }, definition);
}

/** Writes only when the derived bytes or their inputs changed; the same inputs reuse with no write. */
export async function approveD2SharedPage(page: D2SharedPage, existing: D2SharedExisting, writer: D2SharedWriter = productionWriter): Promise<{ receipt: D2SharedReceipt; wrote: boolean }> {
  const source = d2SharedSourceFor(page);
  const bare = withoutDefsCreatedAt(source);
  const receipt: D2SharedReceipt = {
    schemaVersion: D2_SHARED_VERSION, ...page.identity, pageId: page.derive.pageId, inputHash: page.inputHash,
    page11Hashes: { desktop: await sha256Text(withoutDefsCreatedAt(page.page11Text.desktop)), mobile: await sha256Text(withoutDefsCreatedAt(page.page11Text.mobile)) },
    draftHashes: { desktop: await sha256Text(page.draftText.desktop), mobile: await sha256Text(page.draftText.mobile) },
    designHash: await sha256Text(JSON.stringify(page.derive.design)),
    siblingsHash: await sha256Text(JSON.stringify(page.derive.siblings)),
    sourceHash: await sha256Text(bare),
  };
  const seen = existing.source === null ? null : withoutDefsCreatedAt(existing.source);
  const same = existing.receipt && seen !== null && JSON.stringify(existing.receipt) === JSON.stringify(receipt) && await sha256Text(seen) === receipt.sourceHash;
  if (same) return { receipt, wrote: false };
  if (seen !== bare) await writer.dropTs?.(page.identity, page.derive.pageId, 'pageDefs');
  await writer.writeSource(sharedInfo(page.identity, page.derive.pageId), stampDefsCreatedAt(source, existing.source === null ? [] : [existing.source]));
  await writer.writeJson(receiptInfo(page.identity, page.derive.pageId), receipt);
  return { receipt, wrote: true };
}

export interface D2SharedPort {
  pageIds(): Promise<string[]>;
  /** The refusal an earlier stage recorded for the page, which then has no shared to derive (d2_76). */
  upstreamRefusal(pageId: string): Promise<string | null>;
  load(pageId: string): Promise<D2SharedPage>;
  readExisting(pageId: string): Promise<D2SharedExisting>;
  writer: D2SharedWriter;
  /** l2_d2_409: writes the shared of a page with registers, by code; null for any other page. */
  registerPage?(pageId: string): Promise<{ wrote: boolean } | null>;
}

/**
 * Every page goes alone (d2_76): a page refused upstream is skipped, a page this stage refuses records its diagnostic
 * where its receipt lives, and the others are derived. finalize80 fails the pipeline once, listing the refused pages.
 */
export async function executeD2Shared(port: D2SharedPort, identity?: D2RunIdentity): Promise<{ wrote: string[]; reused: string[]; skipped: string[]; refused: Array<{ pageId: string; diagnostic: string }> }> {
  const wrote: string[] = [];
  const reused: string[] = [];
  const skipped: string[] = [];
  const refused: Array<{ pageId: string; diagnostic: string }> = [];
  for (const pageId of await port.pageIds()) {
    try {
      const register = await port.registerPage?.(pageId);
      if (register) { (register.wrote ? wrote : reused).push(pageId); continue; }
      if (await port.upstreamRefusal(pageId)) { skipped.push(pageId); continue; }
      const result = await approveD2SharedPage(await port.load(pageId), await port.readExisting(pageId), port.writer);
      (result.wrote ? wrote : reused).push(pageId);
    } catch (error) {
      const diagnostic = error instanceof Error ? error.message : String(error);
      refused.push({ pageId, diagnostic });
      if (identity) await port.writer.writeJson(receiptInfo(identity, pageId), { schemaVersion: D2_SHARED_REFUSAL_VERSION, ...identity, pageId, diagnostic });
    }
  }
  return { wrote, reused, skipped, refused };
}

export async function readD2SharedRefusal(identity: D2RunIdentity, pageId: string): Promise<string | null> {
  const value = await readJson<{ schemaVersion?: string; diagnostic?: string }>(receiptInfo(identity, pageId));
  return value?.schemaVersion === D2_SHARED_REFUSAL_VERSION ? value.diagnostic ?? '' : null;
}

/** The pure part: the page pair, the approved BFF, the access it implies and the siblings that navigate here. */
function ruleCatalog(rules: unknown): Record<string, string> | undefined {
  if (!rules || typeof rules !== 'object' || !('rules' in rules)) return undefined;
  return ns5RuleRecord(rules as Ns5RulesAny);
}

export function d2SharedPageFrom(input: {
  identity: D2RunIdentity;
  inputHash: string;
  pageId: string;
  page11Text: Record<D2Page11Device, string>;
  drafts: Record<D2Page11Device, unknown>;
  need: D2NeedPage;
  menu: D2Menu;
  grants: readonly D2Grant[];
  entities: Record<string, Ns5OntologyAnyEntity>;
  design: D2SharedDeriveInput['design'];
  siblings: D2SharedDeriveInput['siblings'];
  openedParams?: D2SharedDeriveInput['openedParams'];
  /** d2_330: product languages of the module. Absent: the shared omits `requiredLabels` and `ruleLabels`. */
  productLanguages?: readonly string[];
  userLanguage?: string;
  /** d2_338: rule id → sentence from the L4 catalog. Absent: the shared omits `ruleLabels`. */
  rules?: Readonly<Record<string, string>>;
}): D2SharedPage {
  const page11: Record<D2Page11Device, D2Page11Definition> = { desktop: parseD2Page11Definition(input.page11Text.desktop).definition, mobile: parseD2Page11Definition(input.page11Text.mobile).definition };
  const drafts: Record<D2Page11Device, D2Page11Needs> = { desktop: buildD2Page11Needs(input.drafts.desktop), mobile: buildD2Page11Needs(input.drafts.mobile) };
  const access = d2BffAccess(input.design, input.need, input.grants);
  return {
    identity: input.identity, inputHash: input.inputHash, page11Text: input.page11Text,
    draftText: { desktop: JSON.stringify(input.drafts.desktop), mobile: JSON.stringify(input.drafts.mobile) },
    derive: {
      pageId: input.pageId, page11, drafts, need: input.need, menu: input.menu, design: input.design,
      access: { actors: access.actors, grants: access.grants }, entities: input.entities, siblings: input.siblings,
      ...(input.openedParams ? { openedParams: input.openedParams } : {}),
      ...(input.productLanguages?.length ? { labels: { module: input.identity.module, languages: input.productLanguages, language: input.userLanguage || input.productLanguages[0] } } : {}),
      ...(input.rules ? { rules: input.rules } : {}),
    },
  };
}

async function readPair(identity: D2RunIdentity, pageId: string): Promise<{ texts: Record<D2Page11Device, string>; drafts: Record<D2Page11Device, unknown> }> {
  const devices = ['desktop', 'mobile'] as const;
  // Without the Studio history: page11Hashes, the prompt and the parse see the definition alone.
  const texts = await Promise.all(devices.map(async device => { const text = await readSourceText(page11File(identity, pageId, device)); return text ? d2Page11Base(text) : text; }));
  const drafts = await Promise.all(devices.map(device => readJson<unknown>(draftFile(identity, pageId, device))));
  if (texts.some(text => !text) || drafts.some(draft => !draft)) throw new Error(`D2_SHARED_PAGE11_MISSING: ${pageId}`);
  return { texts: { desktop: texts[0], mobile: texts[1] }, drafts: { desktop: drafts[0], mobile: drafts[1] } };
}

/** d2_397: the params on disk, only when a ready page outside the round navigates here (its desktop, as for siblings). */
async function readOpenedParams(identity: D2RunIdentity, pageId: string, readyPageIds: readonly string[]): Promise<D2SharedDeriveInput['openedParams']> {
  const shared = sharedInfo(identity, pageId);
  if (!fileExists(shared)) return undefined;
  for (const id of readyPageIds) {
    const info = page11File(identity, id, 'desktop');
    if (!fileExists(info)) continue;
    const { organisms } = parseD2Page11Definition(d2Page11Base(await readSourceText(info))).definition;
    if (!Object.values(organisms).some(organism => organism.intents.some(intent => d2IntentOpensPage(intent, pageId)))) continue;
    // Read as pages50 reads it: the Studio may have added its history and CRLF.
    return parseD2SharedV2(`${d2Page11Base(await readSourceText(shared)).replace(/\r\n/gu, '\n').replace(/\n*$/u, '')}\n`).definition.entry.params;
  }
  return undefined;
}

export async function productionSharedPort(identity: D2RunIdentity): Promise<D2SharedPort> {
  const snapshot = await readD2Input(identity);
  if (!snapshot) throw new Error('D2_SHARED_INPUT_MISSING');
  const bundle = await readD2InputBundle(identity);
  await assertD2InputSourcesStable(bundle);
  const ids = [...snapshot.selection.writePageIds].sort();
  const pairs = new Map<string, Awaited<ReturnType<typeof readPair>>>();
  const pairOf = async (pageId: string) => { if (!pairs.has(pageId)) pairs.set(pageId, await readPair(identity, pageId)); return pairs.get(pageId)!; };
  const registerIds = d2RegisterPageIds(snapshot.selection.pages);
  return {
    pageIds: async () => ids,
    registerPage: async pageId => registerIds.has(pageId) && !await readD2PagesRefusal(identity, pageId) ? writeD2RegisterShared(identity, pageId) : null,
    // A page pages50 gave up on has nothing to derive; a page with registers has no BFF design to be refused.
    upstreamRefusal: async pageId => (await readD2PagesRefusal(identity, pageId))?.diagnostic
      ?? (registerIds.has(pageId) ? null : (await readD2BffRefusal(identity, pageId))?.diagnostic ?? null),
    load: async pageId => {
      const entities = bundle.artifacts.entities as Record<string, Ns5OntologyAnyEntity>;
      const moduleArtifact = bundle.artifacts.module as { productLanguages?: string[]; userLanguage?: string } | null;
      const design = await readUsableD2Bff(identity, pageId, bundle.artifacts, entities);
      if (!design) throw new Error(`D2_SHARED_BFF_MISSING: ${pageId} has no approved BFF design; bff55 runs first.`);
      const need = (bundle.artifacts.needs as { pages: D2NeedPage[] }).pages.find(item => item.pageId === pageId);
      if (!need) throw new Error(`D2_SHARED_NEEDS_PAGE: ${pageId}`);
      const own = await pairOf(pageId);
      const siblings: D2SharedDeriveInput['siblings'] = [];
      for (const id of ids.filter(item => item !== pageId)) {
        // A page pages50 gave up on may have no page11: it opens nothing and takes no other page with it.
        const pair = await pairOf(id).catch(async error => { if (await readD2PagesRefusal(identity, id)) return null; throw error; });
        if (!pair) continue;
        siblings.push({ pageId: id, page11: parseD2Page11Definition(pair.texts.desktop).definition, drafts: [buildD2Page11Needs(pair.drafts.desktop), buildD2Page11Needs(pair.drafts.mobile)] });
      }
      return d2SharedPageFrom({
        identity, inputHash: snapshot.snapshotHash, pageId, page11Text: own.texts, drafts: own.drafts, need, menu: bundle.artifacts.menu as D2Menu,
        grants: (bundle.artifacts.access as { grants?: D2Grant[] } | null)?.grants ?? [], entities, design, siblings,
        openedParams: await readOpenedParams(identity, pageId, snapshot.selection.preservePageIds),
        productLanguages: moduleArtifact?.productLanguages, userLanguage: moduleArtifact?.userLanguage,
        rules: ruleCatalog(bundle.artifacts.rules),
      });
    },
    readExisting: async pageId => {
      const source = fileExists(sharedInfo(identity, pageId)) ? await readSourceText(sharedInfo(identity, pageId)) || null : null;
      return { source, receipt: await readD2SharedReceipt(identity, pageId) };
    },
    writer: productionWriter,
  };
}
