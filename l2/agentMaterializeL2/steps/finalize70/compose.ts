/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/compose.ts" enhancement="_blank"/>

import { entryParamNeedsValueToEnter } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';

// finalize70, pure: the frontend part of one module entry of l5/config.json, from what the run approved and the planning.
// Deterministic, no IO. Only the fields the frontend owns are written; every other field of the entry (backendControllers,
// persistence, headerLinks, unknown keys) is kept as it is, in its place (TASK-102020-materialize-l2-finalize70).
//
// Sources and rules:
// - with `l4/<module>/frontend_web.json`, the "menu.json" below is built from it (helpers/planMenu.ts) and the description
//   is the page's `explain.short`;
// - pages: the pages approved by pages50 (page11 desktop), in the input20 order;
// - first generation (no current module entry): order and label come from menu.json `tree`, depth first. A hub is not a
//   menu entry. A page that requires an entry param whose sources include the url is not a menu item;
//   a page that needs no record is an item as it is, including a hub child. A page the menu does not list goes after the
//   others, labelled from its id. Actors come from menu.json `authorities` (`actor:<id>` → page or hub ids; a hub gives
//   its children, record pages included), fallback shared.access.actors. Description is the first sentence of the page11
//   desktop intent. The landing of each actor is the first page of its own authorities list (fallback: its first page in
//   menu order). A record page gets its actors, its route and that landing, and no menu item.
// - module already generated: current navigation items stay (order, label, description, actors, landing), except a page
//   that needs a record (it leaves the menu and its route stays) and an approved page that is no longer on the menu
//   (its item, its route and its landing leave), and so does a page of the module whose `.ts` is gone at the end of a
//   run (`dropPageIds`, d2_405). A page that exists only in the config stays. An actor whose landing
//   left receives one the way a new actor does: the first page of its own authorities list. Approved pages the
//   navigation does not have are appended, in plan order, built as on the first generation; one that is not on the
//   menu is then removed the same way. The
//   external-systems item (`external_systems`) is appended when the module declares a system and dropped when it no
//   longer does. The one label an existing item can lose is a repeated one: see actor titles below.
// - actor titles (l4 access.defs.ts `actors[].title`, or the actorId when the title is missing): after the navigation
//   is built, on the first generation and on `current`, items that share a label are renamed only when every item in
//   the group has exactly one actor and those actors differ. Each label becomes `<label> · <title>`. An item with two
//   or more actors stays, a label that is not repeated stays, and a label that already ends with that suffix is not
//   extended again. `frontend.pages[].title` follows the item; `description` does not change.
// - languages: l4 module.defs.ts productLanguages (what Ctrl+Alt+L cycles); userLanguage from the same file;
// - designSystems: the names of the project's DS, in designSystem.ts order (what the boot picks by name, the header's
//   DS select and Ctrl+Alt+D cycle) — the L5 → UI save keeps it in step afterwards;
// - variants (page21…) are not pages: the shell swaps them on the same route.
// - help: l2/<module>/web/help.json, when the run read one. Each page gets that page's list, unchanged.
//   A page with no list has no `help` key. No file: the key is left as it is.
// - navigation text: l2/<module>/web/navigation.json, when the run read one (l2_d2_297). An item gets `labels`
//   when items[id].label[userLanguage] is still the item's label; the same check copies `descriptions` and
//   frontend.pages[].titles. A source text that moved drops that key. No file: the keys stay as they are.
//   An id in the file that is not in the module is ignored. label and description of an existing item stay.
// - About: with `aboutModule` in the L4, the `about` item is the first of the menu and its page the last of
//   frontend.pages (`/<module>` opens the first page, so it does not open About): `actors: []`, no landing, no help,
//   no defs, marked `onboarding`. Label and title are the L4 title. Without it, a marked item and page leave.

import { m4PageTag } from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { isOnboardingAboutEntry, ONBOARDING_ABOUT_MARK } from '/_102020_/l2/helpers/onboardingJourneys.js';

