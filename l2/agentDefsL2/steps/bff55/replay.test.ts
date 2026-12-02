/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/replay.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { replayRecordedD2Bff, beforePromptStep, type D2BffPromptPort, type D2BffReplayPort } from '/_102020_/l2/agentDefsL2/steps/bff55/agentD2BffPage.js';
import { sha256Text } from '/_102020_/l2/helpers/hash.js';
import type { D2LlmResponseRecord } from '/_102020_/l2/helpers/llmResponses.js';
import type { D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

const identity = { project: 102047, module: 'telegram' };
const data = { identity, inputHash: 'sha256:now', pageId: 'bots', prompt: 'p' } as unknown as D2BffContext;
const raw = { type: 'flexible', result: { toolName: 'submitD2Bff', arguments: { types: [], endpoints: [], bindings: {} } } };
const promptHash = sha256Text(data.prompt);
/** A record of the current input and the current prompt, unless `over` says otherwise. */
const record = async (over: Partial<D2LlmResponseRecord> = {}): Promise<D2LlmResponseRecord> => ({ attempt: '1', model: 'm', promptChars: 123, receivedAt: '2026-11-27T23:23:46.000Z', inputHash: 'sha256:now', promptHash: await promptHash, raw, verdict: 'D2_BFF_COMMAND_INPUT: old gate', ...over });
function port(stored: unknown, over: Partial<D2BffReplayPort> = {}): D2BffReplayPort & { approved: unknown[]; verdicts: string[] } {
  const approved: unknown[] = [];
  const verdicts: string[] = [];
  return {
    approved, verdicts,
    read: async () => stored,
    approve: async (_data, response, chars) => { approved.push([response, chars]); },
    verdict: async (_info, _record, verdict) => { verdicts.push(verdict); },
    ...over,
  };
}

void test('d2_229: a recorded answer proven to be of the same input is judged again and approved without a model', async () => {
  const stored = port(await record());
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, stored), true);
  assert.deepEqual(stored.approved, [[raw.result.arguments, 123]]);
  assert.deepEqual(stored.verdicts, ['accepted']);
});

void test('d2_231: only a record with the same input hash is judged again; no hash or another hash goes to the model', async () => {
  const same = port(await record());
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, same), true);
  const other = port(await record({ inputHash: 'sha256:before' }));
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, other), false);
  assert.deepEqual([other.approved.length, other.verdicts.length], [0, 0]);
  // an older record has no hash: even when it is newer than the approved inputs it is not proven
  const noHash = port(await record({ inputHash: undefined, receivedAt: '2099-01-01T00:00:00.000Z' }));
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, noHash), false);
  assert.deepEqual([noHash.approved.length, noHash.verdicts.length], [0, 0]);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(await record({ inputHash: '' }))), false);
});

void test('d2_248: a record of the same input but of another prompt, or without a prompt hash, goes to the model', async () => {
  const another = port(await record({ promptHash: await sha256Text('another prompt') }));
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, another), false);
  assert.deepEqual([another.approved.length, another.verdicts.length], [0, 0]);
  const older = port(await record({ promptHash: undefined }));
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, older), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(await record({ promptHash: '' }))), false);
  assert.deepEqual([older.approved.length, older.verdicts.length], [0, 0]);
  const same = port(await record());
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, same), true);
});

void test('d2_229: a record the gate refuses, an unreadable one, a repair or a missing one goes to the model', async () => {
  const refused = port(await record(), { approve: async () => { throw new Error('D2_BFF_COMMAND_INPUT: still wrong'); } });
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, refused), false);
  assert.deepEqual(refused.verdicts, []);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(await record({ raw: null }))), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(await record({ raw: { type: 'flexible', result: { toolName: 'other', arguments: {} } } }))), false);
  assert.equal(await replayRecordedD2Bff(identity, 'bots', data, port(await record({ attempt: '2' }))), false);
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
