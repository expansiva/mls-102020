/// <mls fileReference="_102020_/l2/helpers/registers/pageSource.ts" enhancement="_blank"/>

// Writes the screen (`web/<device>/page11/<pageId>.ts`) of a register page (l2_d2_409 s4). Pure: description in,
// text out. How the registers of a page are arranged is the count of `layout.ts`.

import type { RegisterDescription, RegisterFieldDescription } from '/_102020_/l2/helpers/registers/describe.js';
import { REGISTER_TABLE_MOLECULES, registerForm, registerLayout, type RegisterDevice, type RegisterForm, type RegisterLayout } from '/_102020_/l2/helpers/registers/layout.js';
import { REGISTER_MOLECULES, type RegisterWidget } from '/_102020_/l2/helpers/registers/widgets.js';
import { registerScreenTexts, registerSingularInButton } from '/_102020_/l2/helpers/registers/texts.js';
import { planRegisterTexts } from '/_102035_/l2/solution/plan/registerTexts.js';
import { registerSharedClassName } from '/_102020_/l2/helpers/registers/sharedSource.js';
import {
  REGISTER_PAGE_CONTROLS, REGISTER_PAGE_COUNTRIES, REGISTER_PAGE_IN_USE, REGISTER_PAGE_PROGRAM, REGISTER_PAGE_REMOVAL, REGISTER_PAGE_SEARCH, REGISTER_PAGE_TABLE,
} from '/_102020_/l2/helpers/registers/pageProgram.js';

export interface RegisterPageInput {
  /** Without the `mls-`: `102047`. */
  projectId: string | number;
  moduleName: string;
  pageId: string;
  device: RegisterDevice;
  registers: readonly RegisterDescription[];
  /** The module's language: the one the titles of the L4 are in. */
  userLanguage: string;
  /** Catalogue keys, default first; absent = the module's language only. */
  locales?: readonly string[];
  /** Sentences by locale that replace the ones written here (a translated language). */
  catalogues?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** The `label` of the page in `frontend_web.json`, over several registers. */
  title?: string;
  /** The color tokens of the project's design system; absent = `border-default` is there. */
  tokens?: readonly string[];
  /** tag → the project its molecule is imported from; the library when absent or unknown. */
  moleculeProject?: (tag: string) => number | null;
}

type Molecule = { group: string; name: string };

const BUTTON: Molecule = { group: 'grouptriggeraction', name: 'ml-button-standard' };
const MODAL: Molecule = { group: 'groupnotifyuser', name: 'ml-alert-modal' };
const SEARCH: Molecule = { group: 'groupsearchcontent', name: 'ml-search-bar' };
const SEGMENTED: Molecule = { group: 'groupselectone', name: 'ml-segmented-control' };

interface ScreenField {
  key: string;
  widget: RegisterWidget;
  required: boolean;
  reference?: true;
  values?: string[];
  maxLength?: number;
  fields?: ScreenField[];
}

function screenField(field: RegisterFieldDescription): ScreenField {
  return {
    key: field.key,
    widget: field.widget,
    required: field.required,
    ...(field.maxLength === undefined ? {} : { maxLength: field.maxLength }),
    ...(field.refersTo ? { reference: true as const } : {}),
    ...(field.values ? { values: field.values.map(item => item.value) } : {}),
    ...(field.fields ? { fields: field.fields.map(screenField) } : {}),
  };
}

/** A filter is one choice: yes or no is a list of the two. */
function filterField(field: RegisterFieldDescription): ScreenField {
  // never required: a filter can always be cleared
  const screen = { ...screenField(field), required: false };
  return screen.widget === 'boolean' ? { ...screen, widget: 'select', values: ['true', 'false'] } : screen;
}

function filtersOf(register: RegisterDescription): ScreenField[] {
  const all = [...register.fields, ...register.readOnly];
  return register.filters.map(key => {
    const field = all.find(item => item.key === key)!;
    // a country only seen shows its name and brings no list of codes: its filter stays as text
    return filterField(field.widget === 'country' && register.readOnly.includes(field) ? { ...field, widget: 'text' } : field);
  }).filter(field => field.widget !== 'group');
}

/** The widgets the screen really renders: of the fields to fill in, inside objects too, and of the filters. */
function widgetsOf(register: RegisterDescription): Array<Exclude<RegisterWidget, 'group'>> {
  const walk = (fields: readonly ScreenField[]): RegisterWidget[] => fields.flatMap(field => [field.widget, ...walk(field.fields ?? [])]);
  const used = new Set(walk([...register.fields.map(screenField), ...filtersOf(register)]));
  return [...used].filter((widget): widget is Exclude<RegisterWidget, 'group'> => widget !== 'group');
}

