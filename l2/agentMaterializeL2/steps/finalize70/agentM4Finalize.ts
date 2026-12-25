/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/agentM4Finalize.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_FINALIZE_AGENT_NAME, m4DoneId, m4ScopePages, markM4Step, parseM4StepInvocation, readM4Pipeline, type M4RunIdentity, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { L2_PRIMARY_GENOME, type L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { formatM4FinalizeReport, m4HelpFailureLine, m4RunCommand, m4RunNotes, runM4Finalize, type M4FinalizeReceipt } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import type { M4InputPage } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4SlotFailure } from '/_102020_/l2/agentMaterializeL2/steps/shared40/chain.js';
import { readM4Snapshot } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { moduleGaps } from '/_102020_/l2/helpers/moduleGaps.js';

export function createAgent(): IAgentAsync {
  return { agentName: M4_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/finalize70', agentDescription: 'Register the generated pages of the module in l5/config.json and close the run, without an LLM call', visibility: 'private', beforePromptStep };
}

interface M4MissingItem { name: string; reason: string }
/** What the run asked for and did not get (d2_405). */
interface M4Shortfall {
  screens: M4MissingItem[];
  /** Refused by input20: the fix is in their defs, asking again does not change them. */
  refused: M4MissingItem[];
  /** Help, navigation texts and the "About" page. */
  others: M4MissingItem[];
  /** Missing outside --page, --device or --genome: said, and fails nothing. */
  outside: string[];
  /** Pages whose mobile screen alone is missing: a phone opens their desktop one. */
  mobileOnly: string[];
}

function refusalReason(page: M4InputPage, genome?: string): string {
  const problem = genome
    ? page.problems.find(item => item.code === 'M4_INPUT_VARIANT_REFUSED' && item.path === `${genome}:`)
    : page.problems.find(item => item.severity === 'error');
  return problem ? `${problem.code}: ${problem.message}` : 'see the input report';
}

/** Read before the run folder goes: the reason of a unit that did not come out is only there. */
async function shortfallOf(identity: M4RunIdentity, scope: M4RunScope, receipt: M4FinalizeReceipt): Promise<M4Shortfall> {
  const snapshot = await readM4Snapshot(identity, studioPagePort);
  const out: M4Shortfall = { screens: [], refused: [], others: [], outside: [], mobileOnly: [] };
  const inPages = (pageId: string) => m4ScopePages([pageId], scope).length > 0;

  const refusedUnits = new Set<string>();
  const refuse = (name: string, reason: string, inScope: boolean) => {
    refusedUnits.add(name);
    if (inScope) out.refused.push({ name, reason });
    else out.outside.push(`${name} (refused at input)`);
  };
  for (const page of snapshot.pages) {
    if (page.status === 'refused') { refuse(page.pageId, refusalReason(page), inPages(page.pageId)); continue; }
    for (const variant of page.variants ?? []) {
      if (variant.status !== 'refused') continue;
      refuse(`${page.pageId} ${variant.genome}`, refusalReason(page, variant.genome), inPages(page.pageId) && (!scope.genome || scope.genome === variant.genome));
    }
  }

  // A page of the plan with no def at all is not of this run: whoever counts it is agentDefsL2.
  const known = new Set([...snapshot.pages.map(page => page.pageId), HELP_ABOUT_PAGE_ID]);
  const gaps = (await moduleGaps(identity) ?? []).filter(gap => known.has(gap.name.split(' ')[0]));
  const missing = new Set(gaps.map(gap => gap.name));
  let aboutMissing = false;
  for (const gap of gaps) {
    const [pageId, part, genome = L2_PRIMARY_GENOME] = gap.name.split(' ');
    if (pageId === HELP_ABOUT_PAGE_ID && !snapshot.accepted.includes(pageId) && !snapshot.refused.includes(pageId)) { aboutMissing = snapshot.accepted.length > 0; continue; } // with no screen at all it is not owed yet
    if (refusedUnits.has(pageId) || refusedUnits.has(`${pageId} ${genome}`)) continue;
    const device = part === 'shared' ? undefined : part as L2Page11Device;
    if (!inPages(pageId) || (device && ((scope.device && device !== scope.device) || (scope.genome && genome !== scope.genome)))) { out.outside.push(gap.name); continue; }
    const failure = await m4SlotFailure(identity, device ? { pageId, device, genome } : { pageId });
    out.screens.push({ name: gap.name, reason: !failure ? gap.reason : device && !failure.device ? 'its shared did not come out' : failure.reason });
    if (gap.name === `${pageId} mobile` && !missing.has(`${pageId} desktop`) && !missing.has(`${pageId} shared`)) out.mobileOnly.push(pageId);
  }

  const pipeline = await readM4Pipeline(identity);
  const help = m4HelpFailureLine(pipeline);
  if (help) out.others.push({ name: 'help', reason: help });
  if (pipeline?.steps.nav67?.status === 'failed') out.others.push({ name: 'navigation texts', reason: pipeline.steps.nav67.diagnostic ?? '(no message)' });
  const about = receipt.problems.filter(problem => problem.startsWith('M4_ABOUT_'));
  if (about.length || aboutMissing) out.others.push({ name: 'About page', reason: about.join(' ') || 'not generated' });
  return out;
}

/** What is pending in the scope of the run: name, reason and what to do about it. */
function pendingOf(short: M4Shortfall): Array<M4MissingItem & { fix: 'defs' | 'repeat' }> {
  return [
    ...short.screens.map(item => ({ ...item, fix: 'repeat' as const })),
    ...short.refused.map(item => ({ name: `${item.name} (refused at input)`, reason: item.reason, fix: 'defs' as const })),
    ...short.others.map(item => ({ ...item, fix: 'repeat' as const })),
  ];
}

/** The chat card shows the first line: it says what is pending. */
function headline(short: M4Shortfall, names: readonly string[], nothing: boolean): string {
  const count = names.length;
  const list = names.join(', ');
  if (!short.screens.length && !short.refused.length) return `${short.outside.length ? 'The screens of this run are ready.' : 'All screens are ready and in the menu.'} ${count} pending: ${list}.`;
  const start = `Completed with ${count} pending${nothing ? ', nothing generated' : ''}`;
  const line = `${start}: ${list}.`;
  return line.length <= 100 ? line : `${start}, named below.`;
}

/** The message of the step: the report alone when nothing asked for is pending. */
function closingMessage(module: string, scope: M4RunScope, receipt: M4FinalizeReceipt, short: M4Shortfall, nothing: boolean): string {
  const report = formatM4FinalizeReport(receipt);
  const outside = short.outside.length ? [`Outside this run, not counted: ${short.outside.join(', ')}.`] : [];
  const pending = pendingOf(short);
  if (!pending.length) return [report, ...outside].join('\n');
  const redo = pending.some(item => item.fix === 'repeat');
  const command = m4RunCommand(module, scope);
  const fix = short.refused.map(item => item.name).join(', ');
  return [
    headline(short, pending.map(item => item.name), nothing),
    report,
    'Pending:',
    ...pending.map(item => `- ${item.name}: ${item.reason}`),
    ...outside,
    ...short.mobileOnly.map(pageId => `Only the mobile screen of ${pageId} is missing: the page stays in the menu, and a phone opens its desktop screen.`),
    ...(fix ? [`The fix for ${fix} is in the defs: repeating the command does not change a screen refused at input.`] : []),
    redo ? `To redo only ${fix ? 'the rest' : 'what is missing'}, repeat: ${command}` : `After the fix, ask again: ${command}`,
  ].join('\n');
}

/**
 * The end of a run (d2_405): registers what came out, deletes the run folder, complete or not, and completes; what was
 * asked for and did not come out is said as pending. Only a program error or an interrupted task keeps the folder.
 */
async function beforePromptStep(_agent: IAgentMeta, context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args?: string): Promise<mls.msg.AgentIntent[]> {
  const invocation = parseM4StepInvocation(args || step.prompt || '');
  if (invocation.kind === 'refusal') return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', invocation.diagnostic)];
  const identity = { project: invocation.project, module: invocation.module };
  // A restart of this step after the end: nothing is written, or the folder would come back.
  if (!await readM4Pipeline(identity)) return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', `This run has already ended and nothing was written. Ask again: ${m4RunCommand(identity.module, invocation.scope)}`)];
  try {
    const { receipt, path } = await runM4Finalize(identity, studioPagePort, { dropMissing: true });
    const nothing = !(await readM4Snapshot(identity, studioPagePort)).accepted.length;
    const message = closingMessage(identity.module, invocation.scope, receipt, await shortfallOf(identity, invocation.scope, receipt), nothing);
    const notes = await m4RunNotes(identity);
    await markM4Step(identity, 'finalize70', { status: 'approved', artifactPaths: [path, receipt.configPath] });
    const left = await cleanAgentPipeline(identity, 'agentMaterializeL2');
    const text = left ? `${message}\nPipeline not cleaned: ${left}` : message;
    return [
      addAgentStep(context, parentStep.stepId, agentResult('Pages registered', [text, ...notes].join('\n'), m4DoneId('finalize70'))),
      updateAgentStatus(context, parentStep, step, hookSequential, 'completed', text),
    ];
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message : String(error);
    try { await markM4Step(identity, 'finalize70', { status: 'failed', diagnostic }); } catch { /* the pipeline itself is missing */ }
    return [updateAgentStatus(context, parentStep, step, hookSequential, 'failed', diagnostic)];
  }
}
