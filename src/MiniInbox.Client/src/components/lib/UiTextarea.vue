<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { fieldControlClass, useFormField } from './formField';

// Native <textarea> with v-model. Same wiring as UiInput.
defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ default: '' });
const props = withDefaults(defineProps<{ invalid?: boolean; rows?: number }>(), { rows: 3 });

const attrs = useAttrs();
const field = useFormField();
const describedBy = computed(
  () => [attrs['aria-describedby'], field?.describedBy.value].filter(Boolean).join(' ') || undefined,
);
const invalid = computed(() => props.invalid || !!field?.invalid.value);
</script>

<template>
  <textarea
    :id="field?.id.value"
    :required="field?.required.value || undefined"
    v-bind="attrs"
    v-model="model"
    :rows="props.rows"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    :class="fieldControlClass"
  />
</template>
