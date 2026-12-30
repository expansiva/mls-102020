/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2RegisterWrite.ts" enhancement="_blank"/>

// Reads the L4 of a Settings page with registers and writes its defs and receipts (l2_d2_409 s2). Each step writes
// its own, as for any page: pages50 the page11, shared60 the shared, contracts70 the contract. No model is asked.

import { fileExists, readJson, readSourceText, writeJson, writeSourceText, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { FrontendPlanFile, PlanRegister } from '/_102035_/l2/solution/plan/types.js';
import { FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { stampDefsCreatedAt, withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';
import { readRegisterPage, type RegisterPageDescription, type RegisterScreenMisfit } from '/_102020_/l2/helpers/registers/describe.js';
import { registersFromL4, type RegistersFromL4Input } from '/_102020_/l2/helpers/registers/fromL4.js';
import { assertD2InputSourcesStable, readD2Input, readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import type { D2RunIdentity, D2SelectedPage } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { renderD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';
import { buildD2RegisterDefs, renderD2RegisterContract, type D2RegisterDefs, type D2RegisterGrant } from '/_102020_/l2/agentDefsL2/helpers/d2Register.js';
import { d2Page11Base, d2Page11Hash, d2Page11KeepingHistory, renderD2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Scope } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { dropGeneratedTs } from '/_102020_/l2/agentDefsL2/helpers/dropGeneratedTs.js';
import { needsInfo, sourceInfo } from '/_102020_/l2/agentDefsL2/steps/pages50/run.js';
import { D2_SHARED_VERSION, draftFile, receiptInfo, sharedInfo, type D2SharedReceipt } from '/_102020_/l2/agentDefsL2/steps/shared60/run.js';
import { D2_CONTRACTS70_VERSION, contractInfo, contractReceiptInfo, type D2Contracts70Receipt } from '/_102020_/l2/agentDefsL2/steps/contracts70/run.js';

export const D2_REGISTER_PAGES_VERSION = '2026-12-25-agent-defs-l2-register-pages-v1' as const;

const DEVICES = ['desktop', 'mobile'] as const;

/** In `pipeline/agentDefsL2/pages50/<page>.json`, where the receipt of any page lives. */
export interface D2RegisterPagesReceipt {
  schemaVersion: typeof D2_REGISTER_PAGES_VERSION;
  register: true;
  project: number;
  module: string;
  pageId: string;
  inputHash: string;
  sourceHashes: Record<'desktop' | 'mobile', string>;
  needsHashes: Record<'desktop' | 'mobile', string>;
}

/** A page of the plan that shows registers is written by code; no step asks a model about it. */
export function isD2RegisterPage(page: Pick<D2SelectedPage, 'plan'>): boolean {
  return !!page.plan?.registers?.length;
}

export function d2RegisterPageIds(pages: readonly D2SelectedPage[] | undefined): Set<string> {
  return new Set((pages ?? []).filter(isD2RegisterPage).map(page => page.pageId));
}

export interface D2RegisterPage {
  inputHash: string;
  defs: D2RegisterDefs;
  misfits: RegisterScreenMisfit[];
}

/** The registers `planRegisters` builds from the L4 the bundle already holds, in index order. Pages come from the whole `frontend_web.json`. */
function registersOfBundle(
  moduleName: string,
  artifacts: Awaited<ReturnType<typeof readD2InputBundle>>['artifacts'],
  frontend: FrontendPlanFile,
): PlanRegister[] {
  return registersFromL4({
    moduleName,
    frontend,
    access: artifacts.access as RegistersFromL4Input['access'],
    journeyIndex: artifacts.journeyIndex as RegistersFromL4Input['journeyIndex'],
    journeys: artifacts.journeys as RegistersFromL4Input['journeys'],
    ontologyIndex: artifacts.ontologyIndex as RegistersFromL4Input['ontologyIndex'],
    entities: artifacts.entities as RegistersFromL4Input['entities'],
  });
}

async function readFrontendFile(identity: D2RunIdentity): Promise<FrontendPlanFile> {
  const frontend = await readJson<FrontendPlanFile>({ project: identity.project, level: 4, folder: identity.module, shortName: FRONTEND_PLAN_FILE, extension: '.json' });
  if (!frontend) throw new Error(`L4_REGISTER_UNREADABLE: l4/${identity.module}/${FRONTEND_PLAN_FILE}.json`);
  return frontend;
}

/** What the screen can show of the registers of a page; also when none fits and there is nothing to load. */
export async function readD2RegisterDescription(identity: D2RunIdentity, pageId: string): Promise<RegisterPageDescription> {
  const { artifacts } = await readD2InputBundle(identity);
  const frontend = await readFrontendFile(identity);
  return readRegisterPage(registersOfBundle(identity.module, artifacts, frontend), frontend, pageId);
}

export async function loadD2RegisterPage(identity: D2RunIdentity, pageId: string): Promise<D2RegisterPage> {
  const snapshot = await readD2Input(identity);
  if (!snapshot) throw new Error('D2_REGISTER_INPUT_MISSING');
  const bundle = await readD2InputBundle(identity);
  await assertD2InputSourcesStable(bundle);
  const frontend = await readFrontendFile(identity);
  const registers = registersOfBundle(identity.module, bundle.artifacts, frontend);
  const description = readRegisterPage(registers, frontend, pageId);
  const moduleArtifact = bundle.artifacts.module as { userLanguage?: string } | null;
  const defs = buildD2RegisterDefs({
    module: identity.module, pageId, userLanguage: moduleArtifact?.userLanguage || 'en', description,
    journeys: Object.values(bundle.artifacts.journeys).filter(Boolean) as Ns5JourneyArtifact[],
    grants: (bundle.artifacts.access as { grants?: D2RegisterGrant[] } | null)?.grants ?? [],
  });
  return { inputHash: snapshot.snapshotHash, defs, misfits: description.misfits };
}

async function sourceIfAny(info: Ns5FileInfo): Promise<string | null> {
  return fileExists(info) ? await readSourceText(info) || null : null;
}

function page11Text(identity: D2RunIdentity, pageId: string, defs: D2RegisterDefs, device: 'desktop' | 'mobile'): string {
  return renderD2Page11Definition({ ...identity, pageId, device }, defs.page11[device]);
}

async function page11Receipt(identity: D2RunIdentity, pageId: string, page: D2RegisterPage): Promise<D2RegisterPagesReceipt> {
  const needsHash = await sha256Text(JSON.stringify(page.defs.needs));
  return {
    schemaVersion: D2_REGISTER_PAGES_VERSION, register: true, project: identity.project, module: identity.module, pageId,
    inputHash: page.inputHash,
    sourceHashes: { desktop: await sha256Text(page11Text(identity, pageId, page.defs, 'desktop')), mobile: await sha256Text(page11Text(identity, pageId, page.defs, 'mobile')) },
    needsHashes: { desktop: needsHash, mobile: needsHash },
  };
}

function pagesReceiptInfo(identity: D2RunIdentity, pageId: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2/pages50`, shortName: pageId, extension: '.json' };
}

/** The page11 and drafts on disk are the ones the L4 of today gives. */
export async function reusableD2RegisterPage(identity: D2RunIdentity, pageId: string): Promise<boolean> {
  try {
    const receipt = await readJson<D2RegisterPagesReceipt>(pagesReceiptInfo(identity, pageId));
    if (receipt?.schemaVersion !== D2_REGISTER_PAGES_VERSION) return false;
    const expected = await page11Receipt(identity, pageId, await loadD2RegisterPage(identity, pageId));
    for (const device of DEVICES) {
      const source = await sourceIfAny(sourceInfo(identity, pageId, device));
      const needs = await readJson<unknown>(needsInfo(identity, pageId, device));
      if (!source || !needs || await d2Page11Hash(source) !== expected.sourceHashes[device] || receipt.sourceHashes[device] !== expected.sourceHashes[device]
        || await sha256Text(JSON.stringify(needs)) !== expected.needsHashes[device]) return false;
    }
    return true;
  } catch (error) {
    console.warn(`agentDefsL2 pages50: ${pageId} is not reusable: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

export async function writeD2RegisterPage11(identity: D2RunIdentity & { scope: D2Scope }, pageId: string): Promise<{ wrote: boolean; misfits: RegisterScreenMisfit[] }> {
  const page = await loadD2RegisterPage(identity, pageId);
  // the screens show more than the defs say (the question before removing, for one): in a whole run the plan
  // decides, and a page it writes comes out again, whether a def changes or not. /pages keeps to the defs.
  // Only after the load: a page with no register that fits keeps what it had.
  if (identity.scope === 'all') await dropGeneratedTs(identity, pageId, 'pageDefs');
  if (await reusableD2RegisterPage(identity, pageId)) return { wrote: false, misfits: page.misfits };
  const receipt = await page11Receipt(identity, pageId, page);
  for (const device of DEVICES) {
    const info = sourceInfo(identity, pageId, device);
    const previous = await sourceIfAny(info);
    if (!previous || await d2Page11Hash(previous) !== receipt.sourceHashes[device]) await dropGeneratedTs(identity, pageId, device);
    const kept = d2Page11KeepingHistory(page11Text(identity, pageId, page.defs, device), previous);
    await writeSourceText(info, stampDefsCreatedAt(kept, previous ? [previous] : []));
    await writeJson(needsInfo(identity, pageId, device), page.defs.needs);
  }
  await writeJson(pagesReceiptInfo(identity, pageId), receipt);
  return { wrote: true, misfits: page.misfits };
}

/** Writes a def and its receipt only when one of the two changed. The creation line is not part of either. */
export async function writeDef<T>(identity: D2RunIdentity, pageId: string, info: Ns5FileInfo, source: string, receiptFile: Ns5FileInfo, receipt: T): Promise<{ wrote: boolean }> {
  const existing = await sourceIfAny(info);
  const seen = existing === null ? null : withoutDefsCreatedAt(existing);
  const bare = withoutDefsCreatedAt(source);
  if (seen === bare && JSON.stringify(await readJson<T>(receiptFile)) === JSON.stringify(receipt)) return { wrote: false };
  if (seen !== bare) await dropGeneratedTs(identity, pageId, 'pageDefs');
  await writeSourceText(info, stampDefsCreatedAt(source, existing === null ? [] : [existing]));
  await writeJson(receiptFile, receipt);
  return { wrote: true };
}

export async function writeD2RegisterShared(identity: D2RunIdentity, pageId: string): Promise<{ wrote: boolean }> {
  const page = await loadD2RegisterPage(identity, pageId);
  const source = renderD2SharedV2({ ...identity, pageId }, page.defs.shared);
  const page11Hashes = {} as D2SharedReceipt['page11Hashes'];
  const draftHashes = {} as D2SharedReceipt['draftHashes'];
  for (const device of DEVICES) {
    const text = await sourceIfAny(sourceInfo(identity, pageId, device));
    const draft = await readJson<unknown>(draftFile(identity, pageId, device));
    if (!text || !draft) throw new Error(`D2_SHARED_PAGE11_MISSING: ${pageId}`);
    page11Hashes[device] = await d2Page11Hash(d2Page11Base(text));
    draftHashes[device] = await sha256Text(JSON.stringify(draft));
  }
  const receipt: D2SharedReceipt = {
    schemaVersion: D2_SHARED_VERSION, ...identity, pageId, inputHash: page.inputHash, page11Hashes, draftHashes,
    designHash: await sha256Text(JSON.stringify(page.defs.contract)), siblingsHash: await sha256Text('[]'), sourceHash: await sha256Text(withoutDefsCreatedAt(source)),
  };
  return writeDef(identity, pageId, sharedInfo(identity, pageId), source, receiptInfo(identity, pageId), receipt);
}

export async function writeD2RegisterContract(identity: D2RunIdentity, pageId: string): Promise<{ wrote: boolean }> {
  const shared = await sourceIfAny(sharedInfo(identity, pageId));
  if (!shared) throw new Error('D2_CONTRACTS_SHARED_RECEIPT_MISSING');
  const page = await loadD2RegisterPage(identity, pageId);
  const source = renderD2RegisterContract({ ...identity, pageId }, page.defs.contract);
  const receipt: D2Contracts70Receipt = {
    schemaVersion: D2_CONTRACTS70_VERSION, ...identity, pageId,
    sharedHash: await sha256Text(withoutDefsCreatedAt(shared)), designHash: await sha256Text(JSON.stringify(page.defs.contract)), sourceHash: await sha256Text(withoutDefsCreatedAt(source)),
  };
  return writeDef(identity, pageId, contractInfo(identity, pageId), source, contractReceiptInfo(identity, pageId), receipt);
}
