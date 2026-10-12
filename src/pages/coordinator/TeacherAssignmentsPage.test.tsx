import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

  it('shows one row per teacher with all their classrooms, asking only active ones by default', async () => {
    const assignment = (id: string, teacherId: string, classroomId: string) => ({
      id,
      teacherId,
      classroomId,
      schoolId: 'school-1',
      status: 'active' as const,
      createdAt: '2026-02-01T00:00:00.000Z',
    })
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [
        assignment('ta-1', 't-1', 'c-1'),
        assignment('ta-2', 't-1', 'c-2'),
        assignment('ta-3', 't-2', 'c-1'),
      ],
      meta: { page: 1, pageSize: 100, total: 3 },
    })
    vi.mocked(teacherAssignmentsService.toggleTeacherAssignmentStatus).mockResolvedValue({
      ...assignment('ta-2', 't-1', 'c-2'),
      status: 'inactive',
    })
    const teacher = (id: string, name: string) => ({
      id,
      name,
      email: `${id}@escola.dev`,
      phone: null,
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [teacher('t-1', 'Camila Rodrigues'), teacher('t-2', 'Bruno Lima')],
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    const classroom = (id: string, name: string) => ({
      id,
      name,
      academicYearId: 'ay-1',
      schoolId: 'school-1',
      dailyLogEnabled: false,
      status: 'active' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [classroom('c-1', 'Jardim I'), classroom('c-2', 'Teste')],
      meta: { page: 1, pageSize: 100, total: 2 },
    })

    renderPage()

    expect(await screen.findAllByText('Camila Rodrigues')).toHaveLength(1)
    expect(teacherAssignmentsService.listTeacherAssignments).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'active' }),
    )
    expect(screen.getByText('2 professor(es)')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Encerrar Camila Rodrigues em Teste' }))
    await userEvent.click(screen.getByRole('button', { name: 'Encerrar' }))

    expect(teacherAssignmentsService.toggleTeacherAssignmentStatus).toHaveBeenCalledWith(
      'ta-2',
      'inactive',
    )
  })
})