export interface M4FinalizePage {
  pageId: string;
  /** The page11 desktop intent: its first sentence is the menu description. */
  intent: string;
  /** `explain.short` of the page in `frontend_web.json`: replaces the sentence of the intent. */
  description?: string;
  /** shared.access.actors: used when the menu gives the page no actor. */
  sharedActors: string[];
  /** An id param of the shared is `required: true`: the page needs a chosen record and is not a menu item. */
  needsRecord?: boolean;
}

export interface M4FinalizeSources {
  project: number;
  module: string;
  /** Approved pages only, in the input20 order. */
  pages: M4FinalizePage[];
  /** Pages of the current module entry with no desktop `.ts`: their item, route and landing leave. */
  dropPageIds?: string[];
  /** l4/<module>/pool/l2/web/menu.json, or null when the planning has none. */
  menu: unknown;
  productLanguages: string[];
  userLanguage: string;
  /** The project's DS names, in designSystem.ts order; absent/empty = the field is left as it is. */
  designSystems?: string[];
  /** Ids from l4 integration `externalSystems`. Absent or empty: no external-systems menu item. */
  externalSystemIds?: string[];
  /** actorId → title from l4 access.defs.ts. Missing title: the actorId is used. Absent: every suffix is the actorId. */
  actorTitles?: Readonly<Record<string, string>>;
  /**
   * Parsed l2/<module>/web/help.json. Absent: `help` on each page stays as it is.
   * Present: `pages[pageId]` is copied onto that frontend page; any other page loses the key.
   * A page id that is not in the module entry is ignored.
   */
  help?: unknown;
  /**
   * Parsed l2/<module>/web/navigation.json. Absent: `labels`, `descriptions` and `titles` stay as they are.
   * Present: a map is copied only when its userLanguage text is still the source string on the item or page.
   * A different source drops that key. An id that is not in the module is ignored.
   */
  navigationText?: unknown;
  /**
   * Set when the L4 has `aboutModule`. With `label`, its text is in help.json: the item and the page are written.
   * Without it, the ones already written stay as they are.
   */
  about?: { label?: string };
}

/** Stable id of the admin link to the platform screen. Not a page of the module. */
export const M4_EXTERNAL_SYSTEMS_NAV_ID = 'external_systems';

export interface M4NavigationItem {
  id: string;
  label: string;
  href: string;
  description: string;
  actors: string[];
  icon?: string;
  landing?: true;
  labels?: Record<string, string>;
  descriptions?: Record<string, string>;
  onboarding?: typeof ONBOARDING_ABOUT_MARK;
}
export interface M4FinalizeResult {
  entry: Record<string, unknown>;
  /** The top-level keys whose value changed (empty: nothing to write). */
  changes: string[];
  navigation: M4NavigationItem[];
  /** Page ids appended to an existing navigation. On the first generation, every page. */
  navigationAdded: string[];
  /** Navigation items left as they were. Zero on the first generation. */
  navigationKept: number;
  /** Distinct problems. The external-systems link is not written when its menu node is missing. */
  problems: string[];
}

/** The module declares an outside system and the menu plan has no usable `external_systems` group. */
export const EXTERNAL_SYSTEM_MENU_NODE_MISSING = 'EXTERNAL_SYSTEM_MENU_NODE_MISSING';

/** Lists from help.json, or undefined when the file was not read. A page missing from the map has no text. */
function m4HelpLists(help: unknown): Map<string, unknown[]> | undefined {
  if (help == null) return undefined;
  const pages = (help as { pages?: unknown }).pages;
  const lists = new Map<string, unknown[]>();
  if (!pages || typeof pages !== 'object' || Array.isArray(pages)) return lists;
  for (const [pageId, list] of Object.entries(pages as Record<string, unknown>)) {
    if (Array.isArray(list) && list.length > 0) lists.set(pageId, list);
  }
  return lists;
}

/** Copy each page's help list as it is. No file: leave every page alone. */
function applyPageHelp(pages: Array<Record<string, unknown>>, help: unknown): void {
  const lists = m4HelpLists(help);
  if (!lists) return;
  for (const page of pages) {
    const list = lists.get(String(page.pageId));
    if (list) page.help = structuredClone(list);
    else delete page.help;
  }
}

