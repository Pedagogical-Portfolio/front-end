import { describe, it, expect } from 'vitest'
import { activeKeyFor, NAV_BY_ROLE } from './navigation'

describe('activeKeyFor', () => {
  // Regressão: /avaliacao/:studentId/relatorio é rota de topo (não vive sob
  // /my-classrooms na URL, embora seja alcançada a partir da turma). Sem o
  // matchPath dedicado, nenhum item do menu do Professor casava com essa
  // rota, e a barra lateral caía pro "Início" por padrão — mesmo estando
  // em outra tela, sem nenhum jeito de voltar visível ali.
  it('highlights "Turmas" for the official report page (top-level route)', () => {
    const key = activeKeyFor('/avaliacao/s-1/relatorio', NAV_BY_ROLE.teacher)
    expect(key).toBe('my-classrooms')
  })

  it('highlights "Turmas" for the assessment fill-in page (nested route)', () => {
    const key = activeKeyFor('/my-classrooms/c-1/avaliacao', NAV_BY_ROLE.teacher)
    expect(key).toBe('my-classrooms')
  })

  it('highlights "Turmas" for the bulk official report page', () => {
    const key = activeKeyFor(
      '/my-classrooms/c-1/avaliacao/relatorios',
      NAV_BY_ROLE.teacher,
    )
    expect(key).toBe('my-classrooms')
  })

  // O portfólio antigo (/relatorio/:studentId) é uma rota DIFERENTE, que já
  // era coberta pelo matchPath de "Registros" — não pode ter sido
  // desviada pra "Turmas" ao adicionar o matchPath da avaliação nova.
  it('still highlights "Registros" for the old pedagogical portfolio page', () => {
    const key = activeKeyFor('/relatorio/s-1', NAV_BY_ROLE.teacher)
    expect(key).toBe('records')
  })

  it('falls back to "Início" only for a route with no matching entry at all', () => {
    const key = activeKeyFor('/uma-rota-que-nao-existe', NAV_BY_ROLE.teacher)
    expect(key).toBe('home')
  })
})
