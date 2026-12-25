/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2Register.ts" enhancement="_blank"/>

// The four defs of a Settings page with registers, written by code (l2_d2_409 s2): page11 of the two devices, the
// shared and the contract, in the grammar of every other page. No model. Pure: the L4 comes in as objects.

import { planActionActors } from '/_102035_/l2/solution/plan/actors.js';
import type { PlanRegister, PlanRegisterOperationName } from '/_102035_/l2/solution/plan/types.js';
import type { Ns5JourneyArtifact } from '/_102035_/l2/solution/types.js';
import type { RegisterDescription, RegisterFieldDescription, RegisterPageDescription } from '/_102020_/l2/helpers/registers/describe.js';
import type { RegisterDevice } from '/_102020_/l2/helpers/registers/layout.js';
import { registerPageMolecules } from '/_102020_/l2/helpers/registers/pageSource.js';
import { buildD2Page11Definition, type D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { D2Page11Needs } from '/_102020_/l2/agentDefsL2/helpers/page11Needs.js';
import { d2JsdocLabels, d2JsdocText } from '/_102020_/l2/agentDefsL2/helpers/d2ContractV2.js';
import { buildD2SharedV2, type D2SharedV2Definition } from '/_102020_/l2/helpers/sharedV2/format.js';
import { registerStateName } from '/_102020_/l2/helpers/registers/stateNames.js';
import { parseD2ContractV2, renderD2ContractV2 } from '/_102020_/l2/helpers/contractV2/render.js';
import type { D2ContractV2Definition, D2ContractV2Projection, D2ContractV2Route } from '/_102020_/l2/helpers/contractV2/types.js';

/** The template of a Settings screen; `category` is the reference of the file in `l4/collabux/templates`. */
export const D2_REGISTER_TEMPLATE = {
  category: '_102020_/l4/collabux/templates/masterDataManagement/baseTablesWorkspace.md',
  experience: 'baseTablesWorkspace',
} as const;

export const D2_REGISTER_ORGANISM_KIND = 'register';

export interface D2RegisterGrant {
  grantId: string;
  actorRef: string;
  entityRefs: string[];
  dataScope?: { mode?: string };
  disclosure?: { mode?: string };
}

export interface D2RegisterInput {
  module: string;
  pageId: string;
  userLanguage: string;
  description: RegisterPageDescription;
  /** The `registers` of `backend.json`: the rules of each one are not in the description. */
  registers: readonly PlanRegister[];
  journeys: readonly Ns5JourneyArtifact[];
  grants: readonly D2RegisterGrant[];
}

export interface D2RegisterDefs {
  page11: Record<RegisterDevice, D2Page11Definition>;
  needs: D2Page11Needs;
  shared: D2SharedV2Definition;
  /** The source of `web/contracts/<page>.defs.ts`, without the location header. */
  contract: D2ContractV2Definition;
}

interface Row {
  register: RegisterDescription;
  organismId: string;
  actor: string;
  access: { actors: string[]; grants: string[]; scope: string };
  rules: PlanRegister['rules'];
}

const ORDER: readonly PlanRegisterOperationName[] = ['list', 'options', 'create', 'update', 'deactivate', 'reactivate', 'delete'];

export function buildD2RegisterDefs(input: D2RegisterInput): D2RegisterDefs {
  if (!input.description.registers.length) {
    const why = input.description.misfits.map(row => `${row.entity}${row.field ? `.${row.field}` : ''}: ${row.reason}${row.detail ? ` (${row.detail})` : ''}`);
    throw new Error(`D2_REGISTER_PAGE_EMPTY: ${input.pageId} has no register that fits the screen: ${why.join('; ')}`);
  }
  const rows = input.description.registers.map(register => rowOf(input, register));
  const needs: D2Page11Needs = { organisms: Object.fromEntries(rows.map(row => [row.organismId, { reads: [], edits: [], selects: '', submits: [] }])) };
  return {
    page11: { desktop: page11Of(rows, 'desktop'), mobile: page11Of(rows, 'mobile') },
    needs,
    shared: sharedOf(input, rows),
    contract: contractOf(input, rows),
  };
}

/** The contract source; the parser must read back every route. */
export function renderD2RegisterContract(location: { project: number; module: string; pageId: string }, definition: D2ContractV2Definition): string {
  const source = renderD2ContractV2(location, definition);
  const readable = (routes: D2ContractV2Route[]) => JSON.stringify(routes.map(({ access: _access, jsdoc: _jsdoc, ...route }) => route));
  if (readable(parseD2ContractV2(source).routes) !== readable(definition.routes)) throw new Error('D2_CONTRACTS_PARSE: the contract parser does not read back the rendered routes.');
  return source;
}

function rowOf(input: D2RegisterInput, register: RegisterDescription): Row {
  const dot = register.step.indexOf('.');
  const [actor] = dot > 0 ? planActionActors([register.step], input.journeys) : [];
  if (!actor) throw new Error(`D2_REGISTER_ACTOR: ${input.pageId}: no journey has the step '${register.step}' of ${register.entity}`);
  // Closed by default, the rule shared with L1: a grant counts with a scope and the records themselves, and the screen
  // keeps the whole table, so every one that counts must reach the organization.
  const grants = input.grants.filter(grant => grant.actorRef === actor && grant.entityRefs.includes(register.entity)
    && grant.dataScope?.mode && !['aggregateOnly', 'summaryOnly'].includes(grant.disclosure?.mode ?? ''));
  if (!grants.length || grants.some(grant => grant.dataScope?.mode !== 'organization')) {
    const why = grants.length ? 'restrictedScope' : 'noGrant';
    throw new Error(`D2_REGISTER_GRANT: ${input.pageId}: ${register.entity}: ${why} (actor ${actor})`);
  }
  return {
    register, actor,
    organismId: `register${register.entity}`,
    access: { actors: [actor], grants: unique(grants.map(grant => grant.grantId)), scope: 'organization' },
    rules: input.registers.find(item => item.entity === register.entity && item.pageId === input.pageId)?.rules ?? [],
  };
}

function page11Of(rows: readonly Row[], device: RegisterDevice): D2Page11Definition {
  return buildD2Page11Definition({
    template: { ...D2_REGISTER_TEMPLATE },
    intent: rows.map(row => row.register.title).join(', '),
    sections: rows.map((row, index) => ({
      id: `section${row.register.entity}`, priority: index ? 'main' : 'primary',
      purpose: row.register.explain || row.register.title, organisms: [row.organismId],
    })),
    organisms: Object.fromEntries(rows.map(row => [row.organismId, {
      kind: D2_REGISTER_ORGANISM_KIND, text: [row.register.title, row.register.explain].filter(Boolean).join('\n'), intents: [],
    }])),
    // Every molecule the screen uses, the table first: the gate of the screens accepts no other.
    molecules: Object.fromEntries(rows.map(row => [row.organismId, registerPageMolecules(row.register, device)])),
  });
}

/** `<module>.<page>.<name><Entity>` → `<name><Entity>`: the id of the request in the shared. */
function requestId(route: string): string { return route.split('.').slice(2).join('.'); }

function operationsOf(row: Row): Array<{ name: PlanRegisterOperationName; route: string; id: string }> {
  return ORDER.flatMap(name => {
    const found = row.register.operations[name];
    return found ? [{ name, route: found.route, id: requestId(found.route) }] : [];
  });
}

function returnsOf(register: RegisterDescription, name: PlanRegisterOperationName): string[] {
  if (name === 'list') return ['items', 'page', 'pageSize', 'total', ...(register.money ? ['currency'] : [])];
  if (name === 'create') return ['item', 'reused'];
  if (name === 'delete') return ['id'];
  if (name === 'options') return ['items'];
  return ['item'];
}

function sharedOf(input: D2RegisterInput, rows: readonly Row[]): D2SharedV2Definition {
  const requests: D2SharedV2Definition['requests'] = {};
  const states: D2SharedV2Definition['states'] = {};
  for (const row of rows) {
    const { entity, title } = row.register;
    const operations = operationsOf(row);
    const list = operations.find(item => item.name === 'list')!.id;
    for (const { name, id } of operations) {
      const query = name === 'list' || name === 'options';
      requests[id] = {
        kind: query ? 'qry' : 'cmd',
        trigger: name === 'list' ? 'onLoad' : id,
        ...(query ? {} : { writes: `${entity}.${name}` }),
        returns: returnsOf(row.register, name),
        // A new or a removed record moves the pages of the list; the others change their row in place.
        ...(name === 'create' || name === 'delete' ? { refreshes: [list] } : {}),
      };
    }
    // The states the screen has: one per register, under the name its program publishes.
    states[registerStateName(entity)] = {
      source: `${list}.items`,
      description: `${title}: the list, its search and filters, the open record and what is being saved.`,
      organisms: [row.organismId],
    };
  }
  return buildD2SharedV2({
    entry: { params: {} },
    requests,
    states,
    journeys: rows.map(row => ({ step: row.register.step.replace('.', '/'), organisms: [row.organismId] })),
    rules: unique(rows.flatMap(row => row.rules.map(rule => rule.ruleId))),
    access: { actors: unique(rows.flatMap(row => row.access.actors)), grants: unique(rows.flatMap(row => row.access.grants)) },
  });
}

/** The TypeScript type of one value, by the type of the ontology (not by the widget: a field only seen has none). */
function typeOf(field: RegisterFieldDescription, depth: number): string {
  let type: string;
  if (field.fields) type = objectLines(field.fields, depth);
  else if (field.type === 'integer' || field.type === 'number') type = 'number';
  else if (field.type === 'boolean') type = 'boolean';
  else if (field.type === 'money') type = 'Money';
  else if (field.type === 'enum' && field.values?.length) type = field.values.map(item => literal(item.value)).join(' | ');
  else type = 'string';
  if (!field.list) return type;
  return type.includes('|') || field.fields ? `Array<${type}>` : `${type}[]`;
}

/** `{ … }` with one field per line; an empty optional value travels as null. */
function objectLines(fields: readonly RegisterFieldDescription[], depth: number): string {
  const pad = '  '.repeat(depth);
  const lines = fields.map(field => `${pad}  ${field.key}: ${typeOf(field, depth + 1)}${field.required ? '' : ' | null'};`);
  return `{\n${lines.join('\n')}\n${pad}}`;
}

/** The same object on one line, as a route writes its input. */
function inlineObject(fields: readonly RegisterFieldDescription[]): string {
  return objectLines(fields, 1).replace(/\n\s*/gu, ' ');
}

function literal(value: string): string { return `'${value.replace(/\\/gu, '\\\\').replace(/'/gu, "\\'")}'`; }

/** The fields that point at another record, inside objects too, by their dotted path (`consent.by`). */
function referencePaths(fields: readonly RegisterFieldDescription[], prefix = ''): string[] {
  return fields.flatMap(field => [
    ...(field.refersTo ? [`${prefix}${field.key}`] : []),
    ...referencePaths(field.fields ?? [], `${prefix}${field.key}.`),
  ]);
}

function projectionsOf(row: Row): D2ContractV2Projection[] {
  const { register } = row;
  const { entity } = register;
  const all = [...register.fields, ...register.readOnly];
  const labels = referencePaths(all);
  const rowLines = [
    '  id: string;',
    '  version: number;',
    ...(register.kind === 'crudDeactivate' ? ['  inUse: boolean;'] : []),
    `  values: ${objectLines(all, 1)};`,
    ...(labels.length ? [`  labels?: { ${labels.map(path => `${path.includes('.') ? literal(path) : path}?: string`).join('; ')} };`] : []),
  ];
  const projection = (name: string, body: string): D2ContractV2Projection => ({ name, entityId: entity, requestIds: [], body });
  return [
    projection(`${entity}Row`, rowLines.join('\n')),
    projection(`${entity}Refusal`, `  key?: string;\n  item?: ${entity}Row;`),
  ];
}

function inputOf(register: RegisterDescription, name: PlanRegisterOperationName): string {
  const record = '{ id: string; version: number }';
  if (name === 'create') return `{ values: ${inlineObject(register.fields)} }`;
  if (name === 'update') return `{ id: string; version: number; values: ${inlineObject(register.fields)} }`;
  if (name === 'options') {
    const keys = referencePaths(register.fields).map(literal);
    return `{ key: ${keys.join(' | ') || 'string'}; search?: string }`;
  }
  if (name !== 'list') return record;
  const all = [...register.fields, ...register.readOnly];
  const filters = register.filters.map(key => all.find(field => field.key === key)!)
    .map(field => `${field.key}?: ${typeOf(field, 1).replace(/\n\s*/gu, ' ')}`);
  return `{ ${[
    ...(register.search.length ? ['search?: string'] : []),
    ...(filters.length ? [`filters?: { ${filters.join('; ')} }`] : []),
    ...(register.kind === 'crudDeactivate' ? ["inUse?: 'all' | 'inUse' | 'notInUse'"] : []),
    'page: number', 'pageSize: number',
  ].join('; ')} }`;
}

function outputOf(register: RegisterDescription, name: PlanRegisterOperationName): string {
  const row = `${register.entity}Row`;
  if (name === 'list') return `{ items: ${row}[]; page: number; pageSize: number; total: number${register.money ? '; currency?: string' : ''} }`;
  if (name === 'create') return `{ item: ${row}; reused: boolean }`;
  if (name === 'delete') return '{ id: string }';
  if (name === 'options') return '{ items: { id: string; label: string }[] }';
  return `{ item: ${row} }`;
}

const PROCESSING: Record<PlanRegisterOperationName, string> = {
  list: 'Standard register list: search, filters and pages, in the order of the register.',
  options: 'Standard register options: the records in use that a field can point at.',
  create: 'Standard register create.',
  update: 'Standard register update, with the version of the record.',
  deactivate: 'Standard register deactivate: the record stays, out of use.',
  reactivate: 'Standard register reactivate.',
  delete: 'Standard register delete, refused when another record points at it.',
};

function contractOf(input: D2RegisterInput, rows: readonly Row[]): D2ContractV2Definition {
  const labels = d2JsdocLabels(input.userLanguage);
  const routes = rows.flatMap(row => operationsOf(row).map(({ name, route }): D2ContractV2Route => {
    const { register } = row;
    const query = name === 'list' || name === 'options';
    const written = name === 'create' || name === 'update';
    const texts = {
      purpose: d2JsdocText(`${register.title}: ${name}.`),
      input: d2JsdocText(written ? register.fields.map(field => `${field.key} = ${field.title}`).join('; ') : `The ${name} input of a register.`),
      processing: PROCESSING[name],
      output: d2JsdocText(name === 'delete' ? 'The id of the removed record.' : `Records of ${register.title}.`),
    };
    return {
      route, kind: query ? 'qry' : 'cmd', ...(query ? {} : { writes: `${register.entity}.${name}` }),
      input: inputOf(register, name), output: outputOf(register, name),
      meta: { output: {}, lists: {}, params: {} },
      rules: row.rules.filter(rule => (rule.on as string[]).includes(name)).map(rule => rule.ruleId),
      access: row.access,
      jsdoc: { raw: [texts.purpose, texts.input, texts.processing, texts.output].map((text, index) => `${labels[index]}: ${text}`).join('\n'), ...texts },
    };
  }));
  return { module: input.module, pageId: input.pageId, projections: rows.flatMap(projectionsOf), routes };
}

function unique(values: readonly string[]): string[] { return [...new Set(values)]; }
