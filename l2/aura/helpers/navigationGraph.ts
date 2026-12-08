/// <mls fileReference="_102020_/l2/aura/helpers/navigationGraph.ts" enhancement="_blank" />
// How the pages of a project link to each other: where each actor enters, what the menu and the header
// open, and which screen each screen leads to. The serviceNavigationMap draws it, one module at a time.
//
// PURE: no Lit, no stor. It receives the parsed `l5/config.json` and the text of the page and shared
// files already read, and returns nodes, edges and a layered layout. Everything comes from the config
// and from the code — no module, page or actor name is known here.
//
// Where the links come from:
//   - `modules[].landings[]`    actor  -> page   (the first screen each actor sees)
//   - `modules[].navigation[]`  menu   -> page   (with the actors that see the item)
//   - `modules[].headerLinks[]` header -> page
//   - the code: `auraNavigate('/m/p?x=${…}')`, `openProgramUnified({ url })`, `location.href = '…'`,
//     `location.assign('…')` and `href="/…"` in templates. A call inside a shared method becomes an
//     edge from every page that imports that shared; its triggers are the `this.<method>(` lines.

import {
  fileKey,
  pageOf,
  parseImports,
  stripComments,
  type IFileRef,
  type IUsageSource,
} from '/_102020_/l2/aura/helpers/componentUsage.js';

// ─── Types ──────────────────────────────────────────────────────────

export type NavNodeKind = 'actor' | 'menu' | 'header' | 'page' | 'unknown';
export type NavEdgeKind = 'landing' | 'menu' | 'header' | 'action';
export type NavVia = 'auraNavigate' | 'openProgramUnified' | 'location' | 'href' | 'pushState';
export type NavNodeWarning = 'noEntry' | 'noLanding';
export type NavEdgeWarning = 'broken' | 'unresolved' | 'noTrigger' | 'outsidePattern';

/** One file of a page (a variation: `desktop/page11`, `mobile/page11`, `desktop/page21`…). */
export interface INavVariation {
  variation: string;
  ref: IFileRef;
  /** The route the config declares for this file; '' for a file the config does not list (mobile). */
  route: string;
  pageId: string;
}

export interface INavPage {
  pageId: string;
  title: string;
  route: string;
  actors: string[];
  variations: INavVariation[];
  /** The shared files the variations import (`<module>/web/shared/*`). */
  shared: IFileRef[];
}

export interface INavNode {
  id: string;
  kind: NavNodeKind;
  module: string;
  label: string;
  actorId?: string;
  page?: INavPage;
  /** For an `unknown` node: the route the code navigates to. */
  route?: string;
  warnings: NavNodeWarning[];
}

/** Where a navigation is fired from: a line of a page (or of the shared, through another method). */
export interface INavTrigger {
  ref: IFileRef;
  line: number;
  /** `<button> @click`, `in carregar()`… — '' when nothing better is known. */
  hint: string;
}

/** A navigation call found in the code. */
export interface INavCall {
  ref: IFileRef;
  line: number;
  via: NavVia;
  /** The enclosing method ('' at top level). */
  method: string;
  /** The first argument as written, without quotes; '' when it is not a literal. */
  target: string;
  /** The fixed path: query dropped, `${…}` segments as `:param`. '' when unknown. */
  path: string;
  params: string[];
  dynamic: boolean;
}

export interface INavEdge {
  id: string;
  kind: NavEdgeKind;
  from: string;
  to: string;
  /** Actors that see this link (menu, header, landing); [] means everyone. */
  actors: string[];
  label: string;
  /** The navigation call, for an action edge. */
  call?: INavCall;
  triggers: INavTrigger[];
  crossModule: boolean;
  /** The menu item is the module's landing. */
  landing?: boolean;
  warnings: NavEdgeWarning[];
}

export interface INavGraph {
  project: number;
  modules: string[];
  nodes: INavNode[];
  edges: INavEdge[];
}

