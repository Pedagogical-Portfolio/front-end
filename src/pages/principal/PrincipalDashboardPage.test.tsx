import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PrincipalDashboardPage } from './PrincipalDashboardPage'
import * as metricsService from '@/services/metricsService'
import * as reportCyclesService from '@/services/reportCyclesService'
import * as classroomsService from '@/services/classroomsService'
import * as teachersService from '@/services/teachersService'
import * as academicYearsService from '@/services/academicYearsService'

const featureFlags = vi.hoisted(() => ({ records: true }))

vi.mock('@/utils/featureFlags', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/featureFlags')>()),
  get RECORDS_FEATURE_ENABLED() {
    return featureFlags.records
  },
}))
vi.mock('@/services/metricsService')
vi.mock('@/services/reportCyclesService')
vi.mock('@/services/classroomsService')
vi.mock('@/services/teachersService')
vi.mock('@/services/academicYearsService')

function renderPage() {
  vi.mocked(classroomsService.listClassrooms).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(teachersService.listTeachers).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(academicYearsService.listAcademicYears).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0 },
  })
  vi.mocked(reportCyclesService.listReportCycles).mockResolvedValue({
    data: [
      {
        id: 'cycle-1',
        schoolId: 'school-1',
        academicYearId: 'ay-1',
        title: 'Relatório Bimestral 1',
        description: null,
        type: 'bimonthly',
        startDate: '2026-03-01T00:00:00.000Z',
        dueDate: '2026-03-15T00:00:00.000Z',
        status: 'open',
        createdById: 'u-1',
        createdAt: '2026-02-01T00:00:00.000Z',
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1 },
  })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PrincipalDashboardPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  featureFlags.records = true
})

describe('PrincipalDashboardPage', () => {
  it('shows only classrooms below the threshold as low activity, never a student name', async () => {
    vi.mocked(metricsService.fetchReportDelivery).mockResolvedValue([])
    vi.mocked(metricsService.fetchRecordsOverTime).mockResolvedValue([])
    vi.mocked(metricsService.fetchClassroomActivity).mockResolvedValue([
      {
        classroomId: 'c-1',
        classroomName: 'Maternal I',
        count: 2,
        studentCount: 10,
        perCapita: 0.2,
        belowThreshold: true,
      },
      {
        classroomId: 'c-2',
        classroomName: 'Maternal II',
        count: 40,
        studentCount: 10,
        perCapita: 4,
        belowThreshold: false,
      },
    ])
    vi.mocked(metricsService.fetchClassroomsWithoutRecords).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Maternal I')).toBeInTheDocument()
    expect(screen.queryByText('Maternal II', { selector: 'span' })).not.toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/studentName/i)
  })

  it('re-fetches the delivery breakdown when the report cycle changes', async () => {
    vi.mocked(metricsService.fetchReportDelivery).mockResolvedValue([
      { key: 't-1', label: 'Professor A', delivered: 2, pending: 1, late: 0 },
    ])
    vi.mocked(metricsService.fetchRecordsOverTime).mockResolvedValue([])
    vi.mocked(metricsService.fetchClassroomActivity).mockResolvedValue([])
    vi.mocked(metricsService.fetchClassroomsWithoutRecords).mockResolvedValue([])

    renderPage()

    await waitFor(() => {
      expect(metricsService.fetchReportDelivery).toHaveBeenCalledWith('cycle-1', 'teacher')
    })

    await userEvent.selectOptions(screen.getByLabelText('Agrupar entrega por'), 'classroom')

    await waitFor(() => {
      expect(metricsService.fetchReportDelivery).toHaveBeenCalledWith('cycle-1', 'classroom')
    })
  })

  it('shows only the report delivery card while pedagogical records are hidden', async () => {
    featureFlags.records = false
    vi.mocked(metricsService.fetchReportDelivery).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Entrega de relatórios')).toBeInTheDocument()
    expect(screen.queryByText('Evolução de registros')).not.toBeInTheDocument()
    expect(screen.queryByText('Alunos sem registro')).not.toBeInTheDocument()
    expect(metricsService.fetchRecordsOverTime).not.toHaveBeenCalled()
  })
})
