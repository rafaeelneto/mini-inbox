import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { InternalAxiosRequestConfig } from 'axios';
import { http } from '@/api/client';
import { getEventBus } from '@/core/EventBus';
import { useAuthStore } from './auth';
import { useConversationsStore } from './conversations';
import { useMessagesStore } from './messages';
import { usePresenceStore } from './presence';

const ana = { id: 2, displayName: 'Ana Souza' };

describe('auth:logout', () => {
  beforeEach(() => {
    getEventBus().clear(); // drop listeners of stores from earlier tests
    setActivePinia(createPinia());
  });

  it('makes every store that holds user data clear itself', () => {
    const auth = useAuthStore(),
      conversations = useConversationsStore();
    const messages = useMessagesStore(),
      presence = usePresenceStore();
    auth.user = { id: 2, email: 'ana@demo.edu', displayName: 'Ana Souza' };
    conversations.list = [{ id: 1, name: 'General', memberCount: 3, isMember: true, lastMessageId: 1, createdAt: '' }];
    messages.upsert({
      id: 1,
      conversationId: 1,
      senderId: 3,
      senderName: 'Bruno',
      body: 'hi',
      sentAt: '',
      clientMessageId: 'c1',
    });
    presence.applySnapshot(1, [ana]);

    getEventBus().emit('auth:logout', { reason: 'expired' });

    expect(auth.user).toBeNull();
    expect(conversations.list).toEqual([]);
    expect(messages.threads.size).toBe(0);
    expect(presence.onlineIn(1)).toEqual([]);
  });

  it('is emitted as "expired" by a 401, but not by a failed sign-in', async () => {
    const seen = vi.fn();
    getEventBus().on('auth:logout', seen);
    // A fake transport: like a real axios error, it carries the request config (and so its url)
    const reply401 = (config: InternalAxiosRequestConfig) =>
      Promise.reject(
        Object.assign(new Error('401'), {
          isAxiosError: true,
          config,
          response: { status: 401, data: {} },
        }),
      );

    await http.get('/conversations', { adapter: reply401 }).catch(() => {});
    await http.post('/auth/login', {}, { adapter: reply401 }).catch(() => {});

    expect(seen).toHaveBeenCalledOnce();
    expect(seen).toHaveBeenCalledWith({ reason: 'expired' });
  });
});