export interface INavInput {
  project: number;
  config: unknown;
  /** The project's page files and shared files, already read. */
  sources: IUsageSource[];
}

// ─── Config shapes (as written; every field optional) ───────────────

interface IConfigPage { pageId?: string; route?: string; source?: string; title?: string; actors?: string[] }
interface IConfigLink { id?: string; label?: string; href?: string; actors?: string[]; landing?: boolean }
interface IConfigLanding { actorId?: string; pageId?: string; route?: string }
interface IConfigModule {
  moduleId?: string;
  navigation?: IConfigLink[];
  landings?: IConfigLanding[];
  headerLinks?: IConfigLink[];
  frontend?: { pages?: IConfigPage[] };
}

const arr = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const str = (value: unknown): string => (typeof value === 'string' ? value : '');

function configModules(config: unknown, project: number): IConfigModule[] {
  const projects = (config as { projects?: Record<string, { modules?: unknown }> } | undefined)?.projects;
  return arr<IConfigModule>(projects?.[String(project)]?.modules).filter((m) => m && str(m.moduleId));
}

// ─── Routes ─────────────────────────────────────────────────────────

/** `/a/b/` and `a/b?x=1` -> `/a/b`. */
export function normalizePath(path: string): string {
  let p = path.split('#')[0].split('?')[0].trim();
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

/**
 * Does a target path reach a declared route? `:x` segments of the route take any segment, `:x?` may
 * be missing. A `:param` segment of the TARGET (built from `${…}`) only matches a route parameter:
 * matching it against a fixed segment would be a guess.
 */
export function routeMatches(target: string, route: string): boolean {
  const t = normalizePath(target).split('/').filter(Boolean);
  // The route keeps its `?`: in `:id?` it marks an optional parameter, not a query.
  const r = route.split('#')[0].trim().split('/').filter(Boolean);
  let i = 0;
  for (const segment of r) {
    if (segment.startsWith(':')) {
      if (i < t.length) i++;
      else if (!segment.endsWith('?')) return false;
      continue;
    }
    if (i >= t.length || t[i] !== segment) return false;
    i++;
  }
  return i === t.length;
}

// ─── Reading the code ───────────────────────────────────────────────

function lineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function lineAt(starts: number[], offset: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** The string literal starting at `at` (after whitespace), raw, or undefined when it is not one. */
export function readLiteral(text: string, at: number): string | undefined {
  let i = at;
  while (i < text.length && /\s/.test(text[i])) i++;
  const quote = text[i];
  if (quote !== '"' && quote !== "'" && quote !== '`') return undefined;
  let out = '';
  i++;
  while (i < text.length) {
    const c = text[i];
    if (c === '\\') { out += text.slice(i, i + 2); i += 2; continue; }
    if (c === quote) return out;
    if (quote === '`' && c === '$' && text[i + 1] === '{') {
      let depth = 1;
      let j = i + 2;
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      out += text.slice(i, j);
      i = j;
      continue;
    }
    out += c;
    i++;
  }
  return undefined;
}

/** `/m/p/${id}?a=${x}&b=1` -> path `/m/p/:param`, params [a, b], dynamic. */
export function parseTarget(target: string): { path: string; params: string[]; dynamic: boolean } {
  const holes: string[] = [];
  const flat = target.replace(/\$\{[^}]*\}/g, () => { holes.push('x'); return '\u0000'; });
  const [rawPath, query = ''] = flat.split('?');
  const segments = rawPath.split('#')[0].split('/').map((s) => (s.includes('\u0000') ? ':param' : s));
  const path = rawPath ? normalizePath(segments.join('/')) : '';
  const params = query.split('&').map((pair) => pair.split('=')[0].replace(/\u0000/g, '').trim()).filter(Boolean);
  return { path, params, dynamic: segments.some((s) => s === ':param') || (!rawPath && holes.length > 0) };
}

const CONTROL = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'super', 'constructor', 'html', 'css']);

interface IMethodDecl { name: string; start: number }

