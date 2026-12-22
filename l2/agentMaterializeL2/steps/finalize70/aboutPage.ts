/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/finalize70/aboutPage.ts" enhancement="_blank"/>

// The "About" page of `aboutModule` (l2_d2_376 s4), pure: the L4 title, the texts of help.json and the `.ts` of one device.
// No route file, no shared, no defs and no collab_i18n markers: the language agent does not translate it, finalize70
// writes it again from help.json. Every text is a string literal of a constant, never part of the `html` template.

import { m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { HELP_ABOUT_PAGE_ID } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import { m4PageClassName, m4PageTag } from '/_102020_/l2/agentMaterializeL2/steps/pages50/gate.js';
import { onboardingKind } from '/_102020_/l2/helpers/onboardingJourneys.js';

/** Second line of the generated file: an `about.ts` without it was written by someone else. */
export const M4_ABOUT_SOURCE_MARK = '// Onboarding "About" page: finalize70 writes it again from help.json.';

export interface M4AboutMessage {
  title: string;
  steps: Array<{ title: string; text: string }>;
}

/** The `business.title` of `aboutModule` ('' when it has none), or null when the file is not that onboarding journey. */
export function m4AboutTitle(journeySource: string): string | null {
  const journey = parseL4Literal(journeySource);
  if (!journey || onboardingKind(journey) !== 'about') return null;
  const title = (journey.business as { title?: unknown }).title;
  return typeof title === 'string' ? title.trim() : '';
}

/** A language map of help.json or navigation.json, by catalogue key (`pt-BR` → `pt-br`). Empty texts are left out. */
function byLocale(map: unknown): Map<string, string> {
  const out = new Map<string, string>();
  if (!map || typeof map !== 'object') return out;
  for (const [language, text] of Object.entries(map as Record<string, unknown>)) {
    if (typeof text === 'string' && text.trim()) out.set(m4LocaleKey(language), text);
  }
  return out;
}

/**
 * One catalogue entry per language that has the title and the text of every `about` step of help.json; null when none
 * does. `order` puts the module languages first (the first key is the fallback of the page). The page title of a language
 * is the menu label of navigation.json, only while its userLanguage text is still `label`.
 */
export function m4AboutMessages(input: {
  help: unknown;
  navigationText: unknown;
  label: string;
  userLanguage: string;
  order: readonly string[];
}): Record<string, M4AboutMessage> | null {
  const list = (input.help as { pages?: Record<string, unknown> } | null | undefined)?.pages?.[HELP_ABOUT_PAGE_ID];
  if (!Array.isArray(list) || list.length === 0) return null;
  const steps = (list as Array<{ title?: unknown; text?: unknown }>).map(step => ({ title: byLocale(step?.title), text: byLocale(step?.text) }));
  const complete = [...steps[0].text.keys()].filter(key => steps.every(step => step.title.has(key) && step.text.has(key)));
  if (!complete.length) return null;
  const rank = (key: string) => {
    const at = input.order.indexOf(key);
    return at < 0 ? input.order.length : at;
  };
  const stored = (input.navigationText as { items?: Record<string, { label?: unknown }> } | null | undefined)?.items?.[HELP_ABOUT_PAGE_ID];
  const labels = byLocale(stored?.label);
  const current = labels.get(m4LocaleKey(input.userLanguage)) === input.label;
  const messages: Record<string, M4AboutMessage> = {};
  for (const key of complete.sort((a, b) => rank(a) - rank(b))) {
    messages[key] = {
      title: (current ? labels.get(key) : undefined) ?? input.label,
      steps: steps.map(step => ({ title: step.title.get(key)!, text: step.text.get(key)! })),
    };
  }
  return messages;
}

export function m4AboutPageSource(project: number, module: string, device: 'desktop' | 'mobile', messages: Record<string, M4AboutMessage>): string {
  return [
    `/// <mls fileReference="_${project}_/l2/${module}/web/${device}/page11/${HELP_ABOUT_PAGE_ID}.ts" enhancement="_102020_/l2/enhancementAura"/>`,
    M4_ABOUT_SOURCE_MARK,
    '',
    "import { html } from 'lit';",
    "import { customElement } from 'lit/decorators.js';",
    "import { StateLitElement } from '/_102029_/l2/stateLitElement.js';",
    '',
    'interface AboutMessage { title: string; steps: Array<{ title: string; text: string }> }',
    '',
    `const aboutMessages: Record<string, AboutMessage> = ${JSON.stringify(messages, null, 2)};`,
    '',
    `@customElement('${m4PageTag(project, module, device, HELP_ABOUT_PAGE_ID)}')`,
    `export class ${m4PageClassName(module, device, HELP_ABOUT_PAGE_ID)} extends StateLitElement {`,
    '  render() {',
    '    const msg = aboutMessages[this.getMessageKey(aboutMessages)];',
    '    return html`',
    '      <main class="min-h-screen bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)]">',
    '        <article class="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">',
    '          <h1 class="text-2xl font-semibold text-[var(--text-strong,currentColor)]">${msg.title}</h1>',
    '          ${msg.steps.map(step => html`',
    '            <section>',
    '              <h2 class="text-lg font-semibold text-[var(--text-strong,currentColor)]">${step.title}</h2>',
    '              <p class="mt-2 whitespace-pre-line">${step.text}</p>',
    '            </section>',
    '          `)}',
    '        </article>',
    '      </main>',
    '    `;',
    '  }',
    '}',
    '',
  ].join('\n');
}
