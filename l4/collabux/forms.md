# Forms — what a form already shows when it opens

One rule for the whole app, for the agent that creates the values a form starts with.
What the l4 says about a field comes first, then the page's template
(`templates/<category>/<experience>.md`), then this file. When none of them settles it, the field opens
empty.

## 1. The question, field by field

Read what the l4 says the field means, never only its name, and ask: *would almost everyone enter this
same value here, and would a wrong one be noticed before saving?* Two yes: the field opens filled.
Otherwise, or in doubt, it opens empty.

## 2. What opens filled

- **The moment of the act being recorded.** A date, or a date and time, that says when the thing the
  person is recording happens, when it is normally recorded as it happens: goods that move, a payment
  received, something handed back. It opens with now.
- **The record the person is already on.** It comes from where they are, and the form shows which one.

## 3. What never opens filled

The person would confirm it without looking:

- a quantity or an amount of money;
- a direction, a type, a status, a payment method, a reason;
- a consent or an acceptance;
- a person or a record to be chosen among several;
- a date that is a choice, a deadline or a plan (an appointment, a due date, an event);
- a date that is in the past by nature (a birth, the issue of a document), or of something people
  usually record days later (an expense);
- a field whose emptiness means something (a way-out date, empty while the thing is still in).

A value the l4 fixes, or tells the form to bring from another record, is not a guess: follow it.
