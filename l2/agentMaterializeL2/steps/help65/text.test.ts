/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/text.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { help65SkipsCall } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import {
  HELP_TEXT_MAX, gateHelp, help65AfterGate, help65Failure, help65Usage, helpFactsFromDefs, helpFileFromAnswer, helpToolSchema, parseHelpTool, type HelpStepText,
} from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';

const linked = [{
  pageId: 'pageA',
  steps: [{ journeyId: 'mixed', stepId: 'why', title: 'Why', intent: 'say why', entity: 'Order', actorRef: 'A', order: 1 }],
}];
const languages = ['en', 'pt'];

function step(over: Partial<HelpStepText> = {}): HelpStepText {
  return {
    stepId: 'why',
    title: { en: 'Why this step', pt: 'Por que este passo' },
    text: { en: 'It explains the order.\n\nYou see the order.\n\nTry again.', pt: 'Explica o pedido.\n\nVocê vê o pedido.\n\nTente de novo.' },
    ...over,
  };
}

function answer(steps: HelpStepText[] = [step()], pageId = 'pageA') {
  return { pages: [{ pageId, steps }] };
}

test('a recorded answer passes the gate and becomes help.json in link order', () => {
  const body = answer();
  assert.deepEqual(gateHelp(linked, languages, body), []);
  const file = helpFileFromAnswer(linked, body);
  assert.equal(file.schemaVersion, '2026-12-06-help-v1');
  assert.deepEqual(Object.keys(file.pages), ['pageA']);
  assert.equal(file.pages.pageA[0].stepId, 'why');
  assert.equal(file.pages.pageA[0].text.en.includes('\n\n'), true);
});

test('each gate miss is named', () => {
  assert.match(gateHelp(linked, languages, answer([]))[0], /^HELP_STEP_TEXT: why/u);
  const missingLang = step({ text: { en: 'Only English.\n\nSeen.\n\nRetry.', pt: '' } });
  assert.match(gateHelp(linked, languages, answer([missingLang]))[0], /^HELP_LANG: why is missing pt/u);
  assert.match(gateHelp(linked, languages, answer([step()], 'other'))[0], /^HELP_PAGE: other/u);
  assert.match(gateHelp(linked, languages, answer([step({ stepId: 'nope' })]))[0], /^HELP_STEP: nope/u);
  const extra = step({ title: { en: 'Why', pt: 'Por que', es: 'Por qué' } });
  assert.match(gateHelp(linked, languages, answer([extra]))[0], /^HELP_LANG_EXTRA: why has es/u);
  const huge = step({ text: { en: 'x'.repeat(HELP_TEXT_MAX + 1), pt: 'ok' } });
  assert.match(gateHelp(linked, languages, answer([huge]))[0], /^HELP_TEXT_LIMIT: why/u);
});

test('the repair is scheduled once and the second miss fails', () => {
  assert.equal(help65AfterGate(1, []), 'accept');
  assert.equal(help65AfterGate(1, ['HELP_LANG: why is missing pt.']), 'repair');
  assert.equal(help65AfterGate(2, ['HELP_LANG: why is missing pt.']), 'fail');
});

test('reuse does not call', () => {
  assert.equal(help65SkipsCall('abc', 'abc'), true);
  assert.equal(help65SkipsCall(undefined, 'abc'), false);
  assert.equal(help65SkipsCall('abc', 'abd'), false);
});

test('page facts come from the desktop page definition and the shared', () => {
  const facts = helpFactsFromDefs('pageA', 'Page A', {
    intent: 'Close the order',
    sections: [{ id: 'main', purpose: 'the order' }],
    organisms: { close: { kind: 'button', text: 'Close' } },
  }, {
    entry: { params: { orderId: {} } },
    requests: { closeOrder: { kind: 'cmd' } },
  });
  assert.equal(facts.intent, 'Close the order');
  assert.deepEqual(facts.sections, ['main: the order']);
  assert.deepEqual(facts.organisms, ['close: button: Close']);
  assert.deepEqual(facts.actions, ['closeOrder']);
  assert.deepEqual(facts.fields, ['orderId']);
});

test('the tool answer is read from a flexible payload and usage is optional', () => {
  const parsed = parseHelpTool({ type: 'flexible', result: { toolName: 'submitHelp', arguments: answer() } });
  assert.ok(!('error' in parsed));
  assert.deepEqual(help65Usage({ usage: { cost: 0.01, total_tokens: 40 } }), { cost: 0.01, tokens: 40 });
  assert.deepEqual(help65Usage({}), { cost: 0, tokens: 0 });
  assert.equal('error' in parseHelpTool({ type: 'flexible', result: { toolName: 'other', arguments: {} } }), true);
});

