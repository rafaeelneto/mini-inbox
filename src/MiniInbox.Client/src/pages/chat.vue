<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useChatHub } from '@/composables/useChatHub';
import { useEventBus } from '@/composables/useEventBus';
import { useWideLayout } from '@/composables/useWideLayout';
import type { ChatMessageDto } from '@/services/chat';
import { useConversationsStore } from '@/stores/conversations';
import ConversationSidebar from './chat/_components/ConversationSidebar.vue';

definePage({ meta: { fill: true } });

const route = useRoute();
const router = useRouter();
const conversations = useConversationsStore();
const { status } = useChatHub();
const wide = useWideLayout();
const inRoom = computed(() => route.name === 'chat-room');

const announcement = ref('');

async function announce(text: string) {
  announcement.value = '';
  await nextTick();
  announcement.value = text;
}

const openRoomId = () => (route.name === 'chat-room' ? Number(route.params.id) : null);

function describe(conversationId: number, messages: ChatMessageDto[]) {
  const here = conversationId === openRoomId();
  const room = conversations.byId.get(conversationId)?.name ?? 'another conversation';
  if (messages.length === 1) {
    const [m] = messages as [ChatMessageDto];
    return here ? `${m.senderName}: ${m.body}` : `New message in ${room} from ${m.senderName}`;
  }

  return here ? `${messages.length} new messages while you were away` : `${messages.length} new messages in ${room}`;
}

const bus = useEventBus();
const offIncoming = bus.on(
  'chat:incoming',
  ({ conversationId, messages }) => void announce(describe(conversationId, messages)),
);
const offRemoved = bus.on('chat:removed', ({ conversationId }) => {
  if (conversationId !== openRoomId()) return;
  const name = conversations.byId.get(conversationId)?.name ?? 'the conversation';
  void announce(`You left ${name}.`);
  void router.push({ name: 'chat' });
});
onUnmounted(() => {
  offIncoming();
  offRemoved();
});
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-row">
    <ConversationSidebar v-if="wide" class="w-72 shrink-0 border-r border-surface-200" />

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <p role="status" :data-hub-status="status" class="shrink-0 px-4 text-sm text-warning-700">
        <template v-if="status === 'reconnecting'">Connection lost. Reconnecting…</template>
        <template v-else-if="status === 'disconnected'"
          >Offline. Messages will catch up when you're back online.</template
        >
      </p>
      <div class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</div>

      <RouterView />
      <ConversationSidebar v-if="!wide && !inRoom" class="min-h-0 flex-1 border-t border-surface-200" />
    </div>
  </div>
</template>
