import { computed, ref, watch } from 'vue';

export type ColorSchemePreference = 'light' | 'dark' | 'system';

// Keep in sync with the inline script in index.html, which applies the class
// before the first paint so the page never flashes the wrong theme.
const STORAGE_KEY = 'color-scheme';
const DARK_CLASS = 'dark-mode';

const media = window.matchMedia('(prefers-color-scheme: dark)');
const systemDark = ref(media.matches);
media.addEventListener('change', (e) => {
  systemDark.value = e.matches;
});

function read(): ColorSchemePreference {
  const v = localStorage.getItem(STORAGE_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

// Module-level state: one preference for the whole app, shared by every caller.
const preference = ref<ColorSchemePreference>(read());
const isDark = computed(() => preference.value === 'dark' || (preference.value === 'system' && systemDark.value));

watch(isDark, (dark) => document.documentElement.classList.toggle(DARK_CLASS, dark), { immediate: true });
watch(preference, (p) => {
  if (p === 'system') localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, p);
});

export function useColorScheme() {
  function toggle() {
    preference.value = isDark.value ? 'light' : 'dark';
  }
  return { preference, isDark, toggle };
}
