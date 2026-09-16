import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TimelinePage } from './TimelinePage'
import * as myChildrenService from '@/services/myChildrenService'
import * as dailyLogsService from '@/services/dailyLogsService'
import type { DailyLog } from '@/services/dailyLogsService'

vi.mock('@/services/myChildrenService')
vi.mock('@/services/dailyLogsService')

function renderAt(initialPath: string) {
  vi.mocked(myChildrenService.listMyChildren).mockResolvedValue([
    { id: 's-1', name: 'Ana Silva', dateOfBirth: '2019-01-01', registrationNumber: null, schoolId: 'school-1', imageConsentGiven: true, imageConsentDate: null, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 's-2', name: 'Bruno Silva', dateOfBirth: '2020-01-01', registrationNumber: null, schoolId: 'school-1', imageConsentGiven: true, imageConsentDate: null, status: 'active', createdAt: '2026-01-01T00:00:00.000Z' },
  ])
  vi.mocked(myChildrenService.listChildRecords).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 20, total: 0 },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <QueryClientProvider client={queryClient}>
        <TimelinePage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(dailyLogsService.listMyChildDailyLogs).mockResolvedValue([])
})

function makeDailyLog(overrides: Partial<DailyLog> = {}): DailyLog {
  return {
    id: 'log-1',
    schoolId: 'school-1',
    studentId: 's-1',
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

describe('TimelinePage', () => {
  it('filters by every linked child when there is no studentIds in the URL', async () => {
    renderAt('/timeline')

    await waitFor(() => {
      expect(myChildrenService.listChildRecords).toHaveBeenCalledWith(
        expect.objectContaining({ studentIds: [] }),
      )
    })
  })

  // Card "Timeline de [filho]" na Home leva para /timeline?studentIds=<id> —
  // sem isso, o link da Home abriria a timeline de todos os filhos, não do
  // filho escolhido.
  it('pre-fills the filter from ?studentIds= for a Home card deep link', async () => {
    renderAt('/timeline?studentIds=s-1')

    await waitFor(() => {
      expect(myChildrenService.listChildRecords).toHaveBeenCalledWith(
        expect.objectContaining({ studentIds: ['s-1'] }),
      )
    })
  })
})

describe('TimelinePage — aba Diário', () => {
  it('lists the first linked child\'s daily-log entries for the day', async () => {
    vi.mocked(dailyLogsService.listMyChildDailyLogs).mockResolvedValue([
      makeDailyLog({ category: 'mood', mood: 'content' }),
    ])

    renderAt('/timeline')
    await userEvent.click(screen.getByRole('tab', { name: 'Diário' }))

    await waitFor(() => {
      expect(dailyLogsService.listMyChildDailyLogs).toHaveBeenCalledWith(
        's-1',
        expect.any(String),
      )
    })
    expect(await screen.findByText(/Humor: Contente/)).toBeInTheDocument()
  })

  it('shows an empty state when nothing was logged that day', async () => {
    renderAt('/timeline')
    await userEvent.click(screen.getByRole('tab', { name: 'Diário' }))

    expect(await screen.findByText('Nada registrado neste dia')).toBeInTheDocument()
  })

  it('requests the previous day when navigating backward', async () => {
    renderAt('/timeline')
    await userEvent.click(screen.getByRole('tab', { name: 'Diário' }))
    await screen.findByText('Nada registrado neste dia')

    await userEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))

    await waitFor(() => {
      const calledDates = vi
        .mocked(dailyLogsService.listMyChildDailyLogs)
        .mock.calls.map((call) => call[1])
      expect(new Set(calledDates).size).toBeGreaterThan(1)
    })
  })
})
