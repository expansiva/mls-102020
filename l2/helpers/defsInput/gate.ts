/// <mls fileReference="_102020_/l2/helpers/defsInput/gate.ts" enhancement="_blank"/>

import { resolveD2OperationBindings } from '/_102020_/l2/helpers/defsInput/operationSemantics.js';
import {
  D2_INPUT_VERSION,
  D2InputValidationError,
  type D2AncestorContext,
  type D2Destination,
  type D2InputArtifacts,
  type D2InputProblem,
  type D2InputSnapshot,
  type D2RunIdentity,
  type D2SelectedPage,
} from '/_102020_/l2/helpers/defsInput/contracts.js';
import { NS5_INTEGRATION_SCHEMA_VERSIONS } from '/_102035_/l2/solution/types.js';
import { readNs5WorkflowTasks } from '/_102035_/l2/solution/workflowTasks.js';
import type {
  PoolBackendEndpoint,
  PoolBackendFile,
  PoolBackendUsecase,
  PoolEffortEndpoint,
  MenuStampedNode,
  PoolEffortFile,
  PoolEffortScreen,
  PoolEffortTable,
  PoolEffortUsecase,
  PoolMenuFile,
  PoolNeedsFile,
  PoolNeedsPage,
  PoolPlanStatus,
  PoolRaw,
} from '/_102035_/l2/solution/poolPlan.js';

const SUPPORTED = {
  module: '2026-09-10-ns5-module-v2',
  journey: '2026-09-10-ns5-journey-v1',
  ontology: '2026-09-17-ns5-ontology-v3.1',
  rules: '2026-09-16-ns5-rules-v2',
  access: '2026-09-12-ns5-access-v3',
  integration: NS5_INTEGRATION_SCHEMA_VERSIONS,
  menu: '2026-09-20-p2-menu-v2.2',
  needs: '2026-09-21-p2-needs-v1',
  backend: '2026-09-21-p1-backend-v1.2',
  effort: '2026-09-21-p2-effort-v1.2',
} as const;

interface MenuPage {
  pageId: string;
  node: Record<string, unknown>;
  ancestors: D2AncestorContext[];
}

interface GateState {
  errors: D2InputProblem[];
  problems: D2InputProblem[];
  normalizations: Array<{ code: string; detail: string }>;
}

