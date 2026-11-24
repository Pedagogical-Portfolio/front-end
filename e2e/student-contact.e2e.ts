import { expect, test } from '@playwright/test'
import { COORDINATOR, loginAs, takeEvidence } from './helpers'

// RF04: número de contato do aluno, opcional, mas válido quando preenchido.
test('UI-04: o cadastro de aluno recusa telefone incompleto e não envia nada ao servidor', async ({ page }) => {
  await loginAs(page, COORDINATOR)
  await page.goto('/students')
  await page.getByRole('button', { name: 'Novo aluno' }).first().click()

  const studentRequests: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/students')) studentRequests.push(request.url())
  })

  await page.getByLabel('Nome do aluno').fill('Aluno de Teste de Interface')
  // Campo digitável com máscara (DD/MM/AAAA): precisa de digitação, não de fill.
  await page.getByPlaceholder('DD/MM/AAAA').pressSequentially('10052020')
  await page.getByLabel('Número de contato (opcional)').fill('319876')
  await page.getByRole('button', { name: 'Criar aluno' }).click()

  await expect(page.getByText('Informe DDD + número, como (31) 98765-4321')).toBeVisible()
  // Só o telefone está errado: o resto do formulário está válido.
  await expect(page.getByText('Informe a data de nascimento')).toHaveCount(0)
  await expect(page.getByText('Informe o nome do aluno')).toHaveCount(0)
  expect(studentRequests).toHaveLength(0)
  await takeEvidence(page, 'UI-04-telefone-invalido')
})
