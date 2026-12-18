/// <mls fileReference="_102020_/l2/helpers/defsInput/filledBy.ts" enhancement="_blank"/>

/** Who writes the field when it is not the person: `system` the platform (the mark already in use), `platform` the platform, `module` the module flow. */
export type FilledBy = 'system' | 'platform' | 'module';

const OUTSIDE_FORM: ReadonlySet<string> = new Set<FilledBy>(['system', 'platform', 'module']);

/** True when the person does not type the field. Any other value, including none, is false. */
export function filledOutsideForm(value: unknown): boolean {
  return typeof value === 'string' && OUTSIDE_FORM.has(value);
}
