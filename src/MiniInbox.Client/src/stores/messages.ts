import { defineStore } from 'pinia';
import { useEventBus } from '@/composables/useEventBus';
import { ref } from 'vue';
import { apiErrorMessage } from '@/utils/apiError';
import { uuid } from '@/utils/uuid';
import { ChatService, MAX_PAGE_SIZE, type ChatMessageDto } from '@/services/chat';

export type MessageStatus = 'sent' | 'pending' | 'failed';

export type ChatItem = Omit<ChatMessageDto, 'id'> & {
  id: number | null;
  status: MessageStatus;
  error?: string;
};

interface Thread {
  items: ChatItem[];
  loaded: boolean;
}

const api = ChatService();

export const useMessagesStore = defineStore('messages', () => {
  const threads = ref(new Map<number, Thread>());

  function thread(conversationId: number): Thread {
    let t = threads.value.get(conversationId);
    if (!t) {
      t = { items: [], loaded: false };
      threads.value.set(conversationId, t);
      t = threads.value.get(conversationId)!;
    }
    return t;
  }

  function lastId(conversationId: number): number | null {
    const items = threads.value.get(conversationId)?.items ?? [];
    for (let i = items.length - 1; i >= 0; i--) if (items[i]!.id !== null) return items[i]!.id;
    return null;
  }

  function upsert(m: ChatMessageDto): boolean {
    const t = thread(m.conversationId);
    const i = t.items.findIndex((x) => x.clientMessageId === m.clientMessageId);
    const isNew = i === -1;
    if (!isNew) t.items.splice(i, 1);

    const item: ChatItem = { ...m, status: 'sent' };
    let at = t.items.findIndex((x) => x.id === null || x.id > m.id);
    if (at === -1) at = t.items.length;
    t.items.splice(at, 0, item);
    return isNew;
  }

  async function loadLatest(conversationId: number) {
    const page = await api.getMessages(conversationId);
    for (const m of page) upsert(m);
    thread(conversationId).loaded = true;
  }

  async function catchUp(conversationId: number): Promise<ChatMessageDto[]> {
    const after = lastId(conversationId);
    if (after === null && !thread(conversationId).loaded) {
      await loadLatest(conversationId);
      return [];
    }
    const fresh: ChatMessageDto[] = [];
    let cursor = after ?? 0;
    for (;;) {
      const page = await api.getMessages(conversationId, { afterId: cursor, limit: MAX_PAGE_SIZE });
      for (const m of page) if (upsert(m)) fresh.push(m);
      if (page.length < MAX_PAGE_SIZE) break;
      cursor = page[page.length - 1]!.id;
    }
    thread(conversationId).loaded = true;
    return fresh;
  }

  async function post(item: ChatItem) {
    item.status = 'pending';
    item.error = undefined;
    try {
      upsert(await api.send(item.conversationId, { clientMessageId: item.clientMessageId, body: item.body }));
    } catch (e) {
      const current = thread(item.conversationId).items.find((x) => x.clientMessageId === item.clientMessageId);
      if (current && current.status !== 'sent') {
        current.status = 'failed';
        current.error = apiErrorMessage(e, 'Could not send the message.');
      }
    }
  }

  function send(conversationId: number, body: string, sender: { id: number; displayName: string }) {
    const t = thread(conversationId);
    t.items.push({
      id: null,
      conversationId,
      senderId: sender.id,
      senderName: sender.displayName,
      body,
      sentAt: new Date().toISOString(),
      clientMessageId: uuid(),
      status: 'pending',
    });
    return post(t.items[t.items.length - 1]!);
  }

  function retry(conversationId: number, clientMessageId: string) {
    const item = threads.value.get(conversationId)?.items.find((x) => x.clientMessageId === clientMessageId);
    if (item?.status === 'failed') return post(item);
  }

  function forget(conversationId: number) {
    threads.value.delete(conversationId);
  }

  useEventBus().on('auth:logout', () => threads.value.clear());

  return { threads, thread, lastId, upsert, loadLatest, catchUp, send, retry, forget };
});