/** Method declarations of a class body (and `name = (...) =>` fields), in order. */
export function methodDecls(text: string): IMethodDecl[] {
  const found: IMethodDecl[] = [];
  const method = /^[ \t]*(?:(?:public|private|protected|static|async|override)\s+)*(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\((?:[^()]|\([^()]*\))*\)\s*(?::\s*[^{;=]+)?\{/gm;
  const field = /^[ \t]*(?:(?:public|private|protected|static|readonly)\s+)*([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?\((?:[^()]|\([^()]*\))*\)\s*(?::[^=\n]+)?=>/gm;
  for (const m of text.matchAll(method)) if (!CONTROL.has(m[1])) found.push({ name: m[1], start: m.index ?? 0 });
  for (const m of text.matchAll(field)) if (!CONTROL.has(m[1])) found.push({ name: m[1], start: m.index ?? 0 });
  return found.sort((a, b) => a.start - b.start);
}

function enclosing(decls: IMethodDecl[], offset: number): string {
  let name = '';
  for (const d of decls) {
    if (d.start > offset) break;
    name = d.name;
  }
  return name;
}

/** Every navigation call in one file. Expects the text with comments stripped. */
export function findNavigationCalls(ref: IFileRef, text: string): INavCall[] {
  const starts = lineStarts(text);
  const decls = methodDecls(text);
  const calls: INavCall[] = [];
  const push = (via: NavVia, offset: number, target: string | undefined) => {
    const parsed = target === undefined ? { path: '', params: [], dynamic: true } : parseTarget(target);
    calls.push({
      ref,
      line: lineAt(starts, offset),
      via,
      method: enclosing(decls, offset),
      target: target ?? '',
      ...parsed,
    });
  };

  for (const m of text.matchAll(/(?<![\w$.])auraNavigate\s*\(/g)) {
    const at = (m.index ?? 0) + m[0].length;
    push('auraNavigate', m.index ?? 0, readLiteral(text, at));
  }
  for (const m of text.matchAll(/(?<![\w$])openProgramUnified\s*\(/g)) {
    const window = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 400);
    const url = /\burl\s*:/.exec(window);
    push('openProgramUnified', m.index ?? 0, url ? readLiteral(window, url.index + url[0].length) : undefined);
  }
  for (const m of text.matchAll(/\blocation\.href\s*=(?!=)|\blocation\.assign\s*\(/g)) {
    push('location', m.index ?? 0, readLiteral(text, (m.index ?? 0) + m[0].length));
  }
  for (const m of text.matchAll(/\bhistory\.pushState\s*\(/g)) {
    push('pushState', m.index ?? 0, undefined);
  }
  for (const m of text.matchAll(/\shref\s*=\s*(["'])(\/(?!\/)[^"'$\s]*)\1/g)) {
    push('href', m.index ?? 0, m[2]);
  }
  return calls;
}

/** `<button> @click`, from the template text before a call. */
function triggerHint(text: string, offset: number, decls: IMethodDecl[]): string {
  const window = text.slice(Math.max(0, offset - 600), offset);
  let event: RegExpExecArray | undefined;
  for (const m of window.matchAll(/@([\w-]+)\s*=\s*\$\{/g)) event = m as RegExpExecArray;
  if (event) {
    const before = window.slice(0, event.index);
    let tag = '';
    for (const m of before.matchAll(/<([a-zA-Z][\w-]*)[\s>]/g)) tag = m[1];
    // The handler must still be open: no `}` closing the `${` between it and the call.
    const after = window.slice(event.index + event[0].length);
    let depth = 1;
    for (const c of after) { if (c === '{') depth++; else if (c === '}') depth--; }
    if (depth > 0) return `${tag ? `<${tag}> ` : ''}@${event[1]}`;
  }
  const method = enclosing(decls, offset);
  return method ? `${method}()` : '';
}

/** Lines of `this.<method>(` in a file, with a hint each; `skipMethod` leaves its own body out. */
function callersOf(ref: IFileRef, text: string, method: string, skipMethod = ''): INavTrigger[] {
  const starts = lineStarts(text);
  const decls = methodDecls(text);
  const escaped = method.replace(/[$]/g, '\\$');
  const out: INavTrigger[] = [];
  for (const m of text.matchAll(new RegExp(`\\bthis\\.${escaped}\\s*\\(`, 'g'))) {
    const offset = m.index ?? 0;
    if (skipMethod && enclosing(decls, offset) === skipMethod) continue;
    out.push({ ref, line: lineAt(starts, offset), hint: triggerHint(text, offset, decls) });
  }
  return out;
}

// ─── The graph ──────────────────────────────────────────────────────

const SHARED_FOLDER = /^([^/]+)\/web\/shared$/;

export const nodeId = {
  actor: (module: string, actorId: string) => `actor:${module}:${actorId}`,
  menu: (module: string) => `menu:${module}`,
  header: (module: string) => `header:${module}`,
  page: (module: string, key: string) => `page:${module}:${key}`,
  unknown: (module: string, path: string) => `unknown:${module}:${path}`,
};

/** The key that groups variations into one screen: the file name (`inicio`), whatever the device/pageNN. */
function screenKeyOf(source: string): { module: string; key: string } | undefined {
  const m = /^l2\/([^/]+)\/web\/(?:desktop|mobile|android|ios)\/page\d+\/([^/]+)\.ts$/.exec(source);
  return m ? { module: m[1], key: m[2] } : undefined;
}

export function buildNavigationGraph(input: INavInput): INavGraph {
  const { project, config } = input;
  const modules = configModules(config, project);
  const nodes = new Map<string, INavNode>();
  const edges: INavEdge[] = [];
  const sources = new Map<string, { source: IUsageSource; text: string }>();
  for (const source of input.sources) sources.set(fileKey(source), { source, text: stripComments(source.content) });

  // ── Pages: one node per screen, variations inside ──
  const routeIndex: { route: string; node: string }[] = [];
  const pageByFile = new Map<string, string>();
  for (const module of modules) {
    const moduleId = str(module.moduleId);
    for (const page of arr<IConfigPage>(module.frontend?.pages)) {
      const source = str(page.source);
      const screen = screenKeyOf(source);
      const key = screen?.key ?? str(page.pageId);
      if (!key) continue;
      const id = nodeId.page(moduleId, key);
      let node = nodes.get(id);
      if (!node) {
        node = {
          id, kind: 'page', module: moduleId, label: str(page.title) || str(page.pageId) || key, warnings: [],
          page: { pageId: str(page.pageId) || key, title: str(page.title), route: str(page.route), actors: [], variations: [], shared: [] },
        };
        nodes.set(id, node);
      }
      const info = node.page!;
      const variation = /\/web\/([^/]+\/page\d+)\//.exec(source)?.[1] ?? '';
      // The page11 entry (or the first with a title/actors) names the screen.
      if (variation.endsWith('page11') && variation.startsWith('desktop')) {
        info.pageId = str(page.pageId) || info.pageId;
        info.route = str(page.route) || info.route;
        if (str(page.title)) { info.title = str(page.title); node.label = info.title; }
      }
      if (!info.title && str(page.title)) { info.title = str(page.title); node.label = info.title; }
      for (const actor of arr<string>(page.actors)) if (!info.actors.includes(actor)) info.actors.push(actor);
      const sm = /^l2\/(.+)\/([^/]+)\.ts$/.exec(source);
      if (sm) {
        const ref: IFileRef = { project, folder: sm[1], shortName: sm[2] };
        info.variations.push({ variation, ref, route: str(page.route), pageId: str(page.pageId) });
        pageByFile.set(fileKey(ref), id);
      }
      if (str(page.route)) routeIndex.push({ route: str(page.route), node: id });
    }
  }

  // Page files the config does not list (the mobile mirror) join the screen of the same name.
  for (const { source } of sources.values()) {
    const where = pageOf(source);
    if (!where || pageByFile.has(fileKey(source))) continue;
    const id = nodeId.page(where.module, source.shortName);
    const node = nodes.get(id);
    if (!node?.page) continue;
    node.page.variations.push({ variation: where.variation, ref: { project: source.project, folder: source.folder, shortName: source.shortName }, route: '', pageId: '' });
    pageByFile.set(fileKey(source), id);
  }
  for (const node of nodes.values()) {
    node.page?.variations.sort((a, b) => a.variation.localeCompare(b.variation));
  }

  const findPage = (path: string): string | undefined => {
    if (!path) return undefined;
    // Exact first, so `/m/a` never lands on `/m/a/:id?` of another page by accident.
    const exact = routeIndex.find((r) => normalizePath(r.route.replace(/\/:[^/]+\?$/, '')) === normalizePath(path));
    return (exact ?? routeIndex.find((r) => routeMatches(path, r.route)))?.node;
  };

  const ensure = (node: INavNode): INavNode => {
    const existing = nodes.get(node.id);
    if (existing) return existing;
    nodes.set(node.id, node);
    return node;
  };

  let seq = 0;
  const addEdge = (edge: Omit<INavEdge, 'id' | 'crossModule' | 'warnings'> & { warnings?: NavEdgeWarning[] }): INavEdge => {
    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    const full: INavEdge = {
      ...edge,
      id: `e${++seq}`,
      crossModule: Boolean(from && to && to.kind === 'page' && from.module !== to.module),
      warnings: edge.warnings ?? [],
    };
    edges.push(full);
    return full;
  };

  const targetOf = (module: string, path: string, dynamic: boolean): { id: string; warning?: NavEdgeWarning } => {
    const found = findPage(path);
    if (found) return { id: found };
    const shown = path || '?';
    ensure({ id: nodeId.unknown(module, shown), kind: 'unknown', module, label: shown, route: shown, warnings: [] });
    return { id: nodeId.unknown(module, shown), warning: dynamic ? 'unresolved' : 'broken' };
  };

  // ── Config links: landings, menu, header ──
  for (const module of modules) {
    const moduleId = str(module.moduleId);
    const actors = new Set<string>();
    for (const page of arr<IConfigPage>(module.frontend?.pages)) for (const a of arr<string>(page.actors)) actors.add(a);
    for (const link of [...arr<IConfigLink>(module.navigation), ...arr<IConfigLink>(module.headerLinks)]) {
      for (const a of arr<string>(link.actors)) actors.add(a);
    }
    for (const landing of arr<IConfigLanding>(module.landings)) if (str(landing.actorId)) actors.add(str(landing.actorId));

    for (const actorId of [...actors].sort()) {
      ensure({ id: nodeId.actor(moduleId, actorId), kind: 'actor', module: moduleId, label: actorId, actorId, warnings: [] });
    }

    for (const landing of arr<IConfigLanding>(module.landings)) {
      const actorId = str(landing.actorId);
      if (!actorId) continue;
      const byId = str(landing.pageId)
        ? [...nodes.values()].find((n) => n.kind === 'page' && n.module === moduleId && n.page?.variations.some((v) => v.pageId === str(landing.pageId)))?.id
        : undefined;
      const target = byId ? { id: byId } : targetOf(moduleId, normalizePath(str(landing.route)), false);
      addEdge({ kind: 'landing', from: nodeId.actor(moduleId, actorId), to: target.id, actors: [actorId], label: '', triggers: [], warnings: target.warning ? [target.warning] : [] });
    }

    const links: [NavEdgeKind, IConfigLink[], string, string][] = [
      ['menu', arr<IConfigLink>(module.navigation), nodeId.menu(moduleId), 'menu'],
      ['header', arr<IConfigLink>(module.headerLinks), nodeId.header(moduleId), 'header'],
    ];
    for (const [kind, list, sourceId, label] of links) {
      if (!list.length) continue;
      ensure({ id: sourceId, kind: kind === 'menu' ? 'menu' : 'header', module: moduleId, label, warnings: [] });
      for (const link of list) {
        const href = str(link.href);
        if (!href) continue;
        const target = targetOf(moduleId, normalizePath(href), false);
        addEdge({
          kind, from: sourceId, to: target.id, actors: arr<string>(link.actors), label: str(link.label),
          triggers: [], landing: Boolean(link.landing), warnings: target.warning ? [target.warning] : [],
        });
      }
    }
  }

  // ── Which pages import which shared ──
  const importersOf = new Map<string, string[]>(); // shared key -> page file keys
  for (const [key, { source, text }] of sources) {
    const pageNode = pageByFile.get(key);
    if (!pageNode) continue;
    for (const imp of parseImports(text, source)) {
      if (!SHARED_FOLDER.test(imp.ref.folder)) continue;
      const sharedKey = fileKey(imp.ref);
      const list = importersOf.get(sharedKey) ?? [];
      if (!list.includes(key)) list.push(key);
      importersOf.set(sharedKey, list);
      const info = nodes.get(pageNode)?.page;
      if (info && !info.shared.some((s) => fileKey(s) === sharedKey)) info.shared.push(imp.ref);
    }
  }

  // ── Code links ──
  for (const [key, { source, text }] of sources) {
    const sharedMatch = SHARED_FOLDER.exec(source.folder);
    const pageNode = pageByFile.get(key);
    if (!sharedMatch && !pageNode) continue;

    for (const call of findNavigationCalls(source, text)) {
      const fromNodes: string[] = [];
      let triggers: INavTrigger[] = [];
      if (pageNode) {
        fromNodes.push(pageNode);
        triggers = call.via === 'href'
          ? [{ ref: source, line: call.line, hint: 'href' }]
          : call.method ? callersOf(source, text, call.method, call.method) : [];
      } else {
        // A shared method: every screen whose files import this shared fires it.
        const importers = importersOf.get(key) ?? [];
        for (const fileKeyOfPage of importers) {
          const id = pageByFile.get(fileKeyOfPage)!;
          if (!fromNodes.includes(id)) fromNodes.push(id);
          const page = sources.get(fileKeyOfPage);
          if (page && call.method) triggers.push(...callersOf(page.source, page.text, call.method));
        }
        if (!importers.length) {
          const id = nodeId.page(sharedMatch![1], source.shortName);
          if (nodes.has(id)) fromNodes.push(id);
        }
        if (call.method) triggers.push(...callersOf(source, text, call.method, call.method).map((t) => ({ ...t, hint: t.hint ? `shared · ${t.hint}` : 'shared' })));
      }
      if (!fromNodes.length) continue;

      for (const from of fromNodes) {
        const module = nodes.get(from)!.module;
        const target = call.via === 'pushState' ? targetOf(module, '', true) : targetOf(module, call.path, call.dynamic);
        const fromVariations = new Set(nodes.get(from)!.page?.variations.map((v) => fileKey(v.ref)));
        const ownTriggers = pageNode ? triggers : triggers.filter((t) => fromVariations.has(fileKey(t.ref)) || SHARED_FOLDER.test(t.ref.folder));
        const warnings: NavEdgeWarning[] = [];
        if (target.warning) warnings.push(target.warning);
        if (call.via === 'location' || call.via === 'pushState') warnings.push('outsidePattern');
        if (!ownTriggers.length && call.via !== 'href') warnings.push('noTrigger');
        addEdge({
          kind: 'action', from, to: target.id, actors: [], label: call.method || call.via,
          call, triggers: ownTriggers, warnings,
        });
      }
    }
  }

  // ── Node warnings ──
  const incoming = new Set(edges.filter((e) => e.from !== e.to).map((e) => e.to));
  const landed = new Set(edges.filter((e) => e.kind === 'landing').map((e) => e.from));
  for (const node of nodes.values()) {
    if (node.kind === 'page' && !incoming.has(node.id)) node.warnings.push('noEntry');
    if (node.kind === 'actor' && !landed.has(node.id)) node.warnings.push('noLanding');
  }

  return { project, modules: modules.map((m) => str(m.moduleId)), nodes: [...nodes.values()], edges };
}

// ─── One module at a time ───────────────────────────────────────────

export interface INavView {
  module: string;
  actor: string;
  nodes: INavNode[];
  edges: INavEdge[];
  /** Nodes of other modules (or unknown routes) shown at the edge of the drawing. */
  external: Set<string>;
}

/** Actors declared in a module (actor nodes), sorted. */
export function actorsOf(graph: INavGraph, module: string): string[] {
  return graph.nodes.filter((n) => n.kind === 'actor' && n.module === module).map((n) => n.actorId!).sort();
}

/**
 * The module's nodes plus whatever its pages link to or are linked from in other modules. With an
 * actor: only that actor's entry, the menu items and pages they can see, and what those lead to.
 */
export function moduleView(graph: INavGraph, module: string, actor = ''): INavView {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const sees = (actors: string[]) => !actor || !actors.length || actors.includes(actor);
  const visibleNode = (node: INavNode): boolean => {
    if (node.kind === 'actor') return !actor || node.actorId === actor;
    if (node.kind === 'page') return sees(node.page?.actors ?? []);
    return true;
  };

  // Unknown routes are drawn with the screens of other modules, at the edge of the drawing.
  const own = graph.nodes.filter((n) => n.module === module && n.kind !== 'unknown' && visibleNode(n));
  const ids = new Set(own.map((n) => n.id));
  const external = new Set<string>();
  const edges: INavEdge[] = [];
  for (const edge of graph.edges) {
    const fromIn = ids.has(edge.from);
    const toIn = ids.has(edge.to);
    if (!fromIn && !toIn) continue;
    if (edge.kind !== 'action' && !sees(edge.actors)) continue;
    const otherId = fromIn ? edge.to : edge.from;
    const other = byId.get(otherId);
    if (!other) continue;
    if (!(fromIn && toIn)) {
      // Only screens of other modules come along; their actors and menus stay in their own view.
      if (other.kind !== 'page' && other.kind !== 'unknown') continue;
      if (other.kind === 'page' && !visibleNode(other)) continue;
      external.add(otherId);
    }
    edges.push(edge);
  }
  // A menu/header with no visible item, for this actor, is noise.
  const used = new Set(edges.flatMap((e) => [e.from, e.to]));
  const nodes = [...own.filter((n) => (n.kind !== 'menu' && n.kind !== 'header') || used.has(n.id)), ...[...external].map((id) => byId.get(id)!)];
  return { module, actor, nodes, edges, external };
}

// ─── Layered layout, left to right ──────────────────────────────────

export interface INavBox { id: string; x: number; y: number; w: number; h: number; column: number }
export interface INavLayout { boxes: Map<string, INavBox>; width: number; height: number }

export const LAYOUT = { nodeW: 190, nodeH: 46, actorW: 130, gapX: 90, gapY: 26, pad: 24 };

/**
 * Column 0: actors. Column 1: menu and header. Then the pages by distance (in action edges) from the
 * pages reached by an entry; a page nobody reaches starts its own chain at the first page column.
 * Other modules and unknown routes go to the last column. Rows follow one barycenter pass, so a page
 * sits near the pages that lead to it.
 */
export function layoutView(view: INavView): INavLayout {
  const column = new Map<string, number>();
  const pages = view.nodes.filter((n) => n.kind === 'page' && !view.external.has(n.id));
  const pageIds = new Set(pages.map((p) => p.id));
  for (const n of view.nodes) {
    if (n.kind === 'actor') column.set(n.id, 0);
    if (n.kind === 'menu' || n.kind === 'header') column.set(n.id, 1);
  }

  const next = new Map<string, string[]>();
  for (const e of view.edges) {
    if (e.kind !== 'action' || !pageIds.has(e.from) || !pageIds.has(e.to) || e.from === e.to) continue;
    next.set(e.from, [...(next.get(e.from) ?? []), e.to]);
  }
  const order: string[] = [];
  const bfs = (starts: string[]) => {
    const queue = [...starts];
    for (const s of starts) { column.set(s, 2); order.push(s); }
    while (queue.length) {
      const id = queue.shift()!;
      for (const to of next.get(id) ?? []) {
        if (column.has(to)) continue;
        column.set(to, column.get(id)! + 1);
        order.push(to);
        queue.push(to);
      }
    }
  };
  // Depth counts from where the actors LAND: the menu reaches almost every page, so starting from it
  // would put every screen in one column and hide the flow between them.
  const landings = view.edges.filter((e) => e.kind === 'landing' && pageIds.has(e.to)).map((e) => e.to);
  bfs([...new Set(landings)]);
  // Then the pages no remaining page leads to (menu-only screens), then whatever is left (cycles).
  const remaining = () => pages.filter((p) => !column.has(p.id));
  const heads = remaining().filter((p) => !remaining().some((q) => q.id !== p.id && (next.get(q.id) ?? []).includes(p.id)));
  if (heads.length) bfs(heads.map((p) => p.id));
  for (const page of pages) if (!column.has(page.id)) bfs([page.id]);

  const lastPage = Math.max(1, ...pages.map((p) => column.get(p.id) ?? 2));
  for (const id of view.external) column.set(id, lastPage + 1);

  // Rows: actors/menus in node order, pages in discovery order, then one barycenter pass.
  const columns = new Map<number, string[]>();
  const place = (id: string) => {
    const c = column.get(id);
    if (c === undefined) return;
    const list = columns.get(c) ?? [];
    if (!list.includes(id)) list.push(id);
    columns.set(c, list);
  };
  for (const n of view.nodes) if (n.kind !== 'page' || view.external.has(n.id)) place(n.id);
  for (const id of order) place(id);

  const rowOf = new Map<string, number>();
  const sortedCols = [...columns.keys()].sort((a, b) => a - b);
  for (const c of sortedCols) {
    const list = columns.get(c)!;
    if (c >= 2) {
      const bary = new Map<string, number>();
      list.forEach((id, i) => {
        const preds = view.edges.filter((e) => e.to === id && rowOf.has(e.from) && (column.get(e.from) ?? 0) < c).map((e) => rowOf.get(e.from)!);
        bary.set(id, preds.length ? preds.reduce((a, b) => a + b, 0) / preds.length : 1e6 + i);
      });
      list.sort((a, b) => bary.get(a)! - bary.get(b)!);
    }
    list.forEach((id, i) => rowOf.set(id, i));
  }

  const boxes = new Map<string, INavBox>();
  let width = 0;
  let height = 0;
  // Columns 0 and 1 (actors, menu/header) are narrow; the page columns start after both.
  const narrow = LAYOUT.actorW + LAYOUT.gapX;
  const colX = (c: number) => LAYOUT.pad + Math.min(c, 2) * narrow + Math.max(0, c - 2) * (LAYOUT.nodeW + LAYOUT.gapX);
  for (const c of sortedCols) {
    columns.get(c)!.forEach((id, row) => {
      const w = c === 0 || c === 1 ? LAYOUT.actorW : LAYOUT.nodeW;
      const box: INavBox = { id, column: c, x: colX(c), y: LAYOUT.pad + row * (LAYOUT.nodeH + LAYOUT.gapY), w, h: LAYOUT.nodeH };
      boxes.set(id, box);
      width = Math.max(width, box.x + box.w + LAYOUT.pad);
      height = Math.max(height, box.y + box.h + LAYOUT.pad);
    });
  }
  return { boxes, width, height };
}

