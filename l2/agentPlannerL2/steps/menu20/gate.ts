/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/gate.ts" enhancement="_blank"/>

import type { P2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import {
  actorAuthorityKey,
  collectBeyondJourneys,
  collectRecordsKept,
  hubSelectionIssues,
  isMechanicalEffectTask,
  mechanicalWriteRows,
  isMenuNodeKind,
  isMenuOrganismKind,
  type MenuOrganismKind,
  type MenuV2,
  type P2ActorMustSeeDerived,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { Ns5WorkflowTasksProcess } from '/_102035_/l2/solution/workflowTasks.js';
import type { MenuNode, MenuPageNode } from '/_102035_/l2/solution/poolPlan.js';

const ACTOR_KEY = /^actor:([a-z][A-Za-z0-9]*)$/;

export interface P2MenuGateIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  path?: string;
}

export interface P2MenuGateResult {
  ok: boolean;
  issues: P2MenuGateIssue[];
}

export interface P2MenuGateInput {
  sources: P2L4Sources;
  grants: readonly P2GrantView[];
  processes: readonly Ns5WorkflowTasksProcess[];
}

export function validateP2Menu(draft: MenuV2, input: P2MenuGateInput): P2MenuGateResult {
  const { sources, grants, processes } = input;
  const issues: P2MenuGateIssue[] = [];
  const journeyIds = new Set(sources.journeys.map(journey => journey.journeyId).filter(Boolean));
  const processIds = new Set(processes.map(process => process.processId).filter(Boolean));
  const entityIds = new Set(sources.entities.map(entity => entity.entityId).filter(Boolean));
  const actorIds = new Set(sources.actors.map(actor => actor.actorId).filter(Boolean));
  const byId = new Map<string, { node: MenuNode; path: string }>();
  const pageIds = new Set<string>();

  walkTree(draft.tree, '$.tree', (node, path) => {
    if (!isMenuNodeKind(node.kind)) {
      error(issues, 'P2_MENU_KIND', "kind must be 'hub', 'page' or 'group'.", `${path}.kind`);
    }
    if (node.id && byId.has(node.id)) {
      error(issues, 'P2_MENU_ID_DUPLICATE', `Duplicate id ${node.id}.`, `${path}.id`);
    }
    if (node.id) byId.set(node.id, { node, path });
    if (node.kind === 'hub') {
      if (!node.context) {
        error(issues, 'P2_MENU_HUB_CONTEXT', 'hub requires context.', `${path}.context`);
      } else if (!entityIds.has(node.context)) {
        error(issues, 'P2_MENU_HUB_CONTEXT_UNKNOWN', `Unknown entity ${node.context}.`, `${path}.context`);
      }
      if (!node.children.length) {
        error(issues, 'P2_MENU_HUB_EMPTY', `Hub ${node.id} has no children.`, `${path}.children`);
      }
    }
    if (node.kind === 'page') {
      pageIds.add(node.id);
      node.organisms.forEach((organism, organismPosition) => {
        const organismPath = `${path}.organisms[${organismPosition}]`;
        if (!isMenuOrganismKind(organism.kind)) {
          error(
            issues,
            'P2_MENU_ORGANISM_KIND',
            "organism kind must be list, detail, form, summary, highlights, timeline, actions, inbox or alerts.",
            `${organismPath}.kind`,
          );
        }
        if (!organism.text) {
          error(issues, 'P2_MENU_ORGANISM_TEXT', 'organism text must be non-empty.', `${organismPath}.text`);
        }
      });
    }
  });

  const reachablePages = new Set<string>();
  Object.entries(draft.authorities).forEach(([key, nodeIds]) => {
    const actorPath = `$.authorities[${JSON.stringify(key)}]`;
    const match = ACTOR_KEY.exec(key);
    if (!match) {
      error(issues, 'P2_MENU_ACTOR_KEY', 'authority key must be actor:<lowerCamel>.', actorPath);
      return;
    }
    const actorRef = match[1];
    if (!actorIds.has(actorRef)) {
      error(issues, 'P2_MENU_ACTOR_UNKNOWN', `Unknown actor ${actorRef}.`, actorPath);
    }
    nodeIds.forEach((nodeId, nodePosition) => {
      const path = `${actorPath}[${nodePosition}]`;
      const found = byId.get(nodeId);
      if (!found) {
        error(issues, 'P2_MENU_AUTHORITY_UNKNOWN', `Unknown node ${nodeId}.`, path);
        return;
      }
      collectPages(found.node, reachablePages);
    });
  });

  for (const pageId of pageIds) {
    if (!reachablePages.has(pageId)) {
      const found = byId.get(pageId);
      error(
        issues,
        'P2_MENU_PAGE_UNREACHABLE',
        `Page ${pageId} is not reachable from any actor.`,
        found?.path || pageId,
      );
    }
  }

  for (const journey of sources.journeys) {
    if (!Object.prototype.hasOwnProperty.call(draft.meta.journeys, journey.journeyId)
      || draft.meta.journeys[journey.journeyId].length === 0) {
      warning(
        issues,
        'P2_MENU_JOURNEY_UNMAPPED',
        `Journey ${journey.journeyId} has no page.`,
        `$.meta.journeys.${journey.journeyId}`,
      );
    }
  }

  Object.entries(draft.meta.journeys).forEach(([journeyId, pages]) => {
    if (!journeyIds.has(journeyId)) {
      error(issues, 'P2_MENU_JOURNEY_UNKNOWN', `Unknown journey ${journeyId}.`, `$.meta.journeys.${journeyId}`);
    }
    pages.forEach((pageId, pagePosition) => {
      const found = byId.get(pageId);
      if (!found) {
        error(
          issues,
          'P2_MENU_JOURNEY_PAGE_UNKNOWN',
          `Unknown page ${pageId}.`,
          `$.meta.journeys.${journeyId}[${pagePosition}]`,
        );
      } else if (found.node.kind !== 'page') {
        error(
          issues,
          'P2_MENU_JOURNEY_NOT_PAGE',
          `${pageId} is not a page.`,
          `$.meta.journeys.${journeyId}[${pagePosition}]`,
        );
      }
    });
  });

  for (const process of processes) {
    if (!Object.prototype.hasOwnProperty.call(draft.meta.processes, process.processId)
      || draft.meta.processes[process.processId].length === 0) {
      warning(
        issues,
        'P2_MENU_PROCESS_UNMAPPED',
        `Process ${process.processId} has no page.`,
        `$.meta.processes.${process.processId}`,
      );
    }
  }

  Object.entries(draft.meta.processes).forEach(([processId, pages]) => {
    if (!processIds.has(processId)) {
      error(issues, 'P2_MENU_PROCESS_UNKNOWN', `Unknown process ${processId}.`, `$.meta.processes.${processId}`);
    }
    pages.forEach((pageId, pagePosition) => {
      const found = byId.get(pageId);
      if (!found) {
        error(
          issues,
          'P2_MENU_PROCESS_PAGE_UNKNOWN',
          `Unknown page ${pageId}.`,
          `$.meta.processes.${processId}[${pagePosition}]`,
        );
      } else if (found.node.kind !== 'page') {
        error(
          issues,
          'P2_MENU_PROCESS_NOT_PAGE',
          `${pageId} is not a page.`,
          `$.meta.processes.${processId}[${pagePosition}]`,
        );
      }
    });
  });

  const pagesByActor = new Map<string, MenuPageNode[]>();
  for (const actor of sources.actors) {
    pagesByActor.set(actor.actorId, pagesVisibleToActor(draft, byId, actor.actorId));
  }

  const seen = new Set<string>();
  (draft.meta.placements ?? []).forEach((row, index) => {
    const path = `$.meta.placements[${index}]`;
    const pair = `${row.journeyId}\0${row.actorRef}`;
    if (!journeyIds.has(row.journeyId)) {
      error(issues, 'P2_MENU_PLACEMENT_JOURNEY_UNKNOWN', `Unknown journey ${row.journeyId}.`, path);
    }
    if (!actorIds.has(row.actorRef)) {
      error(issues, 'P2_MENU_PLACEMENT_ACTOR_UNKNOWN', `Unknown actor ${row.actorRef}.`, path);
    }
    const found = byId.get(row.pageId);
    if (!found) {
      error(issues, 'P2_MENU_PLACEMENT_PAGE_UNKNOWN', `Unknown page ${row.pageId}.`, path);
    } else if (found.node.kind !== 'page') {
      error(issues, 'P2_MENU_PLACEMENT_NOT_PAGE', `${row.pageId} is not a page.`, path);
    } else if (!(pagesByActor.get(row.actorRef) || []).some(page => page.id === row.pageId)) {
      error(issues, 'P2_MENU_PLACEMENT_ACTOR_CANNOT_SEE', `Actor ${row.actorRef} cannot see page ${row.pageId}.`, path);
    }
    if (!row.reason.trim()) {
      error(issues, 'P2_MENU_PLACEMENT_REASON_EMPTY', 'reason must be a non-empty string.', path);
    }
    if (seen.has(pair)) {
      error(issues, 'P2_MENU_PLACEMENT_DUPLICATE', `Two places for ${row.journeyId} × ${row.actorRef}.`, path);
    }
    seen.add(pair);
  });
  for (const journey of sources.journeys) {
    const pair = `${journey.journeyId}\0${journey.actorRef}`;
    if (!seen.has(pair)) {
      error(
        issues,
        'P2_MENU_PLACEMENT_MISSING',
        `Journey ${journey.journeyId} for actor ${journey.actorRef} has no place.`,
        '$.meta.placements',
      );
    }
  }

  // meta.records: which pages maintain each kept record (read by needs30).
  const kept = new Set(collectRecordsKept(sources, grants).map(row => row.entityRef));
  const actorsOfPage = (pageId: string): string[] => [...pagesByActor.entries()]
    .filter(([, pages]) => pages.some(page => page.id === pageId)).map(([actorRef]) => actorRef);
  Object.entries(draft.meta.records).forEach(([entityId, pages]) => {
    if (!kept.has(entityId)) {
      error(issues, 'P2_MENU_RECORD_UNKNOWN', `${entityId} is not in recordsKept. Key meta.records only by an entity of recordsKept.`, `$.meta.records.${entityId}`);
    }
    pages.forEach((pageId, pagePosition) => {
      const path = `$.meta.records.${entityId}[${pagePosition}]`;
      const found = byId.get(pageId);
      if (!found) {
        error(issues, 'P2_MENU_RECORD_PAGE_UNKNOWN', `Unknown page ${pageId}. List only pages of the tree.`, path);
      } else if (found.node.kind !== 'page') {
        error(issues, 'P2_MENU_RECORD_NOT_PAGE', `${pageId} is not a page.`, path);
      } else if (!actorsOfPage(pageId).some(actorRef => grants.some(grant => grant.actorRef === actorRef && grant.entityRefs.includes(entityId)))) {
        error(issues, 'P2_MENU_RECORD_GRANT', `No actor of page ${pageId} has a grant that reaches ${entityId}. Keep ${entityId} only on pages of an actor whose grant reaches it.`, path);
      }
    });
  });
  const journeyPages = new Set(Object.values(draft.meta.journeys).flat());
  const recordPages = new Set(Object.values(draft.meta.records).flat());
  walkTree(draft.tree, '$.tree', (node, path) => {
    if (node.kind !== 'page' || !node.id || journeyPages.has(node.id) || recordPages.has(node.id)) return;
    if (!node.organisms.some(organism => organism.kind === 'form')) return;
    error(issues, 'P2_MENU_RECORD_FORM_PAGE', `Page ${node.id} has a form and no journey, so it maintains a record: list it in meta.records under the entity it keeps.`, path);
  });
  const beyond = collectBeyondJourneys(sources, grants, processes);
  for (const row of beyond) {
    const visible = pagesByActor.get(row.actorRef) || [];
    for (const task of row.alerts) {
      if (!hasOrganismKind(visible, 'alerts')) {
        warning(
          issues,
          'P2_MENU_ALERT_MISSING',
          `Alert ${task.taskId} of ${task.processId} has no alerts page for actor ${row.actorRef}.`,
          `$.authorities[${JSON.stringify(actorAuthorityKey(row.actorRef))}]`,
        );
      }
    }
    for (const task of row.human) {
      if (!hasOrganismKind(visible, 'inbox')) {
        warning(
          issues,
          'P2_MENU_HUMAN_NO_INBOX',
          `Human task ${task.taskId} of ${task.processId} has no inbox for actor ${row.actorRef}.`,
          `$.authorities[${JSON.stringify(actorAuthorityKey(row.actorRef))}]`,
        );
      }
      if (!hasOrganismKind(visible, 'actions')) {
        warning(
          issues,
          'P2_MENU_HUMAN_NO_ACTIONS',
          `Human task ${task.taskId} of ${task.processId} has no actions page for actor ${row.actorRef}.`,
          `$.authorities[${JSON.stringify(actorAuthorityKey(row.actorRef))}]`,
        );
      }
    }
  }

  const mechanicalSeen = new Set<string>();
  for (const process of processes) {
    for (const task of process.tasks) {
      if (!isMechanicalEffectTask(task)) continue;
      const actorsWithGrant = beyond.filter(row => (
        row.mechanicalEffects.some(item => item.processId === process.processId && item.taskId === task.taskId)
      ));
      const anyTimeline = actorsWithGrant.some(row => hasOrganismKind(pagesByActor.get(row.actorRef) || [], 'timeline'));
      for (const row of mechanicalWriteRows(task)) {
        const key = `${process.processId}:${task.taskId}:${row.entityRef}`;
        if (mechanicalSeen.has(key)) continue;
        mechanicalSeen.add(key);
        if (actorsWithGrant.length && !anyTimeline) {
          warning(
            issues,
            'P2_MENU_MECHANICAL_NO_TIMELINE',
            `Mechanical effect ${task.taskId} of ${process.processId} on ${row.entityRef} has no timeline.`,
            `$.meta.processes.${process.processId}`,
          );
        }
      }
    }
  }

  const derivedSeen = new Set<string>();
  for (const row of beyond) {
    for (const derived of row.derived) {
      const key = derivedKey(derived);
      if (derivedSeen.has(key)) continue;
      derivedSeen.add(key);
      const actors = beyond.filter(item => item.derived.some(entry => derivedKey(entry) === key));
      const cited = actors.some(item => hasCitation(pagesByActor.get(item.actorRef) || []));
      if (actors.length && !cited) {
        warning(
          issues,
          'P2_MENU_DERIVED_NOT_CITED',
          `Derived ${key} is not cited in summary, highlights or detail.`,
          `$.tree`,
        );
      }
    }
  }

  for (const issue of hubSelectionIssues(draft, grants, sources.journeys)) {
    error(issues, issue.code, issue.message);
  }

  return { ok: !issues.some(issue => issue.severity === 'error'), issues };
}

export function formatP2MenuGate(issues: P2MenuGateIssue[]): string {
  return issues
    .filter(issue => issue.severity === 'error')
    .map(issue => {
      const where = issue.path ? ` ${issue.path}` : '';
      return `${issue.code}${where}: ${issue.message}`;
    })
    .join('\n');
}

export function formatP2MenuWarnings(issues: P2MenuGateIssue[]): string[] {
  return issues
    .filter(issue => issue.severity === 'warning')
    .map(issue => {
      const where = issue.path ? ` ${issue.path}` : '';
      return `${issue.code}${where}: ${issue.message}`;
    });
}

function walkTree(nodes: readonly MenuNode[], path: string, visit: (node: MenuNode, path: string) => void): void {
  nodes.forEach((node, index) => {
    const at = `${path}[${index}]`;
    visit(node, at);
    if (node.kind === 'hub' || node.kind === 'group') walkTree(node.children, `${at}.children`, visit);
  });
}

function collectPages(node: MenuNode, into: Set<string>): void {
  if (node.kind === 'page') {
    if (node.id) into.add(node.id);
    return;
  }
  for (const child of node.children) collectPages(child, into);
}

function pagesVisibleToActor(
  draft: MenuV2,
  byId: Map<string, { node: MenuNode; path: string }>,
  actorRef: string,
): MenuPageNode[] {
  const ids = draft.authorities[actorAuthorityKey(actorRef)] || [];
  const pages: MenuPageNode[] = [];
  const seen = new Set<string>();
  const collect = (node: MenuNode) => {
    if (node.kind === 'page') {
      if (node.id && !seen.has(node.id)) {
        seen.add(node.id);
        pages.push(node);
      }
      return;
    }
    for (const child of node.children) collect(child);
  };
  for (const id of ids) {
    const found = byId.get(id);
    if (found) collect(found.node);
  }
  return pages;
}

function hasOrganismKind(pages: readonly MenuPageNode[], kind: MenuOrganismKind): boolean {
  return pages.some(page => page.organisms.some(organism => organism.kind === kind));
}

function hasCitation(pages: readonly MenuPageNode[]): boolean {
  return hasOrganismKind(pages, 'summary')
    || hasOrganismKind(pages, 'highlights')
    || hasOrganismKind(pages, 'detail');
}

function derivedKey(derived: P2ActorMustSeeDerived): string {
  return derived.fieldId ? `${derived.entityRef}.${derived.fieldId}` : derived.entityRef;
}

function error(issues: P2MenuGateIssue[], code: string, message: string, path?: string): void {
  issues.push({ severity: 'error', code, message, path });
}

function warning(issues: P2MenuGateIssue[], code: string, message: string, path?: string): void {
  issues.push({ severity: 'warning', code, message, path });
}
