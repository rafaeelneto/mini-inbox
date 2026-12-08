<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { UiAlert, UiButton, UiFormField, UiInput } from '@/components/lib';
import { useAuthStore } from '@/stores/auth';
import { apiErrorMessage } from '@/utils/apiError';

definePage({
  name: 'login',
  meta: { title: 'Sign in', public: true, layout: 'auth' },
});

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const email = ref('');
const password = ref('');
const error = ref<string | null>(null);
const busy = ref(false);

// Same idea as Url.IsLocalUrl on the server: only follow returnUrl inside this app.
// "//evil.com" is protocol-relative, so a single leading slash is not enough.
function safeReturnUrl() {
  const r = route.query.returnUrl;
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') && !r.startsWith('/\\')
    ? r
    : { name: 'chat' as const };
}

async function submit() {
  busy.value = true;
  error.value = null;
  try {
    await auth.login(email.value, password.value);
    await router.replace(safeReturnUrl());
  } catch (e) {
    error.value = apiErrorMessage(e, 'Could not sign in.');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <h1 tabindex="-1" class="mb-4 text-2xl font-semibold">Sign in</h1>

  <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
    <UiAlert v-if="error" tone="error">{{ error }}</UiAlert>

    <UiFormField label="Email" required>
      <UiInput v-model="email" type="email" autocomplete="username" />
    </UiFormField>

    <UiFormField label="Password" required>
      <UiInput v-model="password" type="password" autocomplete="current-password" />
    </UiFormField>

    <UiButton type="submit" :loading="busy">Sign in</UiButton>
  </form>
</template>
