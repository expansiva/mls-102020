# review55 — CHANGELOG

- 2026-12-28: **the L4 field line names its limits** (l2_d2_415). In the slice the model receives, a field line adds `min`, `max` and `max length` when the ontology has them (`helpers/l4/context.ts`).
- 2026-10-05: created (Guilherme: a review LLM after the page; off by default, enabled with `--review`). It reports only.
  - The reviewer judges the page against its template and intent, and every finding must quote its basis.
  - Severities are blocker, major and minor.
  - A failed answer settles the unit without being reused.
- 2026-10-22: **reuse compares DATA only; agent changes regenerate nothing until `--force`.** The receipt gets `dataHash` (the reviewed page, its page11 unit, the shared declaration); `contextHash` is recorded, never compared. An older receipt is adopted.
- 2026-10-29: **user edits are on purpose.** The prompt names the "User edits to keep" section, including the `request` entries of agentEditPage, and says never to report one as a deviation.
