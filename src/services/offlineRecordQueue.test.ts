import { describe, it, expect, vi, beforeEach } from 'vitest'
import { get, set } from 'idb-keyval'
import {
  listQueuedRecordBatches,
  enqueueRecordBatch,
  removeQueuedRecordBatch,
  type QueuedRecordBatch,
} from './offlineRecordQueue'
import type { CreateRecordBatchInput } from './pedagogicalRecordsService'

vi.mock('idb-keyval', () => ({ get: vi.fn(), set: vi.fn() }))

const payload: CreateRecordBatchInput = {
  items: [{ studentId: 's-1', offlineId: 'off-1' }],
  description: 'Observação',
  recordType: 'informative',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('offlineRecordQueue', () => {
  it('returns an empty list when nothing is stored', async () => {
    vi.mocked(get).mockResolvedValue(undefined)
    expect(await listQueuedRecordBatches()).toEqual([])
  })

  it('appends an entry with an id and timestamp on enqueue', async () => {
    vi.mocked(get).mockResolvedValue([])
    const entry = await enqueueRecordBatch(payload)

    expect(entry.id).toBeTruthy()
    expect(entry.payload).toEqual(payload)
    expect(vi.mocked(set)).toHaveBeenCalledWith('pp.record-queue', [entry])
  })

  it('removes an entry by id', async () => {
    const existing: QueuedRecordBatch[] = [
      { id: 'a', payload, createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'b', payload, createdAt: '2026-01-01T00:00:00.000Z' },
    ]
    vi.mocked(get).mockResolvedValue(existing)

    await removeQueuedRecordBatch('a')

    expect(vi.mocked(set)).toHaveBeenCalledWith('pp.record-queue', [existing[1]])
  })
})