/** Every molecule of the screen: what `page11.molecules` of the organism has to list for the gate to accept it. */
export function registerPageMolecules(register: RegisterDescription, device: RegisterDevice): Array<{ role: string; preferred: string }> {
  const list: Array<[string, Molecule]> = [
    ['table', REGISTER_TABLE_MOLECULES[registerForm(register, device)]],
    ['action', BUTTON],
    ['confirmation', MODAL],
    ...(register.search.length ? [['search', SEARCH] as [string, Molecule]] : []),
    ...(register.kind === 'crudDeactivate' ? [['inUse', SEGMENTED] as [string, Molecule]] : []),
    ...widgetsOf(register).map((widget): [string, Molecule] => [widget, REGISTER_MOLECULES[widget]]),
  ];
  const seen = new Set<string>();
  return list.flatMap(([role, molecule]) => {
    const tag = `${molecule.group}--${molecule.name}`;
    if (seen.has(tag)) return [];
    seen.add(tag);
    return [{ role, preferred: tag }];
  });
}

/** The catalogue of one locale: the fixed sentences and, under each entity, the titles of the L4. */
export function registerPageCatalogue(registers: readonly RegisterDescription[], locale: string, title?: string): Record<string, string> {
  const { add, ...texts } = registerScreenTexts(locale);
  const out: Record<string, string> = { ...texts, pageTitle: title || registers.map(register => register.title).join(', ') };
  // the sentence of the plan, copied: the module never imports it
  if (registers.some(register => register.organizationStatus)) {
    out.inactiveInOrganization = planRegisterTexts(locale).inactiveInOrganization;
  }
  for (const register of registers) {
    const at = `${register.entity}.`;
    out[`${at}add`] = add.replace('{singular}', registerSingularInButton(register.singular));
    out[`${at}title`] = register.title;
    out[`${at}explain`] = register.explain;
    out[`${at}confirm`] = register.confirm;
    const walk = (fields: readonly RegisterFieldDescription[], prefix: string): void => {
      for (const field of fields) {
        const path = prefix + field.key;
        out[`${at}field.${path}`] = field.title;
        for (const item of field.values ?? []) out[`${at}value.${path}.${item.value}`] = item.title;
        walk(field.fields ?? [], `${path}.`);
      }
    };
    walk([...register.fields, ...register.readOnly], '');
    for (const key of register.filters) {
      if ([...register.fields, ...register.readOnly].find(field => field.key === key)?.widget !== 'boolean') continue;
      out[`${at}value.${key}.true`] = texts.yes;
      out[`${at}value.${key}.false`] = texts.no;
    }
  }
  return out;
}

/** Columns when the record is edited in the form, the one of `display` included; "in use" comes besides. */
const RECORD_COLUMNS: Readonly<Record<RegisterDevice, number>> = { desktop: 6, mobile: 3 };

/** In the row every field is a column; in the form, the name first, no object nor long text, and only a few. */
function columnsOf(register: RegisterDescription, device: RegisterDevice): string[] {
  const all = [...register.fields, ...register.readOnly].filter(field => field.key !== register.organizationStatus);
  if (registerForm(register, device) === 'inline') return all.map(field => field.key);
  const others = all.filter(field => field.key !== register.display && field.widget !== 'group' && field.widget !== 'multiline');
  return [register.display, ...others.map(field => field.key)].slice(0, RECORD_COLUMNS[device]);
}

function screenOf(register: RegisterDescription, device: RegisterDevice): Record<string, unknown> {
  const fields = register.fields.map(screenField);
  const readOnly = register.readOnly.filter(field => field.key !== register.organizationStatus).map(screenField);
  return {
    ...(register.organizationStatus ? { status: register.organizationStatus } : {}),
    kind: register.kind,
    inline: registerForm(register, device) === 'inline',
    search: register.search.length > 0,
    fields,
    readOnly,
    columns: columnsOf(register, device),
    display: [...fields, ...readOnly].find(field => field.key === register.display)!,
    filters: filtersOf(register),
  };
}

const SCENARY_TAG = 'molecules--ml-scenary-102020';
/** The scene of the list of registers. An entity starts with a capital: it cannot be this one. */
const LIST_SCENE = 'registerList';

/** The host of the views: the shared commands it, and '' there is the list of registers. */
function scenaryOf(attributes: string, first: string, chosen: string, scenes: string): string {
  return `      <${SCENARY_TAG} ${attributes} .value=\${this.scenary || '${first}'}
        @change=\${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(${chosen}); }}>
${scenes}
      </${SCENARY_TAG}>`;
}

