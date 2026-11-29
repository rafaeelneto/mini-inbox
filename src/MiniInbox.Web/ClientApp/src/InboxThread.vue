<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InboxInitialState, MessageDto } from './types'
import { MessagesService } from './services/messages';

const { postSend } = MessagesService();

const props = defineProps<{ initial: InboxInitialState }>()

const messages = ref<MessageDto[]>([...props.initial.messages])
const draft = ref('')
const charCount = computed(() => draft.value.length)
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

const sending = ref(false)
const error = ref<string | null>(null)

// Step 3: POST through the legacy axios client; Step 4 makes it optimistic + real-time
async function send() {
  const body = draft.value.trim()
  if (!body || sending.value) return
  sending.value = true
  error.value = null
  try {
    messages.value.push(await postSend({ body }))
    draft.value = ''
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    sending.value = false
  }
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
    <p v-if="error" class="text-danger" role="alert">{{ error }}</p>
    <button type="submit" class="btn btn-primary" :disabled="sending">
      {{ sending ? 'Sending…' : 'Send' }}
    </button>
  </form>
</template>