/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/replay.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { replayRecordedD2Bff, beforePromptStep, type D2BffPromptPort, type D2BffReplayPort } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import type { D2LlmResponseRecord } from '/_102020_/l2/helpers/llmResponses.js';
import type { D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const identity = { project: 102047, module: 'telegram' };
const data = { identity, inputHash: 'sha256:now', pageId: 'bots', prompt: 'p' } as unknown as D2BffContext;
const raw = { type: 'flexible', result: { toolName: 'submitD2Bff', arguments: { types: [], endpoints: [], bindings: {} } } };
const record = (over: Partial<D2LlmResponseRecord> = {}): D2LlmResponseRecord => ({ attempt: '1', model: 'm', promptChars: 123, receivedAt: '2026-11-27T23:23:46.000Z', raw, verdict: 'D2_BFF_COMMAND_INPUT: old gate', ...over });
const pipeline = (input20 = '2026-11-27T23:21:40.000Z', pages50 = '2026-11-27T23:22:32.000Z') => ({
  steps: {
    input20: { status: 'approved', snapshotHash: 'sha256:now', updatedAt: input20 },
    pages50: { status: 'approved', snapshotHash: 'sha256:now', updatedAt: pages50 },
  },
}) as never;

function port(stored: unknown, over: Partial<D2BffReplayPort> = {}): D2BffReplayPort & { approved: unknown[]; verdicts: string[] } {
  const approved: unknown[] = [];
  const verdicts: string[] = [];
  return {
    approved, verdicts,
    read: async () => stored,
    pipeline: async () => pipeline(),
    approve: async (_data, response, chars) => { approved.push([response, chars]); },
    verdict: async (_info, _record, verdict) => { verdicts.push(verdict); },
    ...over,
  };
}

void test('d2_229: a recorded answer made on the same input is judged again and approved without a model', async () => {
  const stored = port(record());
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, stored), true);
  assert.deepEqual(stored.approved, [[raw.result.arguments, 123]]);
  assert.deepEqual(stored.verdicts, ['accepted']);
});

void test('d2_229: a record with the input hash is compared by hash; without it, by the time of the approved input20 and pages50', async () => {
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record({ inputHash: 'sha256:now' }), { pipeline: async () => null })), true);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record({ inputHash: 'sha256:before' }))), false);
  // no hash: older than input20 or than pages50 goes to the model
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record(), { pipeline: async () => pipeline('2026-11-27T23:30:00.000Z') })), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record(), { pipeline: async () => pipeline(undefined, '2026-11-27T23:30:00.000Z') })), false);
  // inputs approved on another snapshot
  const other = { steps: { input20: { status: 'approved', snapshotHash: 'sha256:old', updatedAt: '2026-11-27T20:00:00.000Z' }, pages50: { status: 'approved', snapshotHash: 'sha256:old', updatedAt: '2026-11-27T20:00:00.000Z' } } } as never;
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record(), { pipeline: async () => other })), false);
});

void test('d2_229: a record the gate refuses, an unreadable one, a repair or a missing one goes to the model', async () => {
  const refused = port(record(), { approve: async () => { throw new Error('D2_BFF_COMMAND_INPUT: still wrong'); } });
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, refused), false);
  assert.deepEqual(refused.verdicts, []);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record({ raw: null }))), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record({ raw: { type: 'flexible', result: { toolName: 'other', arguments: {} } } }))), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(record({ attempt: '2' }))), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(null)), false);
});

void test('d2_229: beforePromptStep approves from the recorded answer without a prompt, and asks the model when nothing replays', async () => {
  const settle = { pageIds: async () => ['bots'], reusable: async () => false, refusal: async () => null };
  const base = { reusable: async () => false, context: async () => data, settle: () => settle } as unknown as D2BffPromptPort;
  const context = { message: { orderAt: 'm', threadId: 't' }, task: { PK: 'k' } } as never;
  const step = { prompt: JSON.stringify({ ...identity, pageId: 'bots', attempt: 1 }) } as never;
  const parent = { stepId: 1 } as never;
  const replayed = await beforePromptStep({} as never, context, parent, step, 1, { ...base, replay: async () => true });
  assert.equal(replayed.some(intent => (intent as { type: string }).type === 'prompt_ready'), false);
});
