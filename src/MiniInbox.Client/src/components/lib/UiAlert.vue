<script setup lang="ts">
import { computed } from 'vue';
import PhCheckCircle from '~icons/ph/check-circle';
import PhInfo from '~icons/ph/info';
import PhWarning from '~icons/ph/warning';
import PhWarningCircle from '~icons/ph/warning-circle';
import UiIcon from './UiIcon.vue';

// An inline message. `live` decides how it is announced when it appears:
//   assertive → role="alert" (interrupts; errors), polite → role="status", off → not announced.
// Render it with v-if so it is inserted when the message appears; a live region
// that is always present but changes text is a different pattern (see docs/components.md).
const props = withDefaults(
  defineProps<{
    tone?: 'error' | 'warning' | 'success' | 'info';
    live?: 'assertive' | 'polite' | 'off';
  }>(),
  { tone: 'info' },
);

// Tint background (50) + 800 text: ≥10:1 in both modes thanks to the mirrored scales.
const tones = {
  error: { class: 'border-error-200 bg-error-50 text-error-800', icon: PhWarningCircle },
  warning: { class: 'border-warning-200 bg-warning-50 text-warning-800', icon: PhWarning },
  success: { class: 'border-success-200 bg-success-50 text-success-800', icon: PhCheckCircle },
  info: { class: 'border-info-200 bg-info-50 text-info-800', icon: PhInfo },
} as const;

const live = computed(() => props.live ?? (props.tone === 'error' ? 'assertive' : 'polite'));
const role = computed(() => ({ assertive: 'alert', polite: 'status', off: undefined })[live.value]);
</script>

<template>
  <div :role="role" :class="['flex items-start gap-2 rounded-md border px-3 py-2 text-sm', tones[props.tone].class]">
    <UiIcon :icon="tones[props.tone].icon" class="mt-px" />
    <div><slot /></div>
  </div>
</template>
