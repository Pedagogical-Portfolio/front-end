import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ClassroomFormModal } from './ClassroomFormModal'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'

vi.mock('@/hooks/useClassroomTeacherNames', () => ({ useClassroomTeacherNames: vi.fn() }))

const CLASSROOM = {
  id: 'c-1',
  name: 'Jardim I',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: false,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderModal(classroom: typeof CLASSROOM | null) {
  return render(
    <MemoryRouter>
      <ClassroomFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        classroom={classroom}
        academicYearOptions={[{ value: 'ay-1', label: '2026' }]}
      />
    </MemoryRouter>,
  )
}

describe('ClassroomFormModal', () => {
  it('shows who teaches the classroom being edited and where to change it', () => {
    vi.mocked(useClassroomTeacherNames).mockReturnValue(new Map([['c-1', ['Profa. Ana']]]))

    renderModal(CLASSROOM)

    expect(screen.getByText('Profa. Ana')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trocar em Professores por turma' })).toHaveAttribute(
      'href',
      '/teacher-assignments',
    )
  })

  it('tells where the teacher is set when creating a classroom', () => {
    vi.mocked(useClassroomTeacherNames).mockReturnValue(new Map())

    renderModal(null)

    expect(screen.getByText(/Depois de criar a turma/)).toBeInTheDocument()
  })
})
