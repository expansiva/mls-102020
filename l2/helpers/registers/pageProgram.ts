/// <mls fileReference="_102020_/l2/helpers/registers/pageProgram.ts" enhancement="_blank"/>

// The fixed program of the screen of registers (l2_d2_409 s4, s5). `pageSource.ts` puts the names, the catalogue
// and only the pieces the register needs (each molecule tag written must be one of the page's).
// String.raw cannot hold a backtick nor a dollar-brace: here they are written ´ and §{.

const code = (text: string): string => text.replace(/´/gu, '`').replace(/§\{/gu, '${');

/** What the control of each widget renders; `bind` is a RegisterBind. */
export const REGISTER_PAGE_CONTROLS = {
  text: code(String.raw`
      case 'text':
        return html´<groupentertext--ml-enter-text .maxLength=§{field.maxLength ?? null} .value=§{String(bind.value ?? '')} .error=§{bind.error} .required=§{field.required}
          @input=§{(e: CustomEvent<{ value: string }>) => { if (bind.live) bind.set(e.detail.value, e.currentTarget); }}
          @change=§{(e: CustomEvent<{ value: string }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupentertext--ml-enter-text>´;`),
  multiline: code(String.raw`
      case 'multiline':
        return html´<groupentertext--ml-multiline-text .maxLength=§{field.maxLength ?? null} .value=§{String(bind.value ?? '')} .rows=§{3} .error=§{bind.error} .required=§{field.required}
          @input=§{(e: CustomEvent<{ value: string }>) => { if (bind.live) bind.set(e.detail.value, e.currentTarget); }}
          @change=§{(e: CustomEvent<{ value: string }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupentertext--ml-multiline-text>´;`),
  // integer and number share the molecule; only the places shown are the ones the value has
  number: code(String.raw`
      case 'integer':
      case 'number':
        return html´<groupenternumber--ml-number-input .locale=§{this.locale} .decimals=§{field.widget === 'integer' ? 0 : places(bind.value)}
          .value=§{typeof bind.value === 'number' ? bind.value : null} .error=§{bind.error} .required=§{field.required}
          @input=§{(e: CustomEvent<{ value: number | null }>) => { if (bind.live) bind.set(e.detail.value, e.currentTarget); }}
          @change=§{(e: CustomEvent<{ value: number | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupenternumber--ml-number-input>´;`),
  // the currency is the one of the list, never the language's; without it, no symbol
  money: code(String.raw`
      case 'money': {
        const currency = this.table(bind.entity).currency;
        const amount = typeof bind.value === 'number' ? bind.value : null;
        const typed = (e: CustomEvent<{ value: number | null }>) => { if (bind.live) bind.set(e.detail.value, e.currentTarget); };
        const chosen = (e: CustomEvent<{ value: number | null }>) => bind.set(e.detail.value, e.currentTarget);
        return currency
          ? html´<groupentermoney--ml-currency-input .currency=§{currency} .locale=§{this.locale} .decimals=§{this.moneyDecimals(bind.entity)}
              .value=§{amount} .error=§{bind.error} .required=§{field.required} @input=§{typed} @change=§{chosen}>§{label}</groupentermoney--ml-currency-input>´
          : html´<groupentermoney--ml-currency-input .showSymbol=§{false} .locale=§{this.locale} .decimals=§{this.moneyDecimals(bind.entity)}
              .value=§{amount} .error=§{bind.error} .required=§{field.required} @input=§{typed} @change=§{chosen}>§{label}</groupentermoney--ml-currency-input>´;
      }`),
  boolean: code(String.raw`
      case 'boolean':
        return html´<groupenterboolean--ml-toggle-switch .value=§{bind.value === true} .error=§{bind.error}
          @change=§{(e: CustomEvent<{ value: boolean }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupenterboolean--ml-toggle-switch>´;`),
  date: code(String.raw`
      case 'date':
        return html´<groupenterdate--ml-date-picker .locale=§{this.locale} .value=§{bind.value ? String(bind.value) : null} .error=§{bind.error} .required=§{field.required}
          @change=§{(e: CustomEvent<{ value: string | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupenterdate--ml-date-picker>´;`),
  datetime: code(String.raw`
      case 'datetime':
        return html´<groupenterdatetime--ml-datetime-picker .locale=§{this.locale} .value=§{bind.value ? String(bind.value) : null} .error=§{bind.error} .required=§{field.required}
          @change=§{(e: CustomEvent<{ value: string | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}</groupenterdatetime--ml-datetime-picker>´;`),
  select: code(String.raw`
      case 'select':
        return html´<groupselectone--ml-select-dropdown .value=§{String(bind.value ?? '')} .error=§{bind.error} .required=§{field.required}
          @change=§{(e: CustomEvent<{ value: string | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}
          §{bind.empty ? html´<Item value="">§{bind.empty}</Item>´ : nothing}
          §{this.choices(field, bind).map(item => html´<Item value=§{item.id}>§{item.label}</Item>´)}
        </groupselectone--ml-select-dropdown>´;`),
  multiSelect: code(String.raw`
      case 'multiSelect':
        return html´<groupselectmany--ml-multi-select-dropdown .value=§{String(bind.value ?? '')} .error=§{bind.error} .required=§{field.required}
          @focus=§{() => { if (field.reference) void this.loadOptions(bind.entity, bind.path); }}
          @change=§{(e: CustomEvent<{ value: string }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}
          §{this.choices(field, bind).map(item => html´<Item value=§{item.id}>§{item.label}</Item>´)}
        </groupselectmany--ml-multi-select-dropdown>´;`),
  // the combobox filters by what is typed
  country: code(String.raw`
      case 'country': {
        const chosen = bind.value ? String(bind.value) : null;
        return html´<groupselectone--ml-combobox .value=§{chosen} .clearable=§{!field.required} .error=§{bind.error} .required=§{field.required}
          @change=§{(e: CustomEvent<{ value: string | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}
          §{countryChoices(this.locale, chosen).map(item => html´<Item value=§{item.id}>§{item.label}</Item>´)}
        </groupselectone--ml-combobox>´;
      }`),
  reference: code(String.raw`
      case 'reference':
        return html´<groupselectone--ml-combobox .value=§{bind.value ? String(bind.value) : null} .clearable=§{!field.required} .error=§{bind.error} .required=§{field.required}
          @focus=§{() => void this.loadOptions(bind.entity, bind.path)}
          @input=§{(e: CustomEvent<{ value: string }>) => void this.loadOptions(bind.entity, bind.path, e.detail.value)}
          @change=§{(e: CustomEvent<{ value: string | null }>) => bind.set(e.detail.value, e.currentTarget)}>§{label}
          §{this.choices(field, bind).map(item => html´<Item value=§{item.id}>§{item.label}</Item>´)}
        </groupselectone--ml-combobox>´;`),
};

export const REGISTER_PAGE_SEARCH = code(String.raw`
      §{screen.search ? html´<groupsearchcontent--ml-search-bar class="grow" .value=§{state.search} .placeholder=§{this.msg.search}
        @search=§{(e: CustomEvent<{ query: string }>) => this.typedSearch(entity, e.currentTarget, e.detail.query)}
        @change=§{(e: CustomEvent<{ value: string | null }>) => this.typedSearch(entity, e.currentTarget, e.detail.value ?? '')}
        @clear=§{(e: CustomEvent) => this.typedSearch(entity, e.currentTarget, '')}></groupsearchcontent--ml-search-bar>´ : nothing}`);

export const REGISTER_PAGE_IN_USE = code(String.raw`
      §{screen.kind === 'crudDeactivate' ? html´<groupselectone--ml-segmented-control .value=§{state.inUse}
        @change=§{(e: CustomEvent<{ value: InUseFilter }>) => {
          if (!this.showInUse(entity, e.detail.value)) (e.currentTarget as HTMLElement & { value: string }).value = this.table(entity).inUse;
        }}>
        <Item value="all">§{this.msg.all}</Item>
        <Item value="inUse">§{this.msg.inUse}</Item>
        <Item value="notInUse">§{this.msg.outOfUse}</Item>
      </groupselectone--ml-segmented-control>´ : nothing}`);

/** ISO 3166-1, two letters: only a screen with a country field carries them. */
export const REGISTER_PAGE_COUNTRIES = code(String.raw`const COUNTRY_CODES = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '
  + 'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR '
  + 'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '
  + 'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ '
  + 'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW '
  + 'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ '
  + 'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');

const COUNTRY_LISTS: { [locale: string]: { id: string; label: string }[] } = {};

/** every country by its name in the language of the person, in order; a code of before comes as it is */
function countryChoices(locale: string, chosen: string | null): { id: string; label: string }[] {
  const all = COUNTRY_LISTS[locale] ??= COUNTRY_CODES.map(id => ({ id, label: countryName(locale, id) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale || 'en'));
  return chosen && !COUNTRY_CODES.includes(chosen) ? [{ id: chosen, label: chosen }, ...all] : all;
}
`);

/** The row action that takes a record out, discreet in the row, with its question in the window that brings its own button. */
const confirmed = (name: 'deactivate' | 'delete', confirm: string, call: string): string => code(String.raw`
      <RowAction action="` + name + String.raw`" when="view"><span>
        <groupnotifyuser--ml-alert-modal type="warning">
          <Trigger><grouptriggeraction--ml-button-standard data-variant="ghost" .disabled=§{!!state.acting} .loading=§{state.acting === row.id}>
            <Label>§{this.msg.` + name + String.raw`}</Label></grouptriggeraction--ml-button-standard></Trigger>
          <Title>§{this.msg.` + name + String.raw`}</Title>
          <Message>§{this.text(entity + '.confirm')}</Message>
          <Action>
            <grouptriggeraction--ml-button-standard data-variant="ghost"><Label>§{this.msg.cancel}</Label></grouptriggeraction--ml-button-standard>
            <grouptriggeraction--ml-button-standard` + confirm + String.raw` @action=§{() => void this.` + call + String.raw`(entity, row.id)}><Label>§{this.msg.` + name + String.raw`}</Label></grouptriggeraction--ml-button-standard>
          </Action>
        </groupnotifyuser--ml-alert-modal></span></RowAction>`);

export const REGISTER_PAGE_REMOVAL = {
  crud: code(String.raw`
      §{screen.kind === 'crud' ? html´`) + confirmed('delete', ' data-variant="danger"', 'deleteRecord') + code(String.raw`´ : nothing}`),
  crudDeactivate: code(String.raw`
      §{screen.kind !== 'crudDeactivate' ? nothing : row.inUse === false
        ? html´<RowAction action="reactivate" when="view"><span><grouptriggeraction--ml-button-standard data-variant="ghost" .disabled=§{!!state.acting} .loading=§{state.acting === row.id}>
            <Label>§{this.msg.reactivate}</Label></grouptriggeraction--ml-button-standard></span></RowAction>´
        : html´`) + confirmed('deactivate', '', 'deactivate') + code(String.raw`´}`),
};

/** One per form of table used: the tag of a molecule is literal in a template. */
export const REGISTER_PAGE_TABLE = `  private __METHOD__(entity: string, state: RegisterState) {
    const screen = SCREENS[entity]!;
    return html\`<__TABLE__
      .editingRows=\${state.editing === 'new' ? '' : state.editing}
      .page=\${state.page} .pageSize=\${state.pageSize} .totalItems=\${state.total}
      .loading=\${state.status === 'loading'}
      @newRecord=\${(e: CustomEvent) => { if (e.target !== e.currentTarget) return; if (!this.beginNew(entity)) e.preventDefault(); }}
      @edit=\${(e: CustomEvent<{ key: string }>) => { if (e.target !== e.currentTarget) return; if (!this.edit(entity, e.detail.key)) e.preventDefault(); }}
      @save=\${(e: CustomEvent) => { if (e.target !== e.currentTarget) return; void this.save(entity); }}
      @cancel=\${(e: CustomEvent) => { if (e.target !== e.currentTarget) return; if (!this.cancel(entity)) e.preventDefault(); }}
      @pageChange=\${(e: CustomEvent<{ page: number }>) => { if (e.target !== e.currentTarget) return; if (!this.changePage(entity, e.detail.page)) e.preventDefault(); }}
      @rowAction=\${(e: CustomEvent<{ key: string; action: string }>) => {
        if (e.target !== e.currentTarget) return;
        if (e.detail.action === 'open') this.edit(entity, e.detail.key);
        if (e.detail.action === 'reactivate') void this.reactivate(entity, e.detail.key);
      }}>
      <TableCaption><RowAction action="new"><span>\${state.editing
        ? html\`<grouptriggeraction--ml-button-standard data-variant="ghost"><Label>\${this.text(entity + '.add')}</Label></grouptriggeraction--ml-button-standard>\`
        : html\`<grouptriggeraction--ml-button-standard><Label>\${this.text(entity + '.add')}</Label></grouptriggeraction--ml-button-standard>\`}</span></RowAction></TableCaption>
      <TableHeader><TableRow>
        \${this.columnsOf(entity).map(field => html\`<TableHead key=\${field.key}>\${this.text(entity + '.field.' + field.key) + this.headerMark(entity, field)}</TableHead>\`)}
        \${screen.kind === 'crudDeactivate' ? html\`<TableHead key="registerInUse">\${this.msg.inUse}</TableHead>\` : nothing}
      </TableRow></TableHeader>
      <TableBody>\${state.items.map(row => this.renderRow(entity, state, row))}</TableBody>
      <Empty><span>\${this.msg.empty}</span></Empty>
      <NewRecordRow key="new" save-status=\${state.saveKey === 'new' ? state.saveStatus : 'idle'}>
        \${this.renderNewContent(entity, state)}
        <RowActions>\${this.renderSaveActions(entity, state)}</RowActions>
      </NewRecordRow>
    </__TABLE__>\`;
  }
`;

export const REGISTER_PAGE_PROGRAM = code(String.raw`type RegisterBind = {
  entity: string;
  path: string;
  value: string | number | boolean | null;
  error: string;
  /** write while typing; a filter only when the choice is made */
  live: boolean;
  /** the name of the choice "none" of a list of values; '' has no such choice */
  empty: string;
  named: boolean;
  label: string;
  /** target: the molecule, to put its value back when the change is refused */
  set(value: unknown, target: EventTarget | null): void;
};

/** decimal places the number has, up to 3: 1.5 shows "1.5", never "1.500" */
function places(value: unknown): number {
  return typeof value === 'number' ? Math.min(3, (String(value).split('.')[1] ?? '').length) : 0;
}

function valueAt(values: RegisterValues | null | undefined, path: string): RegisterValue {
  return path.split('.').reduce<RegisterValue>((value, key) => (value as RegisterValues | null)?.[key] ?? null, values ?? null);
}

function allPaths(fields: ScreenField[], prefix = ''): string[] {
  return fields.flatMap(field => [prefix + field.key, ...allPaths(field.fields ?? [], prefix + field.key + '.')]);
}

/** what the person has to fill in carries it; a yes or no is born with a value */
function requiredMark(field: ScreenField): string {
  return field.required && field.widget !== 'boolean' ? ' *' : '';
}

/** these molecules draw the mark of §{'required'} beside their label themselves */
const SELF_MARKED = ['date', 'datetime', 'select'];

/** the name of a country in that language; what is no code with a name shows as it came */
function countryName(locale: string, value: string): string {
  try {
    return new Intl.DisplayNames([locale || 'en'], { type: 'region' }).of(value) ?? value;
  } catch {
    return value;
  }
}
__COUNTRIES__
/** the same tone as the borders of the tables; a design system without that token leaves the border with no color */
const BORDER = __BORDER__;

@customElement(TAG)
export class __CLASS__ extends __SHARED__ {
  private msg: PageMessageType = __DEFAULT_MESSAGE__;
  private locale = '';

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    this.locale = this.getMessageKey(pageMessages);
__BODY__
  }
__INITIAL__
  protected inlineForm(entity: string): boolean {
    return SCREENS[entity]?.inline ?? false;
  }
  protected leaveQuestion(): string {
    return this.msg.leaveQuestion;
  }
  protected reactivateQuestion(name: string): string {
    return this.msg.reactivateQuestion.replace('{name}', name);
  }

  private text(key: string): string {
    return (this.msg as { [key: string]: string })[key] ?? '';
  }

  /** edited in the row, a field has no label of its own: the header of its column says it */
  private headerMark(entity: string, field: ScreenField): string {
    const screen = SCREENS[entity]!;
    return screen.inline && screen.fields.some(item => item.key === field.key) ? requiredMark(field) : '';
  }

  private renderRegister(entity: string) {
    const state = this.table(entity);
    return html´§{this.renderTools(entity, state)}
      §{this.renderNotices(entity, state)}
      §{this.renderTable(entity, state)}´;
  }

  private typedSearch(entity: string, target: EventTarget | null, text: string): void {
    if (this.search(entity, text)) return;
    // the box of the search bar does not follow its value: write it back as a person would, and close its list
    const input = (target as HTMLElement).querySelector('input');
    if (!input) return;
    input.value = this.table(entity).search;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  }

  private renderTools(entity: string, state: RegisterState) {
    const screen = SCREENS[entity]!;
    // with the record form open, search and filters serve nothing on it
    return html´<div class=§{!screen.inline && state.editing ? 'hidden' : 'flex flex-wrap items-end gap-3'}>__SEARCH____IN_USE__
      §{screen.filters.map(field => this.renderControl(field, {
        entity,
        path: field.key,
        value: this.filterValue(entity, field),
        error: '',
        live: false,
        empty: this.msg.all,
        named: true,
        label: this.text(entity + '.field.' + field.key),
        set: (value, target) => {
          if (this.filter(entity, field.key, value === null || value === undefined ? '' : String(value))) return;
          (target as HTMLElement & { value: unknown }).value = this.filterValue(entity, field);
        },
      }))}
    </div>´;
  }

  /** the chosen filter as its molecule takes it */
  private filterValue(entity: string, field: ScreenField): string | number | null {
    const chosen = this.table(entity).filters[field.key] ?? '';
    if (field.widget !== 'integer' && field.widget !== 'number' && field.widget !== 'money') return chosen;
    return chosen ? Number(chosen) : null;
  }

  private renderNotices(entity: string, state: RegisterState) {
    return html´
      §{state.status === 'error' ? html´<div role="alert" class="flex flex-wrap items-center gap-3 ml-error-text">
        <span>§{this.msg.loadFailed}</span>
        <grouptriggeraction--ml-button-standard data-variant="ghost" @action=§{() => void this.load(entity)}><Label>§{this.msg.retry}</Label></grouptriggeraction--ml-button-standard>
      </div>´ : nothing}
      §{state.changed ? html´<div role="alert" class="flex flex-wrap items-center gap-3 ml-error-text">
        <span>§{this.msg.changed}</span>
        §{state.editing ? html´<grouptriggeraction--ml-button-standard data-variant="ghost" @action=§{() => void this.reloadRecord(entity)}><Label>§{this.msg.reload}</Label></grouptriggeraction--ml-button-standard>´ : nothing}
      </div>´ : nothing}
      §{state.actionError ? html´<div role="alert" class="ml-error-text">§{state.actionError.message || this.msg.saveFailed}</div>´ : nothing}
      §{state.reused ? html´<div role="status">§{this.msg.reused}</div>´ : nothing}
      §{this.renderInactive(entity, SCREENS[entity]!.inline && state.editing ? state.items.find(item => item.id === state.editing) : state.savedRow)}´;
  }

  /** the record is not active in the organization, whatever "in use" says here */
  private renderInactive(entity: string, row: RegisterRow | null | undefined) {
    const key = SCREENS[entity]!.status;
    const status = key ? row?.values[key] : undefined;
    return typeof status === 'string' && status !== '' && status !== 'Active'
      ? html´<p role="alert" class="ml-error-text">§{this.text('inactiveInOrganization')}</p>´
      : nothing;
  }

  /** the sentence of a refusal that names no field of the form */
  private generalError(entity: string, state: RegisterState): string {
    const error = state.saveError;
    if (!error || (error.key && allPaths(SCREENS[entity]!.fields).includes(error.key))) return '';
    // REGISTER_CHANGED is already said above the table
    if (state.changed) return '';
    return error.message || this.msg.saveFailed;
  }

  private renderTable(entity: string, state: RegisterState) {
__TABLE_CHOICE__
    return table;
  }

__TABLES__
  private renderNewContent(entity: string, state: RegisterState) {
    const screen = SCREENS[entity]!;
    const open = state.editing === 'new';
    if (screen.inline) {
      return html´§{this.columnsOf(entity).map((field, index) => html´<TableCell><div>§{open && screen.fields.some(item => item.key === field.key)
        ? this.renderCell(entity, state, field, index)
        : nothing}</div></TableCell>´)}
        §{screen.kind === 'crudDeactivate' ? html´<TableCell><div></div></TableCell>´ : nothing}´;
    }
    return html´<Detail label=§{this.text(entity + '.add')}><div class="flex flex-col gap-3">§{open ? this.renderForm(entity, state) : nothing}</div></Detail>´;
  }

  private columnsOf(entity: string): ScreenField[] {
    const screen = SCREENS[entity]!;
    const all = [...screen.fields, ...screen.readOnly];
    return screen.columns.map(key => all.find(field => field.key === key)!);
  }

  /** a field edited in the row; a refusal that names no field shows under the first one, where the person is looking */
  private renderCell(entity: string, state: RegisterState, field: ScreenField, index: number) {
    const error = index ? '' : this.generalError(entity, state);
    return html´§{this.renderField(entity, state, field, field.key, false)}§{error ? html´<p role="alert" class="text-sm ml-error-text">§{error}</p>´ : nothing}´;
  }

  private renderRow(entity: string, state: RegisterState, row: RegisterRow) {
    const screen = SCREENS[entity]!;
    // out of use dims what is read, never the buttons
    const dim = row.inUse === false ? 'opacity-60' : '';
    const open = state.editing === row.id;
    const badge = html´<span class="inline-block whitespace-nowrap rounded border px-2 text-xs §{BORDER}">§{row.inUse === false ? this.msg.outOfUse : this.msg.inUse}</span>´;
    return html´<TableRow key=§{row.id} save-status=§{state.saveKey === row.id ? state.saveStatus : 'idle'}>
      §{this.columnsOf(entity).map((field, index) => html´<TableCell data-class=§{dim}><div>§{screen.inline && open && screen.fields.some(item => item.key === field.key)
        ? this.renderCell(entity, state, field, index)
        : this.display(entity, field, field.key, row)}</div></TableCell>´)}
      §{screen.kind === 'crudDeactivate' ? html´<TableCell data-class=§{dim}><div>§{badge}</div></TableCell>´ : nothing}
      §{screen.inline ? nothing : html´<Detail label=§{this.display(entity, screen.display, screen.display.key, row)}><div class="flex flex-col gap-3">
        §{open ? this.renderForm(entity, state, row) : this.renderView(entity, row)}</div></Detail>´}
      <RowActions>
        §{screen.inline
          ? html´<RowAction action="edit"><span><grouptriggeraction--ml-button-standard data-variant="ghost"><Label>§{this.msg.edit}</Label></grouptriggeraction--ml-button-standard></span></RowAction>´
          : html´<RowAction action="open"><span><grouptriggeraction--ml-button-standard data-variant="ghost"><Label>§{this.msg.edit}</Label></grouptriggeraction--ml-button-standard></span></RowAction>´}
        §{this.renderSaveActions(entity, state)}
        __REMOVAL__
      </RowActions>
    </TableRow>´;
  }

  private renderSaveActions(entity: string, state: RegisterState) {
    const saving = state.saveStatus === 'loading';
    return html´<RowAction action="save"><span><grouptriggeraction--ml-button-standard .loading=§{saving} .disabled=§{!this.canSave(entity)}>
        <Label>§{this.msg.save}</Label></grouptriggeraction--ml-button-standard></span></RowAction>
      <RowAction action="cancel"><span><grouptriggeraction--ml-button-standard data-variant="ghost" .disabled=§{saving}>
        <Label>§{this.msg.cancel}</Label></grouptriggeraction--ml-button-standard></span></RowAction>´;
  }

  private renderForm(entity: string, state: RegisterState, row?: RegisterRow) {
    const screen = SCREENS[entity]!;
    const error = this.generalError(entity, state);
    return html´§{row ? this.renderInactive(entity, row) : nothing}
      §{error ? html´<p role="alert" class="ml-error-text">§{error}</p>´ : nothing}
      §{screen.fields.map(field => this.renderField(entity, state, field, field.key, true, row))}
      §{row ? screen.readOnly.map(field => this.renderPair(entity, field, field.key, row)) : nothing}´;
  }

  private renderView(entity: string, row: RegisterRow) {
    const screen = SCREENS[entity]!;
    return html´§{[...screen.fields, ...screen.readOnly].map(field => this.renderPair(entity, field, field.key, row))}´;
  }

  private renderPair(entity: string, field: ScreenField, path: string, row: RegisterRow) {
    return html´<div><span class="block text-xs ml-text-muted">§{this.text(entity + '.field.' + path)}</span><span>§{this.display(entity, field, path, row)}</span></div>´;
  }

  private renderField(entity: string, state: RegisterState, field: ScreenField, path: string, named: boolean, row?: RegisterRow): TemplateResult {
    if (field.fields) {
      return html´<fieldset class="flex flex-col gap-3 rounded border p-3 §{BORDER}"><legend class="text-sm font-semibold">§{this.text(entity + '.field.' + path) + requiredMark(field)}</legend>
        §{state.saveError?.key === path ? html´<p role="alert" class="text-sm ml-error-text">§{state.saveError.message || this.msg.saveFailed}</p>´ : nothing}
        §{field.fields.map(child => this.renderField(entity, state, child, path + '.' + child.key, true, row))}</fieldset>´;
    }
    const current = row ?? state.items.find(item => item.id === state.editing);
    return html´<div class="min-w-32">§{this.renderControl(field, {
      entity,
      path,
      value: this.inputValue(entity, path),
      error: state.saveError?.key === path ? state.saveError.message || this.msg.saveFailed : '',
      live: true,
      empty: field.required ? '' : '—',
      named,
      label: this.text(entity + '.field.' + path) + (SELF_MARKED.includes(field.widget) ? '' : requiredMark(field)),
      set: value => this.setValue(entity, path, value),
    }, current)}</div>´;
  }

  /** the choices of a list: the values of the ontology, or what the server offers plus the one already chosen */
  private choices(field: ScreenField, bind: RegisterBind & { row?: RegisterRow }): { id: string; label: string }[] {
    if (!field.reference) {
      // a value of before that left the list is offered as it came, so the choice shows it and does not erase it
      const listed = field.values ?? [];
      const held = String(bind.value ?? '');
      const gone = (field.widget === 'multiSelect' ? held.split(',') : [held]).filter(value => value && !listed.includes(value));
      return [...listed, ...gone].map(value => ({ id: value, label: this.text(bind.entity + '.value.' + bind.path + '.' + value) || value }));
    }
    const offered = this.table(bind.entity).options[bind.path] ?? [];
    const chosen = String(bind.value ?? '');
    const name = bind.row?.labels?.[bind.path];
    return chosen && name && !offered.some(item => item.id === chosen) ? [{ id: chosen, label: name }, ...offered] : offered;
  }

  private renderControl(field: ScreenField, control: RegisterBind, row?: RegisterRow): TemplateResult {
    const bind = { ...control, row };
    const label = bind.named ? html´<Label>§{bind.label}</Label>´ : nothing;
    switch (field.widget) {__CONTROLS__
      default:
        return html´´;
    }
  }

  /** a value as the person reads it */
  private display(entity: string, field: ScreenField, path: string, row: RegisterRow): string {
    if (field.fields) {
      return field.fields.map(child => this.text(entity + '.field.' + path + '.' + child.key) + ': ' + this.display(entity, child, path + '.' + child.key, row)).join('; ');
    }
    const label = row.labels?.[path];
    if (label) return label;
    const value: unknown = valueAt(row.values, path);
    if (value === null || value === undefined || value === '') return '—';
    if (Array.isArray(value)) return value.map(item => this.text(entity + '.value.' + path + '.' + String(item)) || String(item)).join(', ');
    if (field.widget === 'country') return countryName(this.locale, String(value));
    if (field.widget === 'boolean') return value === true ? this.msg.yes : this.msg.no;
    if (field.widget === 'select') return this.text(entity + '.value.' + path + '.' + String(value)) || String(value);
    // an id with no name is not shown to the person
    if (field.reference) return '—';
    if (field.widget === 'money') {
      const currency = this.table(entity).currency;
      const digits = this.moneyDecimals(entity);
      return new Intl.NumberFormat(this.locale, {
        minimumFractionDigits: digits, maximumFractionDigits: digits, ...(currency ? { style: 'currency', currency } : {}),
      }).format(Number(value));
    }
    if (field.widget === 'number') return new Intl.NumberFormat(this.locale, { maximumFractionDigits: 3 }).format(Number(value));
    if (field.widget === 'date') return new Intl.DateTimeFormat(this.locale, { dateStyle: 'short' }).format(new Date(String(value) + 'T00:00:00'));
    if (field.widget === 'datetime') return new Intl.DateTimeFormat(this.locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(String(value)));
    return String(value);
  }
}
`);
