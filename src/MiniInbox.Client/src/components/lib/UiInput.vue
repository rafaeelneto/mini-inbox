<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { fieldControlClass, useFormField } from './formField';

// Native <input> with v-model. Inside UiFormField it is wired automatically;
// every other attribute (type, autocomplete, maxlength…) goes to the <input>.
defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ default: '' });
const props = defineProps<{ invalid?: boolean }>();

const attrs = useAttrs();
const field = useFormField();
const describedBy = computed(
  () => [attrs['aria-describedby'], field?.describedBy.value].filter(Boolean).join(' ') || undefined,
);
const invalid = computed(() => props.invalid || !!field?.invalid.value);
</script>

<template>
  <input
    :id="field?.id.value"
    :required="field?.required.value || undefined"
    v-bind="attrs"
    v-model="model"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    :class="fieldControlClass"
  />
</template>
