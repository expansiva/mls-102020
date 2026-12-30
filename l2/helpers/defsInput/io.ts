/// <mls fileReference="_102020_/l2/helpers/defsInput/io.ts" enhancement="_blank"/>
import { FRONTEND_PLAN_FILE, TOBE_FRONTEND_PLAN_FILE } from '/_102035_/l2/solution/plan/types.js';

import { parseNs4ClassicDefsSource } from '/_102035_/l2/solution/helpers/ns4ClassicDefs.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import {
  displayPath,
  readJson,
  readSourceText,
  writeJson,
  type Ns5FileInfo,
} from '/_102035_/l2/solution/fs.js';
import { externalCatalogTexts } from '/_102020_/l2/helpers/defsInput/externalCatalog.js';
import { journeyForPlanning } from '/_102020_/l2/helpers/onboardingJourneys.js';
import { d2ArtifactsWithCurrentNeeds } from '/_102020_/l2/helpers/needs/fromBundle.js';
import { d2InputFromPlan } from '/_102020_/l2/helpers/defsInput/fromPlan.js';
import {
  D2_INPUT_REPORT_VERSION,
  type D2InputArtifacts,
  type D2InputProblem,
  type D2InputReport,
  type D2InputSnapshot,
  type D2RunIdentity,
  type D2SourceDigest,
} from '/_102020_/l2/helpers/defsInput/contracts.js';

interface ReadSource {
  info: Ns5FileInfo;
  source: string;
  parsed: unknown;
  digest: D2SourceDigest;
}

export interface D2ReadBundle {
  artifacts: D2InputArtifacts;
  files: Array<{ info: Ns5FileInfo; digest: D2SourceDigest }>;
  /** Page ids whose needs30 row differs from the pool file. The pool file is not written. */
  changedPageIds: readonly string[];
}

export function d2InputFile(identity: D2RunIdentity): Ns5FileInfo {
  return ownedFile(identity, 'input');
}

export function d2InputReportFile(identity: D2RunIdentity): Ns5FileInfo {
  return ownedFile(identity, 'inputReport');
}

export async function readD2Input(identity: D2RunIdentity): Promise<D2InputSnapshot | null> {
  const value = await readJson<D2InputSnapshot>(d2InputFile(identity));
  return value && value.project === identity.project && value.module === identity.module ? value : null;
}

/** Named reader for finalize60 and the supervisor. */
export async function readD2InputProblems(identity: D2RunIdentity): Promise<D2InputProblem[]> {
  const report = await readJson<D2InputReport>(d2InputReportFile(identity));
  if (report?.project === identity.project && report.module === identity.module) return report.problems;
  return (await readD2Input(identity))?.problems || [];
}

export async function writeAcceptedD2Input(identity: D2RunIdentity, snapshot: D2InputSnapshot): Promise<{ reused: boolean }> {
  const existing = await readD2Input(identity);
  const reused = existing?.snapshotHash === snapshot.snapshotHash;
  if (!reused) await writeJson(d2InputFile(identity), snapshot);
  const report: D2InputReport = {
    schemaVersion: D2_INPUT_REPORT_VERSION,
    project: identity.project,
    module: identity.module,
    outcome: 'accepted',
    snapshotHash: snapshot.snapshotHash,
    problems: snapshot.problems,
  };
  if (JSON.stringify(await readJson<D2InputReport>(d2InputReportFile(identity))) !== JSON.stringify(report)) {
    await writeJson(d2InputReportFile(identity), report);
  }
  return { reused };
}

export async function writeRefusedD2Input(identity: D2RunIdentity, problems: D2InputProblem[]): Promise<void> {
  await writeJson(d2InputReportFile(identity), {
    schemaVersion: D2_INPUT_REPORT_VERSION,
    project: identity.project,
    module: identity.module,
    outcome: 'refused',
    problems,
  } satisfies D2InputReport);
}

