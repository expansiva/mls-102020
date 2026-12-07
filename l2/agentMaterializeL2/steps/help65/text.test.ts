/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/help65/text.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { help65SkipsCall } from '/_102020_/l2/agentMaterializeL2/steps/help65/plan.js';
import {
  HELP_TEXT_MAX, gateHelp, help65AfterGate, help65Failure, help65Usage, helpFactsFromDefs, helpFileFromAnswer, parseHelpTool, type HelpStepText,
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
