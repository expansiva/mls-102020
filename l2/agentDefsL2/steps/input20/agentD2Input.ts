/// <mls fileReference="_102020_/l2/agentDefsL2/steps/input20/agentD2Input.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { D2_INPUT_AGENT_NAME, markD2StepApproved, markD2StepFailed, parseD2StepInvocation } from '/_102020_/l2/agentDefsL2/helpers/d2Core.js';
import { addD2Step, d2Result, updateD2Status } from '/_102020_/l2/agentDefsL2/helpers/d2Intents.js';
import { buildD2InputSnapshot, destinationsFor } from '/_102020_/l2/helpers/defsInput/gate.js';
import { assertD2InputSourcesStable, readD2Input, readD2InputBundle, fileInfoFromRef, writeAcceptedD2Input, writeRefusedD2Input } from '/_102020_/l2/helpers/defsInput/io.js';
import { D2InputValidationError, type D2InputArtifacts, type D2InputProblem, type D2InputSnapshot, type D2RunIdentity } from '/_102020_/l2/helpers/defsInput/contracts.js';
import { d2NeedsRecalcProblem } from '/_102020_/l2/helpers/needs/fromBundle.js';
import { fileExists, readSourceText } from '/_102035_/l2/solution/fs.js';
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
    const ready = readyPageIds(identity, bundle.artifacts, previous);
    const snapshot = await buildD2InputSnapshot(
      identity,
      bundle.artifacts,
      previous,
      bundle.changedPageIds.length ? [d2NeedsRecalcProblem(bundle.changedPageIds)] : [],
      ready,
      await readyPageLinks(identity, bundle.artifacts, ready),
    );
    await assertD2InputSourcesStable(bundle);
    const persisted = await writeAcceptedD2Input(identity, snapshot);
    await markD2StepApproved(identity, 'input20', [`l2/${identity.module}/pipeline/agentDefsL2/input.json`], snapshot.snapshotHash, parsed.scope === 'contracts');
    const result = JSON.stringify({ ...identity, completedStep: 'input20', nextStep: 'pages50', snapshotHash: snapshot.snapshotHash, writePages: snapshot.selection.writePageIds.length, reused: persisted.reused });
    return [addD2Step(context, parentStep.stepId, d2Result('Inputs ready', result, 'input20-done')),
      updateD2Status(context, parentStep, step, hookSequential, 'completed', `input20 accepted ${snapshot.selection.pages.length} page(s), snapshot ${snapshot.snapshotHash}`)];
  } catch (error) {
    const problems: D2InputProblem[] = error instanceof D2InputValidationError ? error.problems : [{ severity: 'error', code: 'INPUT_READ_FAILURE', file: 'input20', message: error instanceof Error ? error.message : String(error) }];
    await writeRefusedD2Input(identity, problems);
    const diagnostic = problems.map(problem => `${problem.code}: ${problem.message}`).join('; ');
    await markD2StepFailed(identity, 'input20', diagnostic);
    return [updateD2Status(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}

/** A page is ready when its four definitions exist and the open run, if any, did not take it to write. */
function readyPageIds(identity: D2RunIdentity, artifacts: D2InputArtifacts, previous: D2InputSnapshot | null): string[] {
  const open = new Set(previous?.selection.writePageIds ?? []);
  return effortScreensOf(artifacts).map(screen => String(screen.pageId || '').trim()).filter(pageId => pageId && !open.has(pageId)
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
