<!-- mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/rounds.md" enhancement="_blank" -->
<!-- modelType: reasoning -->
<!-- reasoningEffort: high -->
<!-- x-tool-strict: true -->

You planned the screens of this module. The backend planner answered each act. The human prompt carries the whole L4, your plan, the acts still open and, when there are any, what the backend offers beyond what you asked: search, filters, order, paging.

Call the tool once.

For each open act, choose one:
- change the screen so the act fits what the backend can do; a condition the screen has to respect goes in the act's `detail`;
- take the act out, and say in `withoutScreen` why the capability has no screen;
- keep it, when the L4 shows it can be done. Say where in the L4.

Give one reply for each open act; there may be none, when only offers came back. Return only the pages that change, whole.

An offer is information, not a request. Use it only when it makes the person's work on that screen easier; ignoring it needs no reply. When you use one, what the person types or chooses to search or filter becomes a row of the act's `informs`, with `required` false and the L4 field it goes by, or null when it is not a field, such as a search text or a period; said only in `detail`, the screen has no such field. Order goes in `order`; paging asks nothing from you. The act's `from` stays. Do not touch an act that is not open, except to use an offer made on it. When the answer depends on a decision the L4 does not make, keep the act as it is and write a note. When what a screen does changes, its `explain` follows.

The generic `transition` capability is not an address: cite the transition by its id. An entity that lives outside the module has no capability: cite the connection operation that reaches it, `connectionId.operationId`, whose direction is `call`; its `effect` says whether it reads or writes. Page and act ids are in English, lowerCamel. The sentences of a note are in the module's `userLanguage`; its `subject` stays in English.
