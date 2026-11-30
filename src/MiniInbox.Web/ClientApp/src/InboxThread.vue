<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InboxInitialState } from './types'
import { useInbox } from './composables/useInbox'
import { countSegments } from './utils/sms';

const props = defineProps<{ initial: InboxInitialState }>()
const { messages, status, announcement, error, send, retry } = useInbox(props.initial.messages)

const draft = ref('');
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
  <p role="status" class="small text-warning mb-2" :data-hub-status="status">
    <template v-if="status === 'reconnecting'">Connection lost. Reconnecting…</template>
    <template v-else-if="status === 'disconnected'">Offline. New messages will appear when you're back online.</template>
  </p>
  <div class="visually-hidden" aria-live="polite" aria-atomic="true">{{ announcement }}</div>

  <ol class="list-unstyled" aria-label="Messages">
    <li v-for="m in messages" :key="m.id" class="mb-3">
      <span class="visually-hidden">{{ m.direction === 'Inbound' ? 'Received from' : 'Sent by' }}</span>
      <strong>{{ m.from }}</strong>
      <time :datetime="m.sentAt">{{ time.format(new Date(m.sentAt)) }}</time>
      <p class="mb-1">{{ m.body }}</p>
      <small v-if="m.status === 'pending'" class="text-muted">Sending…</small>
      <small v-else-if="m.status === 'failed'" class="text-danger">
        Not sent.
        <button type="button" class="btn btn-link btn-sm p-0 align-baseline" @click="retry(m.id)">
          Retry<span class="visually-hidden"> sending this message</span>
        </button>
      </small>
    </li>
  </ol>

  <form @submit.prevent="submit">
    <label for="composer" class="form-label">Message</label>
    <textarea id="composer" v-model="draft" class="form-control" rows="3"
          :aria-describedby="sms.nonGsmChars.length ? 'composer-count composer-encoding' : 'composer-count'" />
    <p id="composer-count" class="form-text">
      {{ sms.segments }} {{ sms.segments === 1 ? 'segment' : 'segments' }} ·
      {{ sms.remaining }} left in this segment ·
      {{ sms.encoding === 'GSM-7' ? 'Standard (GSM-7)' : 'Unicode (UCS-2)' }}
    </p>
    <p v-if="sms.nonGsmChars.length" id="composer-encoding" class="form-text text-warning-emphasis">
      Unicode characters ({{ sms.nonGsmChars.join(' ') }}) reduce each segment to 70 characters.
    </p>
    <p v-if="error" role="alert" class="text-danger">{{ error }}</p>
    <button type="submit" class="btn btn-primary">Send</button>
  </form>
</template>