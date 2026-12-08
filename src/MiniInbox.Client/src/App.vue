<script setup lang="ts">
import { computed, type Component } from 'vue';
import { useRoute } from 'vue-router';
import PhX from '~icons/ph/x';
import { UiAlert, UiButton } from '@/components/lib';
import { useGlobalError } from '@/core/errorHandler';

// Picks the layout named by the route's meta.layout (a file in src/layouts),
// falling back to the signed-in shell. See docs/routing.md.
const layouts = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: Component }>('./layouts/*.vue', { eager: true })).map(([path, mod]) => [
    path.slice('./layouts/'.length, -'.vue'.length),
    mod.default,
  ]),
);

const route = useRoute();
const layout = computed(() => layouts[route.meta.layout ?? 'default'] ?? layouts.default);
const globalError = useGlobalError();
</script>

<template>
  <component :is="layout">
    <RouterView />
  </component>
  <div
    v-if="globalError.message.value"
    class="fixed inset-x-0 bottom-4 z-50 mx-auto w-full max-w-md px-4"
    data-testid="global-error"
  >
    <UiAlert tone="error">
      <div class="flex items-start gap-2">
        <span class="flex-1">{{ globalError.message.value }}</span>
        <UiButton variant="ghost" size="sm" :icon="PhX" aria-label="Dismiss" @click="globalError.dismiss()" />
      </div>
    </UiAlert>
  </div>
</template>
