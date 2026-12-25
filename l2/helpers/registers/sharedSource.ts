/// <mls fileReference="_102020_/l2/helpers/registers/sharedSource.ts" enhancement="_blank"/>

// Writes the common part (`web/shared/<pageId>.ts`) of a register page (l2_d2_409 s3). Pure: description in, text out.

import type { RegisterDescription, RegisterFieldDescription } from '/_102020_/l2/helpers/registers/describe.js';
import { registerStateName } from '/_102020_/l2/helpers/registers/stateNames.js';
import { REGISTER_SHARED_PROGRAM } from '/_102020_/l2/helpers/registers/sharedTemplate.js';

export interface RegisterSharedInput {
  /** Without the `mls-`: `102047`. */
  projectId: string | number;
  moduleName: string;
  pageId: string;
  registers: readonly RegisterDescription[];
}

export function registerSharedClassName(moduleName: string, pageId: string): string {
  return `${pascal(moduleName)}${pascal(pageId)}Shared`;
}

export function registerSharedSource(input: RegisterSharedInput): string {
  const { projectId, moduleName, pageId, registers } = input;
  const setups = Object.fromEntries(registers.map(register => [register.entity, {
    kind: register.kind,
    display: register.display,
    fields: register.fields.map(setupField),
    filters: register.filters.map(key => setupField([...register.fields, ...register.readOnly].find(field => field.key === key)!)),
    routes: Object.fromEntries(Object.entries(register.operations).map(([name, operation]) => [name, operation.route])),
  }]));
  const contracts = `${pascal(pageId)}Contracts`;
  return [
    `/// <mls fileReference="_${projectId}_/l2/${moduleName}/web/shared/${pageId}.ts" enhancement="_102020_/l2/enhancementAura"/>`,
    "import { property } from 'lit/decorators.js';",
    "import { StateLitElement } from '/_102029_/l2/stateLitElement.js';",
    "import { execBff } from '/_102029_/l2/bffClient.js';",
    "import { getState, setState, subscribe, unsubscribe } from '/_102029_/l2/collabState.js';",
    "import { moneyScale } from '/_102034_/l2/shared/money.js';",
    "import { wasRebuiltByStudio } from '/_102033_/l2/shared/elementSwapRegistry.js';",
    `import type { ${contracts} } from '/_${projectId}_/l2/${moduleName}/web/contracts/${pageId}.defs.js';`,
    '',
    '// the routes of the page are the ones of its contract: if they part, this file does not compile',
    `type RegisterRoute = keyof ${contracts};`,
    `const REGISTERS: { [entity: string]: RegisterSetup } = ${JSON.stringify(setups, null, 2)};`,
    `const STATE_PREFIX = ${JSON.stringify(`ui.${moduleName}.${pageId}.`)};`,
    `const STATE_NAMES: { [entity: string]: string } = ${JSON.stringify(Object.fromEntries(registers.map(register => [register.entity, registerStateName(register.entity)])))};`,
    "const STATE_KEYS = [...Object.values(STATE_NAMES), 'scenary'].map(member => STATE_PREFIX + member);",
    `const PATH_END = ${JSON.stringify(`/${moduleName}/${pageId}`)};`,
    'const emptyTables = (): { [entity: string]: RegisterState } => Object.fromEntries(Object.keys(REGISTERS).map(entity => [entity, emptyState()]));',
    '',
    REGISTER_SHARED_PROGRAM.replace('__CLASS__', registerSharedClassName(moduleName, pageId)),
  ].join('\n');
}

/** Only what the program reads; titles and sentences belong to the screens. */
function setupField(field: RegisterFieldDescription): Record<string, unknown> {
  return {
    key: field.key,
    widget: field.widget,
    required: field.required,
    ...(field.default === undefined ? {} : { default: field.default }),
    // a choice of numbers: the molecule gives text and the contract takes a number
    ...(field.values && (field.type === 'integer' || field.type === 'number') ? { numeric: true } : {}),
    ...(field.fields ? { fields: field.fields.map(setupField) } : {}),
  };
}

function pascal(value: string): string {
  return value.split(/[^A-Za-z0-9]+/u).filter(Boolean).map(part => part[0]!.toUpperCase() + part.slice(1)).join('');
}
