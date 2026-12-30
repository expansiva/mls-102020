/// <mls fileReference="_102020_/l2/helpers/registers/describe.ts" enhancement="_blank"/>

// The description of a Settings page with registers, read straight from the L4 (l2_d2_409 s1): the registers
// `planRegisters` built and their texts in `frontend_web.json`. Both L2 agents read it. Pure: the lists come in as objects.

import {
  FRONTEND_PLAN_FILE,
  type FrontendPlanFile,
  type PlanPageRegister,
  type PlanRegister,
  type PlanRegisterField,
  type PlanRegisterKind,
  type PlanRegisterOperationName,
} from '/_102035_/l2/solution/plan/types.js';
import {
  REGISTER_DECIMALS,
  registerWidget,
  type RegisterFieldMisfit,
  type RegisterWidget,
} from '/_102020_/l2/helpers/registers/widgets.js';

export interface RegisterFieldDescription extends Omit<PlanRegisterField, 'fields' | 'field'> {
  widget: RegisterWidget;
  /** Only on `integer` and `number`. */
  decimals?: number;
  /** Only on `group`. */
  fields?: RegisterFieldDescription[];
}

export interface RegisterDescription {
  entity: string;
  kind: PlanRegisterKind;
  /** `<journeyId>.<stepId>`; the actor comes from it. */
  step: string;
  title: string;
  singular: string;
  explain: string;
  /** The question before deactivating or deleting. */
  confirm: string;
  /** `key` of the field that names the record. */
  display: string;
  fields: RegisterFieldDescription[];
  readOnly: RegisterFieldDescription[];
  /** The search bar, and the keys it looks in. */
  search: string[];
  /** One choice above the list for each of these keys. */
  filters: string[];
  operations: Partial<Record<PlanRegisterOperationName, { operationId: string; route: string }>>;
  /**
   * `key` of the field only seen with the situation of the record in the organization: the screen says a sentence
   * when it is not `Active`, and has no column nor line for it.
   */
  organizationStatus?: string;
  /** Some value is money: the list answers `currency`. */
  money: boolean;
}

export interface RegisterScreenMisfit {
  entity: string;
  /** `noRegister`: the page names it and the register list has none. `badForm`: it does not follow the form. */
  reason: RegisterFieldMisfit | 'noRegister' | 'badForm';
  /** The field with no place, when the reason is one: where it is saved and its name to the person. */
  field?: string;
  title?: string;
  /** Only on `badForm`, in English. */
  detail?: string;
}

export interface RegisterPageDescription {
  pageId: string;
  /** The name of the page in the menu (`label` of `frontend_web.json`): the title of a page with several registers. */
  label?: string;
  /**
   * In the order of the screen. A misfit takes only its field out (named in `misfits`, for the log); the register
   * itself stays out when the field is required, is the `display`, or no field is left to fill in.
   */
  registers: RegisterDescription[];
  misfits: RegisterScreenMisfit[];
}

const STATUS_PATH = /\.details\.identification\.status$/u;

/** A page without `registers` gives both lists empty. */
export function readRegisterPage(
  registers: readonly PlanRegister[] | null | undefined,
  frontend: Pick<FrontendPlanFile, 'pages'> | null | undefined,
  pageId: string,
): RegisterPageDescription {
  const planned = frontend?.pages.find(page => page.pageId === pageId);
  const out: RegisterPageDescription = { pageId, ...(planned?.label ? { label: planned.label } : {}), registers: [], misfits: [] };
  const shown = planned?.registers ?? [];
  for (const texts of shown) {
    const register = registers?.find(row => row.entity === texts.entity && row.pageId === pageId);
    if (!register) { out.misfits.push({ entity: texts.entity, reason: 'noRegister' }); continue; }
    const detail = formProblem(register, texts);
    if (detail) { out.misfits.push({ entity: texts.entity, reason: 'badForm', detail }); continue; }
    const filledIn = describeFields(register.entity, register.fields, false, out.misfits);
    const { fields } = filledIn;
    const { fields: readOnly } = describeFields(register.entity, register.readOnly, true, out.misfits);
    const shownKeys = new Set([...fields, ...readOnly].map(field => field.key));
    if (filledIn.blocked || !fields.length || !shownKeys.has(register.display)) continue;
    const status = register.readOnly.find(field => STATUS_PATH.test(field.field) && shownKeys.has(field.key))?.key;
    out.registers.push({
      ...(status ? { organizationStatus: status } : {}),
      entity: register.entity,
      kind: register.kind,
      step: register.step,
      title: texts.title,
      singular: texts.singular,
      explain: texts.explain,
      confirm: texts.confirm,
      display: register.display,
      fields,
      readOnly,
      search: register.search.filter(key => shownKeys.has(key)),
      filters: register.filters.filter(key => shownKeys.has(key)),
      operations: Object.fromEntries(register.operations.map(({ name, operationId, route }) => [name, { operationId, route }])),
      money: hasWidget([...fields, ...readOnly], 'money'),
    });
  }
  return out;
}

