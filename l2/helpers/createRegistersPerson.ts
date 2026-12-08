/// <mls fileReference="_102020_/l2/helpers/createRegistersPerson.ts" enhancement="_blank"/>

/**
 * Creating E registers person R (d2_317). All five hold, or the create input stays as it was:
 * R declares `register.createOrAttach`; E has a required record to R; no journey act creates R and no other
 * page writes `R.create`; R is a person (platform group `person` under `details`); the route receives that fk.
 */

interface Field {
  type?: string;
  required?: boolean;
  fields?: Record<string, Field>;
  to?: string | string[];
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function capabilityNames(entity: unknown): string[] {
  const capabilities = recordOf(entity).capabilities;
  if (Array.isArray(capabilities)) return capabilities.map(item => String(item));
  return Object.keys(recordOf(capabilities));
}

function personGroup(entity: unknown): boolean {
  const fields = recordOf(recordOf(recordOf(recordOf(recordOf(entity).record).fields).details).fields);
  return Object.prototype.hasOwnProperty.call(fields, 'person');
}

/** Field keys of required `record` fields on E that point at `roleId`. */
export function requiredRecordFieldsTo(entity: unknown, roleId: string): string[] {
  const out: string[] = [];
  const walk = (fields: Record<string, unknown>): void => {
    for (const [id, value] of Object.entries(fields)) {
      if (id === 'id' || id === 'version') continue;
      const field = recordOf(value) as Field;
      if (field.fields) walk(field.fields as Record<string, unknown>);
      if (field.type !== 'record' || field.required !== true) continue;
      const to = Array.isArray(field.to) ? field.to : field.to ? [field.to] : [];
      if (to.includes(roleId)) out.push(id);
    }
  };
  walk(recordOf(recordOf(recordOf(entity).record).fields));
  return out;
}

export interface CreateRegistersPersonInput {
  written: unknown;
  role: unknown;
  roleId: string;
  /** Raw journey defs, or views whose steps are already flat. An act that creates R blocks the predicate. */
  journeys?: readonly unknown[];
  /** Needs pages. A `R.create` on a page other than `pageId` blocks the predicate. */
  pages?: readonly { pageId?: string; writes?: readonly { entity?: string; operation?: string }[] }[];
  pageId?: string;
  /** The command input carries R's fk. The needs form already chose it, so that caller passes true. */
  routeReceivesFk: boolean;
}

function stepCreatesRole(step: unknown, roleId: string): boolean {
  const row = recordOf(step);
  return row.kind === 'act' && row.effect === 'create' && (row.entity === roleId || row.entityRef === roleId);
}

function journeyCreatesRole(journeys: readonly unknown[], roleId: string): boolean {
  return journeys.some(journey => {
    const body = recordOf(journey);
    const business = recordOf(body.business);
    const steps = Array.isArray(business.steps) ? business.steps : Array.isArray(body.steps) ? body.steps : [];
    return steps.some(step => stepCreatesRole(step, roleId));
  });
}

/** The five conditions. Journeys and pages are the module facts; an empty list means none. */
export function createRegistersPerson(input: CreateRegistersPersonInput): boolean {
  if (!input.roleId || !input.routeReceivesFk) return false;
  if (journeyCreatesRole(input.journeys ?? [], input.roleId)) return false;
  const pageId = input.pageId ?? '';
  const otherPage = (input.pages ?? []).some(page => page.pageId !== pageId && (page.writes ?? []).some(write => write.entity === input.roleId && write.operation === 'create'));
  if (otherPage) return false;
  if (!capabilityNames(input.role).includes('register.createOrAttach') || !personGroup(input.role)) return false;
  return requiredRecordFieldsTo(input.written, input.roleId).length > 0;
}
