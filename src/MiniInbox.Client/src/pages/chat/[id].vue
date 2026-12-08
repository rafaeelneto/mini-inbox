<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PhArrowLeft from '~icons/ph/arrow-left';
import PhSignOut from '~icons/ph/sign-out';
import { apiErrorMessage } from '@/utils/apiError';
import { UiAlert, UiButton } from '@/components/lib';
import { useChatHub } from '@/composables/useChatHub';
import { useWideLayout } from '@/composables/useWideLayout';
import { useAuthStore } from '@/stores/auth';
import { useConversationsStore } from '@/stores/conversations';
import { useMessagesStore } from '@/stores/messages';
import { usePresenceStore } from '@/stores/presence';
import MessageComposer from './_components/MessageComposer.vue';
import MessageList from './_components/MessageList.vue';

definePage({
  name: 'chat-room',
  meta: { title: 'Conversation' },
});

const route = useRoute('chat-room');
const router = useRouter();
const auth = useAuthStore();
const conversations = useConversationsStore();
const messages = useMessagesStore();
const presence = usePresenceStore();
const hub = useChatHub();
const wide = useWideLayout();

const id = computed(() => Number(route.params.id));
const conversation = computed(() => conversations.byId.get(id.value));
const thread = computed(() => messages.thread(id.value));
const roomError = computed(() => hub.roomErrors.value.get(id.value));
const online = computed(() => presence.onlineIn(id.value));
const typing = computed(() => presence.typingIn(id.value, auth.user?.id));
const actionError = ref<string | null>(null);

const typingText = computed(() => {
  const names = typing.value.map((u) => u.displayName);
  if (!names.length) return '';
  return names.length === 1
    ? `${names[0]} is typing…`
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are typing…`;
});

watch(
  () => conversation.value?.name,
  (name) => {
    if (name) document.title = `${name} · Mini Inbox`;
  },
  { immediate: true },
);

watch(
  id,
  async (next, previous) => {
    actionError.value = null;
    if (previous !== undefined) await hub.close(previous);
    if (!conversations.loaded) await conversations.load().catch(() => {});
    if (conversations.byId.get(next)?.isMember) await hub.open(next);
  },
  { immediate: true },
);

onUnmounted(() => void hub.close(id.value));

async function join() {
  actionError.value = null;
  try {
    await conversations.join(id.value);
    await hub.open(id.value);
  } catch (e) {
    actionError.value = apiErrorMessage(e, 'Could not join the conversation.', {
      404: 'This conversation no longer exists.',
    });
  }
}

async function leave() {
  actionError.value = null;
  try {
    await conversations.leave(id.value);
    await router.push({ name: 'chat' });
  } catch (e) {
    actionError.value = apiErrorMessage(e, 'Could not leave the conversation.');
  }
}

function send(body: string) {
  const me = auth.user;
  if (me) void messages.send(id.value, body, me);
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col" :data-room-status="hub.liveRooms.value.has(id) ? 'live' : 'syncing'">
    <header
      class="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-surface-200 px-4 py-2 md:py-3"
    >
      <div v-if="!wide" class="basis-full">
        <UiButton :to="{ name: 'chat' }" variant="ghost" size="sm" :icon="PhArrowLeft" class="-ml-2"
          >All conversations</UiButton
        >
      </div>
      <div class="min-w-0 flex-1">
        <h1 tabindex="-1" class="truncate text-xl font-semibold md:text-2xl">
          {{ conversation?.name ?? 'Conversation' }}
        </h1>
        <p v-if="conversation?.isMember" class="text-sm text-content-300">
          <template v-if="online.length">
            Online now:
            <span v-for="(u, i) in online" :key="u.id"
              >{{ u.id === auth.user?.id ? 'You' : u.displayName }}{{ i < online.length - 1 ? ', ' : '' }}</span
            >
          </template>
          <template v-else>Nobody else is here right now.</template>
        </p>
      </div>
      <UiButton v-if="conversation?.isMember" variant="ghost" size="sm" :icon="PhSignOut" @click="leave">
        Leave<span class="sr-only"> {{ conversation.name }}</span>
      </UiButton>
    </header>

    <div v-if="actionError || roomError" class="shrink-0 px-4 pt-3">
      <UiAlert tone="error">{{ actionError ?? roomError }}</UiAlert>
    </div>

    <div v-if="conversations.loaded && !conversation" class="px-4 py-6">
      <p class="text-content-300">
        This conversation doesn't exist.
        <RouterLink :to="{ name: 'chat' }" class="text-primary-700 underline underline-offset-2"
          >See all conversations</RouterLink
        >
      </p>
    </div>

    <div v-else-if="conversation && !conversation.isMember" class="flex flex-col items-start gap-3 px-4 py-6">
      <p class="text-content-100">You're not in this conversation yet.</p>
      <UiButton @click="join">Join {{ conversation.name }}</UiButton>
    </div>

    <template v-else-if="conversation">
      <MessageList
        :items="thread.items"
        :my-id="auth.user?.id"
        :loading="!thread.loaded"
        @retry="(clientMessageId) => messages.retry(id, clientMessageId)"
      />
      <p class="h-6 shrink-0 px-4 text-sm italic text-content-300">{{ typingText }}</p>
      <MessageComposer @send="send" @typing="hub.typing(id)" />
    </template>
  </div>
</template>
