import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardPage } from './DashboardPage'
import * as metricsService from '@/services/metricsService'
import * as classroomsService from '@/services/classroomsService'
import * as teachersService from '@/services/teachersService'
import * as academicYearsService from '@/services/academicYearsService'

vi.mock('@/utils/featureFlags', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/featureFlags')>()),
  RECORDS_FEATURE_ENABLED: true,
  GUARDIAN_FEATURE_ENABLED: true,
}))
vi.mock('@/services/metricsService')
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

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DashboardPage', () => {
  it('loads each card independently — one failing does not block the others', async () => {
    vi.mocked(metricsService.fetchRecordsByClassroom).mockRejectedValue(new Error('falhou'))
    vi.mocked(metricsService.fetchRecordsByTeacher).mockResolvedValue([
      { teacherId: 't-1', teacherName: 'Professor A', count: 3 },
    ])
    vi.mocked(metricsService.fetchRecordsByExperienceField).mockResolvedValue([])
    vi.mocked(metricsService.fetchStudentsWithoutRecords).mockResolvedValue([])
    vi.mocked(metricsService.fetchAnnouncementConfirmationRate).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Não foi possível carregar')).toBeInTheDocument()
    expect(screen.getByText('Registros por professor')).toBeInTheDocument()
  })

  it('shows the at-risk students list with name and classroom', async () => {
    vi.mocked(metricsService.fetchRecordsByClassroom).mockResolvedValue([])
    vi.mocked(metricsService.fetchRecordsByTeacher).mockResolvedValue([])
    vi.mocked(metricsService.fetchRecordsByExperienceField).mockResolvedValue([])
    vi.mocked(metricsService.fetchStudentsWithoutRecords).mockResolvedValue([
      {
        studentId: 's-1',
        studentName: 'Ana Lima',
        classroomId: 'c-1',
        classroomName: 'Maternal II',
        lastRecordAt: null,
      },
    ])
    vi.mocked(metricsService.fetchAnnouncementConfirmationRate).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Ana Lima')).toBeInTheDocument()
    expect(screen.getByText('Maternal II')).toBeInTheDocument()
    expect(screen.getByText('Nunca')).toBeInTheDocument()
  })

  it('refetches students-without-records with the new day window when changed', async () => {
    vi.mocked(metricsService.fetchRecordsByClassroom).mockResolvedValue([])
    vi.mocked(metricsService.fetchRecordsByTeacher).mockResolvedValue([])
    vi.mocked(metricsService.fetchRecordsByExperienceField).mockResolvedValue([])
    vi.mocked(metricsService.fetchStudentsWithoutRecords).mockResolvedValue([])
    vi.mocked(metricsService.fetchAnnouncementConfirmationRate).mockResolvedValue([])

    renderPage()
    await waitFor(() => {
      expect(metricsService.fetchStudentsWithoutRecords).toHaveBeenCalledWith(
        expect.objectContaining({ days: 7 }),
      )
    })

    await userEvent.selectOptions(screen.getByLabelText('Período sem registro'), '15')

    await waitFor(() => {
      expect(metricsService.fetchStudentsWithoutRecords).toHaveBeenCalledWith(
        expect.objectContaining({ days: 15 }),
      )
    })
  })
})