/** The body of `render()`: the sections and organisms of the page11 are written one by one, by name. */
function bodyOf(registers: readonly RegisterDescription[], layout: RegisterLayout, device: RegisterDevice): string {
  const text = (entity: string, key: string) => `\${this.text('${entity}.${key}')}`;
  const explain = (entity: string) => `<p class="text-sm ml-text-muted">${text(entity, 'explain')}</p>`;
  const section = (entity: string, head: string) => `<section data-section-id="section${entity}" class="flex flex-col gap-3">
        <div data-organism-id="register${entity}" class="flex flex-col gap-3">
          ${head}
          \${this.renderRegister('${entity}')}
        </div>
      </section>`;
  const scene = (entity: string, extra: string) => `        <Scene value="${entity}" title=\${this.text('${entity}.title')}${extra}><div class="pt-3">
      ${section(entity, explain(entity))}
        </div></Scene>`;
  const page = (inside: string) => `    return html\`<main class="flex flex-col gap-4 p-4 ml-text">
${inside}
    </main>\`;`;
  const entities = registers.map(register => register.entity);
  if (layout === 'single') {
    const entity = entities[0]!;
    return page(`      ${section(entity, `<header><h1 class="text-xl font-semibold">${text(entity, 'title')}</h1>${explain(entity)}</header>`)}`);
  }
  if (layout === 'tabs') {
    return page(`      <h1 class="text-xl font-semibold">\${this.msg.pageTitle}</h1>
${scenaryOf('mode="tabs"', entities[0]!, 'e.detail.value', entities.map(entity => scene(entity, '')).join('\n'))}`);
  }
  // on the phone the button is as wide as the screen, and 44 px high, for the finger
  const wide = device === 'mobile' ? 'class="block w-full" data-class="w-full min-h-11" ' : '';
  const items = entities.map(entity => `          <li class="flex flex-col items-start gap-1">
            <grouptriggeraction--ml-button-standard ${wide}data-variant="secondary" @action=\${() => void this.setScenario('${entity}')}><Label>${text(entity, 'title')}</Label></grouptriggeraction--ml-button-standard>
            <span class="text-sm ml-text-muted">${text(entity, 'explain')}</span>
          </li>`).join('\n');
  const list = `        <Scene value="${LIST_SCENE}" title=\${this.msg.pageTitle}><ul class="flex flex-col gap-4">
${items}
        </ul></Scene>`;
  // on the phone the record form has its own "back": while one is being edited there, the scene shows none
  const nav = (entity: string) => device === 'mobile'
    ? `nav=\${this.table('${entity}').editing && !SCREENS['${entity}']!.inline ? '' : 'back'}`
    : 'nav="back"';
  const scenes = [list, ...entities.map(entity => scene(entity, ` ${nav(entity)} backTo="${LIST_SCENE}"`))].join('\n');
  return page(scenaryOf('.backLabel=\${this.msg.back}', LIST_SCENE, `e.detail.value === '${LIST_SCENE}' ? '' : e.detail.value`, scenes));
}

export function registerPagePath(input: Pick<RegisterPageInput, 'moduleName' | 'pageId' | 'device'>): string {
  return `${input.moduleName}/web/${input.device}/page11/${input.pageId}.ts`;
}

