import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ApiError } from '@/api/client';
import type { ChatMessageDto } from '@/services/chat';
import { useMessagesStore } from './messages';

const api = vi.hoisted(() => ({ getMessages: vi.fn(), send: vi.fn() }));
vi.mock('@/services/chat', () => ({ MAX_PAGE_SIZE: 200, ChatService: () => api }));

const ROOM = 1;
const me = { id: 2, displayName: 'Ana Souza' };
const msg = (id: number, over: Partial<ChatMessageDto> = {}): ChatMessageDto => ({
  id,
  conversationId: ROOM,
  senderId: 3,
  senderName: 'Bruno Lima',
  body: `m${id}`,
  sentAt: new Date(2026, 11, 5, 12, 0, id).toISOString(),
  clientMessageId: `c${id}`,
  ...over,
});
const deferred = <T>() => {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('messages store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('confirms an optimistic send in place when the POST answers', async () => {
    const store = useMessagesStore();
    api.send.mockImplementation(async (_id, req) => msg(10, { ...req, senderId: me.id, senderName: me.displayName }));

    const sending = store.send(ROOM, 'hello', me);
    const [pending] = store.thread(ROOM).items;
    expect(pending).toMatchObject({ id: null, status: 'pending', body: 'hello' });

    await sending;
    expect(store.thread(ROOM).items).toHaveLength(1);
    expect(store.thread(ROOM).items[0]).toMatchObject({
      id: 10,
      status: 'sent',
      clientMessageId: pending!.clientMessageId,
    });
  });

  it('keeps one copy when the hub push arrives before the POST response', async () => {
    const store = useMessagesStore();
    const response = deferred<ChatMessageDto>();
    api.send.mockReturnValue(response.promise);

    const sending = store.send(ROOM, 'race', me);
    const { clientMessageId } = store.thread(ROOM).items[0]!;
    const confirmed = msg(11, { clientMessageId, senderId: me.id, body: 'race' });

    expect(store.upsert(confirmed)).toBe(false); // push first: replaces the optimistic copy
    response.resolve(confirmed); // then the POST response: same key, no duplicate
    await sending;

    expect(store.thread(ROOM).items).toHaveLength(1);
    expect(store.thread(ROOM).items[0]).toMatchObject({ id: 11, status: 'sent' });
  });

  it('orders confirmed messages by server id and keeps unconfirmed ones last', () => {
    const store = useMessagesStore();
    api.send.mockReturnValue(new Promise(() => {})); // never answers: stays pending
    void store.send(ROOM, 'mine, unconfirmed', me);

    store.upsert(msg(7));
    store.upsert(msg(5));
    store.upsert(msg(6));

    expect(store.thread(ROOM).items.map((m) => m.id)).toEqual([5, 6, 7, null]);
    expect(store.lastId(ROOM)).toBe(7);
  });

  it('marks a failed send and retries it with the SAME clientMessageId', async () => {
    const store = useMessagesStore();
    api.send.mockRejectedValueOnce(new ApiError(undefined, 'Network error. Check your connection.'));

    await store.send(ROOM, 'flaky', me);
    const failed = store.thread(ROOM).items[0]!;
    expect(failed).toMatchObject({ status: 'failed', error: 'Network error. Check your connection.' });

    api.send.mockImplementation(async (_id, req) => msg(12, { ...req, senderId: me.id }));
    await store.retry(ROOM, failed.clientMessageId);

    expect(api.send).toHaveBeenLastCalledWith(ROOM, { clientMessageId: failed.clientMessageId, body: 'flaky' });
    expect(store.thread(ROOM).items).toEqual([expect.objectContaining({ id: 12, status: 'sent' })]);
  });

  it('does not mark a message failed if the push already confirmed it', async () => {
    const store = useMessagesStore();
    const response = deferred<ChatMessageDto>();
    api.send.mockReturnValue(response.promise);

    const sending = store.send(ROOM, 'saved, then timed out', me);
    const { clientMessageId } = store.thread(ROOM).items[0]!;
    store.upsert(msg(13, { clientMessageId, senderId: me.id }));
    response.reject(new ApiError(undefined, 'The server took too long to respond.'));
    await sending;

    expect(store.thread(ROOM).items[0]).toMatchObject({ id: 13, status: 'sent' });
  });

  it('catches up after the last id, page by page, and returns only new messages', async () => {
    const store = useMessagesStore();
    store.upsert(msg(4));
    store.upsert(msg(5));
    const fullPage = Array.from({ length: 200 }, (_, i) => msg(6 + i));
    api.getMessages
      .mockResolvedValueOnce(fullPage) // a full page: there may be more
      .mockResolvedValueOnce([msg(206), msg(207)]); // a short page: caught up

    const fresh = await store.catchUp(ROOM);

    expect(api.getMessages).toHaveBeenNthCalledWith(1, ROOM, { afterId: 5, limit: 200 });
    expect(api.getMessages).toHaveBeenNthCalledWith(2, ROOM, { afterId: 205, limit: 200 });
    expect(fresh).toHaveLength(202);
    expect(store.lastId(ROOM)).toBe(207);
  });

  it('catches up an empty room it already loaded from id 0, and reports those as new', async () => {
    const store = useMessagesStore();
    api.getMessages.mockResolvedValueOnce([]); // first load: the room is empty
    await store.catchUp(ROOM);
    api.getMessages.mockResolvedValueOnce([msg(1), msg(2)]); // then two arrive while we're offline

    const fresh = await store.catchUp(ROOM);

    expect(api.getMessages).toHaveBeenLastCalledWith(ROOM, { afterId: 0, limit: 200 });
    expect(fresh.map((m) => m.id)).toEqual([1, 2]);
  });

  it('loads the latest page when it has nothing yet, without reporting it as new', async () => {
    const store = useMessagesStore();
    api.getMessages.mockResolvedValueOnce([msg(1), msg(2)]);

    expect(await store.catchUp(ROOM)).toEqual([]);
    expect(api.getMessages).toHaveBeenCalledWith(ROOM);
    expect(store.thread(ROOM)).toMatchObject({ loaded: true });
    expect(store.thread(ROOM).items).toHaveLength(2);
  });
});
