import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HomePage } from './HomePage'
import { useAuth } from '@/hooks/useAuth'
import * as myChildrenService from '@/services/myChildrenService'
import * as myAnnouncementsService from '@/services/myAnnouncementsService'
import * as studentsService from '@/services/studentsService'
import * as teachersService from '@/services/teachersService'
import * as pedagoguesService from '@/services/pedagoguesService'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as announcementsService from '@/services/announcementsService'
import * as academicYearsService from '@/services/academicYearsService'
import * as classroomsService from '@/services/classroomsService'
import * as enrollmentsService from '@/services/enrollmentsService'
import * as reportSubmissionsService from '@/services/reportSubmissionsService'
import * as myReportSubmissionsService from '@/services/myReportSubmissionsService'
import type { AuthenticatedUser, UserRole } from '@/services/authService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/myChildrenService')
vi.mock('@/services/myAnnouncementsService')
vi.mock('@/services/studentsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/pedagoguesService')
vi.mock('@/services/myClassroomsService')
vi.mock('@/services/announcementsService')
vi.mock('@/services/academicYearsService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/enrollmentsService')
vi.mock('@/services/reportSubmissionsService')
vi.mock('@/services/myReportSubmissionsService')

function renderAs(role: UserRole) {
  const user: AuthenticatedUser = {
    userId: 'u-1',
    role,
    schoolId: 'school-1',
    mustChangePassword: false,
  }
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user,
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('HomePage', () => {
  it('shows the teacher cards, including Comunicados now that the screen exists', () => {
    vi.mocked(myClassroomsService.listAllMyStudents).mockResolvedValue([])
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })

    renderAs('teacher')

    expect(screen.getByText('Novo registro')).toBeInTheDocument()
    expect(screen.getByText('Minhas turmas')).toBeInTheDocument()
    expect(screen.getByText('Meus registros')).toBeInTheDocument()
    expect(screen.getByText('Meus relatórios')).toBeInTheDocument()

    const comunicadosLink = screen.getByText('Comunicados').closest('a')
    expect(comunicadosLink).toHaveAttribute('href', '/comunicados')
  })

  it('badges "Meus relatórios" with the count of submissions awaiting the teacher', async () => {
    vi.mocked(myClassroomsService.listAllMyStudents).mockResolvedValue([])
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          schoolId: 'school-1',
          reportCycleId: 'cycle-1',
          teacherId: 'u-1',
          classroomId: 'classroom-1',
          type: 'frequencia',
          status: 'pending',
          fileName: null,
          fileSize: null,
          teacherNotes: null,
          submittedAt: null,
          reviewedById: null,
          reviewedByName: null,
          reviewedAt: null,
          returnReason: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          reportCycleTitle: '1º Bimestre',
          reportCycleDueDate: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 'sub-2',
          schoolId: 'school-1',
          reportCycleId: 'cycle-1',
          teacherId: 'u-1',
          classroomId: 'classroom-2',
          type: 'avaliacao',
          status: 'submitted',
          fileName: 'relatorio.pdf',
          fileSize: 1000,
          teacherNotes: null,
          submittedAt: '2026-01-05T00:00:00.000Z',
          reviewedById: null,
          reviewedByName: null,
          reviewedAt: null,
          returnReason: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          reportCycleTitle: '1º Bimestre',
          reportCycleDueDate: '2026-12-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 2 },
    })

    renderAs('teacher')

    expect(await screen.findByText('Meus relatórios')).toBeInTheDocument()
    // Só a entrega 'pending' conta — 'submitted' já saiu das mãos do
    // professor, está com quem revisa. O badge só aparece depois que a
    // query resolve, por isso findByText (espera), não getByText.
    expect(await screen.findByText('1')).toBeInTheDocument()
  })

  it('shows one card per linked child and the pending confirmation badge', async () => {
    vi.mocked(myChildrenService.listMyChildren).mockResolvedValue([
      { id: 's-1', name: 'Ana Silva', dateOfBirth: '2019-01-01', registrationNumber: null, schoolId: 'school-1', imageConsentGiven: true, imageConsentDate: null, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 's-2', name: 'Bruno Silva', dateOfBirth: '2020-01-01', registrationNumber: null, schoolId: 'school-1', imageConsentGiven: true, imageConsentDate: null, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' },
    ])
    vi.mocked(myAnnouncementsService.getPendingConfirmationCount).mockResolvedValue(2)

    renderAs('guardian')

    expect(await screen.findByText('Timeline de Ana Silva')).toBeInTheDocument()
    expect(screen.getByText('Timeline de Bruno Silva')).toBeInTheDocument()
    expect(await screen.findByText('2')).toBeInTheDocument()
  })

  it('shows the coordinator cards with the awaiting-review badge on Relatórios', async () => {
    vi.mocked(studentsService.listStudents).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 42 },
    })
    vi.mocked(teachersService.listTeachers).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 5 },
    })
    vi.mocked(pedagoguesService.listPedagogues).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 2 },
    })
    vi.mocked(reportSubmissionsService.fetchReportSubmissionStats).mockResolvedValue({
      total: 10,
      awaitingReview: 3,
      deliveryRate: 70,
      byStatus: {},
    })
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 1 },
    })
    vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 1 },
    })
    vi.mocked(enrollmentsService.listEnrollments).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 1, total: 1 },
    })

    renderAs('coordinator')

    expect(screen.getByText('Turmas')).toBeInTheDocument()
    // Card renomeado para "Usuários" — Equipe (Professor) e Pedagogos
    // viraram uma única tela unificada (ver UsersPage).
    expect(screen.getByText('Usuários')).toBeInTheDocument()
    expect(await screen.findByText('42 alunos')).toBeInTheDocument()
    // Badge combina Professor (5) + Pedagogo (2) — total de usuários.
    expect(await screen.findByText('7')).toBeInTheDocument()
    expect(await screen.findByText('3')).toBeInTheDocument()
    // Fatia 5: o dashboard existe agora — o card deixou de ser "em breve".
    const metricsLink = screen.getByText('Métricas').closest('a')
    expect(metricsLink).toHaveAttribute('href', '/dashboard')
  })

  it('shows the principal delivery-rate badge on Painel de relatórios', async () => {
    vi.mocked(reportSubmissionsService.fetchReportSubmissionStats).mockResolvedValue({
      total: 8,
      awaitingReview: 1,
      deliveryRate: 62,
      byStatus: {},
    })

    renderAs('principal')

    expect(screen.getByText('Painel de relatórios')).toBeInTheDocument()
    expect(await screen.findByText('62% entregue')).toBeInTheDocument()
    // Fatia 6: o dashboard institucional existe agora.
    const dashboardLink = screen.getByText('Dashboard geral').closest('a')
    expect(dashboardLink).toHaveAttribute('href', '/dashboard')
  })

  it('shows the support cards', () => {
    renderAs('support')
    expect(screen.getByText('Auditoria')).toBeInTheDocument()
    expect(screen.getByText('Erros')).toBeInTheDocument()
  })

  it('shows the pedagogue card with the awaiting-review badge on Relatórios', async () => {
    vi.mocked(reportSubmissionsService.fetchReportSubmissionStats).mockResolvedValue({
      total: 6,
      awaitingReview: 2,
      deliveryRate: 50,
      byStatus: {},
    })

    renderAs('pedagogue')

    const reportsLink = screen.getByText('Relatórios').closest('a')
    expect(reportsLink).toHaveAttribute('href', '/report-cycles/turmas')
    expect(await screen.findByText('2')).toBeInTheDocument()
  })

  it('shows both the banner and the modal for a returned report, and the modal can be dismissed for this visit', async () => {
    vi.mocked(myClassroomsService.listAllMyStudents).mockResolvedValue([])
    vi.mocked(announcementsService.listAnnouncements).mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0 },
    })
    vi.mocked(myReportSubmissionsService.listMyReportSubmissions).mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          schoolId: 'school-1',
          reportCycleId: 'cycle-1',
          teacherId: 'u-1',
          classroomId: 'classroom-1',
          type: 'frequencia',
          status: 'returned',
          fileName: 'relatorio.pdf',
          fileSize: 1000,
          teacherNotes: null,
          submittedAt: '2026-01-05T00:00:00.000Z',
          reviewedById: 'coord-1',
          reviewedByName: 'Coordenadora',
          reviewedAt: '2026-01-06T00:00:00.000Z',
          returnReason: 'Faltou avaliar o campo "O eu, o outro e o nós".',
          createdAt: '2026-01-01T00:00:00.000Z',
          reportCycleTitle: '1º Bimestre',
          reportCycleDueDate: '2026-12-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderAs('teacher')

    // Banner (TodayHighlights) — sempre visível, não é dispensável.
    expect(await screen.findByText(/relatório\(s\) devolvido\(s\)/)).toBeInTheDocument()

    // Modal — aparece ao entrar, junto do banner.
    expect(await screen.findByRole('dialog', { name: 'Relatório devolvido' })).toBeInTheDocument()
    expect(
      screen.getByText('Faltou avaliar o campo "O eu, o outro e o nós".'),
    ).toBeInTheDocument()

    // Dispensável — fecha nesta visita, sem travar a tela.
    await userEvent.click(screen.getByRole('button', { name: 'Depois' }))
    expect(screen.queryByRole('dialog', { name: 'Relatório devolvido' })).not.toBeInTheDocument()
    // O banner continua visível mesmo com o modal fechado.
    expect(screen.getByText(/relatório\(s\) devolvido\(s\)/)).toBeInTheDocument()
  })
})
