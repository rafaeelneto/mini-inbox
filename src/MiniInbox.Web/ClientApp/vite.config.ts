import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    apply: 'serve',
  },
  plugins: [vue()],
  appType: 'custom',         // no SPA index.html / history fallback
  publicDir: false,
  build: {
    manifest: 'vite-manifest.json',          // writes .vite/manifest.json: entry → hashed file
    outDir: '../wwwroot',    // ASP.NET serves wwwroot like Laravel's public/
    emptyOutDir: false,      // don't wipe the template's css/lib
    assetsDir: 'build',
    rollupOptions: { input: 'src/inbox.ts' },  // Vite 8 may suggest rolldownOptions; same thing
  },
  server: { port: 5173, strictPort: true },
})
