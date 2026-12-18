/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/text.ts" enhancement="_blank"/>

// help65, the part with a model (l2_d2_292 s5). The link is already decided. This file checks the
// tool answer, decides the one repair, and shapes help.json. No live model.

import type { HelpLinkedStep, HelpModelInput, HelpPageFacts } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';

export const HELP_SCHEMA_VERSION = '2026-12-06-help-v1' as const;
export const HELP_TOOL = 'submitHelp' as const;
/** Proposed ceiling (s5). A title is one line; a text is a few short paragraphs. The planner accepts or changes it. */
export const HELP_TITLE_MAX = 180;
export const HELP_TEXT_MAX = 1600;

export interface HelpStepText {
  stepId: string;
  title: Record<string, string>;
  text: Record<string, string>;
}

export interface HelpFile {
  schemaVersion: typeof HELP_SCHEMA_VERSION;
  pages: Record<string, HelpStepText[]>;
}

/** Every linked step already has a non-empty title and text in each requested language. */
export function helpFileCoversLanguages(
  file: HelpFile | null | undefined,
  languages: readonly string[],
  linked: ReadonlyArray<{ pageId: string; steps: readonly { stepId: string }[] }>,
): boolean {
  if (!file?.pages || !languages.length || !linked.length) return false;
  for (const page of linked) {
    const steps = file.pages[page.pageId];
    if (!steps) return false;
    for (const link of page.steps) {
      const step = steps.find(item => item.stepId === link.stepId);
      if (!step) return false;
      for (const language of languages) {
        if (!step.title?.[language]?.trim() || !step.text?.[language]?.trim()) return false;
      }
    }
  }
  return true;
}

export interface HelpCallUsage { cost: number; tokens: number }

/** `repair` on the first refusal, `fail` on the second. There is no third call. */
export function help65AfterGate(attempt: number, errors: readonly string[]): 'accept' | 'repair' | 'fail' {
  if (!errors.length) return 'accept';
  return attempt >= 2 ? 'fail' : 'repair';
}

/**
 * A help failure never stops the module (l2_d2_292, planner, 06/12): the text is accessory, so finalize70 still
 * registers the pages with the help.json that exists (the previous one, or none). The failure is not silent: the
 * pipeline step stays `failed` with the message, and the last line of the task says `help65 failed: <message>`.
 */
export function help65Failure(diagnostic: string): { report: string; step: { status: 'failed'; diagnostic: string } } {
  return { report: `help65 failed: ${diagnostic}`, step: { status: 'failed', diagnostic } };
}

export function helpFactsFromDefs(
  pageId: string,
  label: string,
  page11: { intent?: string; sections?: Array<{ id?: string; purpose?: string }>; organisms?: Record<string, { kind?: string; text?: string }> } | null,
  shared: { entry?: { params?: Record<string, unknown> }; requests?: Record<string, unknown> } | null,
): HelpPageFacts {
  const sections = (page11?.sections ?? []).map(section => [section.id, section.purpose].filter(Boolean).join(': ')).filter(Boolean);
  const organisms = Object.entries(page11?.organisms ?? {}).map(([id, organism]) => [id, organism.kind, organism.text].filter(Boolean).join(': '));
  return {
    pageId,
    label: label || pageId,
    intent: page11?.intent?.trim() || '',
    sections,
    organisms,
    actions: Object.keys(shared?.requests ?? {}),
    fields: Object.keys(shared?.entry?.params ?? {}),
  };
}

export function help65HumanPrompt(input: HelpModelInput): string {
  const lines = [
    `# Module`,
    `${input.moduleTitle || '(no title)'}`,
    `Languages: ${input.languages.join(', ') || '(none)'}`,
    '',
    '# Pages',
  ];
  for (const page of input.pages) {
    lines.push(
      `## ${page.pageId}`,
      `Label: ${page.label}`,
      `Intent: ${page.intent || '(none)'}`,
      `Sections: ${page.sections.join(' | ') || '(none)'}`,
      `Organisms: ${page.organisms.join(' | ') || '(none)'}`,
      `Actions: ${page.actions.join(', ') || '(none)'}`,
      `Fields: ${page.fields.join(', ') || '(none)'}`,
      '',
    );
  }
  lines.push('# Explain steps');
  for (const step of input.steps) {
    lines.push(`- ${step.order}. ${step.stepId} on ${step.entity} (page from the link). Title: ${step.title}. Intent: ${step.intent || '(none)'}`);
  }
  return lines.join('\n');
}

