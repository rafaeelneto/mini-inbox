<script setup lang="ts">
import { useThrottleFn } from '@vueuse/core';
import { computed, ref } from 'vue';
import PhPaperPlaneRight from '~icons/ph/paper-plane-right';
import { UiButton, UiFormField, UiTextarea } from '@/components/lib';
import { useWideLayout } from '@/composables/useWideLayout';
import { countSegments } from '@/utils/sms';

const emit = defineEmits<{ send: [body: string]; typing: [] }>();

const draft = ref('');
const sms = computed(() => countSegments(draft.value));
const wide = useWideLayout();

const notifyTyping = useThrottleFn(() => emit('typing'), 1000);

function submit() {
  const body = draft.value.trim();
  if (!body) return;
  draft.value = '';
  emit('send', body);
}

function onEnter(e: KeyboardEvent) {
  if (e.isComposing) return;
  e.preventDefault();
  submit();
}
</script>

<template>
  <form
    class="flex shrink-0 flex-col gap-2 border-t border-surface-200 bg-surface-0 px-4 py-2 md:gap-3 md:py-3"
    @submit.prevent="submit"
  >
    <UiFormField label="Message">
      <UiTextarea v-model="draft" :rows="2" @keydown.enter.exact="onEnter" @input="notifyTyping" />
      <template #hint>
        <p :class="{ 'sr-only': !wide }">Enter to send, Shift+Enter for a new line.</p>
        <p>
          {{ sms.segments }} {{ sms.segments === 1 ? 'segment' : 'segments' }} · {{ sms.remaining }} left in this
          segment ·
          {{ sms.encoding === 'GSM-7' ? 'Standard (GSM-7)' : 'Unicode (UCS-2)' }}
        </p>
        <p v-if="sms.nonGsmChars.length" class="text-warning-700">
          Unicode characters ({{ sms.nonGsmChars.join(' ') }}) reduce each segment to 70 characters.
        </p>
      </template>
    </UiFormField>
    <div>
      <UiButton type="submit" :icon="PhPaperPlaneRight" icon-position="end">Send</UiButton>
    </div>
  </form>
</template>
