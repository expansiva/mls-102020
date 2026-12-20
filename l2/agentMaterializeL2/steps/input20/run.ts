/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/input20/run.ts" enhancement="_blank"/>

// input20: discover the pages of the module, run the pure gate, read the L4 context and slice it per page,
// fingerprint every future unit and persist l2/<module>/pipeline/agentMaterializeL2/input.json.
// No LLM, and no write when nothing changed. The L4 slice is part of each unit hash: an L4 change regenerates.

import { displayPath, writeJson } from '/_102035_/l2/solution/fs.js';
import { sha256Text, stableJson } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { m4OwnedFile, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { gateM4Input, M4_INPUT_KINDS, type M4ContextInput, type M4InputKind, type M4InputProblem, type M4Navigation } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import {
  discoverM4Pages, discoverM4Variants, loadMoleculeCatalog, m4DefsInfo, readDefsPipelineStatus, readM4PageSources, readM4VariantSources, studioInputPort, templateInfo, type M4InputPort,
} from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import { l4RefsOf, readL4Module, sliceL4ForPage, type L4ModuleContext, type L4PageRefs } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { splitDefsHistory } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';

/** Own-defs fingerprint of one unit. The same sha256 values `inputs` stores (page11 without its Studio history). History joins the page unit only when the page11 has one. */
export async function m4UnitDefsHash(page: M4InputPage, kind: 'shared' | 'desktop' | 'mobile', historyHash: string, genome = 'page11'): Promise<string> {
  const contract = page.inputs.contract?.sha256 ?? '';
  const shared = page.inputs.shared?.sha256 ?? '';
  if (kind === 'shared') return sha256Text([contract, shared].join('\n'));
  const inputs = genome === 'page11' ? page.inputs : page.variants?.find(item => item.genome === genome)?.inputs;
  const page11 = inputs?.[kind]?.sha256 ?? '';
  const parts = [contract, shared, page11];
  if (historyHash) parts.push(historyHash);
  return sha256Text(parts.join('\n'));
}

/**
 * Whether the defs of this unit in `today` are the same sha256 values as in the input.json read before this input20.
 * Contract and shared defs live on the page; a variant compares its own page11.
 */
export function m4PriorDefsMatch(today: M4InputPage, priorPages: M4InputPage[] | null, kind: 'shared' | 'desktop' | 'mobile', genome = 'page11'): boolean {
  if (!priorPages) return false;
  const before = priorPages.find(item => item.pageId === today.pageId);
  if (!before) return false;
  const sha = (page: M4InputPage, name: 'contract' | 'shared' | 'desktop' | 'mobile'): string | null => {
    if (name === 'contract' || name === 'shared') return page.inputs[name]?.sha256 ?? null;
    const inputs = genome === 'page11' ? page.inputs : page.variants?.find(item => item.genome === genome)?.inputs;
    return inputs?.[name]?.sha256 ?? null;
  };
  const names: Array<'contract' | 'shared' | 'desktop' | 'mobile'> = kind === 'shared' ? ['contract', 'shared'] : ['contract', 'shared', kind];
  return names.every(name => sha(today, name) === sha(before, name));
}

/** What input20 read before it rewrote input.json, plus the materialize pipeline status from before entry10 reset it. */
export interface M4PriorInput {
  pipelineStatus: string | null;
  pages: M4InputPage[] | null;
}

/**
 * A page11 text as two hashes (28/10/2026). `definition` is the file without the Studio edit history: what `inputs`
 * records and the Studio's variation status compares, so an edit in the Studio does not read as a new defs. `history`
 * is the hash of that history ('' when there is none): it enters only the page's own unit, because only the page
 * generation reads it. A file whose history does not parse hashes whole; the gate has already refused it.
 */
export async function m4Page11Hashes(source: string): Promise<{ definition: string; history: string }> {
  try {
    const { base, history } = splitDefsHistory(source);
    return { definition: await sha256Text(base), history: history.length ? await sha256Text(stableJson(history)) : '' };
  } catch {
    return { definition: await sha256Text(source), history: '' };
  }
}

// v3 (13/10/2026): the frozen shared (no forms, no functions); pages carry their navigations.
// v4 (14/10/2026): pages carry their UX variants (page21…).
export const M4_INPUT_VERSION = '2026-10-14-materialize-l2-input-v4' as const;

/** One future materialization unit; its inputHash decides reuse in the later steps. */
export type M4UnitKind = 'shared' | 'desktop' | 'mobile' | 'tests';
export interface M4Unit { unitId: string; kind: M4UnitKind; inputHash: string }

export interface M4InputPage {
  pageId: string;
  status: 'accepted' | 'refused';
  inputs: Record<M4InputKind, { path: string; sha256: string } | null>;
  /** Only accepted pages have units. */
  units: M4Unit[];
  problems: M4InputProblem[];
  /** page11 intent names → the shared method that serves them (gate `methods`). */
  methods: Record<string, string>;
  /** Submitted command-input members that come from the page's selection (gate `contextInputs`). */
  contextInputs?: M4ContextInput[];
  /** The navigate intents of the page (gate `navigations`). */
  navigations?: M4Navigation[];
  /** UX variants of the page (page21…): their own page11 per device, the same shared. Absent = none. */
  variants?: M4InputVariant[];
  /** Ids of the L4 context this page references (task V6); the text is rebuilt at prompt time. Null when refused. */
  l4: L4PageRefs | null;
}
/** A UX variant of a page in input.json: accepted ones have a unit per device (reuse is decided by the pages50 receipt). */
export interface M4InputVariant {
  genome: string;
  status: 'accepted' | 'refused';
  inputs: Record<'desktop' | 'mobile', { path: string; sha256: string } | null>;
  units: M4Unit[];
}
export interface M4InputSnapshot {
  schemaVersion: typeof M4_INPUT_VERSION;
  project: number;
  module: string;
  defsPipelineStatus: string | null;
  snapshotHash: string;
  accepted: string[];
  refused: string[];
  moduleProblems: M4InputProblem[];
  pages: M4InputPage[];
}

export interface M4InputRunResult { snapshot: M4InputSnapshot; written: boolean; path: string }

export interface M4InputRunPort extends M4InputPort {
  write?(info: ReturnType<typeof m4OwnedFile>, value: unknown): Promise<unknown>;
}

const TAG_IN_SOURCE = /"(?:preferred|alternative)": "([^"]+)"/gu;
const TEMPLATE_IN_SOURCE = /"category": "([^"]+)"/u;

