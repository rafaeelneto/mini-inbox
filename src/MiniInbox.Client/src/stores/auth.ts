import { defineStore } from 'pinia';
import { ref } from 'vue';
import { useEventBus } from '@/composables/useEventBus';
import { AuthService, type UserDto } from '../services/auth';

const api = AuthService();
const SESSION_TTL_MS = 5 * 60 * 1000;

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UserDto | null>(null);
  let validatedAt = 0;
  let inflight: Promise<void> | null = null;

  async function fetchSession() {
    const s = await api.session();
    user.value = s.user ?? null;
    validatedAt = Date.now();
  }

  async function load(force = false) {
    if (!force && Date.now() - validatedAt < SESSION_TTL_MS) return;
    inflight ??= fetchSession().finally(() => {
      inflight = null;
    });
    await inflight;
  }

  async function login(email: string, password: string) {
    user.value = await api.login({ email, password });
    validatedAt = Date.now();
  }

  async function logout() {
    await api.logout();
    bus.emit('auth:logout', { reason: 'signed-out' });
  }

  function clear() {
    user.value = null;
    validatedAt = 0;
  }

  const bus = useEventBus();
  bus.on('auth:logout', clear);

  return { user, load, login, logout, clear };
});
