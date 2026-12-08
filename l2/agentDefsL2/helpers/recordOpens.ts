/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/recordOpens.ts" enhancement="_blank"/>

// A list page is told, in its pages50 context only, which record page each listed entity opens.
// No gate: a page that ignores the hint is still accepted. The key is omitted when the list is empty,
// so the prompt object of every other page stays as it was.

import { entryParamRequiresValue } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';
import { grantShowsPath } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';

export interface D2RecordOpenParam { required?: boolean; sources?: string[] }
export interface D2RecordOpenFacts {
  /** Shared entry params already on disk, by page. A missing key means that page has no shared yet. */
  paramsByPage: Record<string, Record<string, D2RecordOpenParam>>;
}

export interface D2RecordOpen { page: string; entity: string; how: string }

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** Same criterion as finalize70: a required entry param whose sources include the url. */
function paramsNeedRecord(params: Record<string, D2RecordOpenParam>): boolean {
  return Object.values(params).some(row => entryParamRequiresValue(row));
}

/** A list page that already requires a url param is not told to open a record. */
function paramsRequireUrl(params: Record<string, D2RecordOpenParam>): boolean {
  return Object.values(params).some(row => row?.required === true && (row.sources ?? []).includes('url'));
}

function hubEntityByPage(menu: unknown): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (list: unknown, hubEntity: string): void => {
    if (!Array.isArray(list)) return;
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const node = raw as Record<string, unknown>;
      const kind = text(node.kind);
      const id = text(node.id);
      const entity = kind === 'hub' ? text(node.context) : hubEntity;
      if (kind === 'page' && id && hubEntity) out.set(id, hubEntity);
      walk(node.children, kind === 'hub' ? entity : hubEntity);
    }
  };
  const root = menu && typeof menu === 'object' ? (menu as { tree?: unknown }).tree : undefined;
  walk(root, '');
  return out;
}

function needsPages(needs: unknown): Array<Record<string, unknown>> {
  const pages = needs && typeof needs === 'object' ? (needs as { pages?: unknown }).pages : undefined;
  return Array.isArray(pages) ? pages.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object') : [];
}

function actorsOf(page: Record<string, unknown>): string[] {
  return Array.isArray(page.actors) ? page.actors.map(text).filter(Boolean) : [];
}

function readsEntity(page: Record<string, unknown>, entity: string): boolean {
  return Array.isArray(page.reads) && page.reads.some(raw => text((raw as { entity?: unknown } | null)?.entity) === entity);
}

function grantShowsEntity(raw: unknown, entity: string, actor: string): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const grant = raw as Record<string, unknown>;
  if (text(grant.actorRef) !== actor) return false;
  const refs = Array.isArray(grant.entityRefs) ? grant.entityRefs.map(text) : [];
  if (!refs.includes(entity)) return false;
  const disclosure = grant.disclosure && typeof grant.disclosure === 'object' ? grant.disclosure as Record<string, unknown> : {};
  const shaped = {
    mode: text(disclosure.mode),
    ...(Array.isArray(disclosure.allowedFields) ? { allowedFields: disclosure.allowedFields.map(text) } : {}),
    ...(Array.isArray(disclosure.deniedFields) ? { deniedFields: disclosure.deniedFields.map(text) } : {}),
  };
  if (shaped.mode === 'fullRecord') return grantShowsPath(shaped, entity);
  if (shaped.mode === 'fieldsOnly' || shaped.mode === 'summaryOnly') {
    const allowed = shaped.allowedFields ?? [];
    if (allowed.length === 0) return grantShowsPath(shaped, entity);
    return allowed.some(field => grantShowsPath(shaped, field));
  }
  return false;
}

function how(entity: string, page: string): string {
  return `If this page lists ${entity} records, each one opens ${page}: the organism that lists them carries a navigate intent with to: ${page} and the record's id. If this page does not list ${entity} records, ignore this.`;
}

/** Record pages a list page should open. Empty when this page is not such a list. */
export function opensRecordPagesFor(pageId: string, menu: unknown, needs: unknown, access: unknown, facts: D2RecordOpenFacts): D2RecordOpen[] {
  const pages = needsPages(needs);
  const byId = new Map(pages.map(page => [text(page.pageId), page]));
  const list = byId.get(pageId);
  if (!list) return [];
  const hubEntity = hubEntityByPage(menu);
  const isRecord = (id: string): boolean => {
    const params = facts.paramsByPage[id];
    if (params) return paramsNeedRecord(params);
    return hubEntity.has(id);
  };
  const listParams = facts.paramsByPage[pageId];
  if (listParams && paramsRequireUrl(listParams)) return [];
  const grants = access && typeof access === 'object' && Array.isArray((access as { grants?: unknown }).grants)
    ? (access as { grants: unknown[] }).grants : [];
  const opens: D2RecordOpen[] = [];
  for (const [recordId, entity] of hubEntity) {
    if (!entity || !isRecord(recordId) || recordId === pageId || isRecord(pageId)) continue;
    const record = byId.get(recordId);
    const recordActors = record ? actorsOf(record) : [];
    const common = actorsOf(list).filter(actor => recordActors.includes(actor));
    if (!common.length || !readsEntity(list, entity)) continue;
    if (!common.some(actor => grants.some(grant => grantShowsEntity(grant, entity, actor)))) continue;
    opens.push({ page: recordId, entity, how: how(entity, recordId) });
  }
  opens.sort((left, right) => left.page.localeCompare(right.page) || left.entity.localeCompare(right.entity));
  return opens;
}
