import { nextTick } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { handleHotUpdate, routes } from 'vue-router/auto-routes';
import { useAuthStore } from '@/stores/auth';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    public?: boolean;
    layout?: 'default' | 'auth';
    fill?: boolean;
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

if (import.meta.hot) handleHotUpdate(router);

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.load();
  if (!to.meta.public && !auth.user) return { name: 'login', query: { returnUrl: to.fullPath } };
  if (to.name === 'login' && auth.user) return { name: 'chat' };
});

router.afterEach(async (to) => {
  document.title = to.meta.title ? `${to.meta.title} · Mini Inbox` : 'Mini Inbox';
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus();
});
