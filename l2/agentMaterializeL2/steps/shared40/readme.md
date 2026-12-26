# shared40 — one shared class per accepted page

**Input:** `input.json` from input20. For each accepted page:
- the `shared` unit fingerprint (it includes the L4 slice), the notes and the `methods` table;
- the contract `.defs.ts` (types, and the comment of each route: purpose, input, processing, output), the shared `.defs.ts` and the desktop page11 (organism prose);
- the L4 slice of the page, rebuilt from the ids in `input.json`: entities and field titles, rule texts, journeys, actors;
- the form guide `l4/collabux/forms.md` (a missing file fails with its path) and the page template the screen reads (a missing file is named as not found).

**Output per page:**
- `web/shared/<pageId>.ts`: class `<Module><Page>Shared extends StateLitElement`;
- `web/shared/<pageId>Dts.txt`: the declaration the Studio compiler emitted, the only thing pages50 reads of the shared;
- `pipeline/agentMaterializeL2/shared40/<pageId>.json`: the receipt, with the **findings** (V5).

**LLM:** one call per page (`parallel_dynamic`), tool `submitSharedTs { source, findings }`, system prompt `prompt.md`, plus the Studio `.d.ts` of the runtime modules.

**Existing file:** the files decide (d2_395). Without `--force`, a shared `.ts` with its Dts on disk is done (`reused`): no model, no compile, no write, and the receipt is not read. A missing one is generated; a def that changes deletes its `.ts` (agentDefsL2). `--force` deletes the generated files and builds them from scratch.

## What the prompt asks (briefing of 05/10)

- Read the defs as intent and commitments; never infer behavior from a name.
- Nothing computed in the browser; a getter only picks the selected row by id.
- Every request is a public method of its own id; every navigate intent of page11 is a public method of the intent id that calls `auraNavigate`. A command the person fills in gets a draft state and its setter.
- Apply each command output member where its route comment says (`replace`, `append`, `upsert`, `remove`), even one that no state reads; use the command output, reload only when the request lists `refreshes`.
- The selection holds the id; the selected state is the record (from the declared detail query, or the loaded row). The selection wins over the filter.
- Each method's JSDoc carries the purpose of its route and what it redraws: that is how the pages learn what it is for.
- A gap of the defs (a selection no request writes, a filter no state holds) is completed minimally and reported in `findings` (V5).
- `readonly` fields never go into a command input; `version` goes back in the next write.

## Gate (module-independent only)

Header, imports, class, no rendering, every state and request of the defs, every method of `methods`, every navigation (`auraNavigate` to its target), scene state, routes used and known, entry params, `auraNavigate` only, no user-facing text, no `this[x] =`, **no `any`** (except `handleIcaStateChange`) and **no `!`**. Then the Studio compile, and up to three focused repairs.
