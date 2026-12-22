/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/agentP2Menu.ts" enhancement="_blank"/>

import type { IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import { withoutImproveNotes } from '/_102020_/l2/helpers/improveNotes.js';
import { d2LlmModelOf, d2LlmResponseInfo, recordD2LlmResponse, recordD2LlmVerdict, type D2LlmResponseRecord } from '/_102020_/l2/helpers/llmResponses.js';
import {
  accessFile,
  displayPath,
  integrationFile,
  moduleFile,
  moduleFolder,
  normalizeModuleName,
  readDefsJson,
  readJson,
  workflowsFile,
  writeJson,
} from '/_102035_/l2/solution/fs.js';
import type { Ns5AccessArtifact, Ns5IntegrationArtifact, Ns5ModuleArtifact, Ns5WorkflowsArtifact } from '/_102035_/l2/solution/types.js';
import {
  P2_MENU_DEVICE,
  createP2RetryStep,
  isP2CandidateRoot,
  markP2Step,
  p2AgentFile,
  p2ClientConfigFile,
  p2L4DiffFile,
  p2NavigationOfModule,
  readP2ModuleNavigation,
  p2DraftFile,
  p2MenuFile,
  p2PipelineFile,
  readP2AgentText,
  readP2Pipeline,
  type P2ConfigNavigationItem,
  type P2PipelineState,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import {
  P2_STEP_HOOKS,
  drainWaitingSiblings,
  updateStatus,
} from '/_102020_/l2/agentPlannerL2/helpers/p2Dispatch.js';
import { loadP2L4Sources } from '/_102020_/l2/agentPlannerL2/steps/workspaces20/agentP2Workspaces.js';
import {
  unwrapP2ArtifactPayload,
  type P2L4Sources,
} from '/_102020_/l2/agentPlannerL2/steps/workspaces20/contracts.js';
import {
  buildP2MenuFile,
  buildP2MenuTool,
  p2MenuEnumValues,
  withP2MenuEnums,
  dropUnknownMenuIcons,
  menuActionCounts,
  menuCandidates,
  menuIconDropWarnings,
  normalizeMenuV2,
  parseP2Grants,
  readP2Processes,
  type MenuV2,
  type P2GrantView,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';
import type { Ns5WorkflowTasksProcess, Ns5WorkflowTriggerView } from '/_102035_/l2/solution/workflowTasks.js';
import {
  formatP2MenuGate,
  formatP2MenuWarnings,
  validateP2Menu,
} from '/_102020_/l2/agentPlannerL2/steps/menu20/gate.js';
import type { PoolMenuFile } from '/_102035_/l2/solution/poolPlan.js';

const MAX_REPAIRS = 2;
const MAX_TRANSPORT_RETRIES = 1;

interface MenuArgs {
  planId: string;
  moduleName: string;
  repairAttempt: number;
  transportAttempt: number;
  gateFeedback: string;
}

/** A system outside the module, as the menu model needs it. Settings stay out of the prompt. */
export interface P2MenuExternalSystem {
  id: string;
  title: string;
  description: string;
}

export interface P2MenuSources {
  sources: P2L4Sources;
  grants: P2GrantView[];
  processes: readonly Ns5WorkflowTasksProcess[];
  externalSystems: P2MenuExternalSystem[];
  sourcePrompt?: string;
}

function triggerLine(trigger: Ns5WorkflowTriggerView): string {
  if (trigger.kind === 'manual') return `manual:${trigger.actorRef}`;
  if (trigger.kind === 'scheduled') return `scheduled:${trigger.schedule}`;
  return `event:${trigger.event}`;
}

export function composeP2SystemPrompt(skillText: string, stepPrompt: string): string {
  const skill = skillText.replace(/^(?:\s*<!--[\s\S]*?-->\s*)+/, '').trim();
  return [skill, stepPrompt].filter(Boolean).join('\n\n');
}

export function buildP2MenuHumanPrompt(input: {
  menuSources: P2MenuSources;
  gateFeedback?: string;
  previousDraft?: unknown;
  currentNavigation?: readonly P2ConfigNavigationItem[] | null;
  acceptedMenu?: Record<string, unknown> | null;
  l4DiffItems?: readonly unknown[] | null;
}): string {
  const { sources, grants, processes, sourcePrompt, externalSystems } = input.menuSources;
  const candidates = menuCandidates(sources, grants, processes);
  const actorLines = sources.actors.map(actor => `- ${actor.actorId} (${actor.kind}): ${actor.title}`);
  const grantLines = grants.map(grant => {
    const anchor = grant.dataScope.anchorEntity ? ` anchor=${grant.dataScope.anchorEntity}` : '';
    return `- ${grant.grantId} actor=${grant.actorRef} scope=${grant.dataScope.mode}${anchor} disclosure=${grant.disclosure.mode} entities=${grant.entityRefs.join(',') || '(none)'}`;
  });
  const entityLines = sources.entities.map(entity => {
    const flags = [
      entity.kind,
      entity.family,
      entity.writer ? `writer=${entity.writer}` : '',
      entity.displayField ? `displayField=${entity.displayField}` : '',
    ].filter(Boolean);
    return `- ${entity.entityId} (${flags.join(', ')})`;
  });
  const processLines = processes.map(process => {
    const trigger = triggerLine(process.trigger);
    const tasks = process.tasks.map(task => `${task.taskId}:${task.kind}`).join(', ');
    return `- ${process.processId} trigger=${trigger}\n  stages: ${tasks || '(none)'}`;
  });
  const journeyLines = sources.journeys.map(journey => {
    const steps = journey.steps.map(step => `${step.stepId}:${step.kind}:${step.entity}`).join(', ');
    const goal = journey.goal ? `\n  goal: ${journey.goal}` : '';
    return `- ${journey.journeyId} actor=${journey.actorRef} — ${journey.title}${goal}\n  steps: ${steps}`;
  });
  return [
    `## userLanguage`,
    sources.userLanguage,
    screensForPrompt(input.currentNavigation) ? [
      '',
      '## the module\'s current screens — keep their ids, labels and wording; change only what the l4 diff changes',
      JSON.stringify(screensForPrompt(input.currentNavigation), null, 2),
    ].join('\n') : '',
    !screensForPrompt(input.currentNavigation) && input.acceptedMenu ? [
      '',
      '## the module\'s accepted menu, no screens yet — keep their ids, labels and wording; change only what the l4 diff changes',
      JSON.stringify({ tree: input.acceptedMenu.tree, authorities: input.acceptedMenu.authorities, meta: input.acceptedMenu.meta }, null, 2),
    ].join('\n') : '',
    input.l4DiffItems?.length ? [
      '',
      '## The l4 diff of this release',
      JSON.stringify(input.l4DiffItems, null, 2),
    ].join('\n') : '',
    '',
    '## Candidates (deterministic; candidates, not the answer)',
    JSON.stringify({
      hubs: candidates.hubs,
      pages: candidates.pages,
      recordsKept: candidates.recordsKept,
    }, null, 2),
    '',
    recordsToSetUpSection(sources, candidates.recordsKept.map(row => row.entityRef)),
    '## What this actor must see, beyond journeys',
    JSON.stringify(candidates.beyondJourneys, null, 2),
    '',
    sourcePrompt ? ['## Module', sourcePrompt, ''].join('\n') : '',
    externalSystems.length ? [
      '## Systems outside the module',
      JSON.stringify(externalSystems.map(system => ({
        id: system.id,
        title: system.title,
        description: system.description,
      })), null, 2),
      '',
    ].join('\n') : '',
    '## Actors',
    actorLines.length ? actorLines.join('\n') : '(none)',
    '',
    '## Grants',
    grantLines.length ? grantLines.join('\n') : '(none)',
    '',
    '## Entities',
    entityLines.length ? entityLines.join('\n') : '(none)',
    '',
    '## Processes',
    processLines.length ? processLines.join('\n') : '(none)',
    '',
    '## Journeys',
    journeyLines.length ? journeyLines.join('\n') : '(none)',
    input.gateFeedback ? `\n## Deterministic repair required\n${input.gateFeedback}` : '',
    input.previousDraft ? `\n## Current draft; keep unrelated fields\n${JSON.stringify(input.previousDraft, null, 2)}` : '',
  ].filter(item => item !== '').join('\n');
}

/** Records of recordsKept that a `gettingStarted…` journey creates, in journey order. Empty without one, so the prompt stays as it was. */
function recordsToSetUpSection(sources: P2L4Sources, recordsKept: readonly string[]): string {
  const rows = Object.entries(sources.configuredBy ?? {}).filter(([entityRef]) => recordsKept.includes(entityRef));
  if (rows.length === 0) return '';
  return [
    '## Records to set up before the first use',
    'Each record below needs a page where the named actor keeps it. List that page in meta.records.',
    ...rows.map(([entityRef, actorRef]) => `- ${entityRef} actor=${actorRef}`),
  ].join('\n');
}

/** `{inputHash, attempt}` beside the menu20 responses. `attempt` names the accepted `menu-<attempt>.json`. */
export interface P2MenuInputRecord {
  inputHash: string;
  attempt: string;
}

/** The block the human prompt shows. An empty list is the same as no navigation: the block stays out. */
function screensForPrompt(
  navigation: readonly P2ConfigNavigationItem[] | null | undefined,
): readonly P2ConfigNavigationItem[] | null {
  return navigation && navigation.length > 0 ? navigation : null;
}

/**
 * Live pages from `l5/config.json`. Missing config on a canonical module is a first generation
 * (nothing to anchor). A candidate still requires the file.
 */
async function readLiveScreens(moduleName: string): Promise<readonly P2ConfigNavigationItem[] | null> {
  if (!moduleName) return null;
  if (isP2CandidateRoot(moduleName)) return screensForPrompt(await readP2ModuleNavigation(moduleName));
  const config = await readJson<unknown>(p2ClientConfigFile(moduleName));
  if (config === null) return null;
  return screensForPrompt(p2NavigationOfModule(config, moduleName));
}

/**
 * `/candidate` with no screens yet: the accepted answer of the module in force is the reference, whatever its key.
 * It has the form the model returns, before the code adds pages and splits them: never `menu.json`.
 * Null in every other case; with screens nothing is read.
 */
async function readAcceptedAnswerWithoutScreens(
  moduleName: string,
  navigation: readonly P2ConfigNavigationItem[] | null,
): Promise<Record<string, unknown> | null> {
  if (!isP2CandidateRoot(moduleName) || screensForPrompt(navigation)) return null;
  const pair = await readUsableMenuPair(moduleFile(moduleName).project, normalizeModuleName(moduleName), null);
  const payload = pair ? unwrapP2ArtifactPayload(pair.stored.raw) : null;
  return isRecord(payload) ? payload : null;
}

/** `items` of the l4diff of this release, as stored. `/candidate` only: the file of the module in force is of an old run. */
async function readReleaseDiffItems(moduleName: string): Promise<readonly unknown[] | null> {
  if (!isP2CandidateRoot(moduleName)) return null;
  const file = await readJson<{ items?: unknown }>(p2L4DiffFile(moduleName));
  return Array.isArray(file?.items) && file.items.length ? file.items : null;
}

/**
 * Hash of what the menu model reads from data: the human prompt without repair or draft, plus the
 * enum lists of the tool schema. The current-screens block is included when it is non-empty, the
 * same JSON the prompt carries. System prompt, the base schema, the accepted-menu block and the l4 diff block stay out.
 * Canonical JSON, sorted keys, no date.
 */
export async function p2MenuInputHash(
  menuSources: P2MenuSources,
  currentNavigation?: readonly P2ConfigNavigationItem[] | null,
): Promise<string> {
  const humanPrompt = buildP2MenuHumanPrompt({
    menuSources,
    currentNavigation: screensForPrompt(currentNavigation),
  });
  const enums = p2MenuEnumValues(menuSources.sources, menuSources.grants, menuSources.processes);
  return sha256Text(canonicalJson({ enums, humanPrompt }));
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(item => canonicalJson(item)).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).filter(key => record[key] !== undefined).sort();
    return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export async function loadP2MenuSources(moduleName: string): Promise<P2MenuSources> {
  const sources = await loadP2L4Sources(moduleName);
  const [access, workflows, moduleArtifact, integration] = await Promise.all([
    readDefsJson<Ns5AccessArtifact>(accessFile(moduleName)),
    readDefsJson<Ns5WorkflowsArtifact>(workflowsFile(moduleName)),
    readDefsJson<Ns5ModuleArtifact>(moduleFile(moduleName)),
    readDefsJson<Ns5IntegrationArtifact>(integrationFile(moduleName)),
  ]);
  const sourcePrompt = moduleArtifact?.sourcePrompt;
  return {
    sources,
    grants: parseP2Grants(access),
    processes: readP2Processes(workflows),
    externalSystems: (integration?.externalSystems ?? []).map(system => ({
      id: system.id,
      title: system.title,
      description: system.description,
    })),
    ...(typeof sourcePrompt === 'string' && sourcePrompt.trim() ? { sourcePrompt } : {}),
  };
}

export async function beforeP2MenuPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  args?: string,
): Promise<mls.msg.AgentIntent[]> {
  if (!context.task) throw new Error('[agentPlannerL2:menu20] task invalid');
  let moduleName = '';
  try {
    const parsed = resolveArgs(context, args || step.prompt);
    moduleName = parsed.moduleName;
    const menuSources = await loadP2MenuSources(moduleName);
    const reused = await reuseAcceptedMenu(context, parentStep, step, hookSequential, moduleName, menuSources);
    if (reused) return reused;
    const [skill, prompt, schema, previous, currentNavigation] = await Promise.all([
      readP2AgentText('skills', 'menu', '.md'),
      readP2AgentText('steps/menu20', 'prompt', '.md'),
      readJson<Record<string, unknown>>(p2AgentFile('schemas', 'menu.schema', '.json')),
      moduleName ? readJson(p2DraftFile(moduleName, 'menu20')) : Promise.resolve(null),
      moduleName ? readLiveScreens(moduleName) : Promise.resolve(null),
    ]);
    if (!schema) throw new Error('menu.schema.json is missing.');
    const tool = buildP2MenuTool(withP2MenuEnums(schema, menuSources.sources, menuSources.grants, menuSources.processes));
    const humanPrompt = buildP2MenuHumanPrompt({
      menuSources,
      gateFeedback: parsed.gateFeedback,
      previousDraft: previous,
      currentNavigation,
      acceptedMenu: await readAcceptedAnswerWithoutScreens(moduleName, currentNavigation),
      l4DiffItems: await readReleaseDiffItems(moduleName),
    });
    return [promptReady(
      context,
      parentStep,
      hookSequential,
      args || String(step.prompt || ''),
      composeP2SystemPrompt(skill, prompt),
      humanPrompt,
      tool,
    )];
  } catch (error) {
    const message = errorMessage(error);
    await recordFailure(moduleName, message);
    return [
      ...drainWaitingSiblings(context, step, hookSequential, `stopped: ${message}`),
      updateStatus(context, parentStep, step, hookSequential, 'failed', message),
    ];
  }
}

export async function afterP2MenuPromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
): Promise<mls.msg.AgentIntent[]> {
  let moduleName = '';
  try {
    const parsed = resolveArgs(context, step.prompt);
    moduleName = parsed.moduleName;
    const mutationParent = findMutableParent(context, parentStep);
    // The raw answer is kept before anything reads it (d2_69); planning writes only in the pool.
    const draftInfo = p2DraftFile(moduleName, 'menu20');
    const attempt = `${parsed.repairAttempt + 1}${parsed.transportAttempt ? `t${parsed.transportAttempt}` : ''}`;
    const responseInfo = d2LlmResponseInfo(draftInfo.project, `${draftInfo.folder}/responses/menu20`, 'menu', attempt, 4);
    const responseRecord = await recordD2LlmResponse(responseInfo, { attempt, model: d2LlmModelOf(step), promptChars: 0, receivedAt: new Date().toISOString(), raw: step.interaction?.payload?.[0] ?? null });
    const verdict = (value: string) => recordD2LlmVerdict(responseInfo, responseRecord, value);
    const payload = unwrapP2ArtifactPayload(step.interaction?.payload?.[0]);
    if (!isRecord(payload)) {
      const failure = readPromptFailure(step, 'menu20 returned no usable menu artifact.');
      await verdict(failure);
      if (parsed.transportAttempt < MAX_TRANSPORT_RETRIES) {
        return [
          addStep(context, mutationParent, createP2RetryStep('menu20', moduleName, 'transport', parsed.transportAttempt + 1)),
          updateStatus(context, mutationParent, step, hookSequential, 'completed', `menu20 transport retry ${parsed.transportAttempt + 1} scheduled: ${failure}`),
        ];
      }
      throw new Error(failure);
    }

    const menuSources = await loadP2MenuSources(moduleName);
    let pipeline = await requirePipeline(moduleName);
    pipeline = await writeStepState(pipeline, {
      status: 'running',
      updatedAt: new Date().toISOString(),
    });
    const draftPath = await writeJson(p2DraftFile(moduleName, 'menu20'), withoutImproveNotes(payload));
    const applied = await applyMenuAnswer({
      moduleName,
      menuSources,
      payload,
      attempt,
      draftPath,
      pipelineTouch: 'always',
    });
    if (applied.kind !== 'accepted') {
      await verdict(applied.feedback);
      if (parsed.repairAttempt < MAX_REPAIRS) {
        return [
          addStep(context, mutationParent, createP2RetryStep('menu20', moduleName, 'repair', parsed.repairAttempt + 1, { gateFeedback: applied.feedback })),
          updateStatus(context, mutationParent, step, hookSequential, 'completed', `menu20 gate scheduled repair ${parsed.repairAttempt + 1}.`),
        ];
      }
      await writeStepState(pipeline, {
        status: 'failed',
        updatedAt: new Date().toISOString(),
        error: applied.feedback,
        artifactPaths: [draftPath],
      });
      throw new Error(applied.feedback);
    }

    await verdict('accepted');
    const warningNote = applied.warnings.length ? ` (${applied.warnings.length} warning(s))` : '';
    return [
      doneAnchor(context, mutationParent, moduleName, applied.artifact, applied.menuPath, pipeline.sourceMessages || []),
      updateStatus(context, mutationParent, step, hookSequential, 'completed', `menu20 approved: ${applied.menuPath}${warningNote}`),
    ];
  } catch (error) {
    const message = errorMessage(error);
    await recordFailure(moduleName, message);
    return [
      ...drainWaitingSiblings(context, step, hookSequential, `stopped: ${message}`),
      updateStatus(context, parentStep, step, hookSequential, 'failed', message),
    ];
  }
}

type MenuAnswerResult =
  | { kind: 'bad-shape' | 'refused'; feedback: string }
  | { kind: 'accepted'; artifact: PoolMenuFile; menuPath: string; warnings: string[]; unchanged: boolean };

/** One body for the model path and the reused-answer path: normalize, gate, build, then write. */
async function applyMenuAnswer(input: {
  moduleName: string;
  menuSources: P2MenuSources;
  payload: unknown;
  attempt: string;
  draftPath?: string;
  pipelineTouch: 'on-change' | 'always';
}): Promise<MenuAnswerResult> {
  let draft: MenuV2;
  try {
    draft = normalizeMenuV2(input.payload);
  } catch (error) {
    return { kind: 'bad-shape', feedback: errorMessage(error) };
  }
  const iconDrop = dropUnknownMenuIcons(draft);
  draft = iconDrop.draft;
  const gate = validateP2Menu(draft, input.menuSources);
  if (!gate.ok) return { kind: 'refused', feedback: formatP2MenuGate(gate.issues) };
  const artifact = buildP2MenuFile({
    moduleName: input.moduleName,
    userLanguage: input.menuSources.sources.userLanguage,
    device: P2_MENU_DEVICE,
    draft,
    grants: input.menuSources.grants,
    journeys: input.menuSources.sources.journeys,
    sources: input.menuSources.sources,
    processes: input.menuSources.processes,
  });
  const menuInfo = p2MenuFile(input.moduleName, P2_MENU_DEVICE);
  const existing = await readJson<PoolMenuFile>(menuInfo);
  const unchanged = existing != null && canonicalJson(existing) === canonicalJson(artifact);
  const warnings = [...formatP2MenuWarnings(gate.issues), ...menuIconDropWarnings(iconDrop.dropped)];
  const menuPath = unchanged ? displayPath(menuInfo) : await writeJson(menuInfo, artifact);
  const writeFiles = !unchanged || input.pipelineTouch === 'always';
  if (writeFiles) {
    let pipeline = await requirePipeline(input.moduleName);
    pipeline = await writeStepState(pipeline, {
      status: 'approved',
      updatedAt: new Date().toISOString(),
      artifactPaths: [menuPath, ...(input.draftPath ? [input.draftPath] : [])],
    });
    pipeline = {
      ...pipeline,
      warnings,
      device: P2_MENU_DEVICE,
      actionCounts: menuActionCounts(artifact),
    };
    await writeJson(p2PipelineFile(pipeline.moduleName), pipeline);
  }
  if (writeFiles) {
    await writeJson(menuInputInfo(input.moduleName), {
      inputHash: await p2MenuInputHash(input.menuSources, await readLiveScreens(input.moduleName)),
      attempt: input.attempt,
    } satisfies P2MenuInputRecord);
  }
  return { kind: 'accepted', artifact, menuPath, warnings, unchanged };
}

/** Same input and an accepted stored answer: finish by code. Otherwise the caller asks the model. */
async function reuseAcceptedMenu(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  moduleName: string,
  menuSources: P2MenuSources,
): Promise<mls.msg.AgentIntent[] | null> {
  const inputHash = await p2MenuInputHash(menuSources, await readLiveScreens(moduleName));
  const project = moduleFile(moduleName).project;
  let pair = await readUsableMenuPair(project, moduleFolder(moduleName), inputHash);
  let fromCurrentModule = false;
  if (!pair && isP2CandidateRoot(moduleName)) {
    const navigation = await readP2ModuleNavigation(moduleName);
    if (navigation.length === 0) {
      pair = await readUsableMenuPair(project, normalizeModuleName(moduleName), inputHash);
      fromCurrentModule = pair != null;
    }
  }
  if (!pair) return null;
  const payload = unwrapP2ArtifactPayload(pair.stored.raw);
  const applied = await applyMenuAnswer({
    moduleName,
    menuSources,
    payload,
    attempt: pair.record.attempt,
    draftPath: displayPath(p2DraftFile(moduleName, 'menu20')),
    pipelineTouch: fromCurrentModule ? 'always' : 'on-change',
  });
  if (applied.kind !== 'accepted') {
    console.warn(`menu20 reused answer refused: ${applied.feedback}`);
    return null;
  }
  if (fromCurrentModule) {
    await writeJson(menuResponseInfo(moduleName, pair.record.attempt), pair.stored);
  }
  const pipeline = await readP2Pipeline(moduleName);
  const mutationParent = findMutableParent(context, parentStep);
  const trace = fromCurrentModule
    ? 'menu20 reused the accepted answer of the current module'
    : applied.unchanged
      ? 'menu20 reused the accepted answer unchanged'
      : `menu20 reused the accepted answer: ${applied.menuPath}`;
  return [
    doneAnchor(context, mutationParent, moduleName, applied.artifact, applied.menuPath, pipeline?.sourceMessages || []),
    updateStatus(context, mutationParent, step, hookSequential, 'completed', trace),
  ];
}

/** `{input, menu-<attempt>}` under `l4/<root>/pool/l2/responses/menu20`, or null when the pair cannot be reused. A null `inputHash` takes any key. */
async function readUsableMenuPair(project: number, root: string, inputHash: string | null): Promise<{ record: P2MenuInputRecord; stored: D2LlmResponseRecord } | null> {
  const folder = `${root}/pool/l2/responses/menu20`;
  const record = await readJson<P2MenuInputRecord>({ project, level: 4, folder, shortName: 'input', extension: '.json' });
  if (!record || (inputHash !== null && record.inputHash !== inputHash) || !record.attempt) return null;
  const stored = await readJson<D2LlmResponseRecord>(d2LlmResponseInfo(project, folder, 'menu', record.attempt, 4));
  if (!stored || stored.verdict !== 'accepted') return null;
  return { record, stored };
}

function menuResponseInfo(moduleName: string, attempt: string) {
  const draftInfo = p2DraftFile(moduleName, 'menu20');
  return d2LlmResponseInfo(draftInfo.project, `${draftInfo.folder}/responses/menu20`, 'menu', attempt, 4);
}

function menuInputInfo(moduleName: string) {
  const draftInfo = p2DraftFile(moduleName, 'menu20');
  return {
    project: draftInfo.project,
    level: 4 as const,
    folder: `${draftInfo.folder}/responses/menu20`,
    shortName: 'input',
    extension: '.json',
  };
}

async function requirePipeline(moduleName: string): Promise<P2PipelineState> {
  const pipeline = await readP2Pipeline(moduleName);
  if (!pipeline) throw new Error(`l2 pipeline.json is missing for ${moduleName}; entry10 must run first.`);
  return pipeline;
}

async function writeStepState(
  pipeline: P2PipelineState,
  next: P2PipelineState['steps']['menu20'] & { status: 'running' | 'approved' | 'failed'; updatedAt: string },
): Promise<P2PipelineState> {
  const updated = markP2Step(pipeline, 'menu20', next);
  await writeJson(p2PipelineFile(pipeline.moduleName), updated);
  return updated;
}

async function recordFailure(moduleName: string, error: string): Promise<void> {
  if (!moduleName) return;
  try {
    const pipeline = await readP2Pipeline(moduleName);
    if (!pipeline) return;
    await writeJson(p2PipelineFile(moduleName), markP2Step(pipeline, 'menu20', {
      status: 'failed',
      updatedAt: new Date().toISOString(),
      error,
    }));
  } catch { /* task trace remains the fallback */ }
}

function resolveArgs(context: mls.msg.ExecutionContext, value: unknown): MenuArgs {
  const root = parseRecord(value);
  const moduleName = text(root.moduleName) || memoryString(context, 'moduleName');
  return {
    planId: text(root.planId) || 'menu20',
    moduleName,
    repairAttempt: integer(root.repairAttempt),
    transportAttempt: integer(root.transportAttempt),
    gateFeedback: text(root.gateFeedback),
  };
}

function promptReady(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  hookSequential: number,
  args: string,
  systemPrompt: string,
  humanPrompt: string,
  tool: mls.msg.LLMTool,
): mls.msg.AgentIntentPromptReady {
  return {
    type: 'prompt_ready',
    args,
    messageId: context.message.orderAt,
    threadId: context.message.threadId,
    taskId: context.task?.PK || '',
    hookSequential,
    parentStepId: parentStep.stepId,
    systemPrompt,
    humanPrompt,
    tools: [tool],
    toolChoice: { type: 'function', function: { name: tool.function.name } },
  };
}

function doneAnchor(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  moduleName: string,
  artifact: PoolMenuFile,
  menuPath: string,
  sourceMessages: string[],
): mls.msg.AgentIntentAddStep {
  return addStep(context, parentStep, {
    type: 'result',
    stepId: 0,
    interaction: null,
    stepTitle: 'Menu done',
    status: 'completed',
    nextSteps: [],
    result: JSON.stringify({
      moduleName,
      artifactPaths: [menuPath],
      sourceMessages,
      actors: Object.keys(artifact.authorities),
      completedStep: 'menu20',
    }),
    planning: { planId: 'menu20-done', dependsOn: [], executionMode: 'manual_later', executionHost: 'client' },
  } as mls.msg.AIResultStep);
}

function addStep(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIPayload,
): mls.msg.AgentIntentAddStep {
  return {
    type: 'add-step',
    messageId: context.message.orderAt,
    threadId: context.message.threadId,
    taskId: context.task?.PK || '',
    parentStepId: parentStep.stepId,
    step,
  };
}

function findMutableParent(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
): mls.msg.AIAgentStep {
  const current = allSteps(context).find(item => item.stepId === parentStep.stepId);
  if (isOpenAgent(current)) return current;
  const root = context.task?.iaCompressed?.nextSteps?.[0];
  return root?.type === 'agent' ? root : parentStep;
}

function isOpenAgent(step: mls.msg.AIPayload | undefined): step is mls.msg.AIAgentStep {
  return step?.type === 'agent' && step.status !== 'completed' && step.status !== 'failed';
}

function allSteps(context: mls.msg.ExecutionContext): mls.msg.AIPayload[] {
  const root = context.task?.iaCompressed?.nextSteps || [];
  const out: mls.msg.AIPayload[] = [];
  const walk = (steps: mls.msg.AIPayload[]) => {
    for (const step of steps) {
      out.push(step);
      if (step.nextSteps?.length) walk(step.nextSteps);
    }
  };
  walk(root);
  return out;
}

function readPromptFailure(step: mls.msg.AIAgentStep, fallback: string): string {
  const payload = step.interaction?.payload?.[0];
  const recordValue = isRecord(payload) ? payload : parseRecord(payload);
  if (typeof recordValue.result === 'string' && recordValue.result.trim()) return recordValue.result.trim();
  return fallback;
}

function parseRecord(value: unknown): Record<string, unknown> {
  const parsed = parseMaybeJson(value);
  return isRecord(parsed) ? parsed : {};
}

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const clean = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(clean); } catch { return value; }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function integer(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
}

function memoryString(context: mls.msg.ExecutionContext, key: string): string {
  const value = context.task?.iaCompressed?.longMemory?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

P2_STEP_HOOKS.menu20 = {
  beforePromptStep: beforeP2MenuPromptStep,
  afterPromptStep: afterP2MenuPromptStep,
};