test('a failure after the one repair is named and does not stop the module', () => {
  const errors = gateHelp(linked, languages, answer([step({ text: { en: 'Only English.', pt: '' } })]));
  assert.equal(help65AfterGate(2, errors), 'fail');
  const failure = help65Failure(errors.join(' '));
  assert.match(failure.report, /^help65 failed: HELP_LANG: why is missing pt/u);
  assert.equal(failure.step.status, 'failed');
  assert.equal(failure.step.diagnostic, errors.join(' '));
});

test('the cost and tokens come from the step interaction (the real trace line), and the payload usage is the fallback', () => {
  const trace = ['starting at 2026-12-07T00:17:59.766Z', "provider: anthropic model:claude-sonnet-5-5 alias:general stage:primary user:'someone' inputTokens:3141 outputTokens:1162 cost:$0.0215 llmTime: 00:00:09.046"];
  assert.deepEqual(help65Usage({}, { cost: 0.0215, trace }), { cost: 0.0215, tokens: 4303 });
  assert.deepEqual(help65Usage({ usage: { cost: 0.01, total_tokens: 40 } }, { trace: [] }), { cost: 0.01, tokens: 40 });
  assert.deepEqual(help65Usage({ pages: [] }, null), { cost: 0, tokens: 0 });
});

/** Strict-ready by hand: every object closes with `additionalProperties: false`, declares `properties` and lists them all in `required`. */
function strictProblems(node: unknown, at = '$'): string[] {
  if (Array.isArray(node)) return node.flatMap((item, index) => strictProblems(item, `${at}[${index}]`));
  if (!node || typeof node !== 'object') return [];
  const schema = node as Record<string, unknown>;
  const problems: string[] = [];
  if (schema.type === 'object') {
    const properties = schema.properties as Record<string, unknown> | undefined;
    if (!properties) problems.push(`${at}: object without properties`);
    if (schema.additionalProperties !== false) problems.push(`${at}: additionalProperties is not false`);
    if (properties && JSON.stringify([...(schema.required as string[] ?? [])].sort()) !== JSON.stringify(Object.keys(properties).sort())) problems.push(`${at}: required is not every property`);
  }
  for (const [key, value] of Object.entries(schema)) problems.push(...strictProblems(value, `${at}.${key}`));
  return problems;
}

const PLATFORM_STRICT = new URL('../../../../../../../collab-workspace/collab-llm/src/helpers/strictToolSchema.ts', import.meta.url);

test('the submitHelp schema lists the module languages and is strict-ready, for one and for two languages', async () => {
  for (const languages of [['en'], ['en', 'pt-BR']]) {
    const schema = helpToolSchema(languages) as unknown as Record<string, unknown>;
    assert.deepEqual(strictProblems(schema), [], `strict-ready for ${languages.join(',')}`);
    const step = (((schema.properties as Record<string, any>).pages.items.properties.steps.items) as Record<string, any>).properties;
    assert.deepEqual(Object.keys(step.title.properties), languages);
    assert.deepEqual(Object.keys(step.text.properties), languages);
    assert.deepEqual(step.title.required, languages);
    assert.equal(step.text.additionalProperties, false);
    // The platform's own check (collab-llm), the one that printed "schema not strict-ready", when this checkout has it.
    if (existsSync(PLATFORM_STRICT)) {
      const { strictIncompatibilityReason } = await import(PLATFORM_STRICT.href) as { strictIncompatibilityReason: (schema: Record<string, unknown>) => string | null };
      assert.equal(strictIncompatibilityReason(schema), null, `collab-llm accepts the schema for ${languages.join(',')}`);
    }
  }
  assert.deepEqual(Object.keys((helpToolSchema(['en', 'en']) as any).properties.pages.items.properties.steps.items.properties.title.properties), ['en']);
});

test('the tokens sum every provider call of the trace, a fallback included', () => {
  const trace = [
    "provider: anthropic model:claude-sonnet-5-5 alias:general stage:primary user:'someone' inputTokens:2101 outputTokens:1505 cost:$0.0231 ERROR(TOOL_ARGS_SCHEMA) llmTime: 00:00:11.898",
    "provider: openrouter model:x-ai/grok-4.7 alias:general_high stage:fallback user:'someone' inputTokens:1253 outputTokens:3709 cost:$0.0313 llmTime: 00:00:11.937",
  ];
  assert.deepEqual(help65Usage({}, { cost: 0.0544, trace }), { cost: 0.0544, tokens: 2101 + 1505 + 1253 + 3709 });
});
