import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReportCyclesPage } from './ReportCyclesPage'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as academicYearsService from '@/services/academicYearsService'
import type { ReportCycle } from '@/services/reportCyclesService'

vi.mock('@/services/reportCyclesService')
vi.mock('@/services/academicYearsService')

function makeCycle(overrides: Partial<ReportCycle> = {}): ReportCycle {
  return {
    id: 'c-1',
    schoolId: 'school-1',
    academicYearId: 'ay-1',
    title: '1ª Etapa',
    description: null,
    type: 'term',
    startDate: '2026-03-01T00:00:00.000Z',
    dueDate: '2026-03-15T00:00:00.000Z',
    status: 'open',
    createdById: 'coordinator-1',
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  vi.mocked(reportCyclesService.listReportCycles).mockResolvedValue({
    data: [makeCycle()],
    meta: { page: 1, pageSize: 20, total: 1 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [
      {
        id: 'ay-1',
        schoolId: 'school-1',
        year: 2026,
        startDate: '2026-02-01T00:00:00.000Z',
        endDate: '2026-12-15T00:00:00.000Z',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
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

// Ciclo de relatório nasce sozinho de cada Etapa (ReportCyclesService
// .syncFromTerms) — não existe mais criação manual nem botão "Novo ciclo"
// aqui, pra nenhum papel.
describe('ReportCyclesPage', () => {
  it('lists the cycles already generated from the school terms, with no creation control', async () => {
    renderPage()

    expect(await screen.findByText('1ª Etapa')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /novo ciclo/i })).not.toBeInTheDocument()
  })
})
