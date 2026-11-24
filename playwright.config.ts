import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// Portas próprias: não colidem com o `npm run dev` nem com o `start:dev` de quem estiver desenvolvendo.
const API_PORT = 3100
const WEB_PORT = 5174
const BACKEND_DIRECTORY = path.resolve(process.cwd(), '../backend')

export default defineConfig({
  testDir: './e2e',
  // Um por vez: os testes compartilham o banco e o limite de tentativas de login.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', testMatch: '**/*.e2e.ts', use: { ...devices['Desktop Chrome'] } },
    // Só os prints das telas para o relatório; não faz parte da suíte de testes.
    { name: 'telas', testMatch: '**/*.prints.ts', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: 'npm run ui-test:server',
      cwd: BACKEND_DIRECTORY,
      url: `http://localhost:${API_PORT}/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      // O banco de teste é escolhido pelo próprio script ui-test:server (test/use-test-database.cjs).
      env: { PORT: String(API_PORT), CORS_ORIGIN: `http://localhost:${WEB_PORT}` },
    },
    {
      command: `npm run dev -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
    },
  ],
})
