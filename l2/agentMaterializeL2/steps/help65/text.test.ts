/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/text.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { help65SkipsCall } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import {
  HELP_TEXT_MAX, gateHelp, help65AfterGate, help65Failure, help65Usage, helpFactsFromDefs, help65AttemptRecord, helpFileFromAnswer, helpToolSchema, parseHelpTool, type HelpStepText,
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
  const args = { pages: { pageA: { why: { title: { en: 'Why', pt: 'Por que' }, text: { en: 'Because.', pt: 'Porque.' } } } } };
  const parsed = parseHelpTool({ type: 'flexible', result: { toolName: 'submitHelp', arguments: args } });
  assert.ok(!('error' in parsed));
  assert.deepEqual((parsed as { pages: Array<{ pageId: string; steps: HelpStepText[] }> }).pages.map(page => [page.pageId, page.steps.map(item => item.stepId)]), [['pageA', ['why']]]);
  assert.equal('error' in parseHelpTool({ type: 'flexible', result: { toolName: 'submitHelp', arguments: { pages: [] } } }), true, 'a list of pages is refused: pages is an object');
  assert.equal('error' in parseHelpTool({ type: 'flexible', result: { toolName: 'submitHelp', arguments: { pages: { pageA: { why: { title: { en: 'x' } } } } } } }), true, 'a step without text is refused');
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

function schemaErrors(schema: any, value: unknown, at = '$'): string[] {
  if (schema.type === 'string') return typeof value === 'string' ? [] : [`${at}: not a string`];
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${at}: not an object`];
    const row = value as Record<string, unknown>;
    const errors: string[] = [];
    for (const key of schema.required ?? []) if (!(key in row)) errors.push(`${at}: missing ${key}`);
    for (const key of Object.keys(row)) {
      if (!(key in (schema.properties ?? {}))) { if (schema.additionalProperties === false) errors.push(`${at}: unexpected ${key}`); continue; }
      errors.push(...schemaErrors(schema.properties[key], row[key], `${at}.${key}`));
    }
    return errors;
  }
  return [`${at}: schema type ${schema.type} not handled by the test`];
}

const planOf = (pages: Record<string, string[]>) => Object.entries(pages).map(([pageId, ids]) => ({ pageId, steps: ids.map(stepId => ({ stepId })) }));
const stepAnswer = (languages: string[]) => ({ title: Object.fromEntries(languages.map(l => [l, `title ${l}`])), text: Object.fromEntries(languages.map(l => [l, `text ${l}`])) });
const answerFor = (pages: Record<string, string[]>, languages: string[]) => ({ pages: Object.fromEntries(Object.entries(pages).map(([pageId, ids]) => [pageId, Object.fromEntries(ids.map(id => [id, stepAnswer(languages)]))])) });

test('the submitHelp schema is built from the link and the module languages, and is strict-ready', async () => {
  const cases: Array<[string[], Record<string, string[]>]> = [
    [['en'], { bot: ['a', 'b', 'c'], conversations: ['d'] }],
    [['en', 'pt-BR'], { bot: ['a', 'b', 'c'], conversations: ['d'] }],
    [['en', 'pt-BR'], { pageA: ['s1', 's2', 's3', 's4'], pageB: ['s5', 's6', 's7', 's8'] }],
  ];
  for (const [languages, pages] of cases) {
    const schema = helpToolSchema(languages, planOf(pages)) as any;
    assert.deepEqual(strictProblems(schema), [], `strict-ready for ${languages.join(',')} ${Object.keys(pages).join(',')}`);
    assert.deepEqual(schema.properties.pages.required, Object.keys(pages));
    assert.equal(schema.properties.pages.type, 'object');
    for (const [pageId, ids] of Object.entries(pages)) {
      const page = schema.properties.pages.properties[pageId];
      assert.deepEqual(page.required, ids);
      assert.equal(page.additionalProperties, false);
      for (const id of ids) {
        assert.deepEqual(Object.keys(page.properties[id].properties.title.properties), languages);
        assert.deepEqual(page.properties[id].properties.text.required, languages);
      }
    }
    // The platform's own check (collab-llm), the one that printed "schema not strict-ready", when this checkout has it.
    if (existsSync(PLATFORM_STRICT)) {
      const { strictIncompatibilityReason } = await import(PLATFORM_STRICT.href) as { strictIncompatibilityReason: (schema: Record<string, unknown>) => string | null };
      assert.equal(strictIncompatibilityReason(schema), null, `collab-llm accepts the schema for ${languages.join(',')}`);
    }
    // The full answer passes the schema.
    assert.deepEqual(schemaErrors(schema, answerFor(pages, languages)), []);
  }
  assert.deepEqual(Object.keys((helpToolSchema(['en', 'en'], planOf({ p: ['s'] })) as any).properties.pages.properties.p.properties.s.properties.title.properties), ['en']);
});

test('an empty answer, a missing page, a missing step or a missing language cannot satisfy the schema', () => {
  const pages = { bot: ['a', 'b', 'c'], conversations: ['d'] };
  const languages = ['en', 'pt-BR'];
  const schema = helpToolSchema(languages, planOf(pages)) as any;
  const full = answerFor(pages, languages) as any;
  assert.deepEqual(schemaErrors(schema, full), []);
  // the answer the slack gave on 06/12: only `bot`, with no steps
  assert.notDeepEqual(schemaErrors(schema, { pages: { bot: {} } }), []);
  assert.match(schemaErrors(schema, { pages: { bot: {} } }).join('\n'), /missing a/u);
  assert.match(schemaErrors(schema, { pages: [] }).join('\n'), /not an object/u);
  const noPage = structuredClone(full); delete noPage.pages.conversations;
  assert.match(schemaErrors(schema, noPage).join('\n'), /missing conversations/u);
  const noStep = structuredClone(full); delete noStep.pages.bot.b;
  assert.match(schemaErrors(schema, noStep).join('\n'), /missing b/u);
  const noLanguage = structuredClone(full); delete noLanguage.pages.bot.a.text['pt-BR'];
  assert.match(schemaErrors(schema, noLanguage).join('\n'), /missing pt-BR/u);
  const extra = structuredClone(full); extra.pages.bot.zzz = stepAnswer(languages);
  assert.match(schemaErrors(schema, extra).join('\n'), /unexpected zzz/u);
});

test('every raw answer is recorded, also the one the gate refuses', () => {
  const identity = { project: 102047, module: 'slack' };
  const refused = { type: 'flexible', result: { toolName: 'submitHelp', arguments: { pages: { bot: {} } } } };
  const one = help65AttemptRecord(identity, 1, refused, ['HELP_STEP_TEXT: a has no text.'], '2026-12-07T00:00:00.000Z');
  assert.equal(one.folder, 'slack/pipeline/agentMaterializeL2/help65/responses');
  assert.equal(one.shortName, 'attempt-1');
  assert.deepEqual(one.value.raw, refused);
  assert.equal(one.value.gate, 'refused');
  assert.deepEqual(one.value.errors, ['HELP_STEP_TEXT: a has no text.']);
  const two = help65AttemptRecord(identity, 2, undefined, [], '2026-12-07T00:00:01.000Z');
  assert.equal(two.shortName, 'attempt-2');
  assert.equal(two.value.gate, 'accepted');
  assert.equal(two.value.raw, null);
});

test('the tokens sum every provider call of the trace, a fallback included', () => {
  const trace = [
    "provider: anthropic model:claude-sonnet-5-5 alias:general stage:primary user:'someone' inputTokens:2101 outputTokens:1505 cost:$0.0231 ERROR(TOOL_ARGS_SCHEMA) llmTime: 00:00:11.898",
    "provider: openrouter model:x-ai/grok-4.7 alias:general_high stage:fallback user:'someone' inputTokens:1253 outputTokens:3709 cost:$0.0313 llmTime: 00:00:11.937",
  ];
  assert.deepEqual(help65Usage({}, { cost: 0.0544, trace }), { cost: 0.0544, tokens: 2101 + 1505 + 1253 + 3709 });
});
