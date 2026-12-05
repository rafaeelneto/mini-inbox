<script setup lang="ts">
import { computed, ref } from 'vue'
import PhPaperPlaneRight from '~icons/ph/paper-plane-right'
import { UiAlert, UiButton, UiFormField, UiTextarea } from '@/components/lib'
import { useInbox } from '@/composables/useInbox'
import { countSegments } from '@/utils/sms'

const props = defineProps<{ sender: string }>()
const { messages, loading, status, announcement, error, send, retry } = useInbox(props.sender)

const draft = ref('')
const sms = computed(() => countSegments(draft.value))
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

async function submit() {
  const body = draft.value.trim()
  if (!body) return
  draft.value = ''          // optimistic: clear immediately; failures show inline with Retry
  await send(body)
}
</script>

<template>
  <p role="status" class="mb-2 text-sm text-warning-700" :data-hub-status="status">
    <template v-if="status === 'reconnecting'">Connection lost. Reconnecting…</template>
    <template v-else-if="status === 'disconnected'">Offline. New messages will appear when you're back online.</template>
  </p>
  <!-- The page's only polite live region: inbound messages are announced here. -->
  <div class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</div>

  <p v-if="loading" class="text-content-300">Loading messages…</p>
  <p v-else-if="!messages.length" class="text-content-300">No messages yet.</p>
  <!-- role="list": Tailwind's preflight removes list-style, and Safari then drops the list semantics. -->
  <ol role="list" aria-label="Messages" class="mb-6 flex flex-col gap-3">
    <li
      v-for="m in messages"
      :key="m.key"
      :class="[
        'max-w-md rounded-lg px-3 py-2',
        m.direction === 'Inbound' ? 'self-start bg-surface-100' : 'self-end bg-primary-50',
      ]"
    >
      <span class="sr-only">{{ m.direction === 'Inbound' ? 'Received from' : 'Sent by' }}</span>
      <strong class="text-sm text-content-0">{{ m.from }}</strong>
      <time :datetime="m.sentAt" class="ml-2 text-xs text-content-300">{{ time.format(new Date(m.sentAt)) }}</time>
      <p class="mt-1 whitespace-pre-wrap text-content-0">{{ m.body }}</p>
      <small v-if="m.status === 'pending'" class="text-xs text-content-300">Sending…</small>
      <small v-else-if="m.status === 'failed'" class="text-xs text-error-700">
        Not sent.
        <UiButton variant="link" size="sm" class="text-xs" @click="retry(m.key)">
          Retry<span class="sr-only"> sending this message</span>
        </UiButton>
      </small>
    </li>
  </ol>

  <form class="flex flex-col gap-3" @submit.prevent="submit">
    <UiFormField label="Message">
      <UiTextarea v-model="draft" :rows="3" />
      <template #hint>
        <p id="composer-count">
          {{ sms.segments }} {{ sms.segments === 1 ? 'segment' : 'segments' }} ·
          {{ sms.remaining }} left in this segment ·
          {{ sms.encoding === 'GSM-7' ? 'Standard (GSM-7)' : 'Unicode (UCS-2)' }}
        </p>
        <p v-if="sms.nonGsmChars.length" id="composer-encoding" class="text-warning-700">
          Unicode characters ({{ sms.nonGsmChars.join(' ') }}) reduce each segment to 70 characters.
        </p>
      </template>
    </UiFormField>
    <UiAlert v-if="error" tone="error">{{ error }}</UiAlert>
    <div>
      <UiButton type="submit" :icon="PhPaperPlaneRight" icon-position="end">Send</UiButton>
    </div>
  </form>
</template>
