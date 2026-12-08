<script setup lang="ts">
import { computed, provide, useId, useSlots } from 'vue';
import { formFieldKey } from './formField';

// Label + control + hint + error, with the ARIA wiring done once, here.
// The control in the default slot (UiInput, UiTextarea, or anything using
// useFormField()) receives id, aria-describedby, aria-invalid and required.
const props = defineProps<{
  label: string;
  /** Helper text under the control. Use the #hint slot for rich or live content. */
  hint?: string;
  /** Validation message. Shown under the control, announced, and marks it invalid. */
  error?: string;
  /** Marks the control required (native `required`) and shows a visual asterisk. */
  required?: boolean;
  /** Control id. Defaults to a generated one; set it only when something else needs to target it. */
  id?: string;
  /** Extra ids to add to aria-describedby (elements outside this field). */
  describedby?: string;
}>();

const slots = useSlots();
const generatedId = useId();
const id = computed(() => props.id ?? generatedId);
const hintId = computed(() => `${id.value}-hint`);
const errorId = computed(() => `${id.value}-error`);
const hasHint = computed(() => !!props.hint || !!slots.hint);
const hasError = computed(() => !!props.error || !!slots.error);

provide(formFieldKey, {
  id,
  describedBy: computed(
    () =>
      [props.describedby, hasHint.value && hintId.value, hasError.value && errorId.value].filter(Boolean).join(' ') ||
      undefined,
  ),
  invalid: hasError,
  required: computed(() => props.required),
});
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium text-content-100">
      {{ props.label }}
      <span v-if="props.required" aria-hidden="true" class="text-error-700">*</span>
    </label>
    <slot />
    <div v-if="hasHint" :id="hintId" class="text-sm text-content-300">
      <slot name="hint">{{ props.hint }}</slot>
    </div>
    <p v-if="hasError" :id="errorId" role="alert" class="text-sm text-error-700">
      <slot name="error">{{ props.error }}</slot>
    </p>
  </div>
</template>
