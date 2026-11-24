import { test } from '@playwright/test'
import { COORDINATOR, loginAs, takeEvidence } from '../helpers'

// Não é teste: só tira os prints das telas para o relatório (npm run test:prints).
test('prints das telas do Coordenador', async ({ page }) => {
  await page.goto('/login')
  await takeEvidence(page, 'TELA-01-login')

  await loginAs(page, COORDINATOR)
  await page.getByRole('heading', { name: 'Início' }).first().waitFor()
  await takeEvidence(page, 'TELA-02-inicio-coordenador')

  await page.goto('/students')
  await page.getByRole('table').waitFor()
  await takeEvidence(page, 'TELA-03-alunos')

  await page.goto('/alertas-de-faltas')
  await page.getByRole('heading', { name: 'Alertas de faltas' }).first().waitFor()
  await takeEvidence(page, 'TELA-04-alertas-de-faltas')
})
