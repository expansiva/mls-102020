/// <mls fileReference="_102020_/l2/helpers/defsInput/contracts.ts" enhancement="_blank"/>

import type { PlanOperation, PlanPage } from '/_102035_/l2/solution/plan/types.js';
import type { PoolPlanStatus } from '/_102035_/l2/solution/poolPlan.js';

export interface D2RunIdentity { project: number; module: string }

export const D2_INPUT_VERSION = '2026-09-21-agent-defs-l2-input-v1' as const;
export const D2_INPUT_REPORT_VERSION = '2026-09-21-agent-defs-l2-input-report-v1' as const;

export type D2ProblemSeverity = 'error' | 'review' | 'info';

export interface D2InputProblem {
  severity: D2ProblemSeverity;
  code: string;
  file: string;
  message: string;
  pageId?: string;
  route?: string;
}

export interface D2SourceDigest {
  path: string;
  sha256: string;
  bytes: number;
  schemaVersion: string;
}

export interface D2AncestorContext {
  id: string;
  kind: string;
  label: string;
  context: string;
}

export type D2DestinationKind = 'contract' | 'shared' | 'desktopPage' | 'mobilePage';

export interface D2Destination {
  kind: D2DestinationKind;
  path: string;
  artifactId: string;
  materializationId?: string;
}

export interface D2SelectedPage {
  pageId: string;
  status: PoolPlanStatus;
  /** Why the page is changed (d2_397): the `change` task says it, or the code when it takes a ready page. */
  why?: string;
  label: string;
  actors: string[];
  authorityRefs: string[];
  ancestors: D2AncestorContext[];
  journeyRefs: string[];
  organisms: unknown[];
  reads: unknown[];
  writes: unknown[];
  endpoints: Array<Record<string, unknown>>;
  usecases: Array<Record<string, unknown>>;
  operationBindings?: D2OperationBinding[];
  destinations: D2Destination[];
  /** The page of `frontend.json`. Absent on a module planned in the pool. */
  plan?: PlanPage;
  /** Action ids of each menu block, same order as `organisms`. Present only with `plan`. */
  blockActions?: string[][];
}

export interface D2OperationBinding {
  pageId: string;
  route: string;
  entityId: string;
  operation: string;
  actorRef: string;
  grantRefs: string[];
  authorities: string[];
  inputFields: Array<{ path: string; origin: 'actor' | 'server'; required: boolean }>;
  transition?: { transitionId: string; from: string[]; to: string; by: string[]; payload: string[] };
  ruleRefs: Array<{ ruleId: string; file: string; symbol: string; description: string }>;
  sourceHashes: string[];
}

export interface D2RemovedPage {
  pageId: string;
  status: 'toRemove';
  destinations: D2Destination[];
}

export interface D2InputSelection {
  pages: D2SelectedPage[];
  writePageIds: string[];
  preservePageIds: string[];
  remove: D2RemovedPage[];
  counts: {
    pages: number;
    endpoints: number;
    usecases: number;
    destinations: number;
    materializationItems: number;
  };
}

export interface D2ResolvedL4 {
  module: D2SourceDigest;
  journeyIndex: D2SourceDigest;
  journeys: Array<{ journeyId: string; source: D2SourceDigest }>;
  ontologyIndex: D2SourceDigest;
  entities: Array<{ entityId: string; source: D2SourceDigest }>;
  rules: D2SourceDigest;
  workflows: D2SourceDigest;
  access: D2SourceDigest;
  integration: D2SourceDigest;
}

export interface D2InputSnapshot extends D2RunIdentity {
  schemaVersion: typeof D2_INPUT_VERSION;
  device: 'web';
  snapshotHash: string;
  releaseIdentity: null;
  sources: D2SourceDigest[];
  l4: D2ResolvedL4;
  selection: D2InputSelection;
  normalizations: Array<{ code: string; detail: string }>;
  problems: D2InputProblem[];
}

export interface D2InputReport extends D2RunIdentity {
  schemaVersion: typeof D2_INPUT_REPORT_VERSION;
  outcome: 'accepted' | 'refused';
  snapshotHash?: string;
  problems: D2InputProblem[];
}

/** A connection whose declaration is not generated yet: this module's own system, or a sibling's. */
export interface D2CatalogGap {
  kind: 'ownNotGenerated' | 'siblingNotGenerated';
  message: string;
}

/** What `backend.json` says of one act of a page (d2_398). */
export interface D2PlanAnswer extends Pick<PlanOperation, 'does' | 'refuses'> { actionId: string }

export interface D2InputArtifacts {
  sources: D2SourceDigest[];
  module: unknown;
  journeyIndex: unknown;
  journeys: Record<string, unknown>;
  ontologyIndex: unknown;
  entities: Record<string, unknown>;
  rules: unknown;
  workflows: unknown;
  access: unknown;
  integration: unknown;
  menu: unknown;
  needs: unknown;
  backend: unknown;
  effort: unknown;
  /** `frontend.json` pages by `pageId`. Absent on a module planned in the pool. */
  plan?: Record<string, PlanPage>;
  /** Action ids of each menu block, by page. Absent on a module planned in the pool. */
  blockActions?: Record<string, string[][]>;
  /** d2_397: the `why` of each `change` task of a page, by `pageId`. Absent on a module planned in the pool. */
  changeWhy?: Record<string, string>;
  /** `backend.json` operations by `pageId`. Absent on a module planned in the pool, or with no `backend.json`. */
  answers?: Record<string, D2PlanAnswer[]>;
  /** Catalog source by `connectionId`. Set only when the module has an `external` entity. */
  catalogs?: Record<string, string>;
  /** Distinct refusals by `connectionId`. Set only when the module has an `external` entity. */
  catalogGaps?: Record<string, D2CatalogGap>;
}

export class D2InputValidationError extends Error {
  constructor(readonly problems: D2InputProblem[]) {
    super(problems.map(problem => `${problem.code}: ${problem.message}`).join('; ') || 'input validation failed');
    this.name = 'D2InputValidationError';
  }
}
