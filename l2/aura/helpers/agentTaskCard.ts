/// <mls fileReference="_102020_/l2/aura/helpers/agentTaskCard.ts" enhancement="_blank"/>

// What a Studio panel has to put in place before it opens the card of an agent task it started, so the card can
// mount the agent's checkpoint.
//
// The card mounts a checkpoint with `getClarificationElement` (102027 aiAgentOrchestration), which reads, from the
// LOCAL store (IndexedDB), the task AND the message that created it (`task.messageid_created`), and swallows any
// failure — the card then stays on "Processing...". A panel starts its agent with a temporary context
// (`getTemporaryContext`): the real message is created by the server and only reaches the local store when the
// thread is synced, which is what opening the task from collab-messages does. So, before the card: the task from
// the server, stored; the creating message from the server when the store does not have it, stored.
//
// The I/O is injected (tests drive it without a browser); serviceGenome passes the real calls.

/** The fields of a task this module reads. */
export interface ITaskCardTask {
  PK?: string;
  messageid_created?: string;
}

/** The fields of a message this module reads. */
export interface ITaskCardMessage {
  threadId?: string;
  createAt?: string;
}

export interface ITaskCardDeps<T extends ITaskCardTask, M extends ITaskCardMessage> {
  fetchTask(taskId: string, messageId: string, userId: string): Promise<T | null>;
  storeTask(task: T): Promise<void>;
  readStoredTask(taskId: string): Promise<T | null>;
  readStoredMessage(messageId: string): Promise<M | null>;
  fetchMessage(threadId: string, messageId: string, userId: string): Promise<M | null>;
  storeMessage(message: M): Promise<void>;
}

export interface ITaskCardInput<T, M> {
  taskId: string;
  userId: string;
  /** The task and message the panel kept from `task-created`: the fallback when nothing better is reachable. */
  task: T;
  message?: M;
  /** The thread the panel ran the agent on. */
  threadId: string;
}

export interface ITaskCard<T, M> {
  task: T;
  message?: M;
  /** The message id the card is opened with: the task's creating message (`<threadId>/<createAt>`). */
  messageId: string;
  /** What could not be put in place; the card may still not mount its checkpoint. */
  problems: string[];
}

/** `<threadId>/<createAt>`, the key of a message in the local store. */
export function messageKey(threadId: string, createAt: string): string {
  return `${threadId}/${createAt}`;
}

/** The thread of a message key. */
export function threadOfMessageKey(messageId: string): string {
  return messageId.split('/')[0] ?? '';
}

export async function prepareTaskCard<T extends ITaskCardTask, M extends ITaskCardMessage>(
  input: ITaskCardInput<T, M>,
  deps: ITaskCardDeps<T, M>,
): Promise<ITaskCard<T, M>> {
  const problems: string[] = [];
  const keptCreateAt = input.message?.createAt ?? '';
  const keptThread = input.message?.threadId || input.threadId;
  const keptMessageId = keptThread && keptCreateAt ? messageKey(keptThread, keptCreateAt) : '';

  // 1. The task as it is NOW, written to the local store the card reads.
  let task: T = input.task;
  let fetched: T | null = null;
  try {
    fetched = keptMessageId && input.userId ? await deps.fetchTask(input.taskId, keptMessageId, input.userId) : null;
  } catch (error) {
    problems.push(`task from the server: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (fetched) {
    task = fetched;
    try { await deps.storeTask(fetched); } catch (error) { problems.push(`store task: ${String(error)}`); }
  } else {
    const stored = await deps.readStoredTask(input.taskId).catch(() => null);
    if (stored) task = stored;
    else problems.push('task: neither the server nor the local store had it');
  }

  // 2. The message that created the task, in the local store.
  const createdId = task.messageid_created || keptMessageId;
  let message: M | undefined = input.message;
  if (!createdId) {
    problems.push('the task names no creating message');
    return { task, message, messageId: keptMessageId, problems };
  }
  const storedMessage = await deps.readStoredMessage(createdId).catch(() => null);
  if (storedMessage) {
    message = storedMessage;
  } else {
    let fetchedMessage: M | null = null;
    try {
      fetchedMessage = input.userId ? await deps.fetchMessage(threadOfMessageKey(createdId), createdId, input.userId) : null;
    } catch (error) {
      problems.push(`message from the server: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (fetchedMessage) {
      message = fetchedMessage;
      try { await deps.storeMessage(fetchedMessage); } catch (error) { problems.push(`store message: ${String(error)}`); }
    } else {
      problems.push(`message ${createdId}: not in the local store and not fetched`);
    }
  }
  return { task, message, messageId: createdId, problems };
}
