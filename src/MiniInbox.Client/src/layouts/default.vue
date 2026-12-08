<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import PhMoon from '~icons/ph/moon';
import PhSignOut from '~icons/ph/sign-out';
import PhSun from '~icons/ph/sun';
import { UiButton } from '@/components/lib';
import { useColorScheme } from '@/composables/useColorScheme';
import { useAuthStore } from '@/stores/auth';
import SkipLink from './_components/SkipLink.vue';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const { isDark, toggle } = useColorScheme();

async function signOut() {
  await auth.logout();
  await router.push({ name: 'login' });
}
</script>

<template>
  <div class="flex h-full flex-col">
    <SkipLink />

    <header class="shrink-0 border-b border-surface-200 bg-surface-0">
      <nav aria-label="Main" class="flex items-center justify-between gap-4 px-4 py-3">
        <RouterLink to="/" class="rounded-sm text-lg font-semibold text-content-0">Mini Inbox</RouterLink>
        <div class="flex items-center gap-2">
          <span v-if="auth.user" class="text-sm text-content-300">{{ auth.user.displayName }}</span>
          <!-- aria-pressed would also work; a label that names the target state is clearer when spoken. -->
          <UiButton
            variant="ghost"
            :icon="isDark ? PhSun : PhMoon"
            :aria-label="isDark ? 'Use light theme' : 'Use dark theme'"
            @click="toggle"
          />
          <UiButton v-if="auth.user" variant="ghost" :icon="PhSignOut" @click="signOut">Sign out</UiButton>
        </div>
      </nav>
    </header>
    <main v-if="route.meta.fill" id="main" class="flex min-h-0 flex-1 flex-col">
      <slot />
    </main>
    <main v-else id="main" class="min-h-0 flex-1 overflow-y-auto">
      <div class="px-4 py-6">
        <slot />
      </div>
    </main>
  </div>
</template>
