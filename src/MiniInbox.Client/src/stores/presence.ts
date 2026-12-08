import { defineStore } from 'pinia';
import { useEventBus } from '@/composables/useEventBus';
import { ref } from 'vue';
import type { PresenceChangedDto, PresenceUserDto, TypingDto } from '@/services/chat';

/** How long a "typing" ping counts. The sender repeats it every couple of seconds while typing. */
export const TYPING_TTL_MS = 4_000;

export const usePresenceStore = defineStore('presence', () => {
  const online = ref(new Map<number, Map<number, PresenceUserDto>>());
  const typing = ref(new Map<number, Map<number, PresenceUserDto>>());

  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const buffered = new Map<number, PresenceChangedDto[]>();

  function room<T>(map: Map<number, Map<number, T>>, conversationId: number) {
    if (!map.has(conversationId)) map.set(conversationId, new Map());
    return map.get(conversationId)!;
  }

  function beginSnapshot(conversationId: number) {
    buffered.set(conversationId, []);
  }

  function applySnapshot(conversationId: number, users: PresenceUserDto[]) {
    online.value.set(conversationId, new Map(users.map((u) => [u.id, u])));
    const pending = buffered.get(conversationId) ?? [];
    buffered.delete(conversationId);
    for (const change of pending) applyChange(change);
  }

  function cancelSnapshot(conversationId: number) {
    buffered.delete(conversationId);
  }

  function applyChange(change: PresenceChangedDto) {
    const queue = buffered.get(change.conversationId);
    if (queue) return void queue.push(change);

    const users = room(online.value, change.conversationId);
    if (change.isOnline) users.set(change.user.id, change.user);
    else {
      users.delete(change.user.id);
      stopTyping(change.conversationId, change.user.id);
    }
  }

  function applyTyping(t: TypingDto) {
    room(typing.value, t.conversationId).set(t.user.id, t.user);
    const key = `${t.conversationId}:${t.user.id}`;
    clearTimeout(typingTimers.get(key));
    typingTimers.set(
      key,
      setTimeout(() => stopTyping(t.conversationId, t.user.id), TYPING_TTL_MS),
    );
  }

  function stopTyping(conversationId: number, userId: number) {
    const key = `${conversationId}:${userId}`;
    clearTimeout(typingTimers.get(key));
    typingTimers.delete(key);
    typing.value.get(conversationId)?.delete(userId);
  }

  function clearRoom(conversationId: number) {
    online.value.delete(conversationId);
    for (const userId of [...(typing.value.get(conversationId)?.keys() ?? [])]) stopTyping(conversationId, userId);
    buffered.delete(conversationId);
  }

  function onlineIn(conversationId: number): PresenceUserDto[] {
    return [...(online.value.get(conversationId)?.values() ?? [])].sort((a, b) =>
      a.displayName.localeCompare(b.displayName),
    );
  }

  function typingIn(conversationId: number, exceptUserId?: number): PresenceUserDto[] {
    return [...(typing.value.get(conversationId)?.values() ?? [])].filter((u) => u.id !== exceptUserId);
  }

  useEventBus().on('auth:logout', () => {
    for (const key of [...typingTimers.keys()]) clearTimeout(typingTimers.get(key));
    typingTimers.clear();
    buffered.clear();
    online.value.clear();
    typing.value.clear();
  });

  return {
    online,
    typing,
    beginSnapshot,
    applySnapshot,
    cancelSnapshot,
    applyChange,
    applyTyping,
    stopTyping,
    clearRoom,
    onlineIn,
    typingIn,
  };
});
