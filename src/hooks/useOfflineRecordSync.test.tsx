import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/contexts/ToastContext'
import { useOfflineRecordSync } from './useOfflineRecordSync'
import * as queue from '@/services/offlineRecordQueue'
import * as records from '@/services/pedagogicalRecordsService'
import type { QueuedRecordBatch } from '@/services/offlineRecordQueue'

vi.mock('@/services/offlineRecordQueue')
vi.mock('@/services/pedagogicalRecordsService')

function Probe() {
  const { pendingCount } = useOfflineRecordSync()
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

const entry: QueuedRecordBatch = {
  id: 'q-1',
  payload: {
    items: [{ studentId: 's-1', offlineId: 'off-1' }],
    description: 'Observação',
    recordType: 'informative',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

describe('useOfflineRecordSync', () => {
  it('flushes queued batches when online and removes them on success', async () => {
    vi.mocked(queue.listQueuedRecordBatches).mockResolvedValue([entry])
    vi.mocked(records.createRecordBatch).mockResolvedValue([])
    vi.mocked(queue.removeQueuedRecordBatch).mockResolvedValue()

    renderProbe()

    await waitFor(() => {
      expect(records.createRecordBatch).toHaveBeenCalledWith(entry.payload)
      expect(queue.removeQueuedRecordBatch).toHaveBeenCalledWith('q-1')
    })
  })
})
