import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { TYPING_TTL_MS, usePresenceStore } from './presence';

const ROOM = 1;
const ana = { id: 2, displayName: 'Ana Souza' };
const bruno = { id: 3, displayName: 'Bruno Lima' };

describe('presence store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('replays deltas that arrived while JoinConversation was in flight', () => {
    const store = usePresenceStore();
    store.beginSnapshot(ROOM);
    // Bruno leaves AFTER the server built the snapshot, but the event beats the invoke result
    store.applyChange({ conversationId: ROOM, user: bruno, isOnline: false });
    store.applySnapshot(ROOM, [ana, bruno]);

    expect(store.onlineIn(ROOM)).toEqual([ana]);
  });

  it('applies deltas directly when no snapshot is pending', () => {
    const store = usePresenceStore();
    store.applySnapshot(ROOM, [ana]);
    store.applyChange({ conversationId: ROOM, user: bruno, isOnline: true });
    expect(store.onlineIn(ROOM)).toEqual([ana, bruno]);
  });

  it('expires a typing indicator unless it is refreshed', () => {
    const store = usePresenceStore();
    store.applyTyping({ conversationId: ROOM, user: bruno });
    vi.advanceTimersByTime(TYPING_TTL_MS - 1000);
    store.applyTyping({ conversationId: ROOM, user: bruno }); // still typing: timer restarts
    vi.advanceTimersByTime(TYPING_TTL_MS - 1000);
    expect(store.typingIn(ROOM)).toEqual([bruno]);

    vi.advanceTimersByTime(1000);
    expect(store.typingIn(ROOM)).toEqual([]);
  });

  it('stops showing someone as typing when they go offline', () => {
    const store = usePresenceStore();
    store.applySnapshot(ROOM, [bruno]);
    store.applyTyping({ conversationId: ROOM, user: bruno });
    store.applyChange({ conversationId: ROOM, user: bruno, isOnline: false });
    expect(store.typingIn(ROOM)).toEqual([]);
  });

  it('leaves the current user out of the typing list', () => {
    const store = usePresenceStore();
    store.applyTyping({ conversationId: ROOM, user: ana });
    store.applyTyping({ conversationId: ROOM, user: bruno });
    expect(store.typingIn(ROOM, ana.id)).toEqual([bruno]);
  });
});