/** What the screen needs and the form promises; the first thing missing, or nothing. */
function formProblem(register: PlanRegister, texts: PlanPageRegister): string | undefined {
  if (register.kind !== 'crud' && register.kind !== 'crudDeactivate') return `unknown kind '${String(register.kind)}'`;
  for (const name of ['title', 'singular', 'confirm'] as const) {
    if (!filled(texts[name])) return `${FRONTEND_PLAN_FILE}.json: no '${name}'`;
  }
  if (typeof texts.explain !== 'string') return `${FRONTEND_PLAN_FILE}.json: no 'explain'`;
  for (const name of ['fields', 'readOnly', 'search', 'filters', 'operations'] as const) {
    if (!Array.isArray(register[name])) return `'${name}' is not a list`;
  }
  if (!register.fields.length) return 'no field to fill in';
  const all = [...register.fields, ...register.readOnly];
  if (all.some(field => !filled(field.key) || !filled(field.title) || !filled(field.type))) {
    return 'a field without key, title or type';
  }
  const keys = new Set(all.map(field => field.key));
  if (keys.size !== all.length) return 'a key repeats';
  if (!keys.has(register.display)) return `display '${register.display}' is not a field`;
  const stray = [...register.search, ...register.filters].find(key => !keys.has(key));
  if (stray) return `'${stray}' in search or filters is not a field`;
  if ((register.kind === 'crud') !== (register.inUse === null)) return `'inUse' does not match '${register.kind}'`;
  const needed: PlanRegisterOperationName[] = ['list', 'create', 'update'];
  if (register.kind === 'crud') needed.push('delete');
  else needed.push('deactivate', 'reactivate');
  if (register.fields.some(refers)) needed.push('options');
  const missing = needed.find(name => !register.operations.some(row => row.name === name && filled(row.route)));
  return missing ? `no '${missing}' operation` : undefined;
}

/**
 * `blocked`: a required field to fill in has no place, so a record cannot be created. An object to fill in with an
 * inside field that does not fit has no place either; one only seen loses just that field.
 */
function describeFields(
  entity: string,
  fields: readonly PlanRegisterField[],
  readOnly: boolean,
  misfits: RegisterScreenMisfit[],
): { fields: RegisterFieldDescription[]; blocked: boolean } {
  let blocked = false;
  const described = fields.flatMap((source): RegisterFieldDescription[] => {
    // An internal number the person only sees: left out, with no line in the log (as in `planRegisters`).
    if (readOnly && !source.refersTo && !source.fields && (source.type === 'uuid' || source.type === 'record')) return [];
    const found = registerWidget(source, readOnly);
    if ('misfit' in found) {
      misfits.push({ entity, reason: found.misfit, field: source.field, title: source.title });
      blocked ||= !readOnly && source.required;
      return [];
    }
    const { field: _saved, fields: inside, ...rest } = source;
    const children = inside ? describeFields(entity, inside, readOnly, misfits) : undefined;
    // A written object goes whole: without one inside field, saving it could erase what the server keeps there.
    const cut = !!children && !readOnly && children.fields.length < inside!.length;
    if (children && (cut || !children.fields.length)) {
      blocked ||= !readOnly && source.required;
      return [];
    }
    const decimals = REGISTER_DECIMALS[found.widget];
    return [{
      ...rest,
      widget: found.widget,
      ...(decimals === undefined ? {} : { decimals }),
      ...(children ? { fields: children.fields } : {}),
    }];
  });
  return { fields: described, blocked };
}

function filled(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

function refers(field: PlanRegisterField): boolean {
  return !!field.refersTo || !!field.fields?.some(refers);
}

function hasWidget(fields: readonly RegisterFieldDescription[], widget: RegisterWidget): boolean {
  return fields.some(field => field.widget === widget || hasWidget(field.fields ?? [], widget));
}
