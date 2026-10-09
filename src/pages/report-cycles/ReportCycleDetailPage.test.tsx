import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ReportCycleDetailPage } from './ReportCycleDetailPage'
import { useAuth } from '@/hooks/useAuth'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as reportSubmissionsService from '@/services/reportSubmissionsService'
import * as teachersService from '@/services/teachersService'
import * as classroomsService from '@/services/classroomsService'
import type { AuthenticatedUser } from '@/services/authService'
import type { ReportCycle } from '@/services/reportCyclesService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/reportSubmissionsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/classroomsService')

function makeCycle(overrides: Partial<ReportCycle> = {}): ReportCycle {
  return {
    id: 'cycle-1',
    schoolId: 'school-1',
    academicYearId: 'ay-1',
    title: '1º Bimestre',
    description: null,
    type: 'bimonthly',
    startDate: '2026-01-01T00:00:00.000Z',
    dueDate: '2026-12-01T00:00:00.000Z',
    status: 'open',
    createdById: 'principal-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderAs(role: AuthenticatedUser['role']) {
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    user: { userId: 'u-1', role, schoolId: 'school-1', mustChangePassword: false },
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/report-cycles/cycle-1']}>
          <Routes>
            <Route path="/report-cycles/:cycleId" element={<ReportCycleDetailPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(makeCycle())
  vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(teachersService.listTeachers).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
})

describe('ReportCycleDetailPage status actions', () => {
  it('lets the principal close an open cycle', async () => {
    vi.mocked(reportCyclesService.toggleReportCycleStatus).mockResolvedValue(
      makeCycle({ status: 'closed' }),
    )

    renderAs('principal')

    const closeButton = await screen.findByRole('button', { name: 'Encerrar ciclo' })
    await userEvent.click(closeButton)
    const confirmButton = await screen.findByRole('button', { name: 'Encerrar' })
    await userEvent.click(confirmButton)

    expect(reportCyclesService.toggleReportCycleStatus).toHaveBeenCalledWith(
      'cycle-1',
      'closed',
    )
  })

  it('offers "Reabrir ciclo" once the cycle is closed', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(
      makeCycle({ status: 'closed' }),
    )

    renderAs('principal')

    expect(await screen.findByRole('button', { name: 'Reabrir ciclo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Encerrar ciclo' })).not.toBeInTheDocument()
  })

  it('does not offer status actions to the coordinator', async () => {
    renderAs('coordinator')

    expect(await screen.findByRole('heading', { name: '1º Bimestre' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Encerrar ciclo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar ciclo' })).not.toBeInTheDocument()
  })
})

describe('ReportCycleDetailPage late indicator', () => {
  // "Atrasado" nunca foi status persistido (mesma regra do gráfico agregado
  // do Diretor): só quem nunca enviou nada ('pending') depois do prazo.
  it('flags a still-pending submission as "Atrasado" once the cycle is past its due date', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(
      makeCycle({ dueDate: '2020-01-01T00:00:00.000Z' }),
    )
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          schoolId: 'school-1',
          reportCycleId: 'cycle-1',
          teacherId: 'teacher-1',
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
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderAs('coordinator')

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Atrasado')).toBeInTheDocument()
    expect(within(table).queryByText('Pendente')).not.toBeInTheDocument()
  })

  it('does not flag a submitted report as late even past the due date', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(
      makeCycle({ dueDate: '2020-01-01T00:00:00.000Z' }),
    )
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          schoolId: 'school-1',
          reportCycleId: 'cycle-1',
          teacherId: 'teacher-1',
          classroomId: 'classroom-1',
          type: 'frequencia',
          status: 'submitted',
          fileName: 'relatorio.pdf',
          fileSize: 100,
          teacherNotes: null,
          submittedAt: '2026-01-01T00:00:00.000Z',
          reviewedById: null,
          reviewedByName: null,
          reviewedAt: null,
          returnReason: null,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 100, total: 1 },
    })

    renderAs('coordinator')

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Entregue')).toBeInTheDocument()
    expect(within(table).queryByText('Atrasado')).not.toBeInTheDocument()
  })
})

describe('ReportCycleDetailPage submissions filter', () => {
  // Antes desta correção, a tela sempre buscava até 100 entregas de uma vez
  // e ignorava paginação/filtro (`page={1}` e `onPageChange={() => {}}`
  // fixos) — funcionava só pela escala pequena da escola-piloto.
  it('re-queries with the chosen status and resets back to page 1', async () => {
    renderAs('coordinator')

    await screen.findByRole('table')
    vi.mocked(reportSubmissionsService.listReportSubmissions).mockClear()

    const statusSelect = screen.getByLabelText('Status')
    await userEvent.selectOptions(statusSelect, 'returned')

    expect(reportSubmissionsService.listReportSubmissions).toHaveBeenCalledWith(
      expect.objectContaining({ reportCycleId: 'cycle-1', page: 1, status: 'returned' }),
    )
  })
})
