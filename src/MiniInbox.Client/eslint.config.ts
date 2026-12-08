import { globalIgnores } from 'eslint/config';
import pluginVue from 'eslint-plugin-vue';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting';

// Linting finds bugs; Prettier owns formatting. skipFormatting turns off every
// stylistic rule that would fight Prettier, so the two never disagree.
export default defineConfigWithVueTs(
  globalIgnores([
    'dist/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'src/api/schema.d.ts',
    'src/typed-router.d.ts',
  ]),

  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,

  {
    name: 'app/rules',
    rules: {
      // Page files are named by the router: index.vue, [id].vue, [...path].vue
      'vue/multi-word-component-names': 'off',
      // Optional typed props are meant to be undefined (UiAlert's `live` relies on it)
      'vue/require-default-prop': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // `catch {}` on purpose is fine; anything else empty is likely a bug
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },

  {
    // EventCallback<T = any>: the bus keeps callbacks for every event in one map, and a callback
    // taking a specific payload only fits a parameter typed `any` (parameters are contravariant)
    name: 'app/event-bus-types',
    files: ['src/core/EventBus/types.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },

  skipFormatting,
);
