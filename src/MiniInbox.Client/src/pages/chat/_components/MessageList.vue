<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { UiButton } from '@/components/lib';
import type { ChatItem } from '@/stores/messages';

const props = defineProps<{ items: ChatItem[]; myId: number | undefined; loading?: boolean }>();
const emit = defineEmits<{ retry: [clientMessageId: string] }>();

const scroller = ref<HTMLElement>();
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

function nearBottom() {
  const el = scroller.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}
async function toBottom() {
  await nextTick();
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight });
}

watch(
  () => props.items.length,
  async (_, before) => {
    const last = props.items[props.items.length - 1];
    if (before === 0 || nearBottom() || last?.senderId === props.myId) await toBottom();
  },
);
onMounted(toBottom);
</script>

<template>
  <div
    ref="scroller"
    role="region"
    aria-label="Message history"
    tabindex="0"
    class="min-h-0 flex-1 overflow-y-auto px-4 py-4"
  >
    <p v-if="loading" class="text-content-300">Loading messages…</p>
    <p v-else-if="!items.length" class="text-content-300">No messages yet. Say hello!</p>

    <ol role="list" aria-label="Messages" class="flex flex-col gap-3">
      <li
        v-for="m in items"
        :key="m.clientMessageId"
        :class="[
          'max-w-md rounded-lg px-3 py-2',
          m.senderId === myId ? 'self-end bg-primary-50' : 'self-start bg-surface-100',
        ]"
      >
        <strong class="text-sm text-content-0">{{ m.senderId === myId ? 'You' : m.senderName }}</strong>
        <time :datetime="m.sentAt" class="ml-2 text-xs text-content-300">{{ time.format(new Date(m.sentAt)) }}</time>
        <p class="mt-1 whitespace-pre-wrap break-words text-content-0">{{ m.body }}</p>
        <small v-if="m.status === 'pending'" class="text-xs text-content-300">Sending…</small>
        <small v-else-if="m.status === 'failed'" class="text-xs text-error-700">
          {{ m.error ?? 'Not sent.' }}
          <UiButton variant="link" size="sm" class="text-xs" @click="emit('retry', m.clientMessageId)">
            Retry<span class="sr-only"> sending this message</span>
          </UiButton>
        </small>
      </li>
    </ol>
  </div>
</template>
