import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReportCyclesPage } from './ReportCyclesPage'
import { useAuth } from '@/hooks/useAuth'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as academicYearsService from '@/services/academicYearsService'
import type { AuthenticatedUser, UserRole } from '@/services/authService'
import type { ReportCycle } from '@/services/reportCyclesService'

vi.mock('@/hooks/useAuth')
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/academicYearsService')

function makeCycle(overrides: Partial<ReportCycle> = {}): ReportCycle {
  return {
    id: 'c-1',
    schoolId: 'school-1',
    academicYearId: 'ay-1',
    title: 'Relatório Bimestral 1',
    description: null,
    type: 'bimonthly',
    startDate: '2026-03-01T00:00:00.000Z',
    dueDate: '2026-03-15T00:00:00.000Z',
    status: 'open',
    createdById: 'u-principal',
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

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
  vi.mocked(reportCyclesService.listReportCycles).mockResolvedValue({
    data: [makeCycle()],
    meta: { page: 1, pageSize: 20, total: 1 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [{ id: 'ay-1', schoolId: 'school-1', year: 2026, startDate: '2026-02-01T00:00:00.000Z', endDate: '2026-12-15T00:00:00.000Z', status: 'active', createdAt: '2026-01-01T00:00:00.000Z' }],
    meta: { page: 1, pageSize: 100, total: 1 },
  })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ReportCyclesPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ReportCyclesPage', () => {
  it('shows "Novo ciclo" only to the principal', async () => {
    renderAs('principal')
    expect(await screen.findByText('Relatório Bimestral 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Novo ciclo' })).toBeInTheDocument()
  })

  it('hides "Novo ciclo" from the coordinator, who only accompanies', async () => {
    renderAs('coordinator')
    expect(await screen.findByText('Relatório Bimestral 1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Novo ciclo' })).not.toBeInTheDocument()
  })
})
