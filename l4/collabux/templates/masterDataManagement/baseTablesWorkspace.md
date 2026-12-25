# masterDataManagement — experience `baseTablesWorkspace`

> UX skill sent ALONGSIDE the page `.defs.ts` at materialization time. The defs is the
> contract (queries, commands, fields — never contradict it); this skill is the flavor:
> how the page moves, focuses and feels. Where the two seem to conflict, the defs wins on
> DATA and this skill wins on BEHAVIOR.

## Concept (stage dialect — no acts, no steps)

The settings screen of a module: **several small base tables kept in one place, worked one
table at a time**. A person comes to add a dining table, fix a price or take an item out of
use, and leaves. Each table is a complete little workplace: its own list, its own "New", its
own edit and its own actions, never shared with the table next to it. How a record is edited
follows its size: a short record is corrected **on its own row**, a long one opens **its own
form**. Where `compactCrudTable` serves one table through a side panel, `inlineGridEdit`
types across a whole grid in bulk, `groupedCardList` turns records on and off by kind and
`duplicateResolver` settles repeated records, this page answers "which of my base tables needs
a change, and can I make it right there?". Target: add or correct one record in a short table
without leaving its row, and never wonder which table a form belongs to.

## How to instantiate from the defs (the slots)

- **One view per base table.** Each entity the page keeps is one table, named with its business
  title in the plural. With two or more tables, tabs switch between them, in the order of the
  contract; each tab holds everything of its table and nothing of another. With a single table
  there are no tabs.
- **The list query is the table**: identity first, descriptive fields next, status last, then the
  row actions.
- **Size decides how the table edits, once for the whole table.** Count the fields the person
  fills in the create and update commands:
  - **up to four simple fields** (text, number, money, date, yes/no, a pick from a short list):
    the row itself opens for editing, and "New" opens an empty row in the same table;
  - **more than four, or any long text, file or nested list**: the record opens in its own form,
    and "New" opens the same form empty. The form belongs to the table component itself (the
    `Detail` of the row, and the `Detail` of the new-record row): it takes the place of the list and
    brings its own way back. It is never another view of the page.
- **"New" names the thing** ("New table", "New menu item") and stays in sight with its table, also
  when the table is empty. It appears only when the contract declares the create command.
- **Retire and restore are row actions**, one at a time: the row in use offers to take it out of
  use, the row out of use offers to restore it. Without those commands the status is plain text.
- **Commands other than create, edit, retire and restore** (registering or closing a record's phone
  number, for example) live in the record's form, next to the fields they concern. A table that has
  any of them always uses the form, whatever its number of fields.
- **Search and status filter** sit above the list they act on, only when that table's query
  declares them.
- Session/context inputs never render as fields, and ids are never typed.

## Attention hierarchy (the spine of this experience)

1. The current table and its records.
2. The row or form being edited, when there is one.
3. "New" of the current table.
4. The tabs with the other tables.
5. Search, filter and row actions — quiet.

## Loops

- Pick the table → find the record → edit it on its row (or open its form) → save → the row
  returns to reading with the new values, in the same place of the list.
- "New" → fill → save → the record appears in the list → "New" is ready again.
- Take out of use → confirm in plain words → the row stays in the list, muted, and now offers to
  restore. A declared filter may hide it; the page never hides it on its own.
- Going back from a form or changing tabs with unsaved changes asks one plain confirm, on every
  device; with nothing changed it leaves at once. Coming back to a tab finds its search and filter
  as they were left.

## Feedback & feedforward

- Validation is at the field, in words, when the person saves — never a toast.
- Save stays disabled until the required fields are filled and something changed; its label names
  the outcome ("Save table"), never "Submit".
- **A row or form closes only after the server accepts it.** Give the table the status of its save
  command, so it knows when to close. While saving, its actions show the running state. On failure
  it stays open with every typed value, the reason shows with that table or inside that form in
  normal body color, and the person can try again.
- Success is local: the row shows the new values. No page banners.

## Disciplines (transversal — always)

- The page name appears once, in the header, and **no heading repeats the label of a tab, a button
  or a link near it**.
- A control is navigation OR action, never both: tabs switch tables, buttons act.
- One primary button per view. Edit, retire and restore on the rows are quiet; Save is primary only
  while something is being edited.
- One record open at a time in each table.
- Link color only on real links; alarm color only on what failed. Out of use is muted, never red.
- Pagination and sorting parameters (`page`, `pageSize`, `sortBy`) are wiring: they NEVER render
  as form fields. With one page of records there is no pager.
- Danger style is reserved for genuinely destructive actions, at most one per surface, always
  behind a confirmation that names the record. Taking out of use is not destructive. When the definition brings a confirmation molecule, use it for the actions on a record, on the row itself; otherwise the browser's own dialog is acceptable. The text names the record and the consequence.
- Contract-internal vocabulary (displayHint values, intent ids, state keys, bff names) is never
  rendered as visible text, heading or label.

## On mobile

Same experience, translated to a narrow fluid column (about 390px, still usable at 360px and 430px).
This section applies only when the page's device is `mobile`; on desktop, ignore it.
Everything above holds: one table at a time, each with its own "New" and actions, the confirmations,
feedback and disciplines. Editing on the row does not, because a row of inputs does not fit a phone.
Where this section and the layout described above differ, this section wins on mobile.

- **Every table edits in the record form**, whatever its size: tapping "Edit" opens that same form in
  the place of the list; "New" opens it empty.
- **The table becomes a list of rows**: identity first, then one or two facts and the status, with
  the row actions at the foot of each row.
- **The form takes one field per line**, with Save at the bottom where the thumb reaches. Back
  returns to the same tab and the same place in the list.
- **Tabs stay on one line** when the tables fit; with more tables than fit, one labeled selector
  names the current table and opens the list of tables.
- **Touch**: every target is at least 44px high; nothing depends on hover.

Mobile attention hierarchy: 1. the records of the current table, 2. the open form and its Save,
3. "New", 4. the switch between tables.

Forbidden on mobile:
- a row of inputs or a wide table;
- the list and the form on screen at the same time;
- two tables stacked in one long page;
- any horizontal scroll.

## Forbidden

- One panel or form that serves two tables, or a side panel beside the list — the panel is the
  `compactCrudTable` experience.
- Stacking the tables one below the other when there are two or more.
- A grid with many cells or rows open at once and pending marks — that is `inlineGridEdit`.
- Cards with switches in place of the table — that is `groupedCardList`.
- Retire or restore away from the row it acts on, or appearing only after the row is selected.
- "New" missing from an empty table, or one "New" for all tables.
- Closing the row or the form before the server answers, or losing typed values on failure.

## Signals (how to check the generated page)

1. **S1 one table at a time:** with two or more base tables, tabs switch between them and only one
   list is visible; with one table there are no tabs.
2. **S2 own New:** each table has its own create control, named after its record, visible also when
   the list is empty (wherever the contract declares create).
3. **S3 size rule:** on desktop, a table with up to four simple fields edits on its row; a larger
   one opens a form in place of its list. On mobile, every table opens the form.
4. **S4 actions on the row:** retire and restore are on the row they act on, without selecting it
   first (wherever the contract declares them).
5. **S5 safe save:** a failed save leaves the row or form open with the typed values and the reason.

## Molecule rules

```json
{
  "axes": { "recordsView": "table", "validation": "inline-below", "feedback": "inline" },
  "groups": { "prefer": ["groupViewTable", "groupTriggerAction"], "forbid": ["groupViewCard"] }
}
```
