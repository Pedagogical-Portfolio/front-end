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
        // Precache do app shell — o app abre offline. A navegação cai de
        // volta no index.html (SPA) quando a rota não está em cache de rede.
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/],
        // Default do workbox é 2 MiB — o chunk principal já passou disso
        // (o app cresceu bastante em número de telas). Precisa continuar
        // maior que o chunk atual pra não quebrar o build de novo a cada
        // tela nova; revisar se aproximar deste teto de novo (sinal de que
        // vale a pena investir em code-splitting por rota).
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        name: 'Portfólio Pedagógico',
        short_name: 'Portfólio',
        description: 'Portfólio pedagógico da escola — registros e comunicados.',
        lang: 'pt-BR',
        theme_color: '#2d5f3e',
        background_color: '#f2ecdf',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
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
    // O default de 5s estoura quando a suíte inteira roda em máquina
    // carregada (jsdom + Framer Motion), deixando testes de findBy/waitFor
    // intermitentes mesmo passando isoladamente.
    testTimeout: 15000,
    hookTimeout: 15000,
    // Fuso fixo do público real (Brasil, UTC-3): em UTC, `new Date('AAAA-MM-DD')`
    // não desloca o dia e bugs de "um dia antes" passavam despercebidos.
    env: { TZ: 'America/Sao_Paulo' },
  },
})
