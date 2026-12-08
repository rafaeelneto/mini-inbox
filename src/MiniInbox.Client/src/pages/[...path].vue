<script setup lang="ts">
definePage({
  name: 'not-found',
  meta: { title: 'Page not found', public: true, layout: 'auth' },
});
</script>

<template>
  <h1 tabindex="-1" class="mb-2 text-2xl font-semibold">Page not found</h1>
  <p class="text-content-300">
    <RouterLink
      :to="{ name: 'chat' }"
      class="rounded-sm text-primary-700 underline underline-offset-2 hover:text-primary-800"
    >
      Go to your conversations
    </RouterLink>
  </p>
</template>
