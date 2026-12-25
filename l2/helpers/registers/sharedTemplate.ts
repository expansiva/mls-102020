/// <mls fileReference="_102020_/l2/helpers/registers/sharedTemplate.ts" enhancement="_blank"/>

// The fixed program of the common part of a register page (l2_d2_409 s3): state and requests of each register.
// `sharedSource.ts` puts the names and the description around it; nothing here changes from page to page.
// String.raw: no backtick and no dollar-brace inside.

export const REGISTER_SHARED_PROGRAM = String.raw`export type RegisterValue = string | number | boolean | null | string[] | { [key: string]: RegisterValue };
export type RegisterValues = { [key: string]: RegisterValue };
export type RegisterRow = { id: string; version: number; inUse?: boolean; values: RegisterValues; labels?: { [key: string]: string } };
export type RegisterOption = { id: string; label: string };
export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';
export type ErrorState = { code: string; message: string; key?: string; details?: { name: string } } | null;
export type InUseFilter = 'all' | 'inUse' | 'notInUse';
export type RegisterField = { key: string; widget: string; required: boolean; default?: string | number | boolean; numeric?: boolean; fields?: RegisterField[] };
export type RegisterSetup = {
  kind: 'crud' | 'crudDeactivate';
  display: string;
  fields: RegisterField[];
  /** the fields the list is filtered by, filled in or only seen */
  filters: RegisterField[];
  routes: {
    list: RegisterRoute; create: RegisterRoute; update: RegisterRoute;
    deactivate?: RegisterRoute; reactivate?: RegisterRoute; delete?: RegisterRoute; options?: RegisterRoute;
  };
};
export type RegisterAction = 'deactivate' | 'reactivate' | 'delete';
export type RegisterState = {
  status: RequestStatus;
  error: ErrorState;
  items: RegisterRow[];
  total: number;
  page: number;
  pageSize: number;
  currency: string | null;
  search: string;
  filters: { [key: string]: string };
  inUse: InUseFilter;
  /** '' nothing open, 'new' or the id of the record: the value of .editingRows */
  editing: string;
  draft: RegisterValues | null;
  original: RegisterValues | null;
  version: number;
  /** the row the last save belongs to ('new' or an id), and how it went */
  saveKey: string;
  saveStatus: RequestStatus;
  saveError: ErrorState;
  /** someone else changed the open record: offer reloadRecord; with nothing open, it left this page of the list */
  changed: boolean;
  /** the row being deactivated, reactivated or deleted: its buttons stay locked */
  acting: string;
  actionError: { id: string; code: string; message: string; details?: { name: string } } | null;
  reused: boolean;
  /** the record as the server answered the last save, until another is opened */
  savedRow: RegisterRow | null;
  /** records included in this visit: a screen can tell that a new one went in */
  options: { [path: string]: RegisterOption[] };
};

type Reply<T> = { ok: boolean; data: T | null; error: { code: string; message: string; details?: unknown } | null };
type ListOutput = { items: RegisterRow[]; page: number; pageSize: number; total: number; currency?: string };

const PAGE_SIZE = 20;
const WRITE_TIMEOUT_MS = 30000;

function emptyState(): RegisterState {
  return {
    status: 'idle', error: null, items: [], total: 0, page: 1, pageSize: PAGE_SIZE, currency: null,
    search: '', filters: {}, inUse: 'all', editing: '', draft: null, original: null, version: 0,
    saveKey: '', saveStatus: 'idle', saveError: null, changed: false, acting: '', actionError: null, reused: false, savedRow: null, options: {},
  };
}

/** The value as the server takes it: money is text, several values are a list, empty is null. */
function clean(field: RegisterField, raw: unknown): RegisterValue {
  if (field.fields) {
    const inside = (raw ?? {}) as { [key: string]: unknown };
    const out: RegisterValues = {};
    for (const child of field.fields) out[child.key] = clean(child, inside[child.key]);
    // an optional object with only "no" and blanks inside was not filled in: its required yes-or-no starts as "no"
    return Object.values(out).every(value => value === null || (!field.required && value === false)) ? null : out;
  }
  if (raw === null || raw === undefined) return null;
  if (field.widget === 'boolean') return raw === true || raw === 'true';
  if (field.widget === 'multiSelect') {
    const list = (Array.isArray(raw) ? raw.map(String) : String(raw).split(',')).map(item => item.trim()).filter(Boolean);
    return list.length ? (field.numeric ? list.map(Number) as unknown as string[] : list) : null;
  }
  const text = String(raw);
  if (!text.trim()) return null;
  if (field.numeric) return Number(text);
  if (field.widget === 'integer' || field.widget === 'number' || field.widget === 'money') {
    if (!Number.isFinite(Number(text))) return null;
    return field.widget === 'money' ? text : Number(text);
  }
  // the molecule gives the person's own time, with no zone: the server takes ISO
  if (field.widget === 'datetime') {
    const at = new Date(text);
    return Number.isNaN(at.getTime()) ? text : at.toISOString();
  }
  return text;
}

/** ISO → the person's own time, as the molecule takes it. */
function localTime(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  const two = (part: number) => String(part).padStart(2, '0');
  return at.getFullYear() + '-' + two(at.getMonth() + 1) + '-' + two(at.getDate())
    + 'T' + two(at.getHours()) + ':' + two(at.getMinutes()) + ':' + two(at.getSeconds());
}

function cleanAll(fields: RegisterField[], draft: RegisterValues): RegisterValues {
  const out: RegisterValues = {};
  for (const field of fields) out[field.key] = clean(field, draft[field.key]);
  return out;
}

/** Every key the screen knows in this field, as null. */
function nulls(field: RegisterField): RegisterValue {
  return field.fields ? Object.fromEntries(field.fields.map(child => [child.key, nulls(child)])) : null;
}

/** The field with each value as it would be sent, to tell what the person changed: '10.50' is '10.5', '' is null. */
function seen(field: RegisterField, raw: unknown): unknown {
  if (field.fields) return field.fields.map(child => seen(child, (raw as { [key: string]: unknown } | null | undefined)?.[child.key]));
  const value = clean(field, raw);
  return field.widget === 'money' && value !== null ? Number(value) : value;
}

function untouched(field: RegisterField, raw: unknown, had: unknown): boolean {
  return JSON.stringify(seen(field, raw)) === JSON.stringify(seen(field, had));
}

/**
 * The value of a new record. An optional object the person did not touch goes as null, whatever it was born with (a
 * date, a default): opened is the draft as it opened.
 */
function created(field: RegisterField, raw: unknown, opened: unknown): RegisterValue {
  if (!field.fields) return clean(field, raw);
  if (!field.required && untouched(field, raw, opened)) return null;
  const inside = (raw ?? {}) as { [key: string]: unknown };
  const out: RegisterValues = {};
  for (const child of field.fields) out[child.key] = created(child, inside[child.key], (opened as RegisterValues | null | undefined)?.[child.key]);
  return Object.values(out).every(value => value === null || (!field.required && value === false)) ? null : out;
}

/**
 * No required field left empty. What the person did not touch does not count: when correcting, a field of the record,
 * or an object, that was already like that; in a new record, an optional object still as it opened. original is the
 * record as it opened.
 */
function complete(fields: RegisterField[], draft: RegisterValues, original: RegisterValues | null, creating: boolean): boolean {
  const filled = (field: RegisterField, raw: unknown, had: unknown, top: boolean): boolean => {
    const skips = creating ? !!field.fields && !field.required : top || !!field.fields;
    if (skips && untouched(field, raw, had)) return true;
    if (clean(field, raw) === null) return !field.required;
    return !field.fields || field.fields.every(child => filled(child, (raw as RegisterValues | null)?.[child.key], (had as RegisterValues | null | undefined)?.[child.key], false));
  };
  return fields.every(field => filled(field, draft[field.key], original?.[field.key], true));
}

/** The value as it came in the list, in each key the screen knows. */
function asCame(field: RegisterField, stored: unknown): RegisterValue {
  if (!field.fields) return (stored ?? null) as RegisterValue;
  const inside = (stored ?? {}) as { [key: string]: unknown };
  return Object.fromEntries(field.fields.map(child => [child.key, asCame(child, inside[child.key])]));
}

/**
 * The value of a correction: an object is never null, so that what the server keeps inside it and this screen does not
 * show stays; an object seen as empty goes with null in each key the screen knows. The "no" of a yes-or-no
 * stays "no" where the server had a value (stored: the record as it came in the list). An optional object the person
 * did not touch goes as it came: nothing goes away by itself. One the person left empty, with a required field (not a
 * yes-or-no) empty, is being emptied: every key goes null, or the server would ask for that field.
 */
function corrected(field: RegisterField, raw: unknown, stored: unknown): RegisterValue {
  if (!field.fields) return clean(field, raw);
  const inside = (raw ?? {}) as { [key: string]: unknown };
  const empty = clean(field, raw) === null;
  const out: RegisterValues = {};
  if (!field.required && untouched(field, raw, stored)) return asCame(field, stored);
  if (empty && !field.required && field.fields.some(child => child.required && child.widget !== 'boolean'
    && clean(child, inside[child.key]) === null)) return nulls(field);
  for (const child of field.fields) {
    const had = (stored as { [key: string]: unknown } | null | undefined)?.[child.key];
    if (child.fields || !empty) out[child.key] = corrected(child, inside[child.key], had);
    else out[child.key] = had !== null && had !== undefined && clean(child, inside[child.key]) === false ? false : null;
  }
  return out;
}

/** '10.50' and '10.5' are the same money. */
function comparable(fields: RegisterField[], draft: RegisterValues): string {
  const one = (field: RegisterField, value: RegisterValue): unknown => {
    if (value === null) return null;
    if (field.fields) return field.fields.map(child => one(child, (value as RegisterValues)[child.key] ?? null));
    return field.widget === 'money' ? Number(value) : value;
  };
  const values = cleanAll(fields, draft);
  return JSON.stringify(fields.map(field => one(field, values[field.key] ?? null)));
}

/** default 'now' of a date or a date and time: the moment the new record opens, to the minute. */
function born(field: RegisterField): RegisterValue {
  if (field.default !== 'now' || (field.widget !== 'date' && field.widget !== 'datetime')) return field.default ?? null;
  const at = new Date();
  at.setSeconds(0, 0);
  return field.widget === 'date' ? localTime(at.toISOString()).slice(0, 10) : at.toISOString();
}

function blank(fields: RegisterField[]): RegisterValues {
  const out: RegisterValues = {};
  for (const field of fields) {
    out[field.key] = field.fields ? blank(field.fields)
      : born(field) ?? (field.widget === 'boolean' && field.required ? false : null);
  }
  return out;
}

function findField(fields: RegisterField[], path: string): RegisterField | undefined {
  const [head, ...rest] = path.split('.');
  const field = fields.find(item => item.key === head);
  return rest.length ? findField(field?.fields ?? [], rest.join('.')) : field;
}

function readPath(values: RegisterValues | null, path: string): RegisterValue {
  return path.split('.').reduce<RegisterValue>((value, key) => (value as RegisterValues | null)?.[key] ?? null, values);
}

function writePath(values: RegisterValues, path: string, value: RegisterValue): RegisterValues {
  const [head = '', ...rest] = path.split('.');
  return { ...values, [head]: rest.length ? writePath((values[head] ?? {}) as RegisterValues, rest.join('.'), value) : value };
}

function unexpected(name: string): NonNullable<Reply<unknown>['error']> {
  return { code: 'client.unexpected', message: '', details: { name } };
}

function failure(error: Reply<unknown>['error']): NonNullable<ErrorState> {
  const { code, message, details } = error ?? unexpected('unknown');
  const { key, name } = (details ?? {}) as { key?: string; name?: string };
  return { code, message, ...(key ? { key } : {}), ...(code === 'client.unexpected' && name ? { details: { name } } : {}) };
}

async function call<T>(route: RegisterRoute, input: unknown, timeoutMs?: number): Promise<Reply<T>> {
  try {
    // silent: the button of the row shows the wait; a page-wide blocking call would share one answer between rows
    const reply = await execBff<T>(route, input, { mode: 'silent', ...(timeoutMs ? { timeoutMs } : {}) });
    return reply.ok && !reply.data ? { ok: false, data: null, error: unexpected('emptyResponse') } : reply;
  } catch (error: unknown) {
    return { ok: false, data: null, error: unexpected(error instanceof Error ? error.name : 'unknown') };
  }
}

export class __CLASS__ extends StateLitElement {
  /** state of each register of the page, by entity */
  @property({ attribute: false }) tables: { [entity: string]: RegisterState } = emptyTables();
  /** state scenary — the register on screen; '' is the list of registers */
  @property({ attribute: false }) scenary = '';

  private visit = 0;
  private listSequence: { [entity: string]: number } = {};
  private optionSequence: { [slot: string]: number } = {};
  private readonly onPopState = (): void => {
    if (window.location.pathname.endsWith(PATH_END)) this.startVisit();
  };

  public connectedCallback(): void {
    super.connectedCallback();
    for (const key of STATE_KEYS) {
      const value: unknown = getState(key);
      if (value !== undefined) this.assignState(key, value);
    }
    subscribe([...STATE_KEYS], this);
    window.addEventListener('popstate', this.onPopState);
    if (wasRebuiltByStudio(this)) this.resume();
    else this.startVisit();
  }

  public disconnectedCallback(): void {
    this.visit += 1;
    window.removeEventListener('popstate', this.onPopState);
    unsubscribe([...STATE_KEYS], this);
    super.disconnectedCallback();
  }

  public handleIcaStateChange(key: string, value: any): void {
    if (!STATE_KEYS.includes(key)) {
      super.handleIcaStateChange(key, value);
      return;
    }
    if (value !== undefined) this.assignState(key, value);
  }

  private assignState(key: string, value: any): void {
    const member = key.slice(STATE_PREFIX.length);
    if (member === 'scenary') this.scenary = value;
    else {
      const entity = Object.keys(STATE_NAMES).find(name => STATE_NAMES[name] === member)!;
      this.tables = { ...this.tables, [entity]: value };
    }
  }

  // ---- what a screen may replace ----

  /** the register shown on arrival; '' when the screen starts on the list of registers */
  protected initialRegister(): string {
    return Object.keys(REGISTERS)[0] ?? '';
  }
  /** this screen edits this register in the row */
  protected inlineForm(_entity: string): boolean {
    return false;
  }
  protected leaveQuestion(): string {
    return '';
  }
  protected reactivateQuestion(_name: string): string {
    return '';
  }
  protected askLeave(): boolean {
    return window.confirm(this.leaveQuestion());
  }
  protected askReactivate(name: string): boolean | Promise<boolean> {
    return window.confirm(this.reactivateQuestion(name));
  }

  // ---- reading ----

  public table(entity: string): RegisterState {
    return this.tables[entity] ?? emptyState();
  }
  public isDirty(entity: string): boolean {
    const state = this.table(entity);
    const fields = REGISTERS[entity]?.fields ?? [];
    return !!state.draft && !!state.original && comparable(fields, state.draft) !== comparable(fields, state.original);
  }
  public canSave(entity: string): boolean {
    const state = this.table(entity);
    const fields = REGISTERS[entity]?.fields ?? [];
    return state.saveStatus !== 'loading' && !!state.draft && this.isDirty(entity) && complete(fields, state.draft, state.original, state.editing === 'new');
  }
  /** decimal places of the money of the list's currency */
  public moneyDecimals(entity: string): number {
    return moneyScale(this.table(entity).currency ?? undefined);
  }
  /** the value of a field of the open record as its molecule takes it; path is 'key' or 'key.inside' */
  public inputValue(entity: string, path: string): string | number | boolean | null {
    const field = findField(REGISTERS[entity]?.fields ?? [], path);
    const value = readPath(this.table(entity).draft, path);
    if (field?.widget === 'boolean') return value === true || value === 'true';
    if (field?.widget === 'integer' || field?.widget === 'number' || field?.widget === 'money') {
      return value === null || value === '' ? null : Number(value);
    }
    if (field?.widget === 'datetime' && value) return localTime(String(value));
    if (Array.isArray(value)) return value.join(',');
    return value === null ? '' : String(value);
  }

  // ---- moving around: false means "stay", and the screen calls preventDefault ----

  /** change the register on screen */
  public setScenario(value: string): boolean {
    const current = this.scenary;
    if (value === current) return true;
    // what was typed goes only after asking. A record form leaves the record, and its table goes back to the list;
    // a row and a new record stay open in the hidden table, with what was there before.
    if (current) {
      const state = this.table(current);
      if (state.saveStatus === 'loading') return false;
      if (this.isDirty(current)) {
        if (!this.askLeave()) return false;
        if (!this.inlineForm(current) && state.editing !== 'new') this.close(current);
        else this.patch(current, { draft: { ...state.original! }, saveKey: '', saveStatus: 'idle', saveError: null, changed: false });
      }
    }
    this.publishScenary(value);
    if (value && this.table(value).status === 'idle') void this.load(value);
    return true;
  }

  /** open a record to correct it (edit, or rowAction open) */
  public edit(entity: string, id: string): boolean {
    const state = this.table(entity);
    if (state.editing === id) return true;
    // the page cannot close a new row from outside: the person uses its Save or Cancel
    if (state.editing === 'new' && this.inlineForm(entity)) return false;
    const row = state.items.find(item => item.id === id);
    if (!row || !this.leave(entity)) return false;
    this.open(entity, id, row.values, row.version);
    return true;
  }

  public beginNew(entity: string): boolean {
    if (this.table(entity).editing === 'new') return true;
    if (!this.leave(entity)) return false;
    this.open(entity, 'new', blank(REGISTERS[entity]?.fields ?? []), 0);
    return true;
  }

  /** Cancel, and Back of the record form; Cancel in the row does not ask */
  public cancel(entity: string): boolean {
    if (this.table(entity).saveStatus === 'loading') return false;
    if (!this.inlineForm(entity) && this.isDirty(entity) && !this.askLeave()) return false;
    this.close(entity);
    return true;
  }

  public changePage(entity: string, page: number): boolean {
    if (!this.leaveForList(entity)) return false;
    void this.load(entity, page);
    return true;
  }
  public search(entity: string, text: string): boolean {
    if (text === this.table(entity).search) return true;
    if (!this.leaveForList(entity)) return false;
    this.patch(entity, { search: text });
    void this.load(entity, 1);
    return true;
  }
  public filter(entity: string, key: string, value: string): boolean {
    if (value === (this.table(entity).filters[key] ?? '')) return true;
    if (!this.leaveForList(entity)) return false;
    this.patch(entity, { filters: { ...this.table(entity).filters, [key]: value } });
    void this.load(entity, 1);
    return true;
  }
  public showInUse(entity: string, value: InUseFilter): boolean {
    if (value === this.table(entity).inUse) return true;
    if (!this.leaveForList(entity)) return false;
    this.patch(entity, { inUse: value });
    void this.load(entity, 1);
    return true;
  }

  /** what was typed in a field of the open record */
  public setValue(entity: string, path: string, value: unknown): void {
    const state = this.table(entity);
    const field = findField(REGISTERS[entity]?.fields ?? [], path);
    if (!state.draft || !field) return;
    const draft = writePath(state.draft, path, field.fields ? (value as RegisterValue) : clean(field, value));
    // typing while the save is out does not touch its status
    const failed = state.saveStatus === 'error' && state.saveError?.key === path;
    this.patch(entity, { draft, ...(failed ? { saveError: { ...state.saveError!, key: undefined } } : {}) });
  }

  // ---- requests ----

  public async load(entity: string, page: number = this.table(entity).page): Promise<void> {
    const setup = REGISTERS[entity];
    if (!setup) return;
    const visit = this.visit;
    const sequence = (this.listSequence[entity] ?? 0) + 1;
    this.listSequence[entity] = sequence;
    const state = this.table(entity);
    // the choice is text on the screen and the server compares by equality: send it as the type of the field
    const filters = Object.fromEntries(setup.filters.filter(field => !!state.filters[field.key])
      .map(field => [field.key, clean(field, state.filters[field.key])]));
    this.patch(entity, { status: 'loading', error: null, page });
    const reply = await call<ListOutput>(setup.routes.list, {
      ...(state.search ? { search: state.search } : {}),
      ...(Object.keys(filters).length ? { filters } : {}),
      ...(setup.kind === 'crudDeactivate' ? { inUse: state.inUse } : {}),
      page,
      pageSize: PAGE_SIZE,
    });
    if (visit !== this.visit || sequence !== this.listSequence[entity]) return;
    if (!reply.ok || !reply.data) {
      this.patch(entity, { status: 'error', error: failure(reply.error) });
      return;
    }
    const data = reply.data;
    if (!data.items.length && page > 1 && data.total > 0) {
      await this.load(entity, page - 1);
      return;
    }
    this.patch(entity, {
      status: 'success', items: data.items, total: data.total, page: data.page, pageSize: data.pageSize, currency: data.currency ?? null,
    });
  }

  /**
   * The choices of a field that points at another record; a later search wins. A field inside an object goes by
   * its dotted path ('consent.by'), here as in the refusal's key and in the keys of labels.
   */
  public async loadOptions(entity: string, path: string, search = ''): Promise<void> {
    const route = REGISTERS[entity]?.routes.options;
    if (!route) return;
    const visit = this.visit;
    const slot = entity + '.' + path;
    const sequence = (this.optionSequence[slot] ?? 0) + 1;
    this.optionSequence[slot] = sequence;
    const reply = await call<{ items: RegisterOption[] }>(route, { key: path, ...(search ? { search } : {}) });
    if (visit !== this.visit || sequence !== this.optionSequence[slot] || !reply.ok || !reply.data) return;
    this.patch(entity, { options: { ...this.table(entity).options, [path]: reply.data.items } });
  }

  /** create or correct the open record; a second call while the first is out sends nothing */
  public async save(entity: string): Promise<void> {
    const setup = REGISTERS[entity];
    if (!setup || !this.canSave(entity)) return;
    const state = this.table(entity);
    const key = state.editing;
    const values = key === 'new' ? Object.fromEntries(setup.fields.map(field => [field.key, created(field, state.draft![field.key], state.original?.[field.key])]))
      : Object.fromEntries(setup.fields.map(field => [field.key, corrected(field, state.draft![field.key], state.original?.[field.key])]));
    const visit = this.visit;
    this.patch(entity, { saveKey: key, saveStatus: 'loading', saveError: null, changed: false, reused: false });
    if (key === 'new') {
      const reply = await call<{ item: RegisterRow; reused: boolean }>(setup.routes.create, { values }, WRITE_TIMEOUT_MS);
      if (visit !== this.visit) return;
      if (reply.ok && reply.data) {
        this.saved(entity, { reused: reply.data.reused, savedRow: reply.data.item });
        await this.load(entity);
      } else if (reply.error?.code === 'REGISTER_ALREADY_HERE') {
        await this.alreadyHere(entity, reply.error);
      } else {
        this.patch(entity, { saveStatus: 'error', saveError: failure(reply.error) });
      }
      return;
    }
    const reply = await call<{ item: RegisterRow }>(setup.routes.update, { id: key, version: state.version, values }, WRITE_TIMEOUT_MS);
    if (visit !== this.visit) return;
    if (!reply.ok || !reply.data) {
      this.patch(entity, { saveStatus: 'error', saveError: failure(reply.error), changed: reply.error?.code === 'REGISTER_CHANGED' });
      return;
    }
    this.replaceRow(entity, reply.data.item);
    this.saved(entity, { savedRow: reply.data.item });
    this.reloadIfLoading(entity);
  }

  /** after REGISTER_CHANGED: read the list again and put the current record in the open one */
  public async reloadRecord(entity: string): Promise<void> {
    const id = this.table(entity).editing;
    const visit = this.visit;
    await this.load(entity);
    const state = this.table(entity);
    if (visit !== this.visit || state.editing !== id || state.status !== 'success') return;
    const row = state.items.find(item => item.id === id);
    if (!row) {
      // there is no reading of one record: close, and keep 'changed' so the screen says why
      this.close(entity);
      this.patch(entity, { changed: true });
      return;
    }
    this.open(entity, id, row.values, row.version);
  }

  public deactivate(entity: string, id: string): Promise<void> {
    return this.act(entity, id, 'deactivate');
  }
  public reactivate(entity: string, id: string): Promise<void> {
    return this.act(entity, id, 'reactivate');
  }
  public deleteRecord(entity: string, id: string): Promise<void> {
    return this.act(entity, id, 'delete');
  }

  private async act(entity: string, id: string, action: RegisterAction): Promise<void> {
    const route = REGISTERS[entity]?.routes[action];
    const state = this.table(entity);
    const row = state.items.find(item => item.id === id);
    if (!route || !row || state.acting) return;
    const visit = this.visit;
    this.patch(entity, { acting: id, actionError: null, reused: false, savedRow: null });
    const reply = await call<{ item?: RegisterRow }>(route, { id, version: row.version }, WRITE_TIMEOUT_MS);
    if (visit !== this.visit) return;
    if (!reply.ok || !reply.data) {
      const { key: _key, ...error } = failure(reply.error);
      const { code } = error;
      this.patch(entity, { acting: '', actionError: { id, ...error } });
      if (code === 'REGISTER_CHANGED') await this.load(entity);
      return;
    }
    this.patch(entity, { acting: '' });
    if (action === 'delete') {
      if (this.table(entity).editing === id) this.close(entity);
      await this.load(entity);
      return;
    }
    const item = reply.data.item!;
    this.replaceRow(entity, item);
    if (this.table(entity).editing === id) this.patch(entity, { version: item.version });
    this.reloadIfLoading(entity);
  }

  /** the organization's record already has the role here: out of use, offer to reactivate, with the save still out */
  private async alreadyHere(entity: string, error: NonNullable<Reply<unknown>['error']>): Promise<void> {
    const setup = REGISTERS[entity]!;
    const item = (error.details as { item?: RegisterRow } | undefined)?.item;
    const route = setup.routes.reactivate;
    const visit = this.visit;
    if (item && item.inUse === false && route) {
      const name = item.labels?.[setup.display] ?? String(item.values[setup.display] ?? '');
      const yes = await this.askReactivate(name);
      if (visit !== this.visit) return;
      if (yes) {
        const reply = await call<{ item: RegisterRow }>(route, { id: item.id, version: item.version }, WRITE_TIMEOUT_MS);
        if (visit !== this.visit) return;
        if (!reply.ok) {
          this.patch(entity, { saveStatus: 'error', saveError: failure(reply.error) });
          return;
        }
        this.saved(entity, { savedRow: reply.data!.item });
        await this.load(entity);
        return;
      }
    }
    this.patch(entity, { saveStatus: 'error', saveError: failure(error) });
  }

  private startVisit(): void {
    this.visit += 1;
    for (const [entity, state] of Object.entries(emptyTables())) this.publishTable(entity, state);
    const first = this.initialRegister();
    this.publishScenary(first);
    if (first) void this.load(first);
  }

  /** the Studio swapped the element: keep what was on screen; the answers of the old one are lost, so ask again */
  private resume(): void {
    for (const [entity, state] of Object.entries(this.tables)) {
      const lost = state.status === 'loading';
      if (state.saveStatus === 'loading' || state.acting) {
        this.patch(entity, { saveStatus: state.saveStatus === 'loading' ? 'idle' : state.saveStatus, acting: '' });
        void this.load(entity);
      } else if (lost || (entity === this.scenary && state.status === 'idle')) {
        void this.load(entity);
      }
    }
  }

  private open(entity: string, key: string, values: RegisterValues, version: number): void {
    this.patch(entity, {
      editing: key, draft: { ...values }, original: { ...values }, version,
      saveKey: '', saveStatus: 'idle', saveError: null, changed: false, actionError: null, reused: false, savedRow: null,
    });
  }

  private close(entity: string): void {
    this.patch(entity, { editing: '', draft: null, original: null, saveKey: '', saveStatus: 'idle', saveError: null, changed: false });
  }

  /** the status stays 'success' until the next open: the table closes its new row on seeing it */
  private saved(entity: string, extra: Partial<RegisterState>): void {
    this.patch(entity, { editing: '', draft: null, original: null, saveStatus: 'success', saveError: null, changed: false, ...extra });
  }

  /** may the open record be dropped? asks only when something was typed */
  private leave(entity: string): boolean {
    const state = this.table(entity);
    if (state.saveStatus === 'loading') return false;
    if (this.isDirty(entity) && !this.askLeave()) return false;
    if (state.editing) this.close(entity);
    return true;
  }

  /** the new row of the inline table stays where it is when only the list changes: nothing to drop */
  private leaveForList(entity: string): boolean {
    const state = this.table(entity);
    if (state.saveStatus !== 'loading' && state.editing === 'new' && this.inlineForm(entity)) return true;
    return this.leave(entity);
  }

  private replaceRow(entity: string, row: RegisterRow): void {
    this.patch(entity, { items: this.table(entity).items.map(item => item.id === row.id ? row : item) });
  }

  /** a list asked before a write would bring the old row back: ask again, and the older answer is dropped */
  private reloadIfLoading(entity: string): void {
    if (this.table(entity).status === 'loading') void this.load(entity);
  }

  private patch(entity: string, change: Partial<RegisterState>): void {
    this.publishTable(entity, { ...this.table(entity), ...change });
  }

  private publishTable(entity: string, state: RegisterState): void {
    this.tables = { ...this.tables, [entity]: state };
    setState(STATE_PREFIX + STATE_NAMES[entity], state);
  }

  private publishScenary(value: string): void {
    this.scenary = value;
    setState(STATE_PREFIX + 'scenary', value);
  }
}
`;