export function registerPageSource(input: RegisterPageInput): string {
  const { projectId, moduleName, pageId, device, registers, userLanguage } = input;
  const layout = registerLayout(registers.length, device);
  if (layout === 'none') throw new Error('REGISTER_PAGE_COUNT: a page of registers needs at least one');
  const locales = (input.locales?.length ? input.locales : [userLanguage]).map(localeKey);
  const constOf = (locale: string) => `pageMessage_${locale.replace(/[^a-z0-9]+/gu, '_')}`;
  const catalogues = locales.map((locale, index) => {
    const catalogue = { ...registerPageCatalogue(registers, locale, input.title), ...(input.catalogues?.[locale] ?? {}) };
    const type = index ? ': PageMessageType' : '';
    return `const ${constOf(locale)}${type} = ${JSON.stringify(catalogue, null, 2)};\n${index ? '' : `type PageMessageType = typeof ${constOf(locale)};\n`}`;
  });
  const shared = registerSharedClassName(moduleName, pageId);
  const className = `${capital(moduleName)}${capital(device)}Page11${capital(pageId)}Page`;
  const screens = Object.fromEntries(registers.map(register => [register.entity, screenOf(register, device)]));
  // integer and number are one piece
  const pieces = new Set<string>(registers.flatMap(widgetsOf).map(widget => (widget === 'integer' ? 'number' : widget)));
  const controls = (Object.keys(REGISTER_PAGE_CONTROLS) as Array<keyof typeof REGISTER_PAGE_CONTROLS>)
    .filter(widget => pieces.has(widget))
    .map(widget => REGISTER_PAGE_CONTROLS[widget]).join('');
  const forms = [...new Set(registers.map(register => registerForm(register, device)))];
  const method = (form: RegisterForm) => `render${capital(form)}Table`;
  const tables = forms.map(form => {
    const table = REGISTER_TABLE_MOLECULES[form];
    return REGISTER_PAGE_TABLE.replace('__METHOD__', () => method(form)).replaceAll('__TABLE__', `${table.group}--${table.name}`);
  }).join('');
  const choice = forms.length === 1
    ? `    const table = this.${method(forms[0]!)}(entity, state);`
    : `    const table = SCREENS[entity]!.inline ? this.${method('inline')}(entity, state) : this.${method('record')}(entity, state);`;
  const removal = [...new Set(registers.map(register => register.kind))].map(kind => REGISTER_PAGE_REMOVAL[kind].trim()).join('\n        ');
  const program = REGISTER_PAGE_PROGRAM
    .replace('__CLASS__', () => className)
    .replace('__SHARED__', () => shared)
    .replace('__DEFAULT_MESSAGE__', () => constOf(locales[0]!))
    .replace('TAG)', () => `'${kebab(moduleName)}--web--${device}--page11--${kebab(pageId)}-${projectId}')`)
    .replace('__BODY__', () => bodyOf(registers, layout, device))
    .replace('__BORDER__', () => (!input.tokens || input.tokens.includes('border-default') ? "'border-[var(--border-default,currentColor)]'" : "'border-current/25'"))
    // a list of tables is what the page arrives on
    .replace('__INITIAL__', () => (layout === 'list' ? "\n  protected initialRegister(): string {\n    return '';\n  }" : ''))
    .replace('__TABLE_CHOICE__', () => choice)
    .replace('__TABLES__', () => tables)
    .replace('__SEARCH__', () => (registers.some(register => register.search.length) ? REGISTER_PAGE_SEARCH : ''))
    .replace('__IN_USE__', () => (registers.some(register => register.kind === 'crudDeactivate') ? REGISTER_PAGE_IN_USE : ''))
    .replace('__REMOVAL__', () => removal)
    .replace('__CONTROLS__', () => controls)
    .replace('__COUNTRIES__', () => (pieces.has('country') ? REGISTER_PAGE_COUNTRIES : ''));
  const molecules = [...new Set(registers.flatMap(register => registerPageMolecules(register, device).map(item => item.preferred)))];
  const imports = molecules.map(tag => {
    const [group, name] = tag.split('--');
    return `import '/_${input.moleculeProject?.(tag) ?? 102040}_/l2/molecules/${group}/${name}.js';`;
  });
  return [
    `/// <mls fileReference="_${projectId}_/l2/${registerPagePath(input)}" enhancement="_102020_/l2/enhancementAura"/>`,
    "import { html, nothing, type TemplateResult } from 'lit';",
    "import { customElement } from 'lit/decorators.js';",
    `import { ${shared}, type InUseFilter, type RegisterRow, type RegisterState, type RegisterValue, type RegisterValues } from '/_${projectId}_/l2/${moduleName}/web/shared/${pageId}.js';`,
    ...(layout === 'single' ? [] : ["import '/_102020_/l2/molecules/ml-scenary.js';"]),
    ...imports,
    '',
    '/// **collab_i18n_start**',
    ...catalogues,
    `const pageMessages: { [key: string]: PageMessageType } = { ${locales.map(locale => `'${locale}': ${constOf(locale)}`).join(', ')} };`,
    '/// **collab_i18n_end**',
    '',
    'type ScreenField = { key: string; widget: string; required: boolean; reference?: boolean; values?: string[]; maxLength?: number; fields?: ScreenField[] };',
    'type Screen = { kind: string; inline: boolean; search: boolean; fields: ScreenField[]; readOnly: ScreenField[]; columns: string[]; display: ScreenField; filters: ScreenField[]; status?: string };',
    `const SCREENS: { [entity: string]: Screen } = ${JSON.stringify(screens, null, 2)};`,
    '',
    program,
  ].join('\n');
}

/** 'pt_BR' → 'pt-br'; blank → 'en'. */
function localeKey(language: string): string {
  return language.trim().replace(/_/gu, '-').toLowerCase() || 'en';
}

function capital(value: string): string {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}

function kebab(value: string): string {
  return value.replace(/[A-Z]/gu, letter => `-${letter.toLowerCase()}`);
}
