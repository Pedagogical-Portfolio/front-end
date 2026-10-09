import { describe, it, expect } from 'vitest'
import { activeKeyFor, NAV_BY_ROLE } from './navigation'

describe('activeKeyFor', () => {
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

  it('still highlights "Registros" for the old pedagogical portfolio page', () => {
    const key = activeKeyFor('/relatorio/s-1', NAV_BY_ROLE.teacher)
    expect(key).toBe('records')
  })

  it('falls back to "Início" only for a route with no matching entry at all', () => {
    const key = activeKeyFor('/uma-rota-que-nao-existe', NAV_BY_ROLE.teacher)
    expect(key).toBe('home')
  })
})
