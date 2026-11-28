<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InboxInitialState, MessageDto } from './types'

const props = defineProps<{ initial: InboxInitialState }>()

const messages = ref<MessageDto[]>([...props.initial.messages])
const draft = ref('')
const charCount = computed(() => draft.value.length)
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

function send() {
  const body = draft.value.trim()
  if (!body) return
  // Local only for now; Step 3 POSTs to the API, Step 4 makes it optimistic + real-time
  messages.value.push({
    id: crypto.randomUUID(),
    from: 'Admissions',
    body,
    direction: 'Outbound',
    sentAt: new Date().toISOString(),
  })
  draft.value = ''
}
</script>

<template>
  <ol class="list-unstyled" aria-label="Messages">
    <li v-for="m in messages" :key="m.id" class="mb-3">
      <span class="visually-hidden">{{ m.direction === 'Inbound' ? 'Received from' : 'Sent by' }}</span>
      <strong>{{ m.from }}</strong>
      <time :datetime="m.sentAt">{{ time.format(new Date(m.sentAt)) }}</time>
      <p>{{ m.body }}</p>
    </li>
  </ol>

  <form @submit.prevent="send">
    <label for="composer" class="form-label">Message</label>
    <textarea id="composer" v-model="draft" class="form-control" rows="3"
              aria-describedby="composer-count" />
    <p id="composer-count" class="form-text">{{ charCount }} characters</p>
    <button type="submit" class="btn btn-primary">Send</button>
  </form>
</template>