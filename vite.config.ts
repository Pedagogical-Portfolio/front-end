import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': a versão nova espera a página mandar trocar (ver UpdateBanner), sem recarregar no meio de um formulário.
      registerType: 'prompt',
      injectRegister: false,
      workbox: {
        // Precache do app shell: o app abre offline, e a navegação cai no index.html.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/],
        // O padrão do workbox é 2 MiB e o chunk principal já passa disso; se encostar neste teto,
        // vale dividir o bundle por rota.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        name: 'SIPED',
        short_name: 'SIPED',
        description: 'Sistema Integrado Pedagógico de Educação e Desenvolvimento.',
        lang: 'pt-BR',
        theme_color: '#2d5f3e',
        background_color: '#f2ecdf',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/siped-logo-solo.png', sizes: '960x960', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    // Os 5s padrão estouram com a suíte inteira rodando (jsdom e animações).
    testTimeout: 15000,
    hookTimeout: 15000,
    // Fuso do público real: em UTC, bugs de "um dia antes" com datas passariam despercebidos.
    env: { TZ: 'America/Sao_Paulo' },
  },
})