export async function readD2InputBundle(identity: D2RunIdentity): Promise<D2ReadBundle> {
  // d2_393: a module with `frontend_web.json` is read from it, never from the pool.
  // d2_426: `tobe_frontend_web.json` is a source only when the file is there. Absent means no task.
  const planned = await fileExists(jsonInfo(identity, identity.module, FRONTEND_PLAN_FILE));
  if (!planned && !await fileExists(jsonInfo(identity, `${identity.module}/pool/l2/web`, 'menu'))) throw new Error(`D2_PLAN_MISSING: ${displayPath(jsonInfo(identity, identity.module, FRONTEND_PLAN_FILE))}`);
  const tobeInfo = jsonInfo(identity, identity.module, TOBE_FRONTEND_PLAN_FILE);
  const hasTobe = planned && await fileExists(tobeInfo);
  const fixedInfos = sourceInfos(identity, planned, hasTobe);
  const fixed = await Promise.all(fixedInfos.map(readOne));
  const parsed = new Map(fixed.map(source => [displayPath(source.info), source.parsed]));
  const journeyIndexRaw = record(parsed.get(`l4/${identity.module}/journeys/index.defs.ts`));
  const ontologyIndex = record(parsed.get(`l4/${identity.module}/ontology/index.defs.ts`));
  const journeyIds = idList(journeyIndexRaw.journeys, 'journeyId');
  const entityIds = idList(ontologyIndex.entities, 'entityId');
  const dynamicInfos = [
    ...journeyIds.map(id => defsInfo(identity, `${identity.module}/journeys`, id)),
    ...entityIds.map(id => defsInfo(identity, `${identity.module}/ontology`, id)),
  ];
  const dynamic = await Promise.all(dynamicInfos.map(readOne));
  const all = [...fixed, ...dynamic];
  const byPath = new Map(all.map(source => [displayPath(source.info), source]));
  const get = (path: string): unknown => byPath.get(path)?.parsed ?? null;
  const journeys: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  // An explain step is intent for the help text (help65), not an operation. What the defs read, and what their reuse
  // hashes see, comes without it; a journey of explain steps only is left out of the index too, and so is an
  // onboarding journey (`aboutModule`, `gettingStarted…` of the recognized shape). The digests in
  // `sources` stay the raw file hash: a module without those journeys is byte for byte what it was.
  const droppedJourneyIds = new Set<string>();
  for (const id of journeyIds) {
    const view = journeyForPlanning(get(`l4/${identity.module}/journeys/${id}.defs.ts`));
    if (view.drop) droppedJourneyIds.add(id);
    else journeys[id] = view.value;
  }
  const journeyIndex = droppedJourneyIds.size === 0 ? journeyIndexRaw : {
    ...journeyIndexRaw,
    journeys: (Array.isArray(journeyIndexRaw.journeys) ? journeyIndexRaw.journeys : []).filter(row => !droppedJourneyIds.has(text(record(row).journeyId))),
  };
  for (const id of entityIds) entities[id] = get(`l4/${identity.module}/ontology/${id}.defs.ts`);
  const artifacts: D2InputArtifacts = {
    sources: all.map(source => source.digest),
    module: get(`l4/${identity.module}/module.defs.ts`),
    journeyIndex,
    journeys,
    ontologyIndex,
    entities,
    rules: get(`l4/${identity.module}/rules.defs.ts`),
    workflows: get(`l4/${identity.module}/workflows.defs.ts`),
    access: get(`l4/${identity.module}/access.defs.ts`),
    integration: get(`l4/${identity.module}/integration.defs.ts`),
    menu: get(`l4/${identity.module}/pool/l2/web/menu.json`),
    needs: get(`l4/${identity.module}/pool/l1/web/needs.json`),
    backend: get(`l4/${identity.module}/pool/l2/web/backend.json`),
    effort: get(`l4/${identity.module}/pool/l2/web/effort.json`),
  };
  if (Object.values(entities).some(entity => record(entity).kind === 'external')) {
    const loaded = await externalCatalogTexts(entities, {
      project: identity.project,
      moduleName: identity.module,
      read: readRef,
    });
    artifacts.catalogs = loaded.texts;
    artifacts.catalogGaps = loaded.unresolved;
  }
  const current = planned ? {
    artifacts: {
      ...artifacts,
      ...d2InputFromPlan({
        ...artifacts,
        frontend: get(`l4/${identity.module}/${FRONTEND_PLAN_FILE}.json`),
        tobe: get(`l4/${identity.module}/${TOBE_FRONTEND_PLAN_FILE}.json`),
      }),
    },
    changedPageIds: [],
  } : d2ArtifactsWithCurrentNeeds(artifacts);
  return {
    artifacts: current.artifacts,
    files: all.map(source => ({ info: source.info, digest: source.digest })),
    changedPageIds: current.changedPageIds,
  };
}

/** `_<project>_/lN/folder/name.ext` as the Studio file the bff already reads. Null only when that file is absent. */
async function readRef(ref: string): Promise<string | null> {
  const info = fileInfoFromRef(ref);
  if (!info) return null;
  try { return await readSourceText(info); }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('file not found')) return null;
    throw error;
  }
}

