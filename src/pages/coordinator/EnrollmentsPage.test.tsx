import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { EnrollmentsPage } from './EnrollmentsPage'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as studentsService from '@/services/studentsService'
import * as classroomsService from '@/services/classroomsService'
import * as academicYearsService from '@/services/academicYearsService'
import type { Student } from '@/services/studentsService'
import type { Classroom } from '@/services/classroomsService'

vi.mock('@/services/enrollmentsService')
vi.mock('@/services/studentsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/academicYearsService')

const student: Student = {
  id: 's-1',
  name: 'Maria Silva',
  dateOfBirth: '2019-05-10',
  registrationNumber: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const classroom: Classroom = {
  id: 'c-1',
  name: 'Maternal II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: false,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <EnrollmentsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('EnrollmentsPage', () => {
  it('resolves student and classroom names for each enrollment', async () => {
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
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [student],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [classroom],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    // "Maternal II" também aparece como opção no novo filtro de turma —
    // escopar à tabela evita ambiguidade entre as duas ocorrências.
    const table = screen.getByRole('table')
    expect(within(table).getByText('Maternal II')).toBeInTheDocument()
    expect(screen.getByText('01/02/2026')).toBeInTheDocument()
  })

  it('warns and disables creation when there are no active students or classrooms', async () => {
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()

    expect(
      await screen.findByText('É preciso ter alunos e turmas ativos para matricular.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nova matrícula' })).toBeDisabled()
  })
})
