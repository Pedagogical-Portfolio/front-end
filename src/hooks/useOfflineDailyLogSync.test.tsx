import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { useOfflineDailyLogSync } from './useOfflineDailyLogSync'
import * as queue from '@/services/offlineDailyLogQueue'
import * as dailyLogs from '@/services/dailyLogsService'
import type { QueuedDailyLogBatch } from '@/services/offlineDailyLogQueue'

vi.mock('@/services/offlineDailyLogQueue')
vi.mock('@/services/dailyLogsService')

function Probe() {
  const { pendingCount } = useOfflineDailyLogSync()
  return <span data-testid="pending">{pendingCount}</span>
}

function renderProbe() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Probe />
      </ToastProvider>
    </QueryClientProvider>,
  )
}

const entry: QueuedDailyLogBatch = {
  id: 'q-1',
  payload: {
    classroomId: 'classroom-1',
    category: 'sleep',
    occurredAt: '2026-06-15T13:00:00.000Z',
    sleepStartedAt: '2026-06-15T13:00:00.000Z',
    items: [{ studentId: 's-1', offlineId: 'off-1' }],
  },
  createdAt: '2026-06-15T13:00:00.000Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

describe('useOfflineDailyLogSync', () => {
  it('flushes queued batches when online and removes them on success', async () => {
    vi.mocked(queue.listQueuedDailyLogBatches).mockResolvedValue([entry])
    vi.mocked(dailyLogs.createDailyLogBatch).mockResolvedValue([])
    vi.mocked(queue.removeQueuedDailyLogBatch).mockResolvedValue()

    renderProbe()

    await waitFor(() => {
      expect(dailyLogs.createDailyLogBatch).toHaveBeenCalledWith(entry.payload)
      expect(queue.removeQueuedDailyLogBatch).toHaveBeenCalledWith('q-1')
    })
  })
})
