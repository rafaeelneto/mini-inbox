<script setup lang="ts">
import { ref } from 'vue'
import type { InboxInitialState } from './types'
import { useInbox } from './composables/useInbox'

const props = defineProps<{ initial: InboxInitialState }>()
const { messages, status, announcement, error, send, retry } = useInbox(props.initial.messages)

const draft = ref('')
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

async function submit() {
  const body = draft.value.trim()
  if (!body) return
  draft.value = ''          // optimistic: clear immediately; failures show inline with Retry
  await send(body)
}
</script>

<template>
  <p role="status" class="small text-warning mb-2">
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
              aria-describedby="composer-count" />
    <p id="composer-count" class="form-text">{{ draft.length }} characters</p>
    <p v-if="error" role="alert" class="text-danger">{{ error }}</p>
    <button type="submit" class="btn btn-primary">Send</button>
  </form>
</template>