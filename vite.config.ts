import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relativo: funciona na raiz, em subpasta e no GitHub Pages.
  base: './',
  build: { target: 'es2023', chunkSizeWarningLimit: 3400 },
  plugins: [
    tailwindcss(),
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: './',
        name: 'Photo Earth',
        short_name: 'Photo Earth',
        description: 'Suas viagens e fotos em um globo 3D. Funciona offline.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#070b11',
        theme_color: '#070b11',
        categories: ['photo', 'travel', 'lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,webp,png,svg,wasm}'],
        globIgnores: ['**/heic-*.js', 'samples/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            // Pesados e só necessários para parte das pessoas: ficam offline depois do primeiro uso.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /(\.ktx2|\/heic-[^/]+\.js|\/samples\/.+)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'heavy-assets', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
