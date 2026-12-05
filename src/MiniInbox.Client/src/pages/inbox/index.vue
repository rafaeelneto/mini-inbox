<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import InboxThread from './_components/InboxThread.vue'

definePage({
  name: 'inbox',
  meta: { title: 'Inbox' },
})

const auth = useAuthStore()
</script>

<template>
  <section aria-labelledby="conversation-heading">
    <h1 id="conversation-heading" tabindex="-1" class="mb-4 text-2xl font-semibold">
      Ana Souza <small class="text-base font-normal text-content-300">+1 (555) 123-4567</small>
    </h1>
    <InboxThread :sender="auth.user?.displayName ?? 'Me'" />
  </section>
</template>
