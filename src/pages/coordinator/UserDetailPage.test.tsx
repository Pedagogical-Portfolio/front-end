import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { UserDetailPage } from './UserDetailPage'
import * as teachersService from '@/services/teachersService'
import * as pedagoguesService from '@/services/pedagoguesService'
import * as staffService from '@/services/staffService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as classroomsService from '@/services/classroomsService'
import * as academicYearsService from '@/services/academicYearsService'
import { ApiError } from '@/services/apiClient'

vi.mock('@/services/teachersService')
vi.mock('@/services/pedagoguesService')
vi.mock('@/services/staffService')
vi.mock('@/services/teacherAssignmentsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/academicYearsService')

const TEACHER = {
  id: 't-1',
  name: 'Prof. Ana',
  email: 'ana@escola.dev',
  phone: '(11) 98765-4321',
  schoolId: 'school-1',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderAt(userId = 't-1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[`/team/${userId}`]}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Routes>
            <Route path="/team/:userId" element={<UserDetailPage />} />
          </Routes>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('UserDetailPage', () => {
  it('shows Dados básicos and saves changes to name/email/phone', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(staffService.updateStaff).mockResolvedValue({ ...TEACHER, role: 'teacher' })

    renderAt()

    expect(await screen.findByRole('heading', { name: 'Prof. Ana' })).toBeInTheDocument()
    const nameInput = screen.getByLabelText('Nome')
    await userEvent.clear(nameInput)
    await userEvent.type(nameInput, 'Prof. Ana Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(staffService.updateStaff).toHaveBeenCalledWith('t-1', {
      name: 'Prof. Ana Silva',
      email: 'ana@escola.dev',
      phone: '(11) 98765-4321',
    })
    expect(staffService.updateStaffRole).not.toHaveBeenCalled()
  })

  it('blocks the role change inline when the teacher has an active classroom assignment', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(staffService.updateStaffRole).mockRejectedValue(
      new ApiError(400, {
        code: 'BUSINESS_RULE',
        message: 'Remova as atribuições de turma antes de trocar o perfil de acesso',
      }),
    )

    renderAt()
    await screen.findByRole('heading', { name: 'Prof. Ana' })

    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'pedagogue')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(
      await screen.findByText('Remova as atribuições de turma antes de trocar o perfil de acesso'),
    ).toBeInTheDocument()
    expect(staffService.updateStaff).not.toHaveBeenCalled()
  })

  it('changes the role successfully when there is nothing blocking it', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(staffService.updateStaffRole).mockResolvedValue({ ...TEACHER, role: 'pedagogue' })
    vi.mocked(staffService.updateStaff).mockResolvedValue({ ...TEACHER, role: 'pedagogue' })

    renderAt()
    await screen.findByRole('heading', { name: 'Prof. Ana' })

    await userEvent.selectOptions(screen.getByLabelText('Perfil de acesso'), 'pedagogue')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Dados atualizados.')).toBeInTheDocument()
    expect(staffService.updateStaffRole).toHaveBeenCalledWith('t-1', 'pedagogue')
    expect(staffService.updateStaff).toHaveBeenCalled()
  })

  it('shows the Turmas tab for a teacher, scoped to that teacher, and allows assigning a new classroom', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [
        {
          id: 'c-1',
          name: 'Jardim I',
          academicYearId: 'ay-1',
          schoolId: 'school-1',
          dailyLogEnabled: false,
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
      data: [
        {
          id: 'ay-1',
          schoolId: 'school-1',
          year: 2026,
          startDate: '2026-02-01',
          endDate: '2026-12-15',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(teacherAssignmentsService.listTeacherAssignments).mockResolvedValue({
      data: [
        {
          id: 'ta-1',
          teacherId: 't-1',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'ta-2',
          teacherId: 'other-teacher',
          classroomId: 'c-1',
          schoolId: 'school-1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 2 },
    })
    vi.mocked(teacherAssignmentsService.createTeacherAssignment).mockResolvedValue({
      id: 'ta-3',
      teacherId: 't-1',
      classroomId: 'c-1',
      schoolId: 'school-1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    renderAt()
    await screen.findByRole('heading', { name: 'Prof. Ana' })

    await userEvent.click(screen.getByRole('tab', { name: 'Turmas' }))

    expect(await screen.findByText('Jardim I')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
    // Só a atribuição do professor t-1 aparece (filtro client-side) — a
    // ta-2 (outro professor) não deve contar duas vezes na mesma turma.
    expect(screen.getAllByText('Jardim I')).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Atribuir turma' }))
    await userEvent.selectOptions(screen.getByLabelText('Professor'), 't-1')
    await userEvent.selectOptions(screen.getByLabelText('Turma'), 'c-1')
    await userEvent.click(screen.getByRole('button', { name: 'Atribuir' }))

    expect(teacherAssignmentsService.createTeacherAssignment).toHaveBeenCalledWith({
      teacherId: 't-1',
      classroomId: 'c-1',
    })
  })
})
