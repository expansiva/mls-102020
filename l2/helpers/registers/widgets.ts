/// <mls fileReference="_102020_/l2/helpers/registers/widgets.ts" enhancement="_blank"/>

// The molecule of each field of a register, by its type (l2_d2_409 s1). Pure.

import type { PlanRegisterField } from '/_102035_/l2/solution/plan/types.js';

export type RegisterWidget =
  | 'text' | 'multiline' | 'integer' | 'number' | 'money' | 'boolean' | 'date' | 'datetime'
  | 'select' | 'multiSelect' | 'reference' | 'country' | 'group';

/** `group` has no molecule: its inside fields do. The element is `<group>--<name>`. */
export const REGISTER_MOLECULES: Readonly<Record<Exclude<RegisterWidget, 'group'>, { group: string; name: string }>> = {
  text: { group: 'groupentertext', name: 'ml-enter-text' },
  multiline: { group: 'groupentertext', name: 'ml-multiline-text' },
  integer: { group: 'groupenternumber', name: 'ml-number-input' },
  number: { group: 'groupenternumber', name: 'ml-number-input' },
  money: { group: 'groupentermoney', name: 'ml-currency-input' },
  boolean: { group: 'groupenterboolean', name: 'ml-toggle-switch' },
  date: { group: 'groupenterdate', name: 'ml-date-picker' },
  datetime: { group: 'groupenterdatetime', name: 'ml-datetime-picker' },
  select: { group: 'groupselectone', name: 'ml-select-dropdown' },
  multiSelect: { group: 'groupselectmany', name: 'ml-multi-select-dropdown' },
  reference: { group: 'groupselectone', name: 'ml-combobox' },
  // some 250 countries, found by typing; the screen brings the codes, no file a model reads has them
  country: { group: 'groupselectone', name: 'ml-combobox' },
};

/** The country of a person or a company: the platform takes only its two letters. */
const COUNTRY_PATH = /\.details\.identification\.countryCode$/u;

/** Why a field has no place on the screen. */
export type RegisterFieldMisfit = 'json' | 'objectList' | 'noMolecule';

const SCALARS: Readonly<Record<string, RegisterWidget>> = {
  string: 'text', text: 'multiline', integer: 'integer', number: 'number', money: 'money',
  boolean: 'boolean', date: 'date', timestamp: 'datetime',
};

/** Decimal places of the number input; money takes them from the currency of the list, on the screen. */
export const REGISTER_DECIMALS: Readonly<Partial<Record<RegisterWidget, number>>> = { integer: 0, number: 3 };

/**
 * The widget of a field, or why it has none. A field the person only sees (`readOnly`) needs no molecule: what
 * has none shows as text; only `json` and a list of objects cannot be shown.
 */
export function registerWidget(
  field: PlanRegisterField,
  readOnly = false,
): { widget: RegisterWidget } | { misfit: RegisterFieldMisfit } {
  if (field.type === 'json') return { misfit: 'json' };
  if (!field.fields && !field.list && COUNTRY_PATH.test(field.field)) return { widget: 'country' };
  if (field.fields) {
    if (field.list) return { misfit: 'objectList' };
    return field.fields.length ? { widget: 'group' } : { misfit: 'noMolecule' };
  }
  // a field with values is a choice, whatever its type; an `enum` with none has nothing to offer
  const found: RegisterWidget | undefined = field.values?.length
    ? (field.list ? 'multiSelect' : 'select')
    : field.refersTo
      ? (field.list ? 'multiSelect' : 'reference')
      : field.list ? undefined : SCALARS[field.type];
  if (found) return { widget: found };
  return readOnly && field.type !== 'object' ? { widget: 'text' } : { misfit: 'noMolecule' };
}
