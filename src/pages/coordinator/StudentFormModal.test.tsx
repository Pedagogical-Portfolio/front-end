import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StudentFormModal } from './StudentFormModal'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'
import type { Student } from '@/services/studentsService'

vi.mock('@/hooks/useClassroomTeacherNames', () => ({ useClassroomTeacherNames: vi.fn() }))

const classroomOptions = [
  { value: 'classroom-1', label: 'Maternal I' },
  { value: 'classroom-2', label: 'Jardim I' },
]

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

beforeEach(() => {
  vi.mocked(useClassroomTeacherNames).mockReturnValue(
    new Map([
      ['classroom-1', ['Profa. Ana']],
      ['classroom-2', ['Prof. Bruno']],
    ]),
  )
})

describe('StudentFormModal', () => {
  it('offers an optional classroom when creating a student', () => {
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        classroomOptions={classroomOptions}
      />,
    )

    expect(screen.getByLabelText('Turma')).toHaveValue('')
    expect(screen.getByText('Opcional: já matricula o aluno na turma escolhida.')).toBeInTheDocument()
  })

  it('shows the current classroom and its teacher when editing', () => {
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        student={student}
        classroomOptions={classroomOptions}
        currentClassroomId="classroom-1"
      />,
    )

    expect(screen.getByLabelText('Turma')).toHaveValue('classroom-1')
    expect(screen.getByText('Professor(a) da turma: Profa. Ana')).toBeInTheDocument()
  })

  it('updates the teacher right away and sends the new classroom when it changes', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        student={student}
        classroomOptions={classroomOptions}
        currentClassroomId="classroom-1"
      />,
    )

    await userEvent.selectOptions(screen.getByLabelText('Turma'), 'classroom-2')

    expect(screen.getByText('Professor(a) da turma: Prof. Bruno')).toBeInTheDocument()
    expect(screen.getByText(/a troca corrige o cadastro/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ classroomId: 'classroom-2' }))
  })

  it('leaves the enrollment untouched when only the name is edited', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        student={student}
        classroomOptions={classroomOptions}
        currentClassroomId="classroom-1"
      />,
    )

    await userEvent.type(screen.getByLabelText('Nome do aluno'), ' Souza')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.not.objectContaining({ classroomId: expect.anything() }),
    )
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('classroomId')
  })

  it('sends null to take the student out of the classroom', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <StudentFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        student={student}
        classroomOptions={classroomOptions}
        currentClassroomId="classroom-1"
      />,
    )

    await userEvent.selectOptions(screen.getByLabelText('Turma'), '')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ classroomId: null }))
  })
})
