<script setup lang="ts">
import type { Component } from 'vue';

// Phosphor icon wrapper (docs/icons.md). Decorative by default: hidden from
// assistive tech. Pass `label` only when the icon is the sole carrier of meaning.
const props = withDefaults(
  defineProps<{
    /** An icon component: `import PhCheck from '~icons/ph/check'`. */
    icon: Component;
    /** Accessible name. Omit for decorative icons (next to visible text). */
    label?: string;
    size?: 'sm' | 'md' | 'lg';
  }>(),
  { size: 'md' },
);

const sizes = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-6 w-6' } as const;
</script>

<template>
  <component
    :is="props.icon"
    :class="['shrink-0', sizes[props.size]]"
    :role="props.label ? 'img' : undefined"
    :aria-label="props.label"
    :aria-hidden="props.label ? undefined : 'true'"
    focusable="false"
  />
</template>
