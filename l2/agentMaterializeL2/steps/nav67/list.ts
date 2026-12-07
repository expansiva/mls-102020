/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/nav67/list.ts" enhancement="_blank"/>

// nav67, the part without a model (l2_d2_297 s1). The list is the text finalize70 would write:
// each navigation item (including external_systems) and each frontend page title, in the user language.

import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';

export interface Nav67Item { id: string; label: string; description?: string }
export interface Nav67Page { pageId: string; title: string }
export interface Nav67List { items: Nav67Item[]; pages: Nav67Page[] }

export type Nav67Skip = 'one-language' | 'empty' | 'reused';

export function navigationInfo(identity: M4RunIdentity): Ns5FileInfo {
  return { project: identity.project, level: 2, folder: `${identity.module}/web`, shortName: 'navigation', extension: '.json' };
}

/** Texts in the user language, taken from the entry compose would write. */
export function nav67ListFromEntry(entry: Record<string, unknown>): Nav67List {
  const navigation = Array.isArray(entry.navigation) ? entry.navigation : [];
  const items: Nav67Item[] = [];
  for (const raw of navigation) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as { id?: unknown; label?: unknown; description?: unknown };
    if (typeof row.id !== 'string' || !row.id) continue;
    const item: Nav67Item = { id: row.id, label: typeof row.label === 'string' ? row.label : '' };
    if (typeof row.description === 'string' && row.description.trim()) item.description = row.description;
    items.push(item);
  }
  const frontend = entry.frontend && typeof entry.frontend === 'object' ? entry.frontend as { pages?: unknown } : {};
  const pages: Nav67Page[] = [];
  if (Array.isArray(frontend.pages)) {
    for (const raw of frontend.pages) {
      if (!raw || typeof raw !== 'object') continue;
      const row = raw as { pageId?: unknown; title?: unknown };
      if (typeof row.pageId !== 'string' || !row.pageId) continue;
      pages.push({ pageId: row.pageId, title: typeof row.title === 'string' ? row.title : '' });
    }
  }
  return { items, pages };
}

function sourceText(bucket: unknown, userLanguage: string): string | undefined {
  if (!bucket || typeof bucket !== 'object') return undefined;
  const value = (bucket as Record<string, unknown>)[userLanguage];
  return typeof value === 'string' ? value : undefined;
}

/** The file still holds this list: same languages, and the user-language text of every id. */
export function navigationFileMatches(productLanguages: readonly string[], userLanguage: string, list: Nav67List, file: unknown): boolean {
  if (!file || typeof file !== 'object') return false;
  const row = file as { languages?: unknown; userLanguage?: unknown; items?: unknown; pages?: unknown };
  if (!Array.isArray(row.languages) || row.languages.length !== productLanguages.length) return false;
  if (row.languages.some((lang, index) => lang !== productLanguages[index])) return false;
  if (row.userLanguage !== userLanguage) return false;
  const items = row.items && typeof row.items === 'object' ? row.items as Record<string, { label?: unknown; description?: unknown }> : {};
  for (const item of list.items) {
    const stored = items[item.id];
    if (!stored || sourceText(stored.label, userLanguage) !== item.label) return false;
    const storedDescription = sourceText(stored.description, userLanguage);
    if ((item.description ?? undefined) !== (storedDescription && storedDescription.trim() ? storedDescription : undefined)) return false;
  }
  const pages = row.pages && typeof row.pages === 'object' ? row.pages as Record<string, { title?: unknown }> : {};
  for (const page of list.pages) {
    if (sourceText(pages[page.pageId]?.title, userLanguage) !== page.title) return false;
  }
  return true;
}

/** No model call and no new file in these three cases. Null means the list still needs a translation. */
export function nav67Skip(productLanguages: readonly string[], userLanguage: string, list: Nav67List, file: unknown): Nav67Skip | null {
  if (productLanguages.length <= 1) return 'one-language';
  if (list.items.length === 0 && list.pages.length === 0) return 'empty';
  if (navigationFileMatches(productLanguages, userLanguage, list, file)) return 'reused';
  return null;
}