export async function buildD2InputSnapshot(
  identity: D2RunIdentity,
  artifacts: D2InputArtifacts,
  previous: D2InputSnapshot | null = null,
  extraProblems: readonly D2InputProblem[] = [],
  /**
   * Pages whose definitions are on disk with no open run over them: a `toCreate` of one of them is `done`, and a
   * `done` page outside the list is `toCreate`. Absent: no disk was looked at, the effort status stands.
   */
  readyPageIds?: readonly string[],
  /** The pages each page11 on disk navigates to, by page (d2_397): a ready page with a link to a removed one is redone. */
  pageLinks?: Readonly<Record<string, readonly string[]>>,
): Promise<D2InputSnapshot> {
  const state: GateState = { errors: [], problems: [], normalizations: [] };
  const module = rec(artifacts.module);
  const journeyIndex = rec(artifacts.journeyIndex);
  const ontologyIndex = rec(artifacts.ontologyIndex);
  const rules = rec(artifacts.rules);
  const workflows = rec(artifacts.workflows);
  const access = rec(artifacts.access);
  const integration = rec(artifacts.integration);
  const menu = rec(artifacts.menu) as PoolRaw<PoolMenuFile>;
  const needs = rec(artifacts.needs) as PoolRaw<PoolNeedsFile>;
  const backend = rec(artifacts.backend) as PoolRaw<PoolBackendFile>;
  const effort = rec(artifacts.effort) as PoolRaw<PoolEffortFile>;

  checkVersion(state, module, SUPPORTED.module, 'l4/module.defs.ts');
  checkVersion(state, journeyIndex, SUPPORTED.journey, 'l4/journeys/index.defs.ts');
  checkVersion(state, ontologyIndex, SUPPORTED.ontology, 'l4/ontology/index.defs.ts');
  checkVersion(state, rules, SUPPORTED.rules, 'l4/rules.defs.ts');
  checkWorkflows(state, artifacts.workflows);
  checkVersion(state, access, SUPPORTED.access, 'l4/access.defs.ts');
  checkVersion(state, integration, SUPPORTED.integration, 'l4/integration.defs.ts');
  checkVersion(state, menu, SUPPORTED.menu, 'pool/l2/web/menu.json');
  checkVersion(state, needs, SUPPORTED.needs, 'pool/l1/web/needs.json');
  checkVersion(state, backend, SUPPORTED.backend, 'pool/l2/web/backend.json');
  checkVersion(state, effort, SUPPORTED.effort, 'pool/l2/web/effort.json');

  for (const [file, value] of [
    ['l4/module.defs.ts', module], ['l4/journeys/index.defs.ts', journeyIndex],
    ['l4/ontology/index.defs.ts', ontologyIndex], ['l4/rules.defs.ts', rules],
    ['l4/workflows.defs.ts', workflows], ['l4/access.defs.ts', access],
    ['l4/integration.defs.ts', integration], ['pool/l2/web/menu.json', menu],
    ['pool/l1/web/needs.json', needs], ['pool/l2/web/backend.json', backend],
    ['pool/l2/web/effort.json', effort],
  ] as const) checkIdentity(state, value, identity.module, file);

  for (const [file, value] of [
    ['pool/l2/web/menu.json', menu], ['pool/l1/web/needs.json', needs],
    ['pool/l2/web/backend.json', backend], ['pool/l2/web/effort.json', effort],
  ] as const) {
    if (text(value.device) !== 'web') error(state, 'UNSUPPORTED_DEVICE', file, `device must be web, got '${text(value.device)}'`);
  }
  if (text(needs.menuSchema) !== SUPPORTED.menu) {
    error(state, 'MENU_SCHEMA_MISMATCH', 'pool/l1/web/needs.json', `menuSchema must be ${SUPPORTED.menu}`);
  }

  const journeyIds = uniqueIds(state, rows(journeyIndex.journeys), 'journeyId', 'l4/journeys/index.defs.ts');
  const entityIds = uniqueIds(state, rows(ontologyIndex.entities), 'entityId', 'l4/ontology/index.defs.ts');
  validateResolvedFiles(state, identity, artifacts.journeys, journeyIds, 'journeyId', SUPPORTED.journey, 'l4/journeys', false);
  validateResolvedFiles(state, identity, artifacts.entities, entityIds, 'entityId', SUPPORTED.ontology, 'l4/ontology', true);

  const menuScan = scanMenu(state, menu);
  const authority = expandAuthorities(state, menu, menuScan);
  const journeyRefsByPage = menuJourneys(state, menu, journeyIds, menuScan.pages);
  const needRows = indexedRows(state, rows(needs.pages) as PoolRaw<PoolNeedsPage>[], 'pageId', 'pool/l1/web/needs.json');
  const effortScreens = indexedRows(state, rows(effort.screens) as PoolRaw<PoolEffortScreen>[], 'pageId', 'pool/l2/web/effort.json');
  const backendEndpoints = indexedRows(state, rows(backend.endpoints) as PoolRaw<PoolBackendEndpoint>[], 'route', 'pool/l2/web/backend.json');
  const backendUsecases = indexedRows(state, rows(backend.usecases) as PoolRaw<PoolBackendUsecase>[], 'usecaseId', 'pool/l2/web/backend.json');
  const effortEndpoints = indexedRows(state, rows(effort.endpoints) as PoolRaw<PoolEffortEndpoint>[], 'route', 'pool/l2/web/effort.json');
  const effortUsecases = indexedRows(state, rows(effort.usecases) as PoolRaw<PoolEffortUsecase>[], 'usecaseId', 'pool/l2/web/effort.json');
  const effortTables = indexedRows(state, rows(effort.tables) as PoolRaw<PoolEffortTable>[], 'tableId', 'pool/l2/web/effort.json');

  validatePageSets(state, menuScan.pages, needRows, effortScreens);
  validateNeeds(state, needRows, entityIds, journeyIds, journeyRefsByPage);
  validateBackend(state, identity, menuScan.pages, entityIds, backendEndpoints, backendUsecases);
  validateEffort(state, effort, effortScreens, effortEndpoints, effortUsecases, effortTables, backendEndpoints, backendUsecases);

  const previousPages = new Map((previous?.selection.pages || []).map(page => [page.pageId, page]));
  const removeRows = [...effortScreens.values()].filter(row => text(row.status) === 'toRemove');
  // meta.removed holds menu nodes (MenuStampedNode), not ids: a removed hub removes the pages under it (p2_34).
  const removedMeta = new Set(removedPageIds(rec(menu.meta).removed as MenuStampedNode[] | undefined));
  const remove = removeRows.map(row => {
    const pageId = text(row.pageId);
    const prior = previousPages.get(pageId);
    if (!removedMeta.has(pageId)) error(state, 'REMOVED_PAGE_NOT_IN_MENU_META', 'pool/l2/web/menu.json', 'toRemove page is absent from meta.removed', pageId);
    return { pageId, status: 'toRemove' as const, destinations: prior?.destinations || destinationsFor(identity, pageId) };
  });
  for (const pageId of removedMeta) {
    if (!removeRows.some(row => text(row.pageId) === pageId)) {
      error(state, 'MENU_REMOVED_WITHOUT_EFFORT', 'pool/l2/web/menu.json', 'meta.removed page is not toRemove in effort', pageId);
    }
  }

  const pages: D2SelectedPage[] = [];
  const semanticErrors: Error[] = [];
  const ready = readyPageIds ? new Set(readyPageIds) : null;
  for (const page of menuScan.pages.values()) {
    const pageId = page.pageId;
    const need = needRows.get(pageId) || {};
    const effortRow = effortScreens.get(pageId) || {};
    const planned = effortStatus(state, effortRow.status, pageId);
    const onDisk = !ready ? planned
      : ready.has(pageId) ? (planned === 'toCreate' ? 'done' : planned)
        : (planned === 'done' ? 'toCreate' : planned);
    if (onDisk === 'toRemove') continue;
    const gone = onDisk === 'done' ? pageLinks?.[pageId]?.find(target => remove.some(row => row.pageId === target)) : undefined;
    // The open run that took it keeps it as a change: its new page11 no longer shows the link.
    const why = gone ? `the page ${gone} was removed; drop the navigation to it` : onDisk === 'toCreate' ? previousPages.get(pageId)?.why
      : onDisk === 'toUpdate' ? artifacts.changeWhy?.[pageId] : undefined;
    const status = why ? 'toUpdate' : onDisk;
    const endpointRows = [...backendEndpoints.values()].filter(endpoint => text(endpoint.page) === pageId)
      .sort((left, right) => text(left.route).localeCompare(text(right.route)));
    const usecaseIds = new Set(endpointRows.map(endpoint => text(endpoint.usecaseRef)).filter(Boolean));
    const usecaseRows = [...usecaseIds].map(id => backendUsecases.get(id) || {}).filter(row => Object.keys(row).length > 0);
    const pageHasExternal = usecaseRows.some(row => text(rec(artifacts.entities[text(row.entity)]).kind) === 'external');
    const destinations = destinationsFor(identity, pageId);
    let operationBindings: D2SelectedPage['operationBindings'] = [];
    try {
      operationBindings = resolveD2OperationBindings({
        module: identity.module, entities: artifacts.entities, access, rules, digests: artifacts.sources,
        ...(pageHasExternal ? { external: { connections: rows(integration.connections), journeys: artifacts.journeys, catalogs: artifacts.catalogs ?? {}, catalogGaps: artifacts.catalogGaps ?? {} } } : {}),
      }, pageId, endpointRows, usecaseRows,
      unique([...strings(need.actors), ...(authority.actorsByPage.get(pageId) || [])]));
    } catch (error) { semanticErrors.push(error instanceof Error ? error : new Error(String(error))); }
    pages.push({
      pageId,
      status,
      ...(why ? { why } : {}),
      label: text(page.node.label),
      actors: unique([...strings(need.actors), ...(authority.actorsByPage.get(pageId) || [])]),
      authorityRefs: authority.refsByPage.get(pageId) || [],
      ancestors: page.ancestors,
      journeyRefs: journeyRefsByPage.get(pageId) || [],
      organisms: arr(page.node.organisms),
      reads: arr(need.reads),
      writes: arr(need.writes),
      endpoints: endpointRows,
      usecases: usecaseRows,
      operationBindings,
      destinations,
      ...(artifacts.plan?.[pageId] ? { plan: artifacts.plan[pageId], blockActions: artifacts.blockActions?.[pageId] ?? [] } : {}),
    });
    if (endpointRows.length === 0 && arr(page.node.organisms).length > 0) {
      review(state, 'PAGE_WITHOUT_ENDPOINTS', 'pool/l2/web/backend.json', 'Page has declared organisms but no endpoint; static content may be valid and requires review.', pageId);
    }
  }
  pages.sort((left, right) => left.pageId.localeCompare(right.pageId));
  validateDestinationCollisions(state, pages, remove);
  semanticAccessFindings(state, access, entityIds, artifacts.entities);
  semanticPageScopeFindings(state, pages);
  for (const semanticError of semanticErrors) {
    const message = semanticError.message;
    const [code, sourcePath] = message.split(' ');
    const [file, ...symbol] = (sourcePath || 'input20').split('#');
    state.problems.push({ severity: 'review', code, file, message, ...(symbol.length ? { route: symbol.join('#') } : {}) });
  }

  state.problems.push({
    severity: 'info',
    code: 'NO_COMMON_RELEASE_IDENTITY',
    file: 'input20',
    message: 'Sources have content hashes and structural consistency checks, but no shared release identity exists across all planners.',
  });
  state.problems.push(...extraProblems);
  if (hasMenuActions(menu)) state.normalizations.push({ code: 'menu-action-ignored', detail: 'effort.screens is the only selection authority' });
  if (authority.deduplicated > 0) state.normalizations.push({ code: 'authority-descendants-deduplicated', detail: `${authority.deduplicated} duplicate page grant(s) collapsed` });

  if (state.errors.length) throw new D2InputValidationError(state.errors);
  const l4 = resolvedL4(artifacts, journeyIds, entityIds);
  const draft = {
    schemaVersion: D2_INPUT_VERSION,
    project: identity.project,
    module: identity.module,
    device: 'web' as const,
    releaseIdentity: null,
    sources: [...artifacts.sources].sort((left, right) => left.path.localeCompare(right.path)),
    l4,
    selection: {
      pages,
      writePageIds: pages.filter(page => page.status === 'toCreate' || page.status === 'toUpdate').map(page => page.pageId),
      preservePageIds: pages.filter(page => page.status === 'done').map(page => page.pageId),
      remove,
      counts: {
        pages: pages.length,
        endpoints: backendEndpoints.size,
        usecases: backendUsecases.size,
        destinations: pages.length * 4,
        materializationItems: pages.length * 3,
      },
    },
    normalizations: state.normalizations,
    problems: state.problems,
  };
  const snapshotHash = await stableHash(draft);
  return { ...draft, snapshotHash };
}

