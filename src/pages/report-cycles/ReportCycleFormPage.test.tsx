import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { ReportCycleFormPage } from './ReportCycleFormPage'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as academicYearsService from '@/services/academicYearsService'
import type { ReportCycle } from '@/services/reportCyclesService'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/academicYearsService')

function makeCycle(overrides: Partial<ReportCycle> = {}): ReportCycle {
  return {
    id: 'cycle-1',
    schoolId: 'school-1',
    academicYearId: 'ay-1',
    title: '1º Bimestre',
    description: 'Orientações',
    type: 'bimonthly',
    startDate: '2026-01-01T00:00:00.000Z',
    dueDate: '2026-06-01T00:00:00.000Z',
    status: 'open',
    createdById: 'principal-1',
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
            <Route path="/report-cycles/novo" element={<ReportCycleFormPage />} />
            <Route path="/report-cycles/:cycleId/editar" element={<ReportCycleFormPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [
      {
        id: 'ay-1',
        year: 2026,
        schoolId: 'school-1',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
})

describe('ReportCycleFormPage edit mode', () => {
  it('pre-fills the form with the existing cycle and locks academic year and type', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(makeCycle())

    renderAt('/report-cycles/cycle-1/editar')

    expect(await screen.findByDisplayValue('1º Bimestre')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Orientações')).toBeInTheDocument()
    expect(screen.getByLabelText('Ciclo letivo')).toBeDisabled()
    expect(screen.getByLabelText('Tipo')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeInTheDocument()
  })

  it('submits only title/description/dates through updateReportCycle', async () => {
    vi.mocked(reportCyclesService.fetchReportCycle).mockResolvedValue(makeCycle())
    vi.mocked(reportCyclesService.updateReportCycle).mockResolvedValue(
      makeCycle({ title: 'Título corrigido' }),
    )

    renderAt('/report-cycles/cycle-1/editar')

    const titleInput = await screen.findByDisplayValue('1º Bimestre')
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'Título corrigido')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(reportCyclesService.updateReportCycle).toHaveBeenCalledWith('cycle-1', {
      title: 'Título corrigido',
      description: 'Orientações',
      startDate: '2026-01-01',
      dueDate: '2026-06-01',
    })
    expect(navigateMock).toHaveBeenCalledWith('/report-cycles/cycle-1')
  })

  it('still creates a new cycle when there is no id in the URL', async () => {
    renderAt('/report-cycles/novo')

    expect(await screen.findByRole('heading', { name: 'Novo ciclo de relatório' })).toBeInTheDocument()
    expect(screen.getByLabelText('Ciclo letivo')).toBeEnabled()
    expect(reportCyclesService.fetchReportCycle).not.toHaveBeenCalled()
  })

  it('previews how many submissions will be generated once an academic year is picked', async () => {
    vi.mocked(reportCyclesService.previewReportCycleFanOut).mockResolvedValue({
      classroomCount: 1,
      teacherCount: 1,
      submissionCount: 1,
      items: [{ teacherName: 'Ana', classroomName: 'Jardim I' }],
    })

    renderAt('/report-cycles/novo')

    const select = await screen.findByLabelText('Ciclo letivo')
    await screen.findByRole('option', { name: 'Ciclo letivo 2026' })
    await userEvent.selectOptions(select, 'ay-1')

    expect(await screen.findByText(/1 entrega\(s\)/)).toBeInTheDocument()
    expect(screen.getByText('Ana — Jardim I')).toBeInTheDocument()
  })

  it('warns when the chosen academic year would generate no submissions', async () => {
    vi.mocked(reportCyclesService.previewReportCycleFanOut).mockResolvedValue({
      classroomCount: 0,
      teacherCount: 0,
      submissionCount: 0,
      items: [],
    })

    renderAt('/report-cycles/novo')

    const select = await screen.findByLabelText('Ciclo letivo')
    await screen.findByRole('option', { name: 'Ciclo letivo 2026' })
    await userEvent.selectOptions(select, 'ay-1')

    expect(
      await screen.findByText(/Nenhuma entrega será gerada para este ano letivo/),
    ).toBeInTheDocument()
  })
})