/** A language map of strings, or undefined when the value is not one. */
function m4LangMap(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [language, text] of Object.entries(value as Record<string, unknown>)) {
    if (typeof text !== 'string') return undefined;
    out[language] = text;
  }
  return out;
}

/**
 * Copy navigation.json onto the items and pages whose source text is still the userLanguage value.
 * No file: leave every key. An id the module does not have is never read back.
 */
function applyNavText(navigation: M4NavigationItem[], pages: Array<Record<string, unknown>>, file: unknown, userLanguage: string): void {
  if (file == null) return;
  const row = file as { items?: unknown; pages?: unknown };
  const items = row.items && typeof row.items === 'object' && !Array.isArray(row.items)
    ? row.items as Record<string, { label?: unknown; description?: unknown }>
    : {};
  const pageMaps = row.pages && typeof row.pages === 'object' && !Array.isArray(row.pages)
    ? row.pages as Record<string, { title?: unknown }>
    : {};
  for (const item of navigation) {
    const stored = items[item.id];
    if (!stored) continue;
    const labels = m4LangMap(stored.label);
    if (labels && labels[userLanguage] === item.label) item.labels = labels;
    else delete item.labels;
    const descriptions = m4LangMap(stored.description);
    if (descriptions && descriptions[userLanguage] === item.description) item.descriptions = descriptions;
    else delete item.descriptions;
  }
  for (const page of pages) {
    const stored = pageMaps[String(page.pageId)];
    if (!stored) continue;
    const titles = m4LangMap(stored.title);
    if (titles && titles[userLanguage] === page.title) page.titles = titles;
    else delete page.titles;
  }
}

interface MenuNode { id?: unknown; kind?: unknown; label?: unknown; text?: unknown; icon?: unknown; children?: unknown }

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const nodes = (value: unknown): MenuNode[] => (Array.isArray(value) ? value.filter((item): item is MenuNode => Boolean(item) && typeof item === 'object') : []);

/** `minhas_despesas` → `Minhas despesas`. */
export function m4HumanizeId(id: string): string {
  const spaced = id.replace(/([a-z0-9])([A-Z])/gu, '$1 $2').replace(/[_-]+/gu, ' ').trim().toLowerCase();
  return spaced ? `${spaced[0].toUpperCase()}${spaced.slice(1)}` : id;
}

/** The first sentence of a text (up to the first `.`, `!` or `?` followed by a space or the end). */
export function m4FirstSentence(text: string): string {
  const trimmed = text.replace(/\s+/gu, ' ').trim();
  const match = /^.*?[.!?](?=\s|$)/u.exec(trimmed);
  return match ? match[0] : trimmed;
}

/** A required url entry param the page cannot fill itself. A param with `choice` is a choice the page shows, so the page stays on the menu. */
export function m4PageNeedsRecord(params: Record<string, { required?: boolean; sources?: readonly string[]; choice?: string }>): boolean {
  return Object.values(params).some(row => entryParamNeedsValueToEnter(row, Boolean(row.choice)));
}

type M4MenuPage = { pageId: string; label: string; icon?: string };

/** Menu pages in reading order. A page in `recordPageIds` is not an item; it still sits under its hub, so actors and landings reach it. */
export function m4MenuPages(menu: unknown, recordPageIds: ReadonlySet<string> = new Set()): { order: M4MenuPage[]; pages: Map<string, M4MenuPage>; hubs: Map<string, string[]> } {
  const order: M4MenuPage[] = [];
  const pages = new Map<string, M4MenuPage>();
  const hubs = new Map<string, string[]>();
  const walk = (list: MenuNode[], ancestors: string[]) => {
    for (const node of list) {
      const id = str(node.id);
      if (!id) continue;
      const children = nodes(node.children);
      if (str(node.kind) === 'page') {
        const icon = str(node.icon);
        const entry: M4MenuPage = { pageId: id, label: str(node.label) || m4HumanizeId(id), ...(icon ? { icon } : {}) };
        pages.set(id, entry);
        if (!recordPageIds.has(id)) order.push(entry);
        for (const hub of ancestors) hubs.set(hub, [...(hubs.get(hub) ?? []), id]);
      }
      if (children.length) walk(children, str(node.kind) === 'page' ? ancestors : [...ancestors, id]);
    }
  };
  walk(nodes((menu as { tree?: unknown } | null)?.tree), []);
  return { order, pages, hubs };
}

