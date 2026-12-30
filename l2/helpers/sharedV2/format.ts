/// <mls fileReference="_102020_/l2/helpers/sharedV2/format.ts" enhancement="_blank"/>

// Estrutura do shared congelada pelo Wagner em 13/10/2026 ("o defs deve ter a intenção, do que deve ser feito, sem amarrar a LLM materializador").
// Nenhuma chave, campo ou forma entra ou sai sem autorização dele, datada e com a frase. Leitores: agentDefsL2 (gate e derivação), describeEffort, agentMaterializeL2 (equipe).

import { withoutDefsCreatedAt } from '/_102035_/l2/solution/helpers/defsCreatedAt.js';

/** Fields of a page location that the shared path, render and parse read. No device. */
export interface D2SharedV2Location {
  project: number;
  module: string;
  pageId: string;
}

export interface D2SharedV2Request {
  kind: 'qry' | 'cmd';
  trigger: string;
  writes?: string;
  returns: string[];
  /** Query ids this command reloads. Absent when the design lists none. */
  refreshes?: string[];
}
export interface D2SharedV2State { source: string; description: string; organisms: string[] }
export interface D2SharedV2Journey { step: string; organisms: string[]; continuesIn?: string }
export interface D2SharedV2Definition {
  entry: { params: Record<string, { type: string; sources: string[]; effect: string; persist: boolean; required: boolean; choice?: string }> };
  requests: Record<string, D2SharedV2Request>;
  states: Record<string, D2SharedV2State>;
  journeys: D2SharedV2Journey[];
  rules: string[];
  access: { actors: string[]; grants: string[] };
  /**
   * d2_330 (decisão 189, 08/12): whole state key → label, per product language.
   * Absent when the page has no required leaf, required entry param, or selection.
   */
  requiredLabels?: Record<string, Record<string, string>>;
  /**
   * d2_338 (decisão 199, 08/12): rule id → the L4 sentence, per product language.
   * Absent when the page lists no rule, or none of those ids has a sentence in that language.
   */
  ruleLabels?: Record<string, Record<string, string>>;
}

export interface D2SharedV2Issue { code: string; path: string; message: string }

export function buildD2SharedV2(value: unknown): D2SharedV2Definition {
  const root = exact(value, ['entry', 'requests', 'states', 'journeys', 'rules', 'access'], 'D2_SHARED_V2_KEYS', ['requiredLabels', 'ruleLabels']);
  const entryRow = exact(root.entry, ['params'], 'D2_SHARED_V2_ENTRY');
  const paramsRaw = object(entryRow.params, 'D2_SHARED_V2_PARAMS');
  const params: D2SharedV2Definition['entry']['params'] = {};
  for (const [id, raw] of Object.entries(paramsRaw)) {
    const row = exact(raw, ['type', 'sources', 'effect', 'persist', 'required'], `D2_SHARED_V2_PARAM: ${id}`, ['choice']);
    if (typeof row.type !== 'string' || typeof row.effect !== 'string' || typeof row.persist !== 'boolean' || typeof row.required !== 'boolean') throw new Error(`D2_SHARED_V2_PARAM: ${id}`);
    if ('choice' in row && (typeof row.choice !== 'string' || row.choice === '')) throw new Error(`D2_SHARED_V2_PARAM: ${id}`);
    if (!Array.isArray(row.sources) || !row.sources.every(item => item === 'url' || item === 'localStorage')) throw new Error(`D2_SHARED_V2_PARAM_SOURCES: ${id}`);
    params[id] = { type: row.type, sources: row.sources as string[], effect: row.effect, persist: row.persist, required: row.required, ...('choice' in row ? { choice: row.choice as string } : {}) };
  }
  const requests: D2SharedV2Definition['requests'] = {};
  const refreshLists = new Map<string, unknown>();
  for (const [id, raw] of Object.entries(object(root.requests, 'D2_SHARED_V2_REQUESTS'))) {
    const row = object(raw, `D2_SHARED_V2_REQUEST: ${id}`);
    if (row.kind !== 'qry' && row.kind !== 'cmd') throw new Error(`D2_SHARED_V2_REQUEST_KIND: ${id}`);
    if (typeof row.trigger !== 'string' || !Array.isArray(row.returns) || !row.returns.every(item => typeof item === 'string')) throw new Error(`D2_SHARED_V2_REQUEST: ${id}`);
    if (row.kind === 'cmd' && typeof row.writes !== 'string') throw new Error(`D2_SHARED_V2_REQUEST_WRITES: ${id}`);
    if ('refreshes' in row) refreshLists.set(id, row.refreshes);
    requests[id] = { kind: row.kind, trigger: row.trigger, returns: row.returns as string[], ...(typeof row.writes === 'string' ? { writes: row.writes } : {}) };
  }
  for (const [id, list] of refreshLists) {
    const request = requests[id];
    const ids = Array.isArray(list) ? list : null;
    const queries = ids?.every(item => typeof item === 'string' && requests[item]?.kind === 'qry') ?? false;
    if (request.kind !== 'cmd' || !ids || ids.length === 0 || !queries) throw new Error(`D2_SHARED_V2_REQUEST_REFRESHES: ${id}`);
    request.refreshes = ids as string[];
  }
  const states: D2SharedV2Definition['states'] = {};
  for (const [id, raw] of Object.entries(object(root.states, 'D2_SHARED_V2_STATES'))) {
    const row = exact(raw, ['source', 'description', 'organisms'], `D2_SHARED_V2_STATE: ${id}`);
    if (typeof row.source !== 'string' || typeof row.description !== 'string') throw new Error(`D2_SHARED_V2_STATE: ${id}`);
    if (!Array.isArray(row.organisms) || !row.organisms.every(item => typeof item === 'string')) throw new Error(`D2_SHARED_V2_STATE_ORGANISMS: ${id}`);
    states[id] = { source: row.source, description: row.description, organisms: row.organisms as string[] };
  }
  if (!Array.isArray(root.journeys)) throw new Error('D2_SHARED_V2_JOURNEYS');
  const journeys = root.journeys.map((raw, index) => {
    const row = object(raw, `D2_SHARED_V2_JOURNEY: ${index}`);
    const allowed = ['step', 'organisms', ...(typeof row.continuesIn === 'string' ? ['continuesIn'] : [])];
    for (const key of Object.keys(row)) if (!allowed.includes(key)) throw new Error(`D2_SHARED_V2_JOURNEY: ${index}: forbidden field ${key}`);
    if (typeof row.step !== 'string' || !Array.isArray(row.organisms)) throw new Error(`D2_SHARED_V2_JOURNEY: ${index}`);
    return { step: row.step, organisms: row.organisms as string[], ...(typeof row.continuesIn === 'string' ? { continuesIn: row.continuesIn } : {}) };
  });
  if (!Array.isArray(root.rules) || !root.rules.every(item => typeof item === 'string')) throw new Error('D2_SHARED_V2_RULES');
  const access = exact(root.access, ['actors', 'grants'], 'D2_SHARED_V2_ACCESS');
  if (!Array.isArray(access.actors) || !Array.isArray(access.grants)) throw new Error('D2_SHARED_V2_ACCESS');
  const requiredLabels = 'requiredLabels' in root ? labelMap(root.requiredLabels, 'D2_SHARED_V2_REQUIRED_LABELS') : undefined;
  const ruleLabels = 'ruleLabels' in root ? labelMap(root.ruleLabels, 'D2_SHARED_V2_RULE_LABELS') : undefined;
  return {
    entry: { params }, requests, states, journeys, rules: root.rules as string[],
    access: { actors: access.actors as string[], grants: access.grants as string[] },
    ...(requiredLabels ? { requiredLabels } : {}),
    ...(ruleLabels ? { ruleLabels } : {}),
  };
}

