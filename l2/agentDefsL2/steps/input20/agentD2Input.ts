/// <mls fileReference="_102020_/l2/agentDefsL2/steps/input20/agentD2Input.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_INPUT_AGENT_NAME, markD2StepApproved, markD2StepFailed, parseD2StepInvocation, readD2Pipeline } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { buildD2InputSnapshot, destinationsFor } from '/_102020_/l2/helpers/defsInput/gate.js';
import { assertD2InputSourcesStable, readD2Input, readD2InputBundle, fileInfoFromRef, writeAcceptedD2Input, writeRefusedD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { D2InputValidationError, type D2InputArtifacts, type D2InputProblem, type D2InputSnapshot, type D2RunIdentity } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { d2NeedsRecalcProblem } from '/_102020_/l2/helpers/needs/fromBundle.js';
import { fileExists, readSourceText } from '/_102035_/l2/solution/fs.js';
import { hasD2GeneratedFiles, saveD2Before } from '/_102020_/l2/agentDefsL2/helpers/d2Before.js';
import { clearD2Log, d2LoggedPageIds, stopD2Log } from '/_102020_/l2/agentDefsL2/helpers/d2Log.js';
import { parseD2Page11Definition, type D2Page11Definition } from '/_102020_/l2/agentDefsL2/helpers/page11.js';
import type { PoolEffortFile, PoolEffortScreen, PoolRaw } from '/_102035_/l2/solution/poolPlan.js';

export function createAgent(): IAgentAsync {
  return { agentName: D2_INPUT_AGENT_NAME, agentProject: 102020, agentFolder: 'agentDefsL2/steps/input20', agentDescription: 'Validate and freeze page11 input without an LLM call', visibility: 'private', beforePromptStep };
}

async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const parsed = parseD2StepInvocation(args || step.prompt || '', Number(mls.actualProject || 0));
  if (parsed.kind === 'refusal') return [updateD2Status(context, parentStep, step, hookSequential, 'failed', parsed.diagnostic)];
  const identity = { project: parsed.project, module: parsed.module };
  try {
    const previous = await readD2Input(identity);
    const bundle = await readD2InputBundle(identity);
    const logged = parsed.scope === 'all' ? await d2LoggedPageIds(identity) : { failed: new Set<string>(), retaken: new Set<string>() };
    // A run that did not end still has its pages: what it kept of them, or did not, stands.
    const open = new Set((await readD2Pipeline(identity))?.status === 'complete' ? [] : previous?.selection.writePageIds ?? []);
    const ready = readyPageIds(identity, bundle.artifacts, previous, logged.retaken);
    const snapshot = await buildD2InputSnapshot(
      identity,
      bundle.artifacts,
      previous,
      bundle.changedPageIds.length ? [d2NeedsRecalcProblem(bundle.changedPageIds)] : [],
      ready,
      await readyPageLinks(identity, bundle.artifacts, ready),
    );
    await assertD2InputSourcesStable(bundle);
    // l2_d2_410: the registers of a page come from backend.json. Without it there is no plan to read.
    const registerPages = snapshot.selection.pages.filter(page => page.plan?.registers?.length).map(page => page.pageId);
    if (registerPages.length && !fileExists({ project: identity.project, level: 4, folder: identity.module, shortName: 'backend', extension: '.json' })) {
      throw new D2InputValidationError([{ severity: 'error', code: 'D2_INPUT_BACKEND_MISSING', file: `l4/${identity.module}/backend.json`,
        message: `no plan to read: backend.json is missing and these pages show registers: ${registerPages.join(', ')}` }]);
    }
    // l2_d2_410 s1b: kept before any step writes, and before input.json makes the page part of an open run.
    // A page that changes, that was ready and is taken again, or that still has what was generated from it.
    if (parsed.scope === 'all') for (const page of snapshot.selection.pages) {
      const { pageId } = page;
      if (snapshot.selection.writePageIds.includes(pageId) && !open.has(pageId) && (page.status === 'toUpdate' || !logged.failed.has(pageId) || hasD2GeneratedFiles(identity, pageId))) {
        await saveD2Before(identity, pageId);
      }
    }
    const persisted = await writeAcceptedD2Input(identity, snapshot);
    await markD2StepApproved(identity, 'input20', [`l2/${identity.module}/pipeline/agentDefsL2/input.json`], snapshot.snapshotHash, parsed.scope === 'contracts');
    await clearD2Log(parsed, context.task?.PK || '', snapshot);
    return [addD2Step(context, parentStep.stepId, d2Result('Inputs ready', '', 'input20-done')),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `input20 accepted ${snapshot.selection.pages.length} page(s), snapshot ${snapshot.snapshotHash}${persisted.reused ? ', reused' : ''}`)];
  } catch (error) {
    const problems: D2InputProblem[] = error instanceof D2InputValidationError ? error.problems : [{ severity: 'error', code: 'INPUT_READ_FAILURE', file: 'input20', message: error instanceof Error ? error.message : String(error) }];
    await writeRefusedD2Input(identity, problems);
    const diagnostic = problems.map(problem => `${problem.code}: ${problem.message}`).join('; ');
    await markD2StepFailed(identity, 'input20', diagnostic);
    await stopD2Log(identity, context.task?.PK || '', diagnostic);
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}

/** A page is ready when its four definitions exist and the open run, if any, did not take it to write. */
function readyPageIds(identity: D2RunIdentity, artifacts: D2InputArtifacts, previous: D2InputSnapshot | null, pending: ReadonlySet<string>): string[] {
  const open = new Set(previous?.selection.writePageIds ?? []);
  return effortScreensOf(artifacts).map(screen => String(screen.pageId || '').trim()).filter(pageId => pageId && !open.has(pageId) && !pending.has(pageId)
    && destinationsFor(identity, pageId).every(destination => fileExists(fileInfoFromRef(`_${identity.project}_/${destination.path}`)!)));
}

function effortScreensOf(artifacts: D2InputArtifacts): PoolRaw<PoolEffortScreen>[] {
  const listed = (artifacts.effort as PoolRaw<PoolEffortFile> | null)?.screens;
  return Array.isArray(listed) ? listed as PoolRaw<PoolEffortScreen>[] : [];
}

/** d2_397: where each ready page navigates, read from its two page11. Only a removal asks for it. */
async function readyPageLinks(identity: D2RunIdentity, artifacts: D2InputArtifacts, ready: readonly string[]): Promise<Record<string, string[]>> {
  const links: Record<string, string[]> = {};
  const removed = new Set(effortScreensOf(artifacts).filter(screen => screen.status === 'toRemove').map(screen => String(screen.pageId || '').trim()));
  if (!removed.size) return links;
  for (const pageId of ready.filter(id => !removed.has(id))) {
    const targets: string[] = [];
    for (const destination of destinationsFor(identity, pageId)) {
      if (destination.kind !== 'desktopPage' && destination.kind !== 'mobilePage') continue;
      const source = await readSourceText(fileInfoFromRef(`_${identity.project}_/${destination.path}`)!);
      let organisms: D2Page11Definition['organisms'];
      try { organisms = parseD2Page11Definition(source).definition.organisms; }
      catch (error) { throw new Error(`${destination.path}: ${error instanceof Error ? error.message : String(error)}`); }
      for (const organism of Object.values(organisms)) {
        for (const intent of organism.intents) if (intent.kind === 'navigate' && intent.to) targets.push(intent.to);
      }
    }
    links[pageId] = targets;
  }
  return links;
}
