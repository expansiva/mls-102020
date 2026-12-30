/// <mls fileReference="_102020_/l2/agentEffortL2/agentEffortL2.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { buildL2EffortList } from '/_102020_/l2/agentEffortL2/helpers/effortList.js';
import { preserveModuleRoots, setModuleRoot } from '/_102035_/l2/solution/fs.js';
import { effortWhy, readEffortTest, readEffortVersion, writeEffortList } from '/_102035_/l2/solution/plan/effortList.js';
import { FRONTEND_PLAN_FILE, TOBE_FRONTEND_PLAN_FILE, type PlanEffortList, type PlanEffortStepArgs } from '/_102035_/l2/solution/plan/types.js';

export const EFFORT_L2_AGENT_NAME = 'agentEffortL2';

export function createAgent(): IAgentAsync {
  return {
    agentName: EFFORT_L2_AGENT_NAME,
    agentProject: 102020,
    agentFolder: 'agentEffortL2',
    agentDescription: 'List the L2 screens an alteration redoes, without an LLM call',
    visibility: 'private',
    beforePromptStep,
  };
}

async function beforePromptStep(
  _agent: IAgentMeta,
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  args?: string,
): Promise<mls.msg.AgentIntent[]> {
  return preserveModuleRoots(async () => {
    try {
      const asked = readArgs(args || step.prompt || '');
      setModuleRoot(asked.moduleName, asked.candidate);
      const version = await readEffortVersion(asked.moduleName);
      if (!version.frontend || !version.tobeFrontend) {
        throw new Error(`agentEffortL2 needs ${FRONTEND_PLAN_FILE}.json and ${TOBE_FRONTEND_PLAN_FILE}.json at the version root.`);
      }
      const testFile = await readEffortTest(asked.moduleName);
      const list = buildL2EffortList({
        moduleName: asked.moduleName,
        frontend: version.frontend,
        tobe: version.tobeFrontend,
        why: effortWhy(version.changes),
        ...(testFile ? { testItems: testFile.l2 } : {}),
      });
      await writeEffortList(asked.moduleName, list);
      return [status(context, parentStep, step, hookSequential, 'completed', summary(list))];
    } catch (error) {
      return [status(context, parentStep, step, hookSequential, 'failed', error instanceof Error ? error.message : String(error))];
    }
  });
}

function readArgs(raw: string): PlanEffortStepArgs {
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    throw new Error('agentEffortL2 needs { moduleName, effort: true, candidate }.');
  }
  if (!isRecord(value) || value.effort !== true || typeof value.moduleName !== 'string' || typeof value.candidate !== 'string') {
    throw new Error('agentEffortL2 needs { moduleName, effort: true, candidate }.');
  }
  return { moduleName: value.moduleName, effort: true, candidate: value.candidate };
}

/** One line: how many screens to change, create and remove, and whether the test file was used. */
function summary(list: PlanEffortList): string {
  const screens = list.items.filter(row => row.item.startsWith('page:'));
  const count = (action: PlanEffortList['items'][number]['do']): number => screens.filter(row => row.do === action).length;
  const file = list.testFile ? 'test file used' : 'test file not used';
  return `${count('change')} screens to change, ${count('create')} to create, ${count('remove')} to remove; ${file}`;
}

function status(
  context: mls.msg.ExecutionContext,
  parentStep: mls.msg.AIAgentStep,
  step: mls.msg.AIAgentStep,
  hookSequential: number,
  next: 'completed' | 'failed',
  traceMsg: string,
): mls.msg.AgentIntentUpdateStatus {
  return {
    type: 'update-status',
    hookSequential,
    messageId: context.message.orderAt,
    threadId: context.message.threadId,
    taskId: context.task?.PK || '',
    parentStepId: parentStep.stepId,
    stepId: step.stepId,
    status: next,
    cleaner: 'input_output',
    traceMsg,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
