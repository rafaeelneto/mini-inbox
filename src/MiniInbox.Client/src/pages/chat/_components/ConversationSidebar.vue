<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import PhPlus from '~icons/ph/plus';
import { UiAlert, UiButton, UiFormField, UiInput } from '@/components/lib';
import { useConversationsStore } from '@/stores/conversations';
import { apiErrorMessage } from '@/utils/apiError';

const conversations = useConversationsStore();
const router = useRouter();

const loadError = ref<string | null>(null);
const newName = ref('');
const createError = ref<string | undefined>();
const creating = ref(false);
const joining = ref<number | null>(null);
const joinError = ref<string | null>(null);

onMounted(async () => {
  try {
    await conversations.load();
  } catch (e) {
    loadError.value = apiErrorMessage(e, 'Could not load conversations.');
  }
});

async function create() {
  const name = newName.value.trim();
  if (!name) {
    createError.value = 'Enter a name for the conversation.';
    return;
  }
  creating.value = true;
  createError.value = undefined;
  try {
    const c = await conversations.create(name);
    newName.value = '';
    await router.push({ name: 'chat-room', params: { id: c.id } });
  } catch (e) {
    createError.value = apiErrorMessage(e, 'Could not create the conversation.');
  } finally {
    creating.value = false;
  }
}

async function join(id: number) {
  joining.value = id;
  joinError.value = null;
  try {
    await conversations.join(id);
    await router.push({ name: 'chat-room', params: { id } });
  } catch (e) {
    joinError.value = apiErrorMessage(e, 'Could not join the conversation.', {
      404: 'This conversation no longer exists.',
    });
  } finally {
    joining.value = null;
  }
}
</script>

<template>
  <aside aria-label="Conversations" class="flex flex-col gap-6 overflow-y-auto bg-surface-50 px-4 py-4">
    <UiAlert v-if="loadError" tone="error">{{ loadError }}</UiAlert>

    <nav aria-labelledby="my-conversations">
      <h2 id="my-conversations" class="mb-2 text-sm font-semibold text-content-100">Your conversations</h2>
      <p v-if="conversations.loaded && !conversations.mine.length" class="text-sm text-content-300">None yet.</p>
      <ul role="list" class="flex flex-col gap-1">
        <li v-for="c in conversations.mine" :key="c.id">
          <UiButton :to="{ name: 'chat-room', params: { id: c.id } }" variant="nav" block>
            <span class="min-w-0 flex-1 truncate">{{ c.name }}</span>
            <span class="shrink-0 text-xs font-normal text-content-300">
              {{ c.memberCount }}<span class="sr-only"> {{ c.memberCount === 1 ? 'member' : 'members' }}</span>
            </span>
          </UiButton>
        </li>
      </ul>
    </nav>

    <section v-if="conversations.others.length" aria-labelledby="other-conversations">
      <h2 id="other-conversations" class="mb-2 text-sm font-semibold text-content-100">Other conversations</h2>
      <UiAlert v-if="joinError" tone="error" class="mb-2">{{ joinError }}</UiAlert>
      <ul role="list" class="flex flex-col gap-1">
        <li v-for="c in conversations.others" :key="c.id" class="flex items-center justify-between gap-2 px-3 py-1">
          <span class="truncate text-content-100">{{ c.name }}</span>
          <UiButton variant="secondary" size="sm" :loading="joining === c.id" @click="join(c.id)">
            Join<span class="sr-only"> {{ c.name }}</span>
          </UiButton>
        </li>
      </ul>
    </section>

    <form class="flex flex-col gap-2" novalidate @submit.prevent="create">
      <UiFormField label="New conversation" :error="createError">
        <UiInput v-model="newName" maxlength="100" autocomplete="off" />
      </UiFormField>
      <div>
        <UiButton type="submit" variant="secondary" size="sm" :icon="PhPlus" :loading="creating">Create</UiButton>
      </div>
    </form>
  </aside>
</template>