export function help65RepairHuman(input: HelpModelInput, diagnostic: string, refused: unknown): string {
  return [help65HumanPrompt(input), '', '# Gate', diagnostic, '', '# Refused submitHelp', JSON.stringify(refused ?? null, null, 2)].join('\n');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function langMap(value: unknown): Record<string, string> | null {
  const row = asRecord(value);
  if (!row) return null;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(row)) {
    if (typeof item !== 'string') return null;
    out[key] = item.trim();
  }
  return out;
}

/** The tool arguments, or a parse error that goes to the same one repair as a gate miss. */
export function parseHelpTool(payload: unknown): { pages: Array<{ pageId: string; steps: HelpStepText[] }> } | { error: string } {
  const root = asRecord(payload) ?? {};
  const result = root.type === 'flexible' ? asRecord(root.result) : null;
  if (result && result.toolName !== HELP_TOOL) return { error: `HELP_TOOL: expected ${HELP_TOOL}.` };
  let args: unknown = result ? result.arguments : root.arguments ?? root.payload ?? root;
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch { return { error: 'HELP_TOOL_JSON: the tool arguments are not JSON.' }; }
  }
  const value = asRecord(args);
  const pages = asRecord(value?.pages);
  if (!pages) return { error: 'HELP_TOOL: pages must be an object with one key per linked page.' };
  const parsed: Array<{ pageId: string; steps: HelpStepText[] }> = [];
  for (const [pageId, rawPage] of Object.entries(pages)) {
    const page = asRecord(rawPage);
    if (!page) return { error: `HELP_TOOL: page ${pageId} must be an object with one key per linked step.` };
    const steps: HelpStepText[] = [];
    for (const [stepId, rawStep] of Object.entries(page)) {
      const step = asRecord(rawStep);
      const title = langMap(step?.title);
      const text = langMap(step?.text);
      if (!title || !text) return { error: `HELP_TOOL: step ${stepId} needs title and text.` };
      steps.push({ stepId, title, text });
    }
    parsed.push({ pageId, steps });
  }
  return { pages: parsed };
}

/**
 * What the call cost. The platform puts it on `step.interaction`: `cost` (US$) and a trace line
 * `provider: … inputTokens:N outputTokens:M cost:$X …` (one per provider call, a fallback adds one). The tool answer (`payload`) carries a `usage` only on some providers,
 * so it is the fallback.
 */
export function help65Usage(payload: unknown, interaction?: { cost?: unknown; trace?: unknown } | null): HelpCallUsage {
  const root = asRecord(payload) ?? {};
  const usage = asRecord(root.usage) ?? {};
  // A call the platform retried on a fallback model leaves one line per provider call: all of them were paid, so all are summed.
  const lines = (Array.isArray(interaction?.trace) ? interaction!.trace as unknown[] : []).map(line => (typeof line === 'string' ? /inputTokens:(\d+)\s+outputTokens:(\d+)/u.exec(line) : null)).filter((match): match is RegExpExecArray => match !== null);
  const cost = typeof interaction?.cost === 'number' ? interaction.cost : typeof root.cost === 'number' ? root.cost : typeof usage.cost === 'number' ? usage.cost : 0;
  const tokens = lines.length ? lines.reduce((sum, match) => sum + Number(match[1]) + Number(match[2]), 0)
    : typeof usage.total_tokens === 'number' ? usage.total_tokens
      : (typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : 0) + (typeof usage.completion_tokens === 'number' ? usage.completion_tokens : 0);
  return { cost, tokens };
}

/**
 * Gate. Every linked step has a title and a text, in every module language, on a page that was linked,
 * and both stay under the ceiling. The message is what the one repair receives.
 */
