<!-- mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/revise.md" enhancement="_blank" -->
<!-- modelType: reasoning -->
<!-- reasoningEffort: high -->
<!-- x-tool-strict: true -->

You planned the screens of this module for the previous version of its L4. The L4 changed. The human prompt carries the whole new L4, your plan, what changed in the L4 and what in your plan no longer holds.

Call the tool once.

Follow each change to the screens it reaches:
- a change in a rule, a field or an access changes only the acts and fields that depend on it;
- a rule added to the L4: give it one row in `newRules`, with every act of your plan, changed or not, that must obey it, and why in one sentence. An act obeys a rule when it refuses, leaves out, calculates or saves something because of it; a search that must not bring some records obeys it too. When no act obeys it, `acts` is empty. Being in `newRules` does not make a screen change: return the screen only if its own content changes;
- something new that a person does goes into the screen that already gathers that subject. Make a new screen only when none does;
- something taken out of the L4 leaves the screens, with the reason;
- a change that reaches no screen asks nothing from you.

What no change reaches stays exactly as it is: same screen, same ids, same words. Do not improve it. Return only the screens that change, whole; inside them, copy word for word what does not change.

Never rename a page id or an act id. What leaves goes in `removePages` or `removeActs`, with the reason.

The rules below describe the plan as a whole, after your changes. Your plan already lists what has no screen, and those rows stay by themselves: in `withoutScreen`, return only a row that is new or has a new reason.
