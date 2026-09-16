import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { DailyLogPage } from './DailyLogPage'
import * as myClassroomsService from '@/services/myClassroomsService'
import * as dailyLogsService from '@/services/dailyLogsService'
import * as offlineDailyLogQueue from '@/services/offlineDailyLogQueue'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import type { Student } from '@/services/studentsService'
import type { DailyLog } from '@/services/dailyLogsService'

vi.mock('@/services/myClassroomsService')
vi.mock('@/services/dailyLogsService')
vi.mock('@/services/offlineDailyLogQueue')
vi.mock('@/hooks/useOnlineStatus')

const CLASSROOM = {
  id: 'c-1',
  name: 'Maternal II',
  academicYearId: 'ay-1',
  schoolId: 'school-1',
  dailyLogEnabled: true,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const STUDENT_A: Student = {
  id: 's-1',
  name: 'Maria Silva',
  dateOfBirth: '2019-05-10',
  registrationNumber: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const STUDENT_B: Student = {
  id: 's-2',
  name: 'João Souza',
  dateOfBirth: '2019-08-20',
  registrationNumber: null,
  schoolId: 'school-1',
  imageConsentGiven: true,
  imageConsentDate: null,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function makeLog(overrides: Partial<DailyLog> = {}): DailyLog {
  return {
    id: 'log-1',
    schoolId: 'school-1',
    studentId: STUDENT_A.id,
    teacherId: 't-1',
    category: 'mood',
    occurredAt: '2026-06-15T09:00:00.000Z',
    sleepStartedAt: null,
    sleepEndedAt: null,
    mealLabel: null,
    amountEaten: null,
    hygieneType: null,
    mood: 'content',
    notes: null,
    offlineId: null,
    status: 'active',
    createdAt: '2026-06-15T09:00:00.000Z',
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/my-classrooms/c-1/diario']}>
          <Routes>
            <Route path="/my-classrooms/:classroomId/diario" element={<DailyLogPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useOnlineStatus).mockReturnValue(true)
  vi.mocked(myClassroomsService.listMyClassrooms).mockResolvedValue({
    data: [CLASSROOM],
    meta: { page: 1, pageSize: 100, total: 1 },
  })
  vi.mocked(myClassroomsService.listClassroomStudents).mockResolvedValue([STUDENT_A, STUDENT_B])
  vi.mocked(dailyLogsService.listDailyLogs).mockResolvedValue([])
})

describe('DailyLogPage', () => {
  it('shows the classroom students and already-logged entries for the day', async () => {
    vi.mocked(dailyLogsService.listDailyLogs).mockResolvedValue([makeLog()])

    renderPage()

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(screen.getByText('João Souza')).toBeInTheDocument()
    expect(screen.getByText(/Contente/)).toBeInTheDocument()
    expect(screen.getByText('Nada registrado ainda hoje.')).toBeInTheDocument()
  })

  it('logs a single category for one student via the quick modal', async () => {
    vi.mocked(dailyLogsService.createDailyLogBatch).mockResolvedValue([makeLog()])

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Registrar Humor para Maria Silva' }),
    )
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Humor' }), 'content')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(dailyLogsService.createDailyLogBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          classroomId: 'c-1',
          category: 'mood',
          mood: 'content',
          items: [expect.objectContaining({ studentId: 's-1' })],
        }),
      )
    })
  })

  it('logs the same event for every selected student in batch mode', async () => {
    vi.mocked(dailyLogsService.createDailyLogBatch).mockResolvedValue([makeLog(), makeLog()])

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Selecionar vários' }))
    await userEvent.click(screen.getByLabelText('Selecionar Maria Silva'))
    await userEvent.click(screen.getByLabelText('Selecionar João Souza'))
    await userEvent.click(screen.getByRole('button', { name: 'Humor' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Humor' }), 'fussy')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      const call = vi.mocked(dailyLogsService.createDailyLogBatch).mock.calls[0][0]
      expect(call.items.map((item) => item.studentId).sort()).toEqual(['s-1', 's-2'])
      expect(call.mood).toBe('fussy')
    })
  })

  it('queues the log offline when there is no connection', async () => {
    vi.mocked(useOnlineStatus).mockReturnValue(false)
    vi.mocked(offlineDailyLogQueue.enqueueDailyLogBatch).mockResolvedValue({
      id: 'q-1',
      payload: {} as never,
      createdAt: '2026-06-15T09:00:00.000Z',
    })

    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(
      screen.getByRole('button', { name: 'Registrar Humor para Maria Silva' }),
    )
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Humor' }), 'sad')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(offlineDailyLogQueue.enqueueDailyLogBatch).toHaveBeenCalled()
    })
    expect(dailyLogsService.createDailyLogBatch).not.toHaveBeenCalled()
  })

  it('requests the next day when navigating forward', async () => {
    renderPage()
    await screen.findByText('Maria Silva')

    await userEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))

    await waitFor(() => {
      const calledDates = vi
        .mocked(dailyLogsService.listDailyLogs)
        .mock.calls.map((call) => call[1])
      expect(new Set(calledDates).size).toBeGreaterThan(1)
    })
  })
})
