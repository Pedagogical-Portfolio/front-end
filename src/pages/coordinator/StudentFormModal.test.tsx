import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StudentFormModal } from './StudentFormModal'
import type { Student } from '@/services/studentsService'

const classroomOptions = [{ value: 'classroom-1', label: 'Maternal I' }]

describe('StudentFormModal', () => {
  it('offers the classroom only when creating a student', () => {
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        classroomOptions={classroomOptions}
      />,
    )

    expect(screen.getByLabelText('Turma')).toBeInTheDocument()
  })

  it('hides the classroom when editing (changing classroom is an enrollment)', () => {
    const student = {
      id: 'student-1',
      name: 'Maria Silva',
      dateOfBirth: '2019-05-10',
      registrationNumber: null,
      schoolId: 'school-1',
      imageConsentGiven: false,
      imageConsentDate: null,
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    } as Student

    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        student={student}
        classroomOptions={classroomOptions}
      />,
    )

    expect(screen.queryByLabelText('Turma')).not.toBeInTheDocument()
  })
})
