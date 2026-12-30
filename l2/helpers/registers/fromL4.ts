/// <mls fileReference="_102020_/l2/helpers/registers/fromL4.ts" enhancement="_blank"/>

// The registers of a module, from its L4, for both L2 agents. Journeys and entities come in index order:
// the first register of an entity wins. A file the index names and the bag does not have is an error.

import { planRegisters, type PlanRegistersInput } from '/_102035_/l2/solution/plan/registers.js';
import type { FrontendPlanFile, PlanRegister } from '/_102035_/l2/solution/plan/types.js';

type Sources = PlanRegistersInput['sources'];

export interface RegistersFromL4Input {
  moduleName: string;
  /** `frontend` and `pages` of `frontend_web.json`. The pages keep the id of a Settings screen. */
  frontend: Pick<FrontendPlanFile, 'frontend' | 'pages'>;
  access: Sources['access'];
  journeyIndex: { journeys?: readonly { journeyId?: string }[] } | null | undefined;
  journeys: Readonly<Record<string, Sources['journeys'][number] | null | undefined>>;
  ontologyIndex: { entities?: readonly { entityId?: string }[] } | null | undefined;
  entities: Readonly<Record<string, Sources['entities'][number] | null | undefined>>;
}

export function registersFromL4(input: RegistersFromL4Input): PlanRegister[] {
  const { moduleName } = input;
  if (!input.access) throw new Error(`L4_REGISTER_UNREADABLE: l4/${moduleName}/access.defs.ts`);
  const journeys = listed(input.journeyIndex, 'journeys', 'journeyId', `l4/${moduleName}/journeys/index.defs.ts`)
    .map(id => take(input.journeys[id], `l4/${moduleName}/journeys/${id}.defs.ts`));
  const entities = listed(input.ontologyIndex, 'entities', 'entityId', `l4/${moduleName}/ontology/index.defs.ts`)
    .map(id => take(input.entities[id], `l4/${moduleName}/ontology/${id}.defs.ts`));
  return planRegisters({
    moduleName,
    frontend: input.frontend.frontend,
    ready: input.frontend.pages,
    sources: { access: input.access, journeys, entities },
  }).registers;
}

export function listed(
  index: object | null | undefined,
  listKey: string,
  idKey: string,
  indexPath: string,
): string[] {
  const list = (index as Record<string, unknown> | null | undefined)?.[listKey];
  if (!Array.isArray(list)) throw new Error(`L4_REGISTER_UNREADABLE: ${indexPath}`);
  return list.map(row => {
    const id = row && typeof row === 'object' ? (row as Record<string, unknown>)[idKey] : undefined;
    if (typeof id !== 'string' || !id) throw new Error(`L4_REGISTER_UNREADABLE: ${indexPath}`);
    return id;
  });
}

function take<T>(value: T | null | undefined, path: string): T {
  if (value == null) throw new Error(`L4_REGISTER_UNREADABLE: ${path}`);
  return value;
}