const REF_EXTENSIONS = ['.defs.ts', '.json', '.ts'] as const;

/** Studio file for `_<project>_/lN/folder/name.ext`. `.defs.ts` is matched before `.ts`. */
export function fileInfoFromRef(ref: string): Ns5FileInfo | null {
  const head = /^\/?_(\d+)_\/l([124])\/(.+)$/u.exec(ref);
  if (!head) return null;
  const rest = head[3];
  const extension = REF_EXTENSIONS.find(ext => rest.endsWith(ext));
  if (!extension) return null;
  const body = rest.slice(0, -extension.length);
  if (!body || body.endsWith('/')) return null;
  const slash = body.lastIndexOf('/');
  return {
    project: Number(head[1]),
    level: Number(head[2]) as 1 | 2 | 4,
    folder: slash < 0 ? '' : body.slice(0, slash),
    shortName: slash < 0 ? body : body.slice(slash + 1),
    extension,
  };
}

export async function assertD2InputSourcesStable(bundle: D2ReadBundle): Promise<void> {
  for (const file of bundle.files) {
    const source = await readSourceText(file.info);
    const hash = await sha256Text(source);
    if (hash !== file.digest.sha256) throw new Error(`SOURCE_CHANGED_DURING_INPUT: ${file.digest.path}`);
  }
}

async function readOne(info: Ns5FileInfo): Promise<ReadSource> {
  const source = await readSourceText(info);
  const parsed = info.extension === '.json' ? parseJson(source, displayPath(info)) : parseDefs(source, displayPath(info));
  return {
    info,
    source,
    parsed,
    digest: {
      path: displayPath(info),
      sha256: await sha256Text(source),
      bytes: new TextEncoder().encode(source).length,
      schemaVersion: text(record(parsed).schemaVersion),
    },
  };
}

async function fileExists(info: Ns5FileInfo): Promise<boolean> {
  try { await readSourceText(info); return true; }
  catch (error) {
    if (error instanceof Error && error.message.includes('file not found')) return false;
    throw error;
  }
}

function sourceInfos(identity: D2RunIdentity, planned: boolean, hasTobe: boolean): Ns5FileInfo[] {
  const module = identity.module;
  return [
    defsInfo(identity, module, 'module'),
    defsInfo(identity, `${module}/journeys`, 'index'),
    defsInfo(identity, `${module}/ontology`, 'index'),
    defsInfo(identity, module, 'rules'),
    defsInfo(identity, module, 'workflows'),
    defsInfo(identity, module, 'access'),
    defsInfo(identity, module, 'integration'),
    ...(planned ? [
      jsonInfo(identity, module, FRONTEND_PLAN_FILE),
      ...(hasTobe ? [jsonInfo(identity, module, TOBE_FRONTEND_PLAN_FILE)] : []),
    ] : [
      jsonInfo(identity, `${module}/pool/l2/web`, 'menu'),
      jsonInfo(identity, `${module}/pool/l1/web`, 'needs'),
      jsonInfo(identity, `${module}/pool/l2/web`, 'backend'),
      jsonInfo(identity, `${module}/pool/l2/web`, 'effort'),
    ]),
  ];
}

function defsInfo(identity: D2RunIdentity, folder: string, shortName: string): Ns5FileInfo {
  return { project: identity.project, level: 4, folder, shortName: safeToken(shortName), extension: '.defs.ts' };
}

function jsonInfo(identity: D2RunIdentity, folder: string, shortName: string): Ns5FileInfo {
  return { project: identity.project, level: 4, folder, shortName, extension: '.json' };
}

function ownedFile(identity: D2RunIdentity, shortName: string): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/pipeline/agentDefsL2`, shortName, extension: '.json' };
}

function parseJson(source: string, path: string): unknown {
  try { return JSON.parse(source); } catch { throw new Error(`INVALID_JSON_SOURCE: ${path}`); }
}

function parseDefs(source: string, path: string): unknown {
  const parsed = parseNs4ClassicDefsSource<unknown>(source);
  if (!parsed) throw new Error(`INVALID_DEFS_SOURCE: ${path}`);
  return parsed;
}

function idList(value: unknown, key: string): string[] {
  return Array.isArray(value) ? value.map(item => safeToken(text(record(item)[key]))) : [];
}

function safeToken(value: string): string {
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(value)) throw new Error(`UNSAFE_SOURCE_ID: ${value || '(missing)'}`);
  return value;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