/** pageId → actors, from menu.json `authorities` (`actor:<id>` → page or hub ids). */
export function m4MenuActors(menu: unknown, hubs: Map<string, string[]>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const authorities = (menu as { authorities?: unknown } | null)?.authorities;
  if (!authorities || typeof authorities !== 'object') return out;
  for (const [key, ids] of Object.entries(authorities as Record<string, unknown>)) {
    const actor = key.startsWith('actor:') ? key.slice('actor:'.length) : key;
    if (!actor || !Array.isArray(ids)) continue;
    for (const id of ids.map(str).filter(Boolean)) {
      for (const pageId of hubs.get(id) ?? [id]) {
        const list = out.get(pageId) ?? [];
        if (!list.includes(actor)) out.set(pageId, [...list, actor]);
      }
    }
  }
  return out;
}

/** The `group` of id `external_systems`, anywhere in the menu tree. Its label and text are the plan's words. */
function externalSystemsNode(menu: unknown): MenuNode | undefined {
  const walk = (list: MenuNode[]): MenuNode | undefined => {
    for (const node of list) {
      if (str(node.id) === M4_EXTERNAL_SYSTEMS_NAV_ID && str(node.kind) === 'group') return node;
      const found = walk(nodes(node.children));
      if (found) return found;
    }
    return undefined;
  };
  return walk(nodes((menu as { tree?: unknown } | null)?.tree));
}

/** Append the admin link when a system is declared and the plan names it; drop it when none remains. An existing link stays as it is. */
function applyExternalSystemsItem(navigation: M4NavigationItem[], module: string, menu: unknown, externalSystemIds: string[]): { navigation: M4NavigationItem[]; problems: string[] } {
  const index = navigation.findIndex(item => item.id === M4_EXTERNAL_SYSTEMS_NAV_ID);
  if (externalSystemIds.length === 0) {
    return { navigation: index < 0 ? navigation : navigation.filter(item => item.id !== M4_EXTERNAL_SYSTEMS_NAV_ID), problems: [] };
  }
  if (index >= 0) return { navigation, problems: [] };
  const node = externalSystemsNode(menu);
  const label = str(node?.label);
  if (!label) return { navigation, problems: [EXTERNAL_SYSTEM_MENU_NODE_MISSING] };
  return {
    navigation: [...navigation, {
      id: M4_EXTERNAL_SYSTEMS_NAV_ID,
      label,
      href: `/monitor/external-systems?module=${module}`,
      description: m4FirstSentence(str(node?.text)),
      actors: ['admin'],
    }],
    problems: [],
  };
}

/** Suffix for a nav item that has exactly one actor. Empty when the item has any other count. */
function m4ActorLabelSuffix(actors: string[], titles: Readonly<Record<string, string>> | undefined): string {
  if (actors.length !== 1) return '';
  const title = titles?.[actors[0]]?.trim();
  return title || actors[0];
}

/**
 * Rename items that share a label when each has one actor and the actors differ.
 * Mutates `navigation` and the matching `frontend.pages[].title`. Idempotent.
 */
