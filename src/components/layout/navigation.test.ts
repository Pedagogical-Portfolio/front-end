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

  it('keeps the records screen out of the teacher menu while the feature is off', () => {
    expect(NAV_BY_ROLE.teacher.map((entry) => entry.key)).not.toContain('records')
  })

  it('falls back to "Início" only for a route with no matching entry at all', () => {
    const key = activeKeyFor('/uma-rota-que-nao-existe', NAV_BY_ROLE.teacher)
    expect(key).toBe('home')
  })
  it('keeps the guardian links screen out of the coordinator menu while the feature is off', () => {
    expect(NAV_BY_ROLE.coordinator.map((entry) => entry.key)).not.toContain('guardian-links')
  })
  it('lists the menus in the same order for every role, with Comunicados last', () => {
    const labelsOf = (role: keyof typeof NAV_BY_ROLE) => NAV_BY_ROLE[role].map((entry) => entry.label)
    expect(labelsOf('coordinator')).toEqual([
      'Início',
      'Ciclos',
      'Turmas',
      'Alunos',
      'Usuários',
      'Atribuições',
      'Relatórios',
      'Métricas',
      'Calendário',
      'Identidade',
      'Comunicados',
    ])
    expect(labelsOf('teacher')).toEqual(['Início', 'Turmas', 'Relatórios', 'Calendário', 'Comunicados'])
    expect(labelsOf('guardian').at(-1)).toBe('Comunicados')
  })
})
