/// <mls fileReference="_102020_/l2/aura/molecules/agentNewMolecule2/helpers/nmEntry.ts" enhancement="_blank"/>

// The entry of agentNewMolecule2: prose (what people type) or the object form { group, prompt } (what
// the Studio sends from "Nova molécula neste grupo"). spec.md §8, "Revision of D6".
//
// The object is read through `tryParseArgs`, which only parses text opening with '{' and catches the
// throw: prose never reaches `mls.common.safeParseArgs` (lesson A2).
//
// PURE: the parser of the object literal is injected, so this is testable without `mls`.

import { isBareMention, tryParseArgs, type MentionArgsParser } from '/_102020_/l2/aura/molecules/shared/mentionEntry.js';

export interface NmEntry {
  /** The description of the molecule ('' when there is none). */
  prompt: string;
  /** The group fixed by the caller, as named in skills/index.ts; absent = the classifier chooses. */
  group?: string;
  /** Why the entry cannot run (an unknown group); the root fails with it. */
  error?: string;
}

/**
 * `text` is the mention without the agent name. `groups` is skills/index.ts: a fixed group is matched
 * case-insensitively (the Studio has `groupviewmetric`, the registry `groupViewMetric`) and returned
 * with the registry's spelling.
 */
export function parseNmEntry(text: string, parseArgs: MentionArgsParser, groups: readonly { name: string }[]): NmEntry {
  const parsed = tryParseArgs(text, parseArgs);
  if (!parsed) return { prompt: isBareMention(text) ? '' : text.trim() };

  const prompt = typeof parsed.prompt === 'string' ? parsed.prompt.trim() : '';
  const wanted = typeof parsed.group === 'string' ? parsed.group.trim() : '';
  if (!wanted) return { prompt };
  const known = groups.find((g) => g.name.toLowerCase() === wanted.toLowerCase());
  if (!known) return { prompt, error: `group '${wanted}' is not in skills/index.ts` };
  return { prompt, group: known.name };
}