function disambiguateRepeatedLabels(navigation: M4NavigationItem[], pages: Array<Record<string, unknown>>, titles: Readonly<Record<string, string>> | undefined): void {
  const groups = new Map<string, M4NavigationItem[]>();
  for (const item of navigation) {
    const list = groups.get(item.label) ?? [];
    list.push(item);
    groups.set(item.label, list);
  }
  const renamed = new Map<string, string>();
  for (const [label, items] of groups) {
    if (items.length < 2) continue;
    const suffixes = items.map(item => m4ActorLabelSuffix(item.actors ?? [], titles));
    if (suffixes.some(suffix => !suffix)) continue;
    if (new Set(suffixes).size !== items.length) continue;
    for (let i = 0; i < items.length; i += 1) {
      const mark = ` · ${suffixes[i]}`;
      if (items[i].label.endsWith(mark)) continue;
      items[i].label = `${label}${mark}`;
      renamed.set(items[i].id, items[i].label);
    }
  }
  if (!renamed.size) return;
  for (const page of pages) {
    const title = renamed.get(String(page.pageId));
    if (title) page.title = title;
  }
}

/** actor → its pages in the order of its authorities list (a hub gives its children in menu order). */
export function m4MenuFirstPages(menu: unknown, hubs: Map<string, string[]>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const authorities = (menu as { authorities?: unknown } | null)?.authorities;
  if (!authorities || typeof authorities !== 'object') return out;
  for (const [key, ids] of Object.entries(authorities as Record<string, unknown>)) {
    const actor = key.startsWith('actor:') ? key.slice('actor:'.length) : key;
    if (actor && Array.isArray(ids)) out.set(actor, ids.map(str).filter(Boolean).flatMap(id => hubs.get(id) ?? [id]));
  }
  return out;
}

