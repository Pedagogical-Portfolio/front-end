import { expect, test } from '@playwright/test'
import { SUPPORT, loginAs, takeEvidence } from './helpers'

// RF03: o Suporte vê todos os usuários, de todos os perfis, e pode redefinir senhas.
test('UI-03: o Suporte abre Usuários e vê contas de perfis diferentes com a ação de redefinir senha', async ({ page }) => {
  await loginAs(page, SUPPORT)

  await page.getByRole('navigation').getByRole('button', { name: 'Usuários' }).click()
  await expect(page).toHaveURL(/\/support\/users/)
  await expect(page.getByRole('heading', { name: 'Usuários' }).first()).toBeVisible()

  const table = page.getByRole('table')
  await expect(table.getByText('coordenador@escola-piloto.dev')).toBeVisible()
  await expect(table.getByText('professor@escola-piloto.dev')).toBeVisible()
  await expect(table.getByText('responsavel@escola-piloto.dev')).toBeVisible()
  await expect(table.getByRole('button', { name: 'Redefinir senha' }).first()).toBeVisible()
  await takeEvidence(page, 'UI-03-usuarios-do-suporte')

  await table.getByRole('button', { name: 'Redefinir senha' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Redefinir senha').first()).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await takeEvidence(page, 'UI-03-confirmacao-de-redefinicao')
})
