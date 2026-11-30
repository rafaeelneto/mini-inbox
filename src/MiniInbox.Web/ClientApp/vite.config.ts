/// <reference types="vitest/config" />

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    apply: 'serve',
  },
  plugins: [vue()],
  appType: 'custom', // no SPA index.html / history fallback
  publicDir: false,
  build: {
    manifest: 'vite-manifest.json',
    outDir: '../wwwroot',
    emptyOutDir: false,
    assetsDir: 'build',
    rolldownOptions: { input: 'src/inbox.ts' },
  },
  server: { port: 5173, strictPort: true },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