/** The new module entry and the keys that changed. `current` is never mutated. */
export function composeM4ModuleEntry(sources: M4FinalizeSources, current?: Record<string, unknown>): M4FinalizeResult {
  const { module, project } = sources;
  const basePath = `/${module}`;
  const recordPageIds = new Set(sources.pages.filter(page => page.needsRecord).map(page => page.pageId));
  const { order, pages: menuPages, hubs } = m4MenuPages(sources.menu, recordPageIds);
  const menuActors = m4MenuActors(sources.menu, hubs);
  const approved = new Map(sources.pages.map(page => [page.pageId, page]));
  const currentNav = Array.isArray(current?.navigation) ? current.navigation as M4NavigationItem[] : [];
  const currentFrontendPages = (() => {
    const frontend = current?.frontend && typeof current.frontend === 'object' ? current.frontend as Record<string, unknown> : {};
    return Array.isArray(frontend.pages) ? frontend.pages as Array<Record<string, unknown>> : [];
  })();
  const wroteAbout = [...currentNav, ...currentFrontendPages].some(isOnboardingAboutEntry);
  const planned: M4MenuPage[] = [
    ...order.filter(item => approved.has(item.pageId)),
    ...sources.pages.filter(page => !page.needsRecord && !order.some(item => item.pageId === page.pageId)).map(page => ({ pageId: page.pageId, label: m4HumanizeId(page.pageId) })),
  ];
  const composeApproved = (pageId: string, label: string, icon?: string): M4NavigationItem => {
    const page = approved.get(pageId)!;
    const actors = menuActors.get(pageId) ?? [...page.sharedActors];
    return { id: pageId, label, href: `${basePath}/${pageId}`, description: page.description ?? m4FirstSentence(page.intent), actors, ...(icon ? { icon } : {}) };
  };
  const recordItems = sources.pages.filter(page => page.needsRecord).map(page => {
    const fromMenu = menuPages.get(page.pageId);
    return composeApproved(page.pageId, fromMenu?.label ?? m4HumanizeId(page.pageId), fromMenu?.icon);
  });
  const frontendPage = (item: M4NavigationItem) => ({
    pageId: item.id,
    route: item.href,
    source: `l2/${module}/web/desktop/page11/${item.id}.ts`,
    definition: `l2/${module}/web/desktop/page11/${item.id}.defs.ts`,
    componentTag: m4PageTag(project, module, 'desktop', item.id),
    title: item.label,
    actors: item.actors,
  });

  let navigation: M4NavigationItem[];
  let landings: Array<{ actorId: string; pageId: string; route: string }>;
  let pages: Array<Record<string, unknown>>;
  let navigationAdded: string[];
  let navigationKept: number;

  if (current) {
    const keptNav = currentNav.filter(item => !(item && recordPageIds.has(item.id))).map(item => structuredClone(item));
    const keptIds = new Set(keptNav.flatMap(item => (item && typeof item.id === 'string' ? [item.id] : [])));
    const addedNav = planned.filter(item => !keptIds.has(item.pageId)).map(item => composeApproved(item.pageId, item.label, item.icon));
    navigation = [...keptNav, ...addedNav];
    navigationAdded = addedNav.map(item => item.id);
    navigationKept = 0;
    const currentLandings = Array.isArray(current.landings) ? current.landings as Array<{ actorId: string; pageId: string; route: string }> : [];
    landings = currentLandings.map(landing => structuredClone(landing));
    // A new actor lands the way the first generation would. An actor that already has a landing keeps it,
    // and the landing flag of an existing navigation item is not touched.
    const firstByActor = m4MenuFirstPages(sources.menu, hubs);
    const landed = new Set(landings.map(landing => landing.actorId));
    const addedIds = new Set(navigationAdded);
    const routed = [...navigation, ...recordItems];
    for (const item of [...addedNav, ...recordItems]) {
      for (const actor of item.actors) {
        if (landed.has(actor)) continue;
        const preferred = firstByActor.get(actor)?.find(pageId => routed.some(other => other.id === pageId && other.actors.includes(actor)));
        const target = routed.find(other => other.id === (preferred ?? item.id))!;
        landings.push({ actorId: actor, pageId: target.id, route: target.href });
        if (addedIds.has(target.id)) target.landing = true;
        landed.add(actor);
      }
    }
    const keptPages = currentFrontendPages.map(item => structuredClone(item));
    const have = new Set(keptPages.map(item => String(item.pageId)));
    pages = [...keptPages];
    for (const item of [...addedNav, ...recordItems]) {
      if (have.has(item.id)) continue;
      pages.push(frontendPage(item));
      have.add(item.id);
    }
    // A page that left the menu leaves the block. A record page stays (it still has a route). A page that exists
    // only in the config is not an approved page, so it stays. An actor whose landing left lands as a new actor.
    const onMenu = new Set<string>([...menuPages.keys(), ...recordPageIds]);
    // The About item and page leave here and come back below: the item first, the page last.
    const dropped = new Set<string>([...(wroteAbout ? [HELP_ABOUT_PAGE_ID] : []), ...(sources.dropPageIds ?? [])]);
    const note = (id: unknown) => {
      if (typeof id !== 'string' || !id || id === M4_EXTERNAL_SYSTEMS_NAV_ID || onMenu.has(id) || !approved.has(id)) return;
      dropped.add(id);
    };
    for (const item of navigation) note(item.id);
    for (const page of pages) note(page.pageId);
    for (const landing of landings) note(landing.pageId);
    if (dropped.size) {
      const lostActors = [...new Set(landings.filter(landing => dropped.has(landing.pageId)).map(landing => landing.actorId))];
      navigation = navigation.filter(item => !dropped.has(item.id));
      pages = pages.filter(page => !dropped.has(String(page.pageId)));
      landings = landings.filter(landing => !dropped.has(landing.pageId));
      navigationAdded = navigationAdded.filter(id => !dropped.has(id));
      const routed = [...navigation, ...recordItems];
      for (const actor of lostActors) {
        if (landings.some(landing => landing.actorId === actor)) continue;
        const preferred = firstByActor.get(actor)?.find(pageId => routed.some(other => other.id === pageId && other.actors.includes(actor)));
        const target = routed.find(other => other.id === preferred) ?? routed.find(other => other.actors.includes(actor));
        if (!target) continue;
        landings.push({ actorId: actor, pageId: target.id, route: target.href });
        const navItem = navigation.find(other => other.id === target.id);
        if (navItem) navItem.landing = true;
      }
    }
  } else {
    navigation = planned.map(({ pageId, label, icon }) => composeApproved(pageId, label, icon));
    // The landing of an actor is the first page of ITS authorities list in menu.json (the planner's order for that actor),
    // including a record page that is not a menu item. An actor the menu does not list lands on its first page in menu
    // order. tarefas (16/10/2026): by menu order alone the gestor would land on meus_avisos, which sits in the membro hub
    // before "Painel da equipe".
    const firstByActor = m4MenuFirstPages(sources.menu, hubs);
    const routed = [...navigation, ...recordItems];
    landings = [];
    for (const item of routed) {
      if (!approved.has(item.id)) continue;
      for (const actor of item.actors) {
        if (landings.some(landing => landing.actorId === actor)) continue;
        const preferred = firstByActor.get(actor)?.find(pageId => routed.some(other => other.id === pageId && other.actors.includes(actor)));
        const target = routed.find(other => other.id === (preferred ?? item.id))!;
        landings.push({ actorId: actor, pageId: target.id, route: target.href });
        if (navigation.some(other => other.id === target.id)) target.landing = true;
      }
    }
    pages = routed.map(item => frontendPage(item));
    navigationAdded = navigation.map(item => item.id);
    navigationKept = 0;
  }

  // The external-systems link is not a page: it never lands, and it is not counted in navigationAdded/navigationKept.
  navigationKept = navigation.filter(item => item.id !== M4_EXTERNAL_SYSTEMS_NAV_ID && !navigationAdded.includes(item.id)).length;
  const applied = applyExternalSystemsItem(navigation, module, sources.menu, sources.externalSystemIds ?? []);
  navigation = applied.navigation;
  const problems = applied.problems;
  disambiguateRepeatedLabels(navigation, pages, sources.actorTitles);
  applyPageHelp(pages, sources.help);
  if (sources.about) {
    const previousItem = wroteAbout ? currentNav.find(item => item?.id === HELP_ABOUT_PAGE_ID) : undefined;
    const previousPage = wroteAbout ? currentFrontendPages.find(page => page.pageId === HELP_ABOUT_PAGE_ID) : undefined;
    let item = previousItem ? structuredClone(previousItem) : undefined;
    let page = previousPage ? structuredClone(previousPage) : undefined;
    const label = sources.about.label;
    if (label !== undefined) {
      item = { ...item, id: HELP_ABOUT_PAGE_ID, label, href: `${basePath}/${HELP_ABOUT_PAGE_ID}`, description: '', actors: [], onboarding: ONBOARDING_ABOUT_MARK };
      delete item.landing;
      const { definition: _noDefs, ...written } = frontendPage(item);
      page = { ...page, ...written, onboarding: ONBOARDING_ABOUT_MARK };
    }
    if (item) {
      navigation = [item, ...navigation];
      if (!previousItem) navigationAdded = [...navigationAdded, item.id];
    }
    if (page) pages = [...pages, page];
  }
  applyNavText(navigation, pages, sources.navigationText, sources.userLanguage);

  const before = current ?? {};
  const entry: Record<string, unknown> = current ? structuredClone(current) : { moduleId: module };
  const currentFrontend = before.frontend && typeof before.frontend === 'object' ? before.frontend as Record<string, unknown> : {};
  const frontend: Record<string, unknown> = { ...currentFrontend, layer: 'l2', pages };
  const writes: Record<string, unknown> = {
    moduleId: module,
    shellMode: before.shellMode === 'pwa' ? 'pwa' : 'spa',
    basePath,
    ...(sources.userLanguage ? { userLanguage: sources.userLanguage } : {}),
    ...(sources.productLanguages.length ? { languages: [...sources.productLanguages] } : {}),
    ...(sources.designSystems?.length ? { designSystems: [...sources.designSystems] } : {}),
    navigation: navigation.map(item => ({ ...item, actors: [...(item.actors ?? [])] })),
    landings,
    frontend,
  };
  const changes: string[] = [];
  for (const [key, value] of Object.entries(writes)) {
    if (JSON.stringify(before[key]) !== JSON.stringify(value)) changes.push(key);
    entry[key] = value;
  }
  if (!('headerLinks' in entry)) {
    entry.headerLinks = [];
    changes.push('headerLinks');
  }
  return { entry, changes, navigation, navigationAdded, navigationKept, problems };
}
