import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ClassroomWorkspacePage } from './ClassroomWorkspacePage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as classroomsService from '@/services/classroomsService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as teachersService from '@/services/teachersService'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as studentsService from '@/services/studentsService'
import { useAuth } from '@/hooks/useAuth'

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/enrollmentsService')
vi.mock('@/services/studentsService')
vi.mock('@/hooks/useAuth')

const CLASSROOM = {
  id: 'c-1',
  name: 'Maternal II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: true,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/my-classrooms/c-1']}>
        <Routes>
          <Route path="/my-classrooms/:classroomId" element={<ClassroomWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function renderAsCoordinator() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/turmas/c-1']}>
        <Routes>
          <Route path="/turmas/:classroomId" element={<ClassroomWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role: 'teacher', schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [CLASSROOM],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('ClassroomWorkspacePage', () => {
  it('shows the three main tabs, linking to the right routes', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Maternal II' })).toBeInTheDocument()

    expect(screen.getByText('Avaliação BNCC').closest('a')).toHaveAttribute(
      'href',
      '/my-classrooms/c-1/avaliacao',
    )
    expect(screen.getByText('Frequência').closest('a')).toHaveAttribute(
      'href',
      '/my-classrooms/c-1/frequencia',
    )
    expect(screen.getByText('Conteúdo diário').closest('a')).toHaveAttribute(
      'href',
      '/my-classrooms/c-1/conteudo-diario',
    )
    expect(screen.queryByText('Gerar entrega para a diretoria')).not.toBeInTheDocument()
  })

  it('does not show any legacy tab by default', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Maternal II' })

    expect(screen.queryByText('Mapa de crescimento')).not.toBeInTheDocument()
    expect(screen.queryByText('Ficha da turma')).not.toBeInTheDocument()
    expect(screen.queryByText('Portfólios em lote')).not.toBeInTheDocument()
    expect(screen.queryByText('Avaliação por situação (matriz)')).not.toBeInTheDocument()
  })

  it('omits the "Avaliação BNCC" card and shows the teacher and enrolled students for a read-only coordinator', async () => {
    vi.mocked(useAuth).mockReturnValue({
      status: 'authenticated',
      user: { userId: 'u-2', role: 'coordinator', schoolId: 'school-1', mustChangePassword: false },
      login: vi.fn(),
      refreshSession: vi.fn(),
      logout: vi.fn(),
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [CLASSROOM],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [
        {
          id: 'ta-0',
          teacherId: 't-0',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'inactive',
          createdAt: '2025-01-01T00:00:00.000Z',
        },
        {
          id: 'ta-1',
          teacherId: 't-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [
        {
          id: 't-1',
          name: 'Profa. Ana',
          email: 'ana@escola.com',
          phone: null,
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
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
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [
        {
          id: 's-1',
          name: 'Bia Souza',
          dateOfBirth: '2021-05-01',
          registrationNumber: null,
          imageConsentGiven: true,
          imageConsentDate: null,
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
        {
          id: 's-2',
          name: 'Caio Lima',
          dateOfBirth: '2021-06-01',
          registrationNumber: null,
          imageConsentGiven: true,
          imageConsentDate: null,
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 2 },
    })

    renderAsCoordinator()

    expect(await screen.findByRole('heading', { name: 'Maternal II' })).toBeInTheDocument()
    expect(screen.queryByText('Avaliação BNCC')).not.toBeInTheDocument()
    expect(screen.getByText(/Profa\. Ana/)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Bia Souza' })).toHaveAttribute(
      'href',
      '/alunos/s-1',
    )
    expect(screen.queryByText('Caio Lima')).not.toBeInTheDocument()
    expect(screen.getByText('Alunos matriculados (1)')).toBeInTheDocument()
    expect(screen.getByText('Frequência').closest('a')).toHaveAttribute(
      'href',
      '/turmas/c-1/frequencia',
    )
  })
})
