/// <reference types="vitest/config" />

import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';
import VueRouter from 'vue-router/vite';

const api = 'http://localhost:5071';

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    apply: 'serve',
  },
  plugins: [
    // File-based routing (docs/routing.md). Must run before vue().
    VueRouter({
      routesFolder: 'src/pages',
      // Anything starting with "_" is private to its page: _components/, _tabs/, _utils.ts…
      // These globs are relative to the project root, so use "**/" rather than a bare name.
      exclude: ['**/_*', '**/_*/**'],
      dts: 'src/typed-router.d.ts',
      caseSensitive: true,
    }),
    vue(),
    // Phosphor icons as compiled SVG components: import PhX from '~icons/ph/x' (docs/icons.md).
    Icons({ compiler: 'vue3' }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    // Same-origin in development: the browser only ever talks to :5173, so the auth cookie,
    // the XSRF cookie and the SignalR WebSocket all work without CORS.
    proxy: {
      '/api': api,
      '/hubs': { target: api, ws: true },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
