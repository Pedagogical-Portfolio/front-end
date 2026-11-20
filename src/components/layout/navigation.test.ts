import { describe, it, expect } from 'vitest'
import { activeKeyFor, NAV_BY_ROLE, splitMobileEntries } from './navigation'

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
  it('puts attendance alerts in the menu of the school staff that reviews them, but not of the teacher', () => {
    const keysOf = (role: keyof typeof NAV_BY_ROLE) => NAV_BY_ROLE[role].map((entry) => entry.key)
    expect(keysOf('coordinator')).toContain('attendance-alerts')
    expect(keysOf('principal')).toContain('attendance-alerts')
    expect(keysOf('pedagogue')).toContain('attendance-alerts')
    // A barra inferior do Professor já tem 5 itens: mais um empurraria "Comunicados" para "Mais".
    expect(keysOf('teacher')).not.toContain('attendance-alerts')
    expect(keysOf('guardian')).not.toContain('attendance-alerts')
  })

  it('highlights the alerts entry on its own page', () => {
    expect(activeKeyFor('/alertas-de-faltas', NAV_BY_ROLE.coordinator)).toBe('attendance-alerts')
  })

  it('keeps the guardian links screen out of the coordinator menu while the feature is off', () => {
    expect(NAV_BY_ROLE.coordinator.map((entry) => entry.key)).not.toContain('guardian-links')
  })
  it('lists the menus in the same order for every role, with Comunicados last', () => {
    const labelsOf = (role: keyof typeof NAV_BY_ROLE) => NAV_BY_ROLE[role].map((entry) => entry.label)
    expect(labelsOf('coordinator')).toEqual([
      'Início',
      'Anos letivos',
      'Turmas',
      'Alunos',
      'Equipe',
      'Professores por turma',
      'Relatórios',
      'Alertas de faltas',
      'Calendário',
      'Dados da escola',
      'Comunicados',
    ])
    expect(labelsOf('teacher')).toEqual([
      'Início',
      'Minhas turmas',
      'Meus relatórios',
      'Calendário',
      'Comunicados',
    ])
    expect(labelsOf('guardian').at(-1)).toBe('Comunicados')
  })
})

describe('splitMobileEntries', () => {
  it('keeps every item in the bottom bar when there are five or fewer', () => {
    const { visible, overflow } = splitMobileEntries(NAV_BY_ROLE.teacher)
    expect(visible.map((entry) => entry.label)).toContain('Comunicados')
    expect(overflow).toEqual([])
  })

  it('moves the rest of a long menu into "Mais", so nothing becomes unreachable on a phone', () => {
    const entries = NAV_BY_ROLE.coordinator
    const { visible, overflow } = splitMobileEntries(entries)
    expect(visible).toHaveLength(4)
    expect([...visible, ...overflow]).toEqual(entries)
  })
})
