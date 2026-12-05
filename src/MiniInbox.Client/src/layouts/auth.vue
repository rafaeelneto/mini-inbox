<script setup lang="ts">
import SkipLink from './_components/SkipLink.vue'

</script>

<template>
  <SkipLink />
  <main id="main" class="flex h-full items-start justify-center overflow-y-auto bg-surface-50 px-4 py-16">
    <div class="w-full max-w-sm rounded-lg border border-surface-200 bg-surface-0 p-6 shadow-sm">
      <p class="mb-6 text-lg font-semibold text-content-0">Mini Inbox</p>
      <slot />
    </div>
  </main>
</template>
