/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.ts" enhancement="_blank"/>

/**
 * The whole L4 of one module, as the frontend planner reads it. Not wired into the flow yet.
 * `improve.defs.ts`, `pool/` and `pipeline/` are not L4 and are never read.
 * Every path follows `moduleFolder`, so a `/candidate` root is respected.
 */

import {
  accessFile,
  displayPath,
  integrationFile,
  journeyFile,
  journeyIndexFile,
  moduleFile,
  ontologyEntityFile,
  ontologyIndexFile,
  readDefsJson,
  rulesFile,
  workflowsFile,
  type Ns5FileInfo,
} from '/_102035_/l2/solution/fs.js';
import type {
  Ns5AccessArtifact,
  Ns5IntegrationArtifact,
  Ns5JourneyArtifact,
  Ns5JourneyIndexArtifact,
  Ns5ModuleArtifact,
  Ns5OntologyAnyEntity,
  Ns5OntologyIndexV3,
  Ns5RulesAny,
  Ns5WorkflowsArtifact,
} from '/_102035_/l2/solution/types.js';

export interface WholeL4File<T> {
  path: string;
  content: T;
}

export interface WholeL4 {
  module: WholeL4File<Ns5ModuleArtifact>;
  access: WholeL4File<Ns5AccessArtifact>;
  rules: WholeL4File<Ns5RulesAny>;
  journeyIndex: WholeL4File<Ns5JourneyIndexArtifact>;
  journeys: WholeL4File<Ns5JourneyArtifact>[];
  ontologyIndex: WholeL4File<Ns5OntologyIndexV3>;
  entities: WholeL4File<Ns5OntologyAnyEntity>[];
  workflows: WholeL4File<Ns5WorkflowsArtifact>;
  integration: WholeL4File<Ns5IntegrationArtifact>;
}

/** Every fixed file and every file an index cites. One that cannot be read stops the load. */
export async function loadWholeL4(moduleName: string): Promise<WholeL4> {
  if (!moduleName) throw new Error('frontend20 needs a moduleName.');
  const [module, access, rules, journeyIndex, ontologyIndex, workflows, integration] = await Promise.all([
    readRequired<Ns5ModuleArtifact>(moduleFile(moduleName)),
    readRequired<Ns5AccessArtifact>(accessFile(moduleName)),
    readRequired<Ns5RulesAny>(rulesFile(moduleName)),
    readRequired<Ns5JourneyIndexArtifact>(journeyIndexFile(moduleName)),
    readRequired<Ns5OntologyIndexV3>(ontologyIndexFile(moduleName)),
    readRequired<Ns5WorkflowsArtifact>(workflowsFile(moduleName)),
    readRequired<Ns5IntegrationArtifact>(integrationFile(moduleName)),
  ]);
  const journeys: WholeL4File<Ns5JourneyArtifact>[] = [];
  for (const row of journeyIndex.content.journeys) {
    journeys.push(await readRequired<Ns5JourneyArtifact>(journeyFile(moduleName, row.journeyId)));
  }
  const entities: WholeL4File<Ns5OntologyAnyEntity>[] = [];
  for (const row of ontologyIndex.content.entities) {
    entities.push(await readRequired<Ns5OntologyAnyEntity>(ontologyEntityFile(moduleName, row.entityId)));
  }
  return { module, access, rules, journeyIndex, journeys, ontologyIndex, entities, workflows, integration };
}

/** The files of the request, in the order the model reads them. */
export function wholeL4Files(l4: WholeL4): WholeL4File<object>[] {
  return [
    l4.module,
    l4.access,
    l4.rules,
    l4.journeyIndex,
    ...l4.journeys,
    l4.ontologyIndex,
    ...l4.entities,
    l4.workflows,
    l4.integration,
  ];
}

/** One block per file: the path as title, the object as compact JSON. */
export function wholeL4Text(l4: WholeL4): string {
  return wholeL4Files(l4).map(blockText).join('\n\n');
}

/** Only the two header keys leave. Any other key that stops arriving is the defect coming back. */
function blockText(file: WholeL4File<object>): string {
  const kept = Object.entries(file.content).filter(([key]) => key !== 'schemaVersion' && key !== 'moduleName');
  return `## ${file.path}\n${JSON.stringify(Object.fromEntries(kept))}`;
}

async function readRequired<T>(info: Ns5FileInfo): Promise<WholeL4File<T>> {
  const content = await readDefsJson<T>(info);
  if (content === null) throw new Error(`frontend20 cannot read ${displayPath(info)}.`);
  return { path: displayPath(info), content };
}