export function destinationsFor(identity: D2RunIdentity, pageId: string): D2Destination[] {
  if (!/^[a-z][A-Za-z0-9_-]*$/.test(pageId)) throw new Error(`unsafe pageId '${pageId}'`);
  const prefix = `${identity.project}:${identity.module}:web:${pageId}`;
  const base = `l2/${identity.module}/web`;
  return [
    { kind: 'contract', path: `${base}/contracts/${pageId}.defs.ts`, artifactId: `${prefix}:contract` },
    { kind: 'shared', path: `${base}/shared/${pageId}.defs.ts`, artifactId: `${prefix}:shared`, materializationId: `${prefix}:shared:materialization` },
    { kind: 'desktopPage', path: `${base}/desktop/page11/${pageId}.defs.ts`, artifactId: `${prefix}:desktop:page11`, materializationId: `${prefix}:desktop:page11:materialization` },
    { kind: 'mobilePage', path: `${base}/mobile/page11/${pageId}.defs.ts`, artifactId: `${prefix}:mobile:page11`, materializationId: `${prefix}:mobile:page11:materialization` },
  ];
}

async function stableHash(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(stableStringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return `sha256:${[...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    return `{${Object.keys(source).sort().map(key => `${JSON.stringify(key)}:${stableStringify(source[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function resolvedL4(artifacts: D2InputArtifacts, journeyIds: string[], entityIds: string[]) {
  const byPath = new Map(artifacts.sources.map(source => [source.path, source]));
  const required = (path: string) => {
    const source = byPath.get(path);
    if (!source) throw new Error(`source digest missing: ${path}`);
    return source;
  };
  const module = text(rec(artifacts.module).moduleName);
  return {
    module: required(`l4/${module}/module.defs.ts`),
    journeyIndex: required(`l4/${module}/journeys/index.defs.ts`),
    journeys: journeyIds.map(journeyId => ({ journeyId, source: required(`l4/${module}/journeys/${journeyId}.defs.ts`) })),
    ontologyIndex: required(`l4/${module}/ontology/index.defs.ts`),
    entities: entityIds.map(entityId => ({ entityId, source: required(`l4/${module}/ontology/${entityId}.defs.ts`) })),
    rules: required(`l4/${module}/rules.defs.ts`),
    workflows: required(`l4/${module}/workflows.defs.ts`),
    access: required(`l4/${module}/access.defs.ts`),
    integration: required(`l4/${module}/integration.defs.ts`),
  };
}

function validateResolvedFiles(state: GateState, identity: D2RunIdentity, values: Record<string, unknown>, expected: string[], idKey: string, version: string, folder: string, hasModuleIdentity: boolean): void {
  const actual = Object.keys(values).sort();
  if (actual.join('\0') !== [...expected].sort().join('\0')) error(state, 'INDEX_FILE_SET_MISMATCH', folder, 'resolved files do not equal index ids');
  for (const id of expected) {
    const value = rec(values[id]);
    if (hasModuleIdentity) checkIdentity(state, value, identity.module, `${folder}/${id}.defs.ts`);
    checkVersion(state, value, version, `${folder}/${id}.defs.ts`);
    if (text(value[idKey]) !== id) error(state, 'INDEX_ID_MISMATCH', `${folder}/${id}.defs.ts`, `${idKey} does not match index id`);
  }
}

function scanMenu(state: GateState, menu: Record<string, unknown>): { pages: Map<string, MenuPage>; nodes: Map<string, Record<string, unknown>>; descendantPages: Map<string, string[]> } {
  const pages = new Map<string, MenuPage>();
  const nodes = new Map<string, Record<string, unknown>>();
  const descendantPages = new Map<string, string[]>();
  const visit = (value: unknown, ancestors: D2AncestorContext[]): string[] => {
    const node = rec(value);
    const id = text(node.id);
    const kind = text(node.kind);
    if (!id) { error(state, 'MENU_ID_MISSING', 'pool/l2/web/menu.json', 'menu node id is missing'); return []; }
    if (nodes.has(id)) { error(state, 'DUPLICATE_ID', 'pool/l2/web/menu.json', `duplicate menu id '${id}'`); return []; }
    nodes.set(id, node);
    const context: D2AncestorContext = { id, kind, label: text(node.label), context: text(node.context) };
    if (kind === 'page') {
      pages.set(id, { pageId: id, node, ancestors });
      descendantPages.set(id, [id]);
      return [id];
    }
    if (kind !== 'hub' && kind !== 'group') error(state, 'MENU_KIND_INVALID', 'pool/l2/web/menu.json', `unsupported kind '${kind}'`, id);
    const descendants = arr(node.children).flatMap(child => visit(child, [...ancestors, context]));
    descendantPages.set(id, unique(descendants));
    return descendants;
  };
  for (const node of arr(menu.tree)) visit(node, []);
  return { pages, nodes, descendantPages };
}

function expandAuthorities(state: GateState, menu: Record<string, unknown>, scan: ReturnType<typeof scanMenu>) {
  const actorsByPage = new Map<string, string[]>();
  const refsByPage = new Map<string, string[]>();
  let deduplicated = 0;
  for (const [key, rawTargets] of Object.entries(rec(menu.authorities))) {
    if (!key.startsWith('actor:')) { error(state, 'AUTHORITY_KEY_INVALID', 'pool/l2/web/menu.json', `authority '${key}' is not actor:*`); continue; }
    const actor = key.slice('actor:'.length);
    const seen = new Set<string>();
    for (const target of strings(rawTargets)) {
      const descendants = scan.descendantPages.get(target);
      if (!descendants) { error(state, 'AUTHORITY_TARGET_MISSING', 'pool/l2/web/menu.json', `authority target '${target}' is missing`); continue; }
      for (const pageId of descendants) {
        if (seen.has(pageId)) { deduplicated += 1; continue; }
        seen.add(pageId);
        actorsByPage.set(pageId, unique([...(actorsByPage.get(pageId) || []), actor]));
        refsByPage.set(pageId, unique([...(refsByPage.get(pageId) || []), key]));
      }
    }
  }
  return { actorsByPage, refsByPage, deduplicated };
}

function menuJourneys(state: GateState, menu: Record<string, unknown>, journeyIds: string[], pages: Map<string, MenuPage>): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const [journeyId, rawPages] of Object.entries(rec(rec(menu.meta).journeys))) {
    if (!journeyIds.includes(journeyId)) error(state, 'JOURNEY_REF_MISSING', 'pool/l2/web/menu.json', `journey '${journeyId}' is not in the index`);
    for (const pageId of strings(rawPages)) {
      if (!pages.has(pageId)) error(state, 'JOURNEY_PAGE_MISSING', 'pool/l2/web/menu.json', `journey page '${pageId}' is missing`, pageId);
      result.set(pageId, unique([...(result.get(pageId) || []), journeyId]));
    }
  }
  return result;
}

function validatePageSets(state: GateState, pages: Map<string, MenuPage>, needs: Map<string, Record<string, unknown>>, effort: Map<string, Record<string, unknown>>): void {
  for (const pageId of pages.keys()) {
    if (!needs.has(pageId)) error(state, 'PAGE_MISSING_IN_NEEDS', 'pool/l1/web/needs.json', 'live menu page is missing from needs', pageId);
    const screen = effort.get(pageId);
    if (!screen || text(screen.status) === 'toRemove') error(state, 'PAGE_MISSING_IN_EFFORT', 'pool/l2/web/effort.json', 'live menu page is missing from active effort', pageId);
  }
  for (const pageId of needs.keys()) if (!pages.has(pageId)) error(state, 'NEEDS_PAGE_NOT_LIVE', 'pool/l1/web/needs.json', 'needs page is not a live menu page', pageId);
  for (const [pageId, screen] of effort) {
    const status = text(screen.status);
    if (status !== 'toRemove' && !pages.has(pageId)) error(state, 'EFFORT_PAGE_NOT_LIVE', 'pool/l2/web/effort.json', 'active effort page is not a live menu page', pageId);
  }
}

function validateNeeds(state: GateState, needs: Map<string, Record<string, unknown>>, entityIds: string[], journeyIds: string[], journeyRefsByPage: Map<string, string[]>): void {
  for (const [pageId, page] of needs) {
    // Refusals the D2 steps would only reach after an LLM call, decided here from the inputs alone (d2_67).
    for (const write of rows(page.writes)) {
      if (text(write.operation) === 'transition' && !text(write.transitionRef)) {
        error(state, 'D2_PAGE11_TRANSITION_WITHOUT_REF_INPUT20', 'pool/l1/web/needs.json', `write ${text(write.entity)}.transition has no transitionRef`, pageId);
      }
    }
    const linked = new Set(journeyRefsByPage.get(pageId) ?? []);
    for (const read of rows(page.reads)) {
      for (const source of strings(read.from)) {
        const step = /^journey:([^/]+)\//.exec(source);
        if (step && journeyIds.includes(step[1]) && !linked.has(step[1])) {
          error(state, 'D2_SHARED_V2_JOURNEY_OUTSIDE_INPUT20', 'pool/l1/web/needs.json', `read ${text(read.entity)} comes from journey '${step[1]}', which the menu does not link to this page`, pageId);
        }
      }
    }
    for (const item of [...rows(page.reads), ...rows(page.writes)]) {
      const entity = text(item.entity);
      if (!entityIds.includes(entity)) error(state, 'ENTITY_REF_MISSING', 'pool/l1/web/needs.json', `entity '${entity}' is not in ontology`, pageId);
      for (const source of strings(item.from)) {
        const match = /^journey:([^/]+)/.exec(source);
        if (match && !journeyIds.includes(match[1])) error(state, 'JOURNEY_REF_MISSING', 'pool/l1/web/needs.json', `journey '${match[1]}' is not in the index`, pageId);
      }
    }
  }
}

function validateBackend(state: GateState, identity: D2RunIdentity, pages: Map<string, MenuPage>, entityIds: string[], endpoints: Map<string, Record<string, unknown>>, usecases: Map<string, Record<string, unknown>>): void {
  for (const [usecaseId, usecase] of usecases) {
    const entity = text(usecase.entity);
    if (!entityIds.includes(entity)) error(state, 'ENTITY_REF_MISSING', 'pool/l2/web/backend.json', `usecase '${usecaseId}' entity '${entity}' is missing`);
  }
  for (const [route, endpoint] of endpoints) {
    const pageId = text(endpoint.page);
    if (!pages.has(pageId)) error(state, 'ENDPOINT_PAGE_MISSING', 'pool/l2/web/backend.json', 'endpoint page is not live', pageId, route);
    if (!route.startsWith(`${identity.module}.${pageId}.`)) error(state, 'ROUTE_IDENTITY_MISMATCH', 'pool/l2/web/backend.json', 'route does not match module/page', pageId, route);
    if (!usecases.has(text(endpoint.usecaseRef))) error(state, 'USECASE_REF_MISSING', 'pool/l2/web/backend.json', `usecase '${text(endpoint.usecaseRef)}' is missing`, pageId, route);
  }
}

function validateEffort(state: GateState, effort: Record<string, unknown>, screens: Map<string, Record<string, unknown>>, endpoints: Map<string, Record<string, unknown>>, usecases: Map<string, Record<string, unknown>>, tables: Map<string, Record<string, unknown>>, backendEndpoints: Map<string, Record<string, unknown>>, backendUsecases: Map<string, Record<string, unknown>>): void {
  for (const [route, endpoint] of endpoints) {
    const backend = backendEndpoints.get(route);
    if (!backend) { error(state, 'EFFORT_ROUTE_MISSING_IN_BACKEND', 'pool/l2/web/effort.json', 'effort route is absent from backend', text(endpoint.page), route); continue; }
    if (text(endpoint.page) !== text(backend.page) || text(endpoint.usecaseRef) !== text(backend.usecaseRef)) {
      error(state, 'EFFORT_ENDPOINT_MISMATCH', 'pool/l2/web/effort.json', 'effort endpoint differs from backend', text(endpoint.page), route);
    }
  }
  for (const route of backendEndpoints.keys()) if (!endpoints.has(route)) error(state, 'BACKEND_ROUTE_MISSING_IN_EFFORT', 'pool/l2/web/effort.json', 'backend route is absent from effort', undefined, route);
  for (const id of usecases.keys()) if (!backendUsecases.has(id)) error(state, 'EFFORT_USECASE_MISSING_IN_BACKEND', 'pool/l2/web/effort.json', `usecase '${id}' is absent from backend`);
  for (const id of backendUsecases.keys()) if (!usecases.has(id)) error(state, 'BACKEND_USECASE_MISSING_IN_EFFORT', 'pool/l2/web/effort.json', `usecase '${id}' is absent from effort`);
  for (const [pageId, screen] of screens) {
    const expected = [...endpoints.values()].filter(endpoint => text(endpoint.page) === pageId).map(endpoint => text(endpoint.route)).sort();
    const actual = strings(screen.endpoints).sort();
    if (actual.join('\0') !== expected.join('\0')) error(state, 'SCREEN_ENDPOINTS_MISMATCH', 'pool/l2/web/effort.json', 'screen endpoint list differs from endpoint rows', pageId);
  }
  const totals = rec(effort.totals);
  checkTotals(state, rec(totals.screens), [...screens.values()], 'pool/l2/web/effort.json#totals.screens');
  checkTotals(state, rec(totals.endpoints), [...endpoints.values()], 'pool/l2/web/effort.json#totals.endpoints');
  checkTotals(state, rec(totals.usecases), [...usecases.values()], 'pool/l2/web/effort.json#totals.usecases');
  checkTotals(state, rec(totals.tables), [...tables.values()], 'pool/l2/web/effort.json#totals.tables');
}

function checkTotals(state: GateState, totals: Record<string, unknown>, items: Record<string, unknown>[], file: string): void {
  for (const status of ['toCreate', 'toUpdate', 'toRemove', 'done'] as PoolPlanStatus[]) {
    const actual = items.filter(item => text(item.status) === status).length;
    if (Number(totals[status]) !== actual) error(state, 'TOTALS_MISMATCH', file, `${status} is ${String(totals[status])}, expected ${actual}`);
  }
}

/** An own anchor outside entityRefs is valid only when every entityRef reaches it through ontology relationships. */
const OWN_ANCHOR_MAX_LINKS = 3;

function relationshipPath(entities: Record<string, unknown>, from: string, to: string): string[] | null {
  const links = new Map<string, Set<string>>();
  const link = (a: string, b: string) => { links.set(a, (links.get(a) ?? new Set()).add(b)); links.set(b, (links.get(b) ?? new Set()).add(a)); };
  for (const [entityId, raw] of Object.entries(entities)) {
    for (const relationship of Object.values(rec(rec(raw).relationships))) {
      const target = text(rec(relationship).to);
      if (target && entities[target]) link(entityId, target);
    }
  }
  const queue: string[][] = [[from]];
  const seen = new Set([from]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === to) return path;
    if (path.length > OWN_ANCHOR_MAX_LINKS) continue;
    for (const next of links.get(last) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push([...path, next]);
    }
  }
  return null;
}

function semanticAccessFindings(
  state: GateState,
  access: Record<string, unknown>,
  entityIds: string[],
  entities: Record<string, unknown>,
): void {
  for (const grant of rows(access.grants)) {
    for (const entity of strings(grant.entityRefs)) if (!entityIds.includes(entity)) error(state, 'ENTITY_REF_MISSING', 'l4/access.defs.ts', `grant entity '${entity}' is missing`);
    const scope = rec(grant.dataScope);
    const anchor = text(scope.anchorEntity);
    if (anchor && !entityIds.includes(anchor)) error(state, 'ENTITY_REF_MISSING', 'l4/access.defs.ts', `grant anchor entity '${anchor}' is missing`);
    if (text(scope.mode) === 'own' && anchor && entityIds.includes(anchor) && !strings(grant.entityRefs).includes(anchor)) {
      for (const entity of strings(grant.entityRefs)) {
        if (!entityIds.includes(entity) || relationshipPath(entities, entity, anchor)) continue;
        error(state, 'OWN_ANCHOR_UNREACHABLE', 'l4/access.defs.ts',
          `own grant '${text(grant.grantId)}' anchors '${anchor}', but '${entity}' has no relationship path to it within ${OWN_ANCHOR_MAX_LINKS} links; add the reference ${entity} -> ${anchor} (or through an entity between them) in the ontology`);
      }
    }
  }
}

function semanticPageScopeFindings(state: GateState, pages: D2SelectedPage[]): void {
  for (const page of pages) {
    const ownReads = new Set(rows(page.reads).filter(item => text(item.scope) === 'own').map(item => text(item.entity)).filter(Boolean));
    if (!ownReads.size) continue;
    const organizationReads = new Set(rows(page.reads).filter(item => text(item.scope) === 'organization').map(item => text(item.entity)).filter(Boolean));
    const crudWrites = new Set(rows(page.writes)
      .filter(item => text(item.operation) === 'create' || text(item.operation) === 'update')
      .map(item => text(item.entity)).filter(Boolean));
    const suspectEntities = [...crudWrites].filter(entity => organizationReads.has(entity) && !ownReads.has(entity));
    if (!suspectEntities.length) continue;
    // A write that only a form without a journey justifies is the menu over-reaching: stop before any D2 LLM.
    const formOnly = suspectEntities.filter(entity => {
      const froms = rows(page.writes).filter(item => text(item.entity) === entity).flatMap(item => strings(item.from));
      return froms.length > 0 && froms.every(from => from === 'organism:form');
    });
    for (const entity of formOnly) {
      error(
        state,
        'PAGE_OWN_SCOPE_WITH_OTHER_ENTITY_CRUD',
        'pool/l1/web/needs.json',
        `page reads own identity ${[...ownReads].join(', ')} but writes organization-scoped ${entity} only from organism:form, without a journey; menu20 meta.records must not list ${entity} for this page`,
        page.pageId,
      );
    }
    const usecases = new Map(page.usecases.map(usecase => [text(usecase.usecaseId), usecase]));
    for (const endpoint of page.endpoints) {
      const usecase = usecases.get(text(endpoint.usecaseRef));
      const entity = text(usecase?.entity);
      const operation = text(usecase?.operation);
      if (!suspectEntities.includes(entity) || formOnly.includes(entity) || (operation !== 'create' && operation !== 'update')) continue;
      review(
        state,
        'PAGE_OWN_SCOPE_WITH_OTHER_ENTITY_CRUD',
        'pool/l1/web/needs.json',
        `page reads own identity ${[...ownReads].join(', ')} but exposes ${operation} for organization-scoped ${entity}`,
        page.pageId,
        text(endpoint.route),
      );
    }
  }
}

function validateDestinationCollisions(state: GateState, pages: D2SelectedPage[], remove: Array<{ pageId: string; destinations: D2Destination[] }>): void {
  const paths = new Set<string>();
  const ids = new Set<string>();
  for (const destination of [...pages.flatMap(page => page.destinations), ...remove.flatMap(page => page.destinations)]) {
    if (paths.has(destination.path)) error(state, 'DESTINATION_PATH_COLLISION', 'input20', `duplicate destination '${destination.path}'`);
    paths.add(destination.path);
    for (const id of [destination.artifactId, destination.materializationId].filter((value): value is string => !!value)) {
      if (ids.has(id)) error(state, 'DESTINATION_ID_COLLISION', 'input20', `duplicate destination id '${id}'`);
      ids.add(id);
    }
  }
}

function checkWorkflows(state: GateState, value: unknown): void {
  const read = readNs5WorkflowTasks(value);
  if (read.ok) return;
  for (const problem of read.problems) {
    error(state, 'UNSUPPORTED_VERSION', 'l4/workflows.defs.ts', `${problem.path}: ${problem.message}`);
  }
}

function checkVersion(state: GateState, value: Record<string, unknown>, expected: string | readonly string[], file: string): void {
  const accepted = typeof expected === 'string' ? [expected] : expected;
  if (!accepted.includes(text(value.schemaVersion))) {
    const regenerate = file === 'pool/l2/web/backend.json' || file === 'pool/l2/web/effort.json'
      ? ' Regenerate this artifact with its current producer.'
      : '';
    error(state, 'UNSUPPORTED_VERSION', file, `expected ${accepted.join(' or ')}, got '${text(value.schemaVersion)}'.${regenerate}`);
  }
}

function checkIdentity(state: GateState, value: Record<string, unknown>, module: string, file: string): void {
  if (text(value.moduleName) !== module) error(state, 'MODULE_IDENTITY_MISMATCH', file, `expected module '${module}', got '${text(value.moduleName)}'`);
}

function uniqueIds(state: GateState, values: Record<string, unknown>[], key: string, file: string): string[] {
  return [...indexedRows(state, values, key, file).keys()];
}

function indexedRows<T extends Record<string, unknown>>(state: GateState, values: T[], key: string, file: string): Map<string, T> {
  const result = new Map<string, T>();
  for (const value of values) {
    const id = text(value[key]);
    if (!id) { error(state, 'ID_MISSING', file, `${key} is missing`); continue; }
    if (result.has(id)) { error(state, 'DUPLICATE_ID', file, `duplicate ${key} '${id}'`); continue; }
    result.set(id, value);
  }
  return result;
}

function effortStatus(state: GateState, value: unknown, pageId: string): PoolPlanStatus {
  const status = text(value);
  if (status === 'toCreate' || status === 'toUpdate' || status === 'toRemove' || status === 'done') return status;
  error(state, 'EFFORT_STATUS_INVALID', 'pool/l2/web/effort.json', `invalid status '${status}'`, pageId);
  return 'done';
}

function hasMenuActions(menu: Record<string, unknown>): boolean {
  const visit = (values: unknown[]): boolean => values.some(value => {
    const node = rec(value);
    return typeof node.action === 'string' || visit(arr(node.children));
  });
  return visit(arr(menu.tree));
}

function error(state: GateState, code: string, file: string, message: string, pageId?: string, route?: string): void {
  state.errors.push({ severity: 'error', code, file, message, ...(pageId ? { pageId } : {}), ...(route ? { route } : {}) });
}

function review(state: GateState, code: string, file: string, message: string, pageId?: string, route?: string): void {
  state.problems.push({ severity: 'review', code, file, message, ...(pageId ? { pageId } : {}), ...(route ? { route } : {}) });
}

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function arr(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function rows(value: unknown): Record<string, unknown>[] { return arr(value).map(rec); }
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }
function strings(value: unknown): string[] { return arr(value).map(text).filter(Boolean); }
function unique(values: string[]): string[] { return [...new Set(values)].sort(); }

function removedPageIds(nodes: readonly MenuStampedNode[] | undefined): string[] {
  const ids: string[] = [];
  const walk = (list: readonly MenuStampedNode[]): void => {
    for (const node of list) {
      if (node.kind === 'page') ids.push(text(node.id));
      else walk(Array.isArray(node.children) ? node.children : []);
    }
  };
  walk(Array.isArray(nodes) ? nodes : []);
  return ids.filter(Boolean);
}
