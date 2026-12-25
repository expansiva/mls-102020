/// <mls fileReference="_102020_/l2/helpers/registers/layout.ts" enhancement="_blank"/>

// The count, made by code (l2_d2_409 s1): how the registers of a page are arranged and where one is edited. Pure.

export type RegisterDevice = 'desktop' | 'mobile';

/** `single`: the table with nothing around it. `list`: a list of tables; choosing one opens its grid. */
export type RegisterLayout = 'none' | 'single' | 'tabs' | 'list';

/** `inline`: in the row (`ml-inline-edit-table`). `record`: in the record form (`ml-record-form-table`). */
export type RegisterForm = 'inline' | 'record';

export const REGISTER_TABLE_MOLECULES: Readonly<Record<RegisterForm, { group: string; name: string }>> = {
  inline: { group: 'groupviewtable', name: 'ml-inline-edit-table' },
  record: { group: 'groupviewtable', name: 'ml-record-form-table' },
};

export const REGISTER_INLINE_MAX_FIELDS = 4;

export function registerLayout(count: number, device: RegisterDevice): RegisterLayout {
  if (count <= 0) return 'none';
  if (count === 1) return 'single';
  if (count <= 3) return 'tabs';
  if (count <= 5) return device === 'desktop' ? 'tabs' : 'list';
  return 'list';
}

/** `fields` are the ones the person fills in; `readOnly` does not count. */
export function registerForm(
  register: { fields: readonly { type: string; list?: true; fields?: readonly unknown[] }[] },
  device: RegisterDevice,
): RegisterForm {
  const small = register.fields.length <= REGISTER_INLINE_MAX_FIELDS
    && register.fields.every(field => !field.list && !field.fields && field.type !== 'text' && field.type !== 'json');
  return device === 'desktop' && small ? 'inline' : 'record';
}
