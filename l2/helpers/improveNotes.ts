/// <mls fileReference="_102020_/l2/helpers/improveNotes.ts" enhancement="_blank"/>

/**
 * d2_380: the `notes` a deciding call answers for the Improve notebook, and the user's original request those
 * calls read. The notes stay in the recorded answer and in the pages50, bff55 and frontend20 repair questions. The one
 * artifact that carries them is the `tobe_frontend_web.json` of frontend20; no key sees them.
 */

import type { ImproveNoteDraft, ImproveNoteImportance } from '/_102035_/l2/solution/improve/notes.js';

/** `none` is for a layer's own units; a model does not answer it. */
const IMPORTANCES: Array<Exclude<ImproveNoteImportance, 'none'>> = ['must', 'should', 'could'];

const text = (description: string) => ({ type: 'string', description });

const fields: Record<keyof ImproveNoteDraft, Record<string, unknown>> = {
  subject: text('Short name of the matter, in English: the key used to bring notes together.'),
  l4Names: { type: 'array', description: 'L4 entities, fields, rules or journeys the note is about; may be empty.', items: { type: 'string' } },
  l4Says: text('What the L4 says about it, or that it says nothing.'),
  decided: text('What was done, or that it could not be done.'),
  ifWrong: text('What happens to the person if the decision is wrong.'),
  l4ShouldSay: text('What the L4 should say.'),
  importance: { ...text('must, something the user asked for does not work or comes out wrong without the change; should, it works, but worse for the person; could, a matter of preference.'), enum: IMPORTANCES },
};

/**
 * The `notes` property of a tool schema. It lives in the schema because no reuse key reads the schema.
 * The three tools list it in `required`, because a model seldom writes an optional field, so a missing list would not say
 * whether it looked. The readers do not require it: a recorded answer without it, or with null, stays valid.
 */
export const IMPROVE_NOTES_SCHEMA_PROPERTY = {
  type: 'array',
  description: 'Notes for whoever maintains the L4. One row for each thing about the business that the L4 leaves open and you had to decide, for each thing in it that does not fit what the person needs to do, and for each place where the L4 contradicts, restricts or leaves out something the user asked for in the original request. In that last case the fault is in the L4: say what it should say for the request to hold, not how to fit the screen or the routes to it. Follow the L4 anyway, and never widen what an actor may see or do because of a note. Decide and go on: a note is not a reason to stop. What is yours to design is not a note: the template category, the components, the navigation, how organisms, fields and writes are arranged, and what the screen and the routes settle between them. If something may exist in the L4 and only not have been given to you, say so. What the L4 already makes plain is not a note. Nothing to note: an empty list.',
  items: { type: 'object', additionalProperties: false, required: Object.keys(fields), properties: fields },
};

/** The answer as the code reads it. The same value when it carries no `notes`. */
export function withoutImproveNotes(response: unknown): unknown {
  if (!response || typeof response !== 'object' || Array.isArray(response) || !Object.hasOwn(response, 'notes')) return response;
  const { notes: _notes, ...rest } = response as Record<string, unknown>;
  return rest;
}

/** `previous` of a repair question: the refused answer as the code read it, plus the notes it carried, so the model can keep them. */
export function keepingImproveNotes(previous: unknown, answer: unknown): unknown {
  if (!previous || typeof previous !== 'object' || Array.isArray(previous) || !answer || typeof answer !== 'object' || !Object.hasOwn(answer, 'notes')) return previous;
  return { ...previous, notes: (answer as { notes: unknown }).notes };
}

/** `sourcePrompt` of `module.defs.ts`; '' when the module has none. */
export function originalRequestOf(module: unknown): string {
  const value = (module as { sourcePrompt?: unknown } | null)?.sourcePrompt;
  return typeof value === 'string' && value.trim() ? value : '';
}
