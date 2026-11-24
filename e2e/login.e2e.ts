import { expect, test } from '@playwright/test'
import { COORDINATOR, loginAs, submitLogin, takeEvidence } from './helpers'

// RF01: autenticação por perfil.
test('UI-01: login com senha errada é recusado e, com a senha certa, abre a Início do Coordenador', async ({ page }) => {
  await test.step('senha errada permanece na tela de login e mostra o erro', async () => {
    await page.goto('/login')
    await submitLogin(page, COORDINATOR.email, 'senha-errada-123')

    await expect(page.getByText('Credenciais inválidas')).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
    await takeEvidence(page, 'UI-01-senha-errada')
  })

  await test.step('senha certa entra na Início e o menu não tem as telas do Suporte', async () => {
    await loginAs(page, COORDINATOR)

    await expect(page.getByRole('heading', { name: 'Início' }).first()).toBeVisible()
    const menu = page.getByRole('navigation')
    await expect(menu.getByRole('button', { name: 'Alunos' })).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Usuários' })).toHaveCount(0)
    await takeEvidence(page, 'UI-01-inicio-coordenador')
  })
})
