/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/agentM4Finalize.ts" enhancement="_blank"/>

import type { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { M4_FINALIZE_AGENT_NAME, m4DoneId, m4ScopePages, markM4Step, parseM4StepInvocation, readM4Pipeline, type M4RunIdentity, type M4RunScope } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { L2_PRIMARY_GENOME } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { addAgentStep, agentResult, updateAgentStatus } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import { formatM4FinalizeReport, m4HelpFailureLine, m4RunCommand, m4RunNotes, runM4Finalize, type M4FinalizeReceipt } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import type { M4InputPage } from '/_102020_/l2/agentMaterializeL2/steps/input20/run.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { m4EditsWarning, m4EntryAccepted, m4LogEntries, m4OtherPending, m4PagePending, m4PageParts, type M4Pending, type M4Refusal, stopM4LogOnFailure } from '/_102020_/l2/agentMaterializeL2/helpers/m4Log.js';
import { readM4Snapshot, sharedReceiptInfo, type M4SharedReceipt } from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import { cleanAgentPipeline } from '/_102020_/l2/helpers/cleanAgentPipeline.js';
import { moduleGaps, type ModuleGap } from '/_102020_/l2/helpers/moduleGaps.js';
import { addL2LogLines, closeL2Log } from '/_102020_/l2/helpers/moduleLogL2.js';

export function createAgent(): IAgentAsync {
  return stopM4LogOnFailure({ agentName: M4_FINALIZE_AGENT_NAME, agentProject: 102020, agentFolder: 'agentMaterializeL2/steps/finalize70', agentDescription: 'Register the generated pages of the module in l5/config.json and close the run, without an LLM call', visibility: 'private', beforePromptStep });
}

interface M4MissingItem { name: string; reason: string }
/** What the run asked for and did not get (d2_405): one item per page, the same that goes to the log (l2_d2_410). */
interface M4Shortfall {
  screens: M4Pending[];
  /** Refused by input20: the fix is in their defs, asking again does not change them. */
  refused: M4Pending[];
  /** Help, navigation texts and the "About" page. */
  others: M4Pending[];
  /** Missing outside --page, --device or --genome: said, and fails nothing. */
  outside: string[];
  /** Pages whose mobile screen alone is missing: a phone opens their desktop one. */
  mobileOnly: string[];
  /** Pages asked that wait for their definitions: agentDefsL2 counts them. */
  waiting: string[];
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
  const out: M4Shortfall = { screens: [], refused: [], others: [], outside: [], mobileOnly: [], waiting: [] };
  const inPages = (pageId: string) => m4ScopePages([pageId], scope).length > 0;
  const held = new Set(snapshot.held ?? []);

  const refusals = new Map<string, M4Refusal[]>();
  const refusedUnits = new Set<string>();
  const refuse = (pageId: string, genome: string, reason: string, inScope: boolean) => {
    const name = genome ? `${pageId} ${genome}` : pageId;
    refusedUnits.add(name);
    if (inScope) refusals.set(pageId, [...refusals.get(pageId) ?? [], { genome, reason }]);
    else out.outside.push(`${name} (refused at input)`);
  };
  for (const page of snapshot.pages) {
    if (held.has(page.pageId)) continue;
    if (page.status === 'refused') { refuse(page.pageId, '', refusalReason(page), inPages(page.pageId)); continue; }
    for (const variant of page.variants ?? []) {
      if (variant.status !== 'refused') continue;
      refuse(page.pageId, variant.genome, refusalReason(page, variant.genome), inPages(page.pageId) && (!scope.genome || scope.genome === variant.genome));
    }
  }

  // asked and not done, with or without its screen on disk
  out.waiting.push(...[...held].filter(inPages));

  // A page of the plan with no def at all is not of this run: whoever counts it is agentDefsL2.
  const known = new Set([...snapshot.pages.map(page => page.pageId), HELP_ABOUT_PAGE_ID]);
  const gaps = (await moduleGaps(identity) ?? []).filter(gap => known.has(gap.name.split(' ')[0]));
  const missing = new Set(gaps.map(gap => gap.name));
  let aboutMissing = false;
  const open: ModuleGap[] = [];
  for (const gap of gaps) {
    const [pageId, part, genome = L2_PRIMARY_GENOME] = gap.name.split(' ');
    if (pageId === HELP_ABOUT_PAGE_ID && !snapshot.accepted.includes(pageId) && !snapshot.refused.includes(pageId)) { aboutMissing = snapshot.accepted.length > 0; continue; } // with no screen at all it is not owed yet
    if (refusedUnits.has(pageId) || refusedUnits.has(`${pageId} ${genome}`)) continue;
    if (held.has(pageId)) continue;
    open.push(gap);
  }
  const asked = (gap: ModuleGap) => {
    const [pageId, part, genome = L2_PRIMARY_GENOME] = gap.name.split(' ');
    return inPages(pageId) && (part === 'shared' || ((!scope.device || part === scope.device) && (!scope.genome || genome === scope.genome)));
  };
  const openIds = [...new Set([...open.map(gap => gap.name.split(' ')[0]), ...refusals.keys()])];
  for (const pageId of openIds) {
    const own = open.filter(gap => gap.name.split(' ')[0] === pageId);
    // one line says all that the page lacks; a page with a line of an earlier run keeps it while it lacks something
    const counted = own.some(asked) || !!snapshot.openBefore?.includes(pageId);
    if (!counted) out.outside.push(...own.map(gap => gap.name));
    const parts = counted ? await m4PageParts(identity, pageId, own) : [];
    const refused = refusals.get(pageId) ?? [];
    if (parts.length) out.screens.push(m4PagePending(pageId, parts, refused));
    else if (refused.length) out.refused.push(m4PagePending(pageId, [], refused));
    if (counted && missing.has(`${pageId} mobile`) && !missing.has(`${pageId} desktop`) && !missing.has(`${pageId} shared`)) out.mobileOnly.push(pageId);
  }

  const pipeline = await readM4Pipeline(identity);
  const help = m4HelpFailureLine(pipeline);
  if (help) out.others.push(m4OtherPending('help', 'help', help));
  if (pipeline?.steps.nav67?.status === 'failed') out.others.push(m4OtherPending('navigation', 'navigation texts', pipeline.steps.nav67.diagnostic ?? '(no message)'));
  const about = receipt.problems.filter(problem => problem.startsWith('M4_ABOUT_'));
  if (about.length || aboutMissing) {
    const reason = about.join(' ') || 'not generated';
    out.others.push({ item: 'page:about', name: 'About page', reason, fix: 'repeat', kind: 'page', pageId: HELP_ABOUT_PAGE_ID, reasons: [reason] });
  }
  return out;
}

/** What is pending in the scope of the run: name, reason and what to do about it. */
function pendingOf(short: M4Shortfall): M4Pending[] {
  return [...short.screens, ...short.refused, ...short.others];
}

/** The lines of the run in the log: what is pending, and the warnings of the pages written by code. */
async function writeRunLines(identity: M4RunIdentity, taskId: string, scope: M4RunScope, short: M4Shortfall): Promise<void> {
  const snapshot = await readM4Snapshot(identity, studioPagePort);
  const warnings = [];
  for (const pageId of snapshot.accepted) {
    const shared = await studioPagePort.readJson<M4SharedReceipt>(sharedReceiptInfo(identity, pageId));
    if (shared?.findings?.some(item => item.code === 'M4_REGISTER_STUDIO_EDITS')) warnings.push(await m4EditsWarning(identity, pageId));
  }
  await addL2LogLines(identity, taskId, [...await m4LogEntries(identity, scope, pendingOf(short)), ...warnings]);
}

/** The chat card shows the first line: it says what is pending. */
function headline(short: M4Shortfall, names: readonly string[], nothing: boolean): string {
  const count = names.length;
  const list = names.join(', ');
  if (!short.screens.length && !short.refused.length) return `${short.outside.length || short.waiting.length ? 'The screens of this run are ready.' : 'All screens are ready and in the menu.'} ${count} pending: ${list}.`;
  const start = `Completed with ${count} pending${nothing ? ', nothing generated' : ''}`;
  const line = `${start}: ${list}.`;
  return line.length <= 100 ? line : `${start}, named below.`;
}

/** The message of the step: the report alone when nothing asked for is pending. */
function closingMessage(module: string, scope: M4RunScope, receipt: M4FinalizeReceipt, short: M4Shortfall, nothing: boolean): string {
  const report = formatM4FinalizeReport(receipt);
  const outside = short.outside.length ? [`Outside this run, not counted: ${short.outside.join(', ')}.`] : [];
  if (short.waiting.length) outside.push(`Not asked, waiting for their definitions (agentDefsL2 counts them): ${short.waiting.join(', ')}.`);
  const pending = pendingOf(short);
  if (!pending.length) return [report, ...outside].join('\n');
  const redo = pending.some(item => item.fix === 'repeat');
  const command = m4RunCommand(module, scope);
  const fix = [...short.screens, ...short.refused].flatMap(item => (item.refusals ?? []).map(refusal => refusal.genome ? `${item.pageId} ${refusal.genome}` : item.pageId)).join(', ');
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
    const snapshot = await readM4Snapshot(identity, studioPagePort);
    // l2_d2_410: with the defs at work, the screens they deleted are coming back and keep their place.
    const { receipt, path } = await runM4Finalize(identity, studioPagePort, { dropMissing: m4EntryAccepted(snapshot) });
    const nothing = !snapshot.accepted.length;
    const short = await shortfallOf(identity, invocation.scope, receipt);
    const message = closingMessage(identity.module, invocation.scope, receipt, short, nothing);
    const taskId = context.task?.PK || '';
    await writeRunLines(identity, taskId, invocation.scope, short);
    const notes = await m4RunNotes(identity);
    await markM4Step(identity, 'finalize70', { status: 'approved', artifactPaths: [path, receipt.configPath] });
    const left = await cleanAgentPipeline(identity, 'agentMaterializeL2');
    await closeL2Log(identity, taskId);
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
