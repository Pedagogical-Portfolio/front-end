import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StudentFormModal } from './StudentFormModal'
import { useClassroomTeacherNames } from '@/hooks/useClassroomTeacherNames'
import type { Student } from '@/services/studentsService'
import { ApiError } from '@/services/apiClient'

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

  it('sends the network registration number when filled, and shows a repeated one under the field', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(409, {
          code: 'CONFLICT',
          message: 'A matrícula 2026001 já pertence a outro aluno da rede.',
        }),
      )
      .mockResolvedValueOnce(undefined)
    const onClose = vi.fn()
    render(
      <StudentFormModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        student={student}
        classroomOptions={classroomOptions}
        currentClassroomId="classroom-1"
      />,
    )

    await userEvent.type(screen.getByLabelText('Matrícula da rede (opcional)'), '2026001')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ registrationNumber: '2026001' }))
    expect(
      await screen.findByText('A matrícula 2026001 já pertence a outro aluno da rede.'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not send an empty registration number, so an existing one is never erased', async () => {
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

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('registrationNumber')
  })

  describe('contact phone', () => {
    const renderForm = (props: Partial<React.ComponentProps<typeof StudentFormModal>> = {}) => {
      const onSubmit = vi.fn().mockResolvedValue(undefined)
      render(
        <StudentFormModal
          isOpen
          onClose={vi.fn()}
          onSubmit={onSubmit}
          classroomOptions={classroomOptions}
          {...props}
        />,
      )
      return onSubmit
    }

    it('masks the number while typing and sends it formatted', async () => {
      const onSubmit = renderForm()

      await userEvent.type(screen.getByLabelText('Nome do aluno'), 'João')
      await userEvent.type(screen.getByLabelText('Data de nascimento'), '2020-01-01')
      const field = screen.getByLabelText('Número de contato (opcional)')
      await userEvent.type(field, '31987654321')

      expect(field).toHaveValue('(31) 98765-4321')
      await userEvent.click(screen.getByRole('button', { name: 'Criar aluno' }))
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ contactPhone: '(31) 98765-4321' }),
      )
    })

    it('works without the number and does not send the field', async () => {
      const onSubmit = renderForm({ student })

      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('contactPhone')
    })

    it('blocks an invalid number with a message under the field', async () => {
      const onSubmit = renderForm({ student })

      await userEvent.type(screen.getByLabelText('Número de contato (opcional)'), '3112345678')
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(await screen.findByText(/Informe DDD \+ número/)).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('shows the saved number and sends null when it is cleared', async () => {
      const onSubmit = renderForm({ student: { ...student, contactPhone: '(31) 98765-4321' } })
      const field = screen.getByLabelText('Número de contato (opcional)')
      expect(field).toHaveValue('(31) 98765-4321')

      await userEvent.clear(field)
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ contactPhone: null }))
    })
  })
})