export function d2SharedV2Path(location: D2SharedV2Location): string {
  return `_${location.project}_/l2/${location.module}/web/shared/${location.pageId}.defs.ts`;
}

export function renderD2SharedV2(location: D2SharedV2Location, value: unknown): string {
  const definition = buildD2SharedV2(value);
  return `/// <mls fileReference="${d2SharedV2Path(location)}" enhancement="_blank"/>\n\nexport const definition = ${JSON.stringify(definition, null, 2)} as const;\n`;
}

export function parseD2SharedV2(source: string): { location: D2SharedV2Location; definition: D2SharedV2Definition } {
  const text = withoutDefsCreatedAt(source);
  const match = /^\/\/\/ <mls fileReference="_(\d+)_\/l2\/([a-z][A-Za-z0-9]*)\/web\/shared\/([a-z][A-Za-z0-9_]*)\.defs\.ts" enhancement="_blank"\/>\n\nexport const definition = ([\s\S]+) as const;\n$/u.exec(text);
  if (!match) throw new Error('D2_SHARED_V2_SOURCE_SHAPE');
  let parsed: unknown;
  try { parsed = JSON.parse(match[4]); } catch { throw new Error('D2_SHARED_V2_SOURCE_JSON'); }
  return { location: { project: Number(match[1]), module: match[2], pageId: match[3] }, definition: buildD2SharedV2(parsed) };
}

function object(value: unknown, code: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(code);
  return value as Record<string, unknown>;
}
function exact(value: unknown, allowed: readonly string[], code: string, optional: readonly string[] = []): Record<string, unknown> {
  const row = object(value, code);
  const known = [...allowed, ...optional];
  for (const key of Object.keys(row)) if (!known.includes(key)) throw new Error(`${code}: forbidden field ${key}`);
  for (const key of allowed) if (!(key in row)) throw new Error(`${code}: missing field ${key}`);
  return row;
}

/** Non-empty language → non-empty key → non-empty label. An empty map is refused, same as an empty `refreshes`. */
function labelMap(value: unknown, code: string): Record<string, Record<string, string>> {
  const languages = object(value, code);
  const out: Record<string, Record<string, string>> = {};
  for (const [language, raw] of Object.entries(languages)) {
    if (!language) throw new Error(code);
    const labels = object(raw, `${code}: ${language}`);
    const one: Record<string, string> = {};
    for (const [key, label] of Object.entries(labels)) {
      if (!key || typeof label !== 'string' || !label) throw new Error(`${code}: ${language}`);
      one[key] = label;
    }
    if (Object.keys(one).length === 0) throw new Error(`${code}: ${language}`);
    out[language] = one;
  }
  if (Object.keys(out).length === 0) throw new Error(code);
  return out;
}
