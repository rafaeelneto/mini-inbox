import { onScopeDispose, readonly, ref } from 'vue';
import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr';
import type { ChatMessageDto, PresenceChangedDto, PresenceUserDto, TypingDto } from '@/services/chat';
import { useAuthStore } from '@/stores/auth';
import { useConversationsStore } from '@/stores/conversations';
import { useMessagesStore } from '@/stores/messages';
import { usePresenceStore } from '@/stores/presence';
import { apiErrorMessage } from '@/utils/apiError';
import { useEventBus } from './useEventBus';

export type HubStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

const TYPING_EVERY_MS = 2_000;

function backoff(attempt: number) {
  return Math.min(30_000, 1_000 * 2 ** attempt) * (0.5 + Math.random() / 2);
}

function createChatHub() {
  const auth = useAuthStore();
  const conversations = useConversationsStore();
  const messages = useMessagesStore();
  const presence = usePresenceStore();
  const bus = useEventBus();

  const status = ref<HubStatus>('connecting');
  const roomErrors = ref(new Map<number, string>());
  const liveRooms = ref(new Set<number>());
  const rooms = new Set<number>();
  const lastTyping = new Map<number, number>();
  let disposed = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const connection: HubConnection = new HubConnectionBuilder()
    .withUrl('/hubs/chat')
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => backoff(ctx.previousRetryCount) })
    .configureLogging(LogLevel.Warning)
    .build();

  const myId = () => auth.user?.id;

  connection.on('MessageCreated', (m: ChatMessageDto) => {
    const isNew = messages.upsert(m);
    conversations.noteMessage(m);
    presence.stopTyping(m.conversationId, m.senderId);
    if (isNew && m.senderId !== myId()) bus.emit('chat:incoming', { conversationId: m.conversationId, messages: [m] });
  });
  connection.on('PresenceChanged', (c: PresenceChangedDto) => presence.applyChange(c));
  connection.on('UserTyping', (t: TypingDto) => {
    if (t.user.id !== myId()) presence.applyTyping(t);
  });
  connection.on('RemovedFromConversation', (id: number) => {
    rooms.delete(id);
    liveRooms.value.delete(id);
    conversations.markLeft(id);
    presence.clearRoom(id);
    bus.emit('chat:removed', { conversationId: id });
  });

  async function joinRoom(id: number) {
    liveRooms.value.delete(id);
    presence.beginSnapshot(id);
    try {
      const snapshot = await connection.invoke<PresenceUserDto[]>('JoinConversation', id);
      presence.applySnapshot(id, snapshot);
      roomErrors.value.delete(id);
    } catch (e) {
      presence.cancelSnapshot(id);
      roomErrors.value.set(id, apiErrorMessage(e, 'Could not open the conversation.'));
      return;
    }
    try {
      const fresh = (await messages.catchUp(id)).filter((m) => m.senderId !== myId());
      if (fresh.length) bus.emit('chat:incoming', { conversationId: id, messages: fresh });
      if (rooms.has(id)) liveRooms.value.add(id);
    } catch {}
  }

  const joinAll = () => Promise.all([...rooms].map(joinRoom));

  connection.onreconnecting(() => {
    status.value = 'reconnecting';
    liveRooms.value.clear();
    for (const id of rooms) presence.clearRoom(id);
  });
  connection.onreconnected(() => {
    status.value = 'connected';
    void joinAll();
  });
  connection.onclose(() => {
    status.value = 'disconnected';
    liveRooms.value.clear();
    if (!disposed) scheduleStart(0);
  });

  async function start(attempt: number) {
    if (disposed || connection.state !== HubConnectionState.Disconnected) return;
    status.value = attempt === 0 ? 'connecting' : 'disconnected';
    try {
      await connection.start();
      status.value = 'connected';
      await joinAll();
    } catch {
      status.value = 'disconnected';
      void conversations.load().catch(() => {});
      scheduleStart(attempt + 1);
    }
  }

  function scheduleStart(attempt: number) {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void start(attempt), attempt === 0 ? 0 : backoff(attempt));
  }

  const onOnline = () => {
    if (connection.state === HubConnectionState.Disconnected) scheduleStart(0);
  };
  window.addEventListener('online', onOnline);

  void start(0);

  async function open(id: number) {
    rooms.add(id);
    if (!messages.thread(id).loaded) await messages.catchUp(id).catch(() => {});
    if (connection.state === HubConnectionState.Connected) await joinRoom(id);
  }

  async function close(id: number) {
    if (!rooms.delete(id)) return;
    liveRooms.value.delete(id);
    presence.clearRoom(id);
    if (connection.state === HubConnectionState.Connected)
      await connection.invoke('LeaveConversation', id).catch(() => {});
  }

  function typing(id: number) {
    const now = Date.now();
    if (connection.state !== HubConnectionState.Connected || now - (lastTyping.get(id) ?? 0) < TYPING_EVERY_MS) return;
    lastTyping.set(id, now);
    void connection.send('Typing', id).catch(() => {});
  }

  function dispose() {
    disposed = true;
    clearTimeout(retryTimer);
    window.removeEventListener('online', onOnline);
    for (const id of rooms) presence.clearRoom(id);
    rooms.clear();
    void connection.stop();
  }

  return {
    status: readonly(status),
    roomErrors: readonly(roomErrors),
    liveRooms: readonly(liveRooms),
    open,
    close,
    typing,
    dispose,
  };
}

type ChatHub = ReturnType<typeof createChatHub>;
let shared: ChatHub | null = null;
let consumers = 0;

export function useChatHub() {
  const hub = (shared ??= createChatHub());
  consumers++;

  onScopeDispose(() => {
    if (--consumers === 0 && shared) {
      shared.dispose();
      shared = null;
    }
  });

  return hub;
}
