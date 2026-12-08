/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/helpTranslate.ts" enhancement="_blank"/>

// Help as a free i18n block, the same shape the translator already uses for a page (l2_d2_305 s1).
// Pure: the source block, the reading of the answer, the gate, and help.json with the new language.
// Languages already in the file stay. No new size gate.

import { blockHasUntranslatedMarker, readPageMessageConsts } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import { m4LocaleConst, m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import type { HelpFile, HelpStepText } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

export interface HelpTranslateStep {
  pageId: string;
  stepId: string;
  title: string;
  text: string;
}

export interface HelpTranslateAnswer {
  steps: Record<string, { title: Record<string, string>; text: Record<string, string> }>;
}

/** One step per page, in file order. The text is the user language. */
export function helpTranslateSteps(file: HelpFile, userLanguage: string): HelpTranslateStep[] {
  const steps: HelpTranslateStep[] = [];
  for (const [pageId, page] of Object.entries(file.pages)) {
    for (const step of page) {
      steps.push({
        pageId,
        stepId: step.stepId,
        title: step.title[userLanguage] ?? '',
        text: step.text[userLanguage] ?? '',
      });
    }
  }
  return steps;
}

function propName(name: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/u.test(name) ? name : JSON.stringify(name);
}

function fieldKey(step: { pageId: string; stepId: string }, kind: 'Title' | 'Text'): string {
  return `${step.pageId}__${step.stepId}${kind}`;
}

function stepKey(step: { pageId: string; stepId: string }): string {
  return `${step.pageId}/${step.stepId}`;
}

/** The source catalogue: one key per title and one per text, in the user language. */
export function helpSourceBlock(userLanguage: string, steps: readonly HelpTranslateStep[]): string {
  const key = m4LocaleKey(userLanguage);
  const suffix = m4LocaleConst(key);
  const name = `pageMessage_${suffix}`;
  const lines = [`const ${name} = {`];
  for (const step of steps) {
    lines.push(`${propName(fieldKey(step, 'Title'))}: ${JSON.stringify(step.title)},`);
    lines.push(`${propName(fieldKey(step, 'Text'))}: ${JSON.stringify(step.text)},`);
  }
  lines.push('};');
  return [
    '/// **collab_i18n_start**',
    lines.join('\n'),
    `type PageMessageType = typeof ${name};`,
    `const pageMessages: Record<string, PageMessageType> = { '${key}': ${name} };`,
    '/// **collab_i18n_end**',
  ].join('\n');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function i18nText(payload: unknown): string | { error: string } {
  const root = asRecord(payload) ?? {};
  const result = root.type === 'flexible' ? asRecord(root.result) : null;
  if (!result || typeof result.i18n !== 'string' || !result.i18n.trim()) return { error: 'HELP_BLOCK: the answer has no i18n block.' };
  return result.i18n;
}

/** The translated block, read back per step. The user language is not taken from the model. */
export function parseHelpBlock(payload: unknown, steps: readonly HelpTranslateStep[], missing: readonly string[]): HelpTranslateAnswer | { error: string } {
  const i18n = i18nText(payload);
  if (typeof i18n !== 'string') return i18n;
  if (blockHasUntranslatedMarker(i18n)) return { error: 'HELP_UNTRANSLATED: the answer still carries collab_untranslated.' };
  const consts = readPageMessageConsts(i18n);
  const bySuffix = new Map(consts.map(row => [row.suffix, row.values]));
  const parsed: HelpTranslateAnswer['steps'] = {};
  for (const step of steps) {
    const title: Record<string, string> = {};
    const text: Record<string, string> = {};
    for (const language of missing) {
      const values = bySuffix.get(m4LocaleConst(m4LocaleKey(language)));
      if (!values) continue;
      const titleValue = values[fieldKey(step, 'Title')];
      const textValue = values[fieldKey(step, 'Text')];
      if (typeof titleValue === 'string') title[language] = titleValue.trim();
      if (typeof textValue === 'string') text[language] = textValue.trim();
    }
    parsed[stepKey(step)] = { title, text };
  }
  return { steps: parsed };
}

/** Every step has a title and a text in every new language. No marker. One repair lives in the caller. */
export function gateHelpTranslate(steps: readonly HelpTranslateStep[], missing: readonly string[], answer: HelpTranslateAnswer): string[] {
  const errors: string[] = [];
  const expected = new Set(steps.map(stepKey));
  for (const key of Object.keys(answer.steps)) {
    if (!expected.has(key)) errors.push(`HELP_STEP: ${key} is not in the file.`);
  }
  for (const step of steps) {
    const row = answer.steps[stepKey(step)];
    if (!row) {
      errors.push(`HELP_STEP: ${step.pageId}/${step.stepId} is missing.`);
      continue;
    }
    for (const language of Object.keys(row.title).concat(Object.keys(row.text))) {
      if (!missing.includes(language)) errors.push(`HELP_LANG_EXTRA: ${step.stepId} has ${language}, which is not a new language.`);
    }
    for (const language of missing) {
      if (!row.title[language]) errors.push(`HELP_LANG: ${step.pageId}/${step.stepId} is missing ${language} title.`);
      if (!row.text[language]) errors.push(`HELP_LANG: ${step.pageId}/${step.stepId} is missing ${language} text.`);
    }
  }
  return errors;
}

/** help.json with the new language on every step. Maps already stored stay, including the user language. */
export function helpFileWithLanguage(
  existing: HelpFile,
  userLanguage: string,
  answer: HelpTranslateAnswer,
): HelpFile {
  const pages: HelpFile['pages'] = {};
  for (const [pageId, page] of Object.entries(existing.pages)) {
    pages[pageId] = page.map((step): HelpStepText => {
      const row = answer.steps[stepKey({ pageId, stepId: step.stepId })];
      const title = { ...step.title, ...(row?.title ?? {}) };
      const text = { ...step.text, ...(row?.text ?? {}) };
      if (step.title[userLanguage] !== undefined) title[userLanguage] = step.title[userLanguage];
      if (step.text[userLanguage] !== undefined) text[userLanguage] = step.text[userLanguage];
      return { stepId: step.stepId, title, text };
    });
  }
  return { schemaVersion: existing.schemaVersion, pages };
}
