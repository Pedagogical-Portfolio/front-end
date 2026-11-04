import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { UserDetailPage } from './UserDetailPage'
import * as teachersService from '@/services/teachersService'
import * as pedagoguesService from '@/services/pedagoguesService'
import * as principalsService from '@/services/principalsService'
import * as staffService from '@/services/staffService'
import * as teacherAssignmentsService from '@/services/teacherAssignmentsService'
import * as classroomsService from '@/services/classroomsService'
import * as academicYearsService from '@/services/academicYearsService'
import { ApiError } from '@/services/apiClient'

vi.mock('@/services/teachersService')
vi.mock('@/services/pedagoguesService')
vi.mock('@/services/principalsService')
vi.mock('@/services/staffService', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/services/staffService')>()
  return {
    ...original,
    updateStaff: vi.fn(),
    updateStaffRole: vi.fn(),
    toggleStaffStatus: vi.fn(),
    resetStaffPassword: vi.fn(),
  }
})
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
  vi.mocked(principalsService.listPrincipals).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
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
  it('does not claim the account is missing when the staff lists failed to load', async () => {
    vi.mocked(teachersService.listTeachers).mockRejectedValue(new Error('offline'))
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderAt()

    expect(await screen.findByText('Não foi possível carregar a conta')).toBeInTheDocument()
    expect(screen.queryByText('Conta não encontrada')).not.toBeInTheDocument()
  })

  it('still says the account is missing when the lists load without it', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderAt()

    expect(await screen.findByText('Conta não encontrada')).toBeInTheDocument()
  })

  it('saves the account data on its own, without touching the access profile', async () => {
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

    await userEvent.click(screen.getByRole('button', { name: 'Salvar dados' }))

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

    await userEvent.selectOptions(screen.getByLabelText('Perfil'), 'pedagogue')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar perfil' }))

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

    expect(screen.getByRole('button', { name: 'Trocar perfil' })).toBeDisabled()
    await userEvent.selectOptions(screen.getByLabelText('Perfil'), 'pedagogue')
    expect(
      screen.getByText('Relatórios de todas as turmas: revisa, aprova ou devolve as entregas'),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Trocar perfil' }))

    expect(await screen.findByText('Perfil trocado para Pedagogo.')).toBeInTheDocument()
    expect(staffService.updateStaffRole).toHaveBeenCalledWith('t-1', 'pedagogue')
    expect(staffService.updateStaff).not.toHaveBeenCalled()
  })

  it('shows the classrooms section for a teacher, scoped to that teacher, and allows assigning a new classroom', async () => {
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
        {
          id: 'c-2',
          name: 'Jardim II',
          academicYearId: 'ay-1',
          schoolId: 'school-1',
          dailyLogEnabled: false,
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 2 },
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
    vi.mocked(teacherAssignmentsService.createTeacherAssignments).mockResolvedValue([
      {
        id: 'ta-3',
        teacherId: 't-1',
        classroomId: 'c-2',
        schoolId: 'school-1',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ])

    renderAt()
    await screen.findByRole('heading', { name: 'Prof. Ana' })

    expect(screen.getByText('Turmas do professor')).toBeInTheDocument()

    expect(await screen.findByText('Jardim I')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
    expect(screen.getAllByText('Jardim I')).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Atribuir turma' }))
    // Aberto pela página do professor, ele já vem escolhido; as turmas são seleção múltipla.
    expect(screen.getByLabelText('Professor')).toHaveValue('t-1')
    await userEvent.click(screen.getByRole('button', { name: 'Turmas' }))
    // Jardim I já tem professor: uma turma tem um professor só, então ela nem aparece.
    expect(screen.queryByRole('option', { name: 'Jardim I' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: 'Jardim II' }))
    await userEvent.click(screen.getByRole('button', { name: 'Atribuir' }))

    expect(teacherAssignmentsService.createTeacherAssignments).toHaveBeenCalledWith({
      teacherId: 't-1',
      classroomIds: ['c-2'],
    })
  })

  it('shows the same account structure for a principal, explaining there are no classrooms', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(principalsService.listPrincipals).mockResolvedValue({
      data: [{ ...TEACHER, id: 'd-1', name: 'Diretora Carla' }],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderAt('d-1')

    expect(await screen.findByRole('heading', { name: 'Diretora Carla' })).toBeInTheDocument()
    expect(screen.getByText('Dados da conta')).toBeInTheDocument()
    expect(screen.getByText('Perfil de acesso')).toBeInTheDocument()
    expect(screen.getByText(/O Diretor não recebe turmas/)).toBeInTheDocument()
    expect(screen.getByText('Altera, encerra ou cancela as entregas de cada etapa')).toBeInTheDocument()
    expect(screen.queryByText('Turmas do professor')).not.toBeInTheDocument()
  })

  it('resets the password of someone who forgot it and shows the temporary one', async () => {
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [TEACHER],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(staffService.resetStaffPassword).mockResolvedValue({
      id: 't-1',
      email: 'ana@escola.dev',
      temporaryPassword: 'Pro321',
    })

    renderAt()
    await screen.findByRole('heading', { name: 'Prof. Ana' })
    await userEvent.click(screen.getByRole('button', { name: 'Redefinir senha' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Redefinir senha' }).at(-1)!)

    expect(staffService.resetStaffPassword).toHaveBeenCalledWith('t-1')
    expect(await screen.findByText('Pro321')).toBeInTheDocument()
  })
})

