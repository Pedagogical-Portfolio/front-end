import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ReportCycleFormPage } from './ReportCycleFormPage'
import * as reportCyclesService from '@/services/reportCyclesService'
import type { ReportCycle } from '@/services/reportCyclesService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})
vi.mock('@/services/reportCyclesService')

function makeCycle(overrides: Partial<ReportCycle> = {}): ReportCycle {
  return {
    id: 'cycle-1',
    schoolId: 'school-1',
    academicYearId: 'ay-1',
    title: '1ª Etapa',
    description: 'Orientações',
    type: 'term',
    startDate: '2026-01-01T00:00:00.000Z',
    dueDate: '2026-06-01T00:00:00.000Z',
    status: 'open',
    createdById: 'coordinator-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/report-cycles/:cycleId/editar" element={<ReportCycleFormPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ReportCycleFormPage', () => {
  it('shows the load failure instead of a blank form that could overwrite the data', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockRejectedValue(new Error('offline'))

    renderAt('/report-cycles/cycle-1/editar')

    expect(
      await screen.findByText('Não foi possível carregar o relatório da etapa'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).not.toBeInTheDocument()
  })

  it('pre-fills the form with the existing cycle title and description', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(makeCycle())

    renderAt('/report-cycles/cycle-1/editar')

    expect(await screen.findByDisplayValue('1ª Etapa')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Orientações')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Ano letivo')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Início')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Prazo final')).not.toBeInTheDocument()
  })

  it('submits only title and description through updateReportCycle', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(makeCycle())
    vi.mocked(reportCyclesService.updateReportCycle).mockResolvedValue(
      makeCycle({ title: 'Título corrigido' }),
    )

    renderAt('/report-cycles/cycle-1/editar')

    const titleInput = await screen.findByDisplayValue('1ª Etapa')
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'Título corrigido')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(reportCyclesService.updateReportCycle).toHaveBeenCalledWith('cycle-1', {
      title: 'Título corrigido',
      description: 'Orientações',
    })
    expect(navigateMock).toHaveBeenCalledWith('/report-cycles/cycle-1')
  })
})
