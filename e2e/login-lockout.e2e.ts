import { expect, test } from '@playwright/test'
import { API_URL, SUPPORT, submitLogin, takeEvidence } from './helpers'

const MAX_FAILED_ATTEMPTS = 5

// RF02: bloqueio da conta após tentativas seguidas de senha errada.
test('UI-02: cinco senhas erradas bloqueiam a conta, mesmo a senha certa é recusada, e a tela mostra o tempo', async ({
  page,
  request,
}) => {
  // Conta só deste teste: o bloqueio dura 15 minutos e vale por e-mail, então as contas do seed ficam intactas.
  const email = `bloqueio-ui-${Date.now()}@teste.dev`
  const login = await request.post(`${API_URL}/auth/login`, { data: SUPPORT })
  const accessToken = ((await login.json()) as { data: { accessToken: string } }).data.accessToken
  const created = await request.post(`${API_URL}/support/accounts`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: { name: 'Conta de Teste de Bloqueio', email, phone: '(31) 98765-4321' },
  })
  expect(created.ok()).toBeTruthy()
  const { temporaryPassword } = ((await created.json()) as { data: { temporaryPassword: string } }).data

  await page.goto('/login')
  for (let attempt = 1; attempt < MAX_FAILED_ATTEMPTS; attempt += 1) {
    await submitLogin(page, email, 'senha-errada-123')
    await expect(page.getByText('Credenciais inválidas')).toBeVisible()
  }

  await submitLogin(page, email, 'senha-errada-123')
  await expect(page.getByText(/Muitas tentativas incorretas/)).toBeVisible()
  await expect(page.getByText(/Tente de novo em 15 minutos/)).toBeVisible()
  await takeEvidence(page, 'UI-02-conta-bloqueada')

  // A senha certa também é recusada: o limite por minuto (mesma conta e IP) ou o bloqueio respondem antes de checar a senha.
  await submitLogin(page, email, temporaryPassword)
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByText(/Muitas tentativas/)).toBeVisible()
})
