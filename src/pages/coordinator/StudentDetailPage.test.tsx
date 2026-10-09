import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { StudentDetailPage } from './StudentDetailPage'
import * as studentsService from '@/services/studentsService'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as guardianLinksService from '@/services/guardianLinksService'
import * as classroomsService from '@/services/classroomsService'
import type { Student } from '@/services/studentsService'

vi.mock('@/services/studentsService')
vi.mock('@/services/enrollmentsService')
vi.mock('@/services/guardianLinksService')
vi.mock('@/services/classroomsService')

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 's-1',
    name: 'Maria Silva',
    dateOfBirth: '2019-05-10',
    registrationNumber: null,
    schoolId: 'school-1',
    imageConsentGiven: true,
    imageConsentDate: null,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderAt(studentId = 's-1') {
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [
      {
        id: 'c-1',
        name: 'Maternal II',
        academicYearId: 'ay-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[`/alunos/${studentId}`]}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Routes>
            <Route path="/alunos/:studentId" element={<StudentDetailPage />} />
          </Routes>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('StudentDetailPage', () => {
  it('shows the enrollment history with the resolved classroom name', async () => {
    vi.mocked(studentsService.fetchStudent).mockResolvedValue(makeStudent())
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [
        {
          id: 'e-1',
          studentId: 's-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          startDate: '2026-02-01T00:00:00.000Z',
          endDate: null,
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderAt()

    expect(await screen.findByRole('heading', { name: 'Maria Silva' })).toBeInTheDocument()
    expect(await screen.findByText('Maternal II')).toBeInTheDocument()
    expect(screen.getByText('Vigente')).toBeInTheDocument()
  })

  it('shows linked guardians with name and email', async () => {
    vi.mocked(studentsService.fetchStudent).mockResolvedValue(makeStudent())
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [
        {
          id: 'link-1',
          studentId: 's-1',
          guardianId: 'g-1',
          schoolId: 'school-1',
          permissionLevel: 'full',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
          guardianName: 'Responsável Fictício',
          guardianEmail: 'responsavel@escola-piloto.dev',
          studentName: 'Maria Silva',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderAt()

    expect(await screen.findByText('Responsável Fictício')).toBeInTheDocument()
    expect(screen.getByText('responsavel@escola-piloto.dev')).toBeInTheDocument()
  })

  it('enrolls the student in a classroom from the enrollment history card', async () => {
    vi.mocked(studentsService.fetchStudent).mockResolvedValue(makeStudent())
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(enrollmentsService.createEnrollment).mockResolvedValue({
      id: 'e-1',
      studentId: 's-1',
      classroomId: 'c-1',
      schoolId: 'school-1',
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: null,
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderAt()

    await userEvent.click(await screen.findByRole('button', { name: 'Matricular' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Maria Silva')).toBeInTheDocument()
    await userEvent.selectOptions(within(dialog).getByLabelText('Turma'), 'c-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Matricular' }))

    expect(enrollmentsService.createEnrollment).toHaveBeenCalledWith(
      expect.objectContaining({ studentId: 's-1', classroomId: 'c-1' }),
    )
  })

  it('ends an active enrollment after confirmation', async () => {
    vi.mocked(studentsService.fetchStudent).mockResolvedValue(makeStudent())
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [
        {
          id: 'e-1',
          studentId: 's-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          startDate: '2026-02-01T00:00:00.000Z',
          endDate: null,
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(enrollmentsService.toggleEnrollmentStatus).mockResolvedValue({
      id: 'e-1',
      studentId: 's-1',
      classroomId: 'c-1',
      schoolId: 'school-1',
      startDate: '2026-02-01T00:00:00.000Z',
      endDate: '2026-06-01T00:00:00.000Z',
      status: 'inactive',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderAt()

    await userEvent.click(await screen.findByRole('button', { name: 'Encerrar' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Encerrar' }))

    expect(enrollmentsService.toggleEnrollmentStatus).toHaveBeenCalledWith('e-1', 'inactive')
  })

  it('shows a not-found state for a missing student instead of crashing', async () => {
    vi.mocked(studentsService.fetchStudent).mockRejectedValue(new Error('404'))
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(guardianLinksService.listGuardianLinks).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderAt()

    expect(await screen.findByText('Aluno não encontrado')).toBeInTheDocument()
  })
})
