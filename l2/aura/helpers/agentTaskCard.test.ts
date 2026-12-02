/// <mls fileReference="_102020_/l2/aura/helpers/agentTaskCard.test.ts" enhancement="_blank"/>

import test from 'node:test';
import assert from 'node:assert/strict';
import { messageKey, prepareTaskCard, threadOfMessageKey, type ITaskCardDeps } from '/_102020_/l2/aura/helpers/agentTaskCard.js';

type Task = { PK: string; messageid_created?: string; status?: string };
type Msg = { threadId: string; createAt: string; content?: string };

/** An in-memory local store and server, recording what was called. */
function world(opts: { serverTask?: Task | null; storedTask?: Task | null; serverMessages?: Msg[]; storedMessages?: Msg[] } = {}) {
    const calls: string[] = [];
    const storedMessages = new Map((opts.storedMessages ?? []).map((m) => [messageKey(m.threadId, m.createAt), m]));
    const serverMessages = new Map((opts.serverMessages ?? []).map((m) => [messageKey(m.threadId, m.createAt), m]));
    let storedTask = opts.storedTask ?? null;
    const deps: ITaskCardDeps<Task, Msg> = {
        fetchTask: async (taskId, messageId) => { calls.push(`fetchTask ${taskId} ${messageId}`); return opts.serverTask ?? null; },
        storeTask: async (task) => { calls.push(`storeTask ${task.PK}`); storedTask = task; },
        readStoredTask: async () => storedTask,
        readStoredMessage: async (id) => storedMessages.get(id) ?? null,
        fetchMessage: async (threadId, id) => { calls.push(`fetchMessage ${threadId} ${id}`); return serverMessages.get(id) ?? null; },
        storeMessage: async (m) => { calls.push(`storeMessage ${messageKey(m.threadId, m.createAt)}`); storedMessages.set(messageKey(m.threadId, m.createAt), m); },
    };
    return { deps, calls, storedMessages, getStoredTask: () => storedTask };
}

const KEPT_MSG: Msg = { threadId: 'th1', createAt: '20261202100000.1' };
const REAL_MSG: Msg = { threadId: 'th1', createAt: '20261202100001.5', content: 'real' };
const SERVER_TASK: Task = { PK: 't1', messageid_created: messageKey('th1', REAL_MSG.createAt), status: 'in progress' };

test('messageKey and threadOfMessageKey', () => {
    assert.equal(messageKey('th1', '2026'), 'th1/2026');
    assert.equal(threadOfMessageKey('th1/2026'), 'th1');
});

test('the panel case: the creating message is only on the server — fetched, stored, and the card gets it', async () => {
    const w = world({ serverTask: SERVER_TASK, serverMessages: [REAL_MSG] });
    const card = await prepareTaskCard({ taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' }, w.deps);
    assert.equal(card.task, SERVER_TASK);
    assert.equal(w.getStoredTask(), SERVER_TASK, 'the task the card reads is in the local store');
    assert.equal(card.message, REAL_MSG);
    assert.ok(w.storedMessages.has(SERVER_TASK.messageid_created!), 'the creating message is in the local store');
    assert.equal(card.messageId, SERVER_TASK.messageid_created);
    assert.deepEqual(card.problems, []);
});

test('the chat case: the message is already stored — no fetch', async () => {
    const w = world({ serverTask: SERVER_TASK, storedMessages: [REAL_MSG] });
    const card = await prepareTaskCard({ taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' }, w.deps);
    assert.equal(card.message, REAL_MSG);
    assert.ok(!w.calls.some((c) => c.startsWith('fetchMessage')));
});

test('opening twice: the second time everything is local already', async () => {
    const w = world({ serverTask: SERVER_TASK, serverMessages: [REAL_MSG] });
    const input = { taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' };
    await prepareTaskCard(input, w.deps);
    const before = w.calls.filter((c) => c.startsWith('fetchMessage')).length;
    const card = await prepareTaskCard(input, w.deps);
    assert.equal(w.calls.filter((c) => c.startsWith('fetchMessage')).length, before, 'no second message fetch');
    assert.equal(card.message, REAL_MSG);
    assert.deepEqual(card.problems, []);
});

test('the server task is fetched with the kept message id', async () => {
    const w = world({ serverTask: SERVER_TASK, serverMessages: [REAL_MSG] });
    await prepareTaskCard({ taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' }, w.deps);
    assert.ok(w.calls.includes(`fetchTask t1 ${messageKey('th1', KEPT_MSG.createAt)}`));
});

test('server down: the stored task is used, and the missing message is reported, not hidden', async () => {
    const w = world({ serverTask: null, storedTask: SERVER_TASK });
    const card = await prepareTaskCard({ taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' }, w.deps);
    assert.equal(card.task, SERVER_TASK);
    assert.equal(card.message, KEPT_MSG);
    assert.equal(card.problems.length, 1);
    assert.match(card.problems[0], /not in the local store and not fetched/);
});

test('a fetch that throws is a problem, not a crash', async () => {
    const w = world({ serverTask: SERVER_TASK });
    w.deps.fetchMessage = async () => { throw new Error('HTTP 500'); };
    const card = await prepareTaskCard({ taskId: 't1', userId: 'u1', task: { PK: 't1' }, message: KEPT_MSG, threadId: 'th1' }, w.deps);
    assert.ok(card.problems.some((p) => /HTTP 500/.test(p)));
});
