import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { TeacherAssignmentsPage } from './TeacherAssignmentsPage'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as teachersService from '@/services/teachersService'
import * as classroomsService from '@/services/classroomsService'

vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/classroomsService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <TeacherAssignmentsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('TeacherAssignmentsPage', () => {
  it('resolves teacher and classroom names', async () => {
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [
        {
          id: 'ta-1',
          teacherId: 't-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [
        {
          id: 't-1',
          name: 'Prof. Ana',
          email: 'ana@escola.dev',
          phone: '(11) 98765-4321',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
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

    renderPage()

    expect(await screen.findByText('Prof. Ana')).toBeInTheDocument()
    expect(screen.getByText('Maternal II')).toBeInTheDocument()
  })

  it('disables creation and warns when there are no teachers or classrooms', async () => {
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0 },
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderPage()

    expect(
      await screen.findByText('É preciso ter professores e turmas ativos para atribuir.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nova atribuição' })).toBeDisabled()
  })
})
