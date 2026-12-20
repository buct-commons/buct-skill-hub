import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  output: 'static',
  srcDir: './web/src',
  publicDir: './web/.generated/public',
  integrations: [react()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    plugins: [tailwind()],
    resolve: { alias: { '@': fileURLToPath(new URL('./web/src', import.meta.url)) } },
  },
});
