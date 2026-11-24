import path from 'node:path'
import { expect, type Page } from '@playwright/test'

export const API_URL = 'http://localhost:3100'

// Contas do seed local (só existem no banco de teste/desenvolvimento).
export const COORDINATOR = { email: 'coordenador@escola-piloto.dev', password: 'coordinator123' }
export const SUPPORT = { email: 'suporte@plataforma.dev', password: 'support123' }

const EVIDENCE_DIRECTORY = path.resolve(process.cwd(), '../docs/qualidade/prints')

// Print de cada passo, usado como evidência no relatório de testes.
export async function takeEvidence(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: path.join(EVIDENCE_DIRECTORY, `${name}.png`) })
}

export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export async function loginAs(page: Page, account: { email: string; password: string }): Promise<void> {
  await page.goto('/login')
  await submitLogin(page, account.email, account.password)
  await expect(page).not.toHaveURL(/\/login/)
}