export async function runM4Input(identity: M4RunIdentity, port: M4InputRunPort = studioInputPort): Promise<M4InputRunResult> {
  const pageIds = discoverM4Pages(identity, port);
  const pages = [];
  for (const pageId of pageIds) {
    const variants = [];
    for (const genome of discoverM4Variants(identity, pageId, port)) variants.push({ genome, sources: await readM4VariantSources(identity, pageId, genome, port) });
    pages.push({ pageId, sources: await readM4PageSources(identity, pageId, port), variants });
  }

  const page11Sources = pages.flatMap(page => [page.sources.desktop, page.sources.mobile, ...page.variants.flatMap(variant => [variant.sources.desktop, variant.sources.mobile])]).filter((item): item is string => item !== null);
  const moleculeExists = await loadMoleculeCatalog([...new Set(page11Sources.flatMap(source => [...source.matchAll(TAG_IN_SOURCE)].map(match => match[1])))], port);
  const templates = new Map<string, string | null>();
  for (const category of new Set(page11Sources.map(source => TEMPLATE_IN_SOURCE.exec(source)?.[1]).filter((item): item is string => Boolean(item)))) {
    const info = templateInfo(category);
    templates.set(category, info && port.exists(info) ? await port.read(info) : null);
  }

  const l4 = await readL4Module(identity.project, identity.module, {
    listDefs: (project, folder) => port.listDefs(project, folder, 4),
    exists: port.exists, read: port.read,
  });
  const defsPipelineStatus = await readDefsPipelineStatus(identity, port);
  const gate = gateM4Input({
    ...identity, defsPipelineStatus, pages,
    templateExists: category => templates.get(category) != null,
    // The variant gate reads the template's molecule rules: their text is already in every variant unit hash (below).
    templateText: category => templates.get(category) ?? null,
    moleculeExists,
  });

  // The variants of a page: inputs always; units only when accepted (both devices parse, need no new shared member, and
  // their molecules are in the catalog and allowed by the template rules). The unit hash is DATA only (22/10/2026): the
  // variant page11, and what the page11 unit holds; a template is agent material and changes nothing until --force.
  /** pageId → hash of what a variant shares with its page11: the contract, the shared defs and the L4 slice. */
  const pageDataHashes = new Map<string, string>();
  const snapshotVariants = async (pageId: string, variants: Array<{ genome: string; sources: Record<'desktop' | 'mobile', string | null> }>): Promise<M4InputVariant[]> => {
    const out: M4InputVariant[] = [];
    const accepted = gate.accepted.includes(pageId) ? gate.parsed[pageId].variants : [];
    for (const variant of variants) {
      const inputs = {} as M4InputVariant['inputs'];
      const hashes = {} as Record<'desktop' | 'mobile', string>;
      const histories = {} as Record<'desktop' | 'mobile', string>;
      for (const device of ['desktop', 'mobile'] as const) {
        const source = variant.sources[device];
        const split = source === null ? { definition: '', history: '' } : await m4Page11Hashes(source);
        hashes[device] = split.definition;
        histories[device] = split.history;
        inputs[device] = source === null ? null : { path: displayPath(m4DefsInfo(identity, device, pageId, variant.genome)), sha256: hashes[device] };
      }
      const parsed = accepted.find(item => item.genome === variant.genome);
      const units: M4Unit[] = [];
      if (parsed) {
        for (const device of ['desktop', 'mobile'] as const) {
          const base = pageDataHashes.get(pageId) ?? '';
          // The history joins only when there is one, so a page never edited in the Studio keeps its hash.
          const parts = [hashes[device], base, ...(histories[device] ? [histories[device]] : [])];
          units.push({ unitId: `${pageId}__${device}__${variant.genome}`, kind: device, inputHash: await sha256Text(parts.join('\n')) });
        }
      }
      out.push({ genome: variant.genome, status: parsed ? 'accepted' : 'refused', inputs, units });
    }
    return out;
  };
  const snapshotPages: M4InputPage[] = [];
  for (const page of pages) {
    const hashes = {} as Record<M4InputKind, string>;
    const histories = { desktop: '', mobile: '' };
    const inputs = {} as M4InputPage['inputs'];
    for (const kind of M4_INPUT_KINDS) {
      const source = page.sources[kind];
      if (source !== null && (kind === 'desktop' || kind === 'mobile')) {
        const split = await m4Page11Hashes(source);
        hashes[kind] = split.definition;
        histories[kind] = split.history;
      } else hashes[kind] = source === null ? '' : await sha256Text(source);
      inputs[kind] = source === null ? null : { path: displayPath(m4DefsInfo(identity, kind, page.pageId)), sha256: hashes[kind] };
    }
    const accepted = gate.accepted.includes(page.pageId);
    const units: M4Unit[] = [];
    if (accepted) {
      const parsed = gate.parsed[page.pageId];
      const unit = async (kind: M4UnitKind, parts: string[]): Promise<M4Unit> => ({ unitId: `${page.pageId}__${kind}`, kind, inputHash: await sha256Text(parts.join('\n')) });
      // Units are DATA only (22/10/2026): the defs, the contract and the L4 slice as data (stableJson), never the text an
      // agent renders from it, and never a template, a prompt or a rule of agent code. Those regenerate only with --force.
      const slice = sliceL4ForPage(l4, parsed.contract, parsed.shared);
      const l4Hash = await sha256Text(stableJson(slice));
      // The shared holds no visible text (the pages write every catalogue), so the product languages are not part of its
      // fingerprint: adding en-US and es-ES regenerated every shared of reembolsoDespesas for nothing (14/10/2026).
      const sharedL4Hash = await sha256Text(stableJson({ ...slice, module: { ...slice.module, productLanguages: [], defaultLanguage: '' } }));
      pageDataHashes.set(page.pageId, await sha256Text([hashes.contract, hashes.shared, l4Hash].join('\n')));
      // D1 (30/09/2026): the contract .defs.ts is used as is (types for execBff); it is an input, not a unit.
      units.push(await unit('shared', [hashes.contract, hashes.shared, sharedL4Hash]));
      // The Studio edit history is page generation input only, and joins only when there is one (m4Page11Hashes).
      units.push(await unit('desktop', [hashes.contract, hashes.shared, hashes.desktop, l4Hash, ...(histories.desktop ? [histories.desktop] : [])]));
      units.push(await unit('mobile', [hashes.contract, hashes.shared, hashes.mobile, l4Hash, ...(histories.mobile ? [histories.mobile] : [])]));
      units.push(await unit('tests', [hashes.shared, hashes.desktop, hashes.mobile, l4Hash]));
    }
    snapshotPages.push({
      pageId: page.pageId,
      status: accepted ? 'accepted' : 'refused',
      inputs,
      units,
      problems: gate.problems.filter(item => item.page === page.pageId),
      methods: gate.parsed[page.pageId]?.methods ?? {},
      contextInputs: gate.parsed[page.pageId]?.contextInputs ?? [],
      navigations: gate.parsed[page.pageId]?.navigations ?? [],
      ...(page.variants.length ? { variants: await snapshotVariants(page.pageId, page.variants) } : {}),
      l4: accepted ? l4RefsOf(sliceL4ForPage(l4, gate.parsed[page.pageId].contract, gate.parsed[page.pageId].shared)) : null,
    });
  }
  const moduleProblems = [...gate.problems.filter(item => item.page === '*'), ...l4Notes(l4)];
  const snapshotHash = await sha256Text(JSON.stringify({ defsPipelineStatus, pages: snapshotPages.map(page => ({ pageId: page.pageId, inputs: page.inputs, ...(page.variants ? { variants: page.variants.map(variant => ({ genome: variant.genome, inputs: variant.inputs })) } : {}) })) }));
  const snapshot: M4InputSnapshot = {
    schemaVersion: M4_INPUT_VERSION, ...identity, defsPipelineStatus, snapshotHash,
    accepted: gate.accepted, refused: gate.refused, moduleProblems, pages: snapshotPages,
  };

  const info = m4OwnedFile(identity, 'input');
  const previous = await port.readJson<M4InputSnapshot>(info);
  // Read before the write below. entry10 may already have stored the pipeline status it is about to replace;
  // a direct run (no entry10) falls back to the pipeline file, which has not been reset.
  const priorInfo = m4OwnedFile(identity, 'prior');
  const prior = await port.readJson<M4PriorInput>(priorInfo);
  const pipeline = prior ? null : await port.readJson<{ status?: string }>(m4OwnedFile(identity, 'pipeline'));
  const nextPrior: M4PriorInput = {
    pipelineStatus: prior ? prior.pipelineStatus : (pipeline?.status ?? null),
    pages: previous?.pages ?? null,
  };
  const write = port.write ?? writeJson;
  await write(priorInfo, nextPrior);
  const written = JSON.stringify(previous) !== JSON.stringify(snapshot);
  if (written) await write(info, snapshot);
  return { snapshot, written, path: displayPath(info) };
}

