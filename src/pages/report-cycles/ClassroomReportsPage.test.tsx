import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ClassroomReportsPage } from './ClassroomReportsPage'
import * as classroomsService from '@/services/classroomsService'
import * as teachersService from '@/services/teachersService'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as reportSubmissionsService from '@/services/reportSubmissionsService'

vi.mock('@/services/classroomsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/reportSubmissionsService')

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ClassroomReportsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const CYCLE = {
  id: 'cycle-1',
  schoolId: 'school-1',
  academicYearId: 'year-1',
  title: '1º Bimestre',
  description: null,
  type: 'bimonthly' as const,
  startDate: '2026-01-01T00:00:00.000Z',
  dueDate: '2026-03-01T00:00:00.000Z',
  status: 'open' as const,
  createdById: 'principal-1',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function buildSubmission(overrides: Partial<reportSubmissionsService.ReportSubmission> = {}) {
  return {
    id: 'sub-1',
    schoolId: 'school-1',
    reportCycleId: 'cycle-1',
    teacherId: 'teacher-1',
    classroomId: 'classroom-1',
    type: 'frequencia' as const,
    status: 'submitted' as const,
    fileName: 'relatorio.pdf',
    fileSize: 1000,
    teacherNotes: null,
    submittedAt: '2026-01-05T00:00:00.000Z',
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    returnReason: null,
    createdAt: '2026-01-05T00:00:00.000Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [
      {
        id: 'classroom-1',
        name: 'Turma do Sol',
        academicYearId: 'year-1',
        schoolId: 'school-1',
        dailyLogEnabled: false,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(teachersService.listTeachers).mockResolvedValue({
    data: [
      {
        id: 'teacher-1',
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
  vi.mocked(reportCyclesService.listReportCycles).mockResolvedValue({
    data: [CYCLE],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('ClassroomReportsPage', () => {
  it('collapses each classroom by default, showing the teacher already in the closed header', async () => {
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [buildSubmission({ status: 'approved' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    const toggle = await screen.findByRole('button', { name: /Turma do Sol/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // O professor já aparece no cabeçalho fechado — não precisa expandir
    // pra saber de qual turma se trata.
    expect(screen.getByText('Prof. Ana')).toBeInTheDocument()
    // Os bimestres só aparecem depois de abrir o accordion.
    expect(screen.queryByText('1º Bimestre')).not.toBeInTheDocument()
    expect(screen.queryByText('Aprovado')).not.toBeInTheDocument()

    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('1º Bimestre')).toBeInTheDocument()
    expect(screen.getByText('Aprovado')).toBeInTheDocument()
  })

  it('shows a pending-count badge on the closed header when there is something to review', async () => {
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [buildSubmission({ status: 'submitted' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderPage()

    expect(await screen.findByText('1 pendente(s)')).toBeInTheDocument()
  })

  it('approves a submission from the classroom-grouped view', async () => {
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [buildSubmission({ status: 'submitted' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(reportSubmissionsService.approveReportSubmission).mockResolvedValue(
      buildSubmission({ status: 'approved' }),
    )

    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Turma do Sol/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Aprovar' }))

    expect(reportSubmissionsService.approveReportSubmission).toHaveBeenCalledWith('sub-1')
    expect(await screen.findByText('Relatório aprovado.')).toBeInTheDocument()
  })

  it('returns a submission with a reason from the classroom-grouped view', async () => {
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [buildSubmission({ status: 'submitted' })],
      meta: { page: 1, pageSize: 100, total: 1 },
    })
    vi.mocked(reportSubmissionsService.returnReportSubmission).mockResolvedValue(
      buildSubmission({ status: 'returned', returnReason: 'Faltou o campo X.' }),
    )

    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /Turma do Sol/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Devolver' }))
    await userEvent.type(screen.getByLabelText('Motivo da devolução'), 'Faltou o campo X.')
    // Duas depois do modal abrir: o botão da linha (ainda no DOM atrás do
    // modal) e o de confirmar dentro do modal — o de confirmar é o último.
    const confirmButtons = await screen.findAllByRole('button', { name: 'Devolver' })
    await userEvent.click(confirmButtons[confirmButtons.length - 1])

    expect(reportSubmissionsService.returnReportSubmission).toHaveBeenCalledWith(
      'sub-1',
      'Faltou o campo X.',
    )
    expect(await screen.findByText('Relatório devolvido ao professor.')).toBeInTheDocument()
  })
})