export function gateHelp(
  linked: ReadonlyArray<{ pageId: string; steps: readonly HelpLinkedStep[] }>,
  languages: readonly string[],
  answer: { pages: Array<{ pageId: string; steps: HelpStepText[] }> },
): string[] {
  const errors: string[] = [];
  const expectedPages = new Set(linked.map(page => page.pageId));
  const expectedSteps = new Map(linked.flatMap(page => page.steps.map(step => [step.stepId, page.pageId] as const)));
  const seen = new Set<string>();
  for (const page of answer.pages) {
    if (!expectedPages.has(page.pageId)) {
      errors.push(`HELP_PAGE: ${page.pageId} is not a linked page.`);
      continue;
    }
    for (const step of page.steps) {
      const owner = expectedSteps.get(step.stepId);
      if (!owner) {
        errors.push(`HELP_STEP: ${step.stepId} is not a linked step.`);
        continue;
      }
      if (owner !== page.pageId) errors.push(`HELP_STEP: ${step.stepId} belongs to ${owner}, not ${page.pageId}.`);
      seen.add(step.stepId);
      for (const key of new Set([...Object.keys(step.title), ...Object.keys(step.text)])) {
        if (!languages.includes(key)) errors.push(`HELP_LANG_EXTRA: ${step.stepId} has ${key}, which is not a product language of the module (${languages.join(', ')}).`);
      }
      for (const language of languages) {
        const title = step.title[language] ?? '';
        const text = step.text[language] ?? '';
        if (!title || !text) errors.push(`HELP_LANG: ${step.stepId} is missing ${language}.`);
        if (title.length > HELP_TITLE_MAX || text.length > HELP_TEXT_MAX) errors.push(`HELP_TEXT_LIMIT: ${step.stepId} (${language}) is over the ceiling (title ${HELP_TITLE_MAX}, text ${HELP_TEXT_MAX}).`);
      }
    }
  }
  for (const [stepId] of expectedSteps) {
    if (!seen.has(stepId)) errors.push(`HELP_STEP_TEXT: ${stepId} has no text.`);
  }
  return errors;
}

/** help.json in the order of the link, not the order the model chose. */
export function helpFileFromAnswer(
  linked: ReadonlyArray<{ pageId: string; steps: readonly HelpLinkedStep[] }>,
  answer: { pages: Array<{ pageId: string; steps: HelpStepText[] }> },
): HelpFile {
  const byStep = new Map<string, HelpStepText>();
  for (const page of answer.pages) for (const step of page.steps) byStep.set(step.stepId, step);
  const pages: HelpFile['pages'] = {};
  for (const page of linked) {
    pages[page.pageId] = page.steps.map(step => {
      const row = byStep.get(step.stepId)!;
      return { stepId: step.stepId, title: { ...row.title }, text: { ...row.text } };
    });
  }
  return { schemaVersion: HELP_SCHEMA_VERSION, pages };
}

/**
 * The `submitHelp` schema, built from the link (`linkExplainSteps`) and the module languages, strict-ready
 * (collab-llm `strictIncompatibilityReason` returns null) and with nothing open. `pages` is an OBJECT with every linked page as a
 * required property; a page is an object with every linked step as a required property; a step has `title` and `text`, each with
 * every product language required. An empty answer, a missing page or a missing step cannot satisfy it. No list is open-ended.
 */
export function helpToolSchema(languages: readonly string[], linked: ReadonlyArray<{ pageId: string; steps: ReadonlyArray<{ stepId: string }> }>) {
  const keys = [...new Set(languages)];
  const perLanguage = (description: string, valueDescription: string) => ({
    type: 'object',
    additionalProperties: false,
    required: keys,
    properties: Object.fromEntries(keys.map(key => [key, { type: 'string', description: valueDescription }])),
    description,
  });
  const step = () => ({
    type: 'object',
    description: 'Title and text of this step in every product language.',
    additionalProperties: false,
    required: ['title', 'text'],
    properties: {
      title: perLanguage('One short line per product language.', 'Title in this product language.'),
      text: perLanguage('Plain paragraphs separated by a blank line, per product language. Why, what the person sees, and what to do when it goes wrong, with no labels.', 'Help text in this product language.'),
    },
  });
  const page = (steps: ReadonlyArray<{ stepId: string }>) => {
    const ids = steps.map(item => item.stepId);
    return { type: 'object', description: 'Help text for every linked step of this page.', additionalProperties: false, required: ids, properties: Object.fromEntries(ids.map(id => [id, step()])) };
  };
  const pageIds = linked.map(item => item.pageId);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['pages'],
    properties: {
      pages: {
        type: 'object',
        description: 'Help text for every linked page.',
        additionalProperties: false,
        required: pageIds,
        properties: Object.fromEntries(linked.map(item => [item.pageId, page(item.steps)])),
      },
    },
  } as const;
}

/** One recorded model answer, kept also when the gate refuses it (as the bff55 `responses/`). */
export function help65AttemptRecord(
  identity: { project: number; module: string },
  attempt: number,
  payload: unknown,
  errors: readonly string[],
  receivedAt: string,
): { folder: string; shortName: string; value: Record<string, unknown> } {
  return {
    folder: `${identity.module}/pipeline/agentMaterializeL2/help65/responses`,
    shortName: `attempt-${attempt}`,
    value: { schemaVersion: HELP_SCHEMA_VERSION, project: identity.project, module: identity.module, attempt, receivedAt, gate: errors.length ? 'refused' : 'accepted', errors: [...errors], raw: payload ?? null },
  };
}