/** Facts about the L4 (never a refusal): the generators work from the L2 defs alone when it is missing. */
function l4Notes(l4: L4ModuleContext): M4InputProblem[] {
  const notes: M4InputProblem[] = [];
  const note = (code: string, path: string, message: string) => notes.push({ severity: 'warning', code, page: '*', path, message });
  if (!l4.module.productLanguages.length) note('M4_INPUT_L4_LANGUAGES', 'l4:module.defs.ts', 'The L4 module declares no product language; the pages fall back to en.');
  // Two spellings of one language ('pt-BR' and 'pt_br') would be one catalogue key (helpers/locale.ts): the pages get it once.
  const byKey = new Map<string, string[]>();
  for (const language of l4.module.productLanguages) byKey.set(m4LocaleKey(language), [...(byKey.get(m4LocaleKey(language)) ?? []), language]);
  for (const [key, spellings] of byKey) {
    if (spellings.length > 1) note('M4_INPUT_L4_LANGUAGES', 'l4:module.defs.ts', `Product languages [${spellings.join(', ')}] are the same catalogue key ${key}; the pages declare it once.`);
  }
  if (!l4.entities.length) note('M4_INPUT_L4_ONTOLOGY', 'l4:ontology', 'The L4 ontology was not found; labels come from the L2 defs alone.');
  return notes;
}

/** One line per problem, errors first, for the step trace and the chat. */
export function formatM4InputReport(snapshot: M4InputSnapshot): string {
  const lines: string[] = [];
  lines.push(`${snapshot.module}: ${snapshot.accepted.length} page(s) accepted [${snapshot.accepted.join(', ')}], ${snapshot.refused.length} refused [${snapshot.refused.join(', ')}].`);
  const all = [...snapshot.moduleProblems, ...snapshot.pages.flatMap(page => page.problems)];
  for (const severity of ['error', 'warning'] as const) {
    for (const item of all.filter(problem => problem.severity === severity)) lines.push(`${severity} ${item.code} [${item.page}] ${item.path} — ${item.message}`);
  }
  return lines.join('\n');
}
